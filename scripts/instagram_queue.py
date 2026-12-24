#!/usr/bin/env python3
"""Daily videos to the Instagram queue (promovote-waitlist, table instagram_queue, sent by web/landing/src/instagram.js).

Run after daily_ingest.py, from the repo root, for the same day. It only shows what it would do; --write does it.
  1. reads the day's ENGLISH videos and texts from origin/videos/daily with the same checks as daily_ingest.py,
  2. makes a copy without edit lists (Instagram's format rule; streams are copied, not encoded again),
  3. with --write: uploads the copy to R2 as daily/<date>/<key>-ig.mp4 the same way daily_ingest.py uploads, checks that
     the video and the poster are public, and adds one row per video.
Safe to run twice: the file name and the content hash are unique in the table, known ones are skipped and never changed.
It never starts posting: that is the Start button on /admin/instagram.
A video with a realistic AI voice or realistic AI pictures needs "ai_realistic": true in its json (Meta's AI label).

Usage: python3 scripts/instagram_queue.py [YYYY-MM-DD] [--write]
"""
import hashlib, json, re, secrets, struct, subprocess, sys, tempfile
from datetime import date
from pathlib import Path

import daily_ingest as di

TABLE = """CREATE TABLE IF NOT EXISTS instagram_queue (id INTEGER PRIMARY KEY AUTOINCREMENT, r2_key TEXT NOT NULL UNIQUE, sha256 TEXT UNIQUE,
  cover_key TEXT, caption TEXT NOT NULL, is_ai INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT (datetime('now')),
  status TEXT NOT NULL DEFAULT 'waiting', manual INTEGER NOT NULL DEFAULT 0, post_day TEXT, wait_until INTEGER NOT NULL DEFAULT 0,
  tries INTEGER NOT NULL DEFAULT 0, container_id TEXT, container_at INTEGER, publish_at INTEGER, publish_tries INTEGER NOT NULL DEFAULT 0, media_id TEXT, permalink TEXT,
  done_at INTEGER, error TEXT);"""


def pick(stems):
    """English files only: <app> (until 2026-12-06) or <video_id>.en. Only the apps in daily_ingest.APPS, never another name."""
    out = {}
    for x in sorted(stems):
        base, _, lang = x.partition(".")
        if lang not in ("", "en"):
            continue
        app = di.ALIASES.get(base.split("-")[0], base.split("-")[0])
        key = f"{base}-en" if lang else di.ALIASES.get(base, base)
        if app in di.APPS and (lang or key == app) and re.fullmatch(r"[a-z0-9-]{1,56}", key):
            out[key] = (app, x)
    return out


def caption_of(app, meta):
    """Text plus hashtags; the title is left out when the text already starts with it."""
    title, desc = meta["title"].strip().rstrip(".!?…"), di.with_credit(app, meta["description"].strip())
    text = desc if desc.lower().startswith(title.lower()) else f"{title}. {desc}"
    return f"{text} {' '.join('#' + t for t in meta['hashtags'])}".strip()


def boxes(data, start=0, end=None):
    end = len(data) if end is None else end
    while start + 8 <= end:
        size, kind = struct.unpack(">I4s", data[start:start + 8])
        head = 8
        if size == 1:
            size, head = struct.unpack(">Q", data[start + 8:start + 16])[0], 16
        size = size or end - start
        if size < head:
            return
        yield kind, start + head, min(start + size, end)
        start += size


def has_edit_list(data):
    for kind, a, b in boxes(data):
        if kind == b"moov":
            return any(k3 == b"edts" for k2, a2, b2 in boxes(data, a, b) if k2 == b"trak" for k3, _, _ in boxes(data, a2, b2))
    raise ValueError("no moov box")


def clean_copy(src, dst):
    di.sh(["ffmpeg", "-v", "error", "-y", "-i", str(src), "-map", "0:v:0", "-map", "0:a:0?", "-c", "copy", "-map_metadata", "-1",
           "-use_editlist", "0", "-movflags", "+faststart", str(dst)])
    if has_edit_list(dst.read_bytes()):
        raise RuntimeError("the copy still has an edit list")
    a, b = di.probe(src), di.probe(dst)
    if abs(a[1] - b[1]) > 0.25 or a[2] != b[2]:
        raise RuntimeError("the copy differs from the video")


