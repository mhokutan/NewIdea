#!/usr/bin/env python3
"""One folder with the 7 videos of a week, for planning by hand in Meta Planner and TikTok Studio (2026-12-24).

Reads origin/videos/daily (nothing is uploaded, posted or written to a database). One video a day that exists in English
and Turkish and passes the checks of daily_ingest.py. A day without its own video gets the newest unused one of the two
weeks before the week, marked "yedek" in LISTE.md: look there whether it was already posted.
Videos that carry the PromoVote name wait for now (owner 2026-12-24).

Needs git, ffmpeg and ffprobe. Usage: python3 scripts/haftalik_set.py [any day of the week, YYYY-MM-DD] [--out folder]
Default: the next Monday to Sunday, into ./haftalik/<monday>/
"""
import argparse, json, re, subprocess, sys
from datetime import date, timedelta
from pathlib import Path

import daily_ingest as di

HOLD = re.compile("promovote", re.I)
DAYS = ["pazartesi", "sali", "carsamba", "persembe", "cuma", "cumartesi", "pazar"]
OUT = "videos/daily/out"
MAX_DOVELET = 2


def git(*a):
    return subprocess.run(["git", *a], cwd=di.ROOT, capture_output=True, check=True).stdout


def caption(meta):
    # "social" in the video's json is a short natural text written for social media; without it the usual text is used.
    if str(meta.get("social") or "").strip():
        return f"{meta['social'].strip()}\n\n{' '.join('#' + t for t in meta['hashtags'])}".strip()
    title, desc = meta["title"].strip().rstrip(".!?…"), meta["description"].strip()
    text = desc if desc.lower().startswith(title.lower()) else f"{title}. {desc}"
    return f"{text}\n\n{' '.join('#' + t for t in meta['hashtags'])}".strip()


def group(names):
    """{day: [video ids with mp4 and json in en and tr]}"""
    files, days = set(names), {}
    for n in sorted(files):
        m = re.fullmatch(rf"{OUT}/(\d{{4}}-\d\d-\d\d)/([a-z0-9-]+)\.en\.mp4", n)
        if m and all(f"{OUT}/{m[1]}/{m[2]}.{x}" in files for x in ("en.json", "tr.mp4", "tr.json")):
            days.setdefault(m[1], []).append(m[2])
    return days


def plan(days, monday, usable):
    """[(day, folder day, video id, is a spare)], one per day; the video id is used once a week."""
    week = [(monday + timedelta(i)).isoformat() for i in range(7)]
    used, first = [], {}
    # At most MAX_DOVELET Dovelet videos a week (CEO 2026-12-24).
    room = lambda v: v not in used and not (v.startswith("dovelet") and sum(u.startswith("dovelet") for u in used) >= MAX_DOVELET)
    old = [(d, v) for d in sorted(days, reverse=True) if (monday - timedelta(14)).isoformat() <= d < week[0] for v in days[d]]
    for d in week:
        first[d] = next((v for v in days.get(d, []) if room(v) and usable(d, v)), None)
        if first[d]:
            used.append(first[d])
    rows = []
    for d in week:
        pick, src = first[d], d
        if not pick:
            src, pick = next(((o, v) for o, v in old if room(v) and usable(o, v)), (None, None))
            if pick:
                used.append(pick)
        rows.append((d, src, pick, src != d))
    return rows


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("day", nargs="?")
    ap.add_argument("--out")
    a = ap.parse_args()
    day = date.fromisoformat(a.day) if a.day else date.today() + timedelta(7 - date.today().weekday())
    monday = day - timedelta(day.weekday())
    git("fetch", "-q", "origin", "videos/daily")
    ref = git("rev-parse", "FETCH_HEAD").decode().strip()
    days = group(git("ls-tree", "-r", "--name-only", ref, OUT + "/").decode().split("\n"))
    root = Path(a.out or "haftalik") / monday.isoformat()
    if root.exists() and any(root.iterdir()):
        sys.exit(f"{root} zaten dolu, silip yeniden dene")
    tmp = root / ".tmp"
    tmp.mkdir(parents=True)
    metas = {}

    def usable(d, v):
        app = di.ALIASES.get(v.split("-")[0], v.split("-")[0])
        if app not in di.APPS:
            return False
        for lang in ("en", "tr"):
            meta = di.normalize(json.loads(git("show", f"{ref}:{OUT}/{d}/{v}.{lang}.json").decode("utf-8")))
            f = tmp / f"{d}-{v}.{lang}.mp4"
            f.write_bytes(git("show", f"{ref}:{OUT}/{d}/{v}.{lang}.mp4"))
            errs, _ = di.check(app, meta, f)
            if HOLD.search(v + caption(meta)):
                errs.append("PromoVote adı")
            if errs:
                print(f"{d} {v}.{lang}: alınmadı ({', '.join(errs)})")
                return False
            metas[v, lang] = meta, f
        return True

    lines = [f"# {monday} haftası", "", "| Gün | Video | Not |", "|---|---|---|"]
    try:
        for i, (d, src, v, spare) in enumerate(plan(days, monday, usable)):
            if not v:
                lines.append(f"| {d} {DAYS[i]} | yok | video bulunamadı |")
                continue
            folder = root / f"{i + 1}-{DAYS[i]}-{v}"
            folder.mkdir()
            for lang in ("en", "tr"):
                meta, f = metas[v, lang]
                f.replace(folder / f"video-{lang}.mp4")
                (folder / f"aciklama-{lang}.txt").write_text(caption(meta) + "\n", encoding="utf-8")
                di.sh(["ffmpeg", "-v", "error", "-y", "-ss", "1.7", "-i", str(folder / f"video-{lang}.mp4"), "-frames:v", "1", "-q:v", "2", str(folder / f"kapak-{lang}.jpg")])
            lines.append(f"| {d} {DAYS[i]} | {v} | {', '.join(filter(None, [f'yedek, {src} videosu' if spare else '', '' if all(metas[v, x][0].get('social') for x in ('en', 'tr')) else 'açıklama elden geçmeli']))} |")
    finally:
        for f in tmp.iterdir():
            f.unlink()
        tmp.rmdir()
    (root / "LISTE.md").write_text("\n".join(lines) + "\n", encoding="utf-8")
    print("\n".join(lines), f"\n{root.resolve()}")


if __name__ == "__main__":
    main()