def insert_sql(rows):
    """Any conflict (same file name or same content) leaves the old row as it is."""
    q = di.q
    return "\n".join([TABLE] + [
        f"INSERT INTO instagram_queue (r2_key, sha256, cover_key, caption, is_ai) VALUES ({q(r['r2_key'])}, {q(r['sha256'])}, {q(r['cover_key'])}, {q(r['caption'])}, {int(r['is_ai'])}) ON CONFLICT DO NOTHING;"
        for r in rows]) + "\n"


def public(key, kind):
    out = di.sh(["curl", "-sS", "-I", "-o", "/dev/null", "-w", "%{http_code} %{content_type}", f"https://api.promovote.com/media/{key}"], check=False)
    return out.startswith(f"200 {kind}")


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    write = "--write" in sys.argv
    if set(a for a in sys.argv[1:] if a.startswith("--")) - {"--write"}:
        sys.exit("unknown option")
    day = args[0] if args else date.today().isoformat()
    if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", day):
        sys.exit("date must be YYYY-MM-DD")
    root, folder = di.ROOT, f"videos/daily/out/{day}"
    di.sh(["git", "fetch", "-q", "origin", "videos/daily"], cwd=root)
    names = di.sh(["git", "ls-tree", "--name-only", "FETCH_HEAD", folder + "/"], cwd=root).split()
    stems = {Path(n).stem for n in names if n.endswith(".mp4")} & {Path(n).stem for n in names if n.endswith(".json")}
    show = lambda f: subprocess.run(["git", "show", f"FETCH_HEAD:{folder}/{f}"], cwd=root, capture_output=True, check=True).stdout
    items = pick(stems)
    if not items:
        print(f"{day}: no English video")
        return 0
    with tempfile.TemporaryDirectory(prefix="instagram-") as tmp:
        rows = []
        for key, (app, stem) in items.items():
            src, dst = Path(tmp) / f"{key}.mp4", Path(tmp) / f"{key}-ig.mp4"
            src.write_bytes(show(f"{stem}.mp4"))
            meta = di.normalize(json.loads(show(f"{stem}.json")))
            errs, _ = di.check(app, meta, src)
            cover = f"daily/{day}/{key}-poster.jpg"
            if not errs and not public(cover, "image/jpeg"):
                errs = ["poster is not public, run daily_ingest.py first"]
            if errs:
                print(f"{key}: SKIPPED ({', '.join(errs)})")
                continue
            clean_copy(src, dst)
            rows.append({"r2_key": f"daily/{day}/{key}-ig.mp4", "sha256": hashlib.sha256(src.read_bytes()).hexdigest(), "cover_key": cover,
                         "caption": caption_of(app, meta)[:2200], "is_ai": meta.get("ai_realistic") is True, "path": dst})
            print(f"{key}: {rows[-1]['caption']}")
        if not write or not rows:
            print(f"{day}: {len(rows)} ready. Nothing was written." + ("" if write else " Add --write to queue them."))
            return 0
        sql = Path(tmp) / "instagram.sql"
        sql.write_text(TABLE + "\n")
        di.d1("promovote-waitlist", str(sql), di.LANDING_DIR)
        known = di.d1("promovote-waitlist", "SELECT r2_key, sha256 FROM instagram_queue WHERE r2_key IN (" + ",".join(di.q(r["r2_key"]) for r in rows)
                      + ") OR sha256 IN (" + ",".join(di.q(r["sha256"]) for r in rows) + ")", di.LANDING_DIR, json_out=True)[0]["results"]
        seen = {k["r2_key"] for k in known} | {k["sha256"] for k in known}
        rows = [r for r in rows if r["r2_key"] not in seen and r["sha256"] not in seen]
        if not rows:
            print("all known, nothing to do")
            return 0
        token = secrets.token_urlsafe(36)
        try:
            di.set_token(token)
            for r in rows:
                di.upload(token, r["r2_key"], r["path"])
        finally:
            di.set_token(secrets.token_urlsafe(36))  # the token used above stops working
        rows = [r for r in rows if public(r["r2_key"], "video/mp4") or print(f"{r['r2_key']}: not public, not queued")]
        if not rows:
            return 1
        sql.write_text(insert_sql(rows))
        di.d1("promovote-waitlist", str(sql), di.LANDING_DIR)
        print(f"{len(rows)} queued for Instagram")
    return 0


if __name__ == "__main__":
    sys.exit(main())
