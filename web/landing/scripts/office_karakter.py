#!/usr/bin/env python3
"""Make office personas from the KARAKTER lines (founder request 2026-12-08).

Each session wrote its own character into office_messages as
"KARAKTER: ad=...; beden=...; yaş=...; tip=...; saç=...; kıyafet=...; aksesuar=...; konuşma tarzı=...;
uzmanlık=...; sever=...; sevmez=...; masasında=...; kısa hikaye=...".
The rows are kept in web/landing/content/office-karakter.json (newest line per id wins). This script merges them into
web/landing/public/office/personas.json and adds a "look" block that the 3D office uses for the model: body (f/m),
hair color, clothes colors (columns of the shared CC0 color atlas) and accessories. Ids without a KARAKTER line keep
their old persona (or get one from the role in the browser). No network, no secrets.
"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "content" / "office-karakter.json"
OUT = ROOT / "public" / "office" / "personas.json"

KEYS = {
    "ad": "name", "beden": "body", "yaş": "age", "tip": "type", "saç": "hair", "kıyafet": "clothes",
    "aksesuar": "acc", "konuşma tarzı": "style", "uzmanlık": "expertise", "sever": "likes", "sevmez": "dislikes",
    "masasında": "desk", "kısa hikaye": "bio",
}

# Atlas columns: 0..7 colored band (peach, green, amber, orange, red, blue, light blue, purple),
# 8..12 neutral band (dark, slate, dark navy gray, light gray, white).
COLORS = [
    ("açık mavi", 6), ("açık gri", 11), ("lacivert", 5), ("bordo", 4), ("kiraz", 4), ("kırmızı", 4), ("hardal", 2),
    ("sarı", 2), ("turuncu", 3), ("yeşil", 1), ("haki", 1), ("mor", 7), ("pembe", 4), ("mavi", 6), ("bej", 0),
    ("krem", 0), ("kum", 0), ("ekru", 0), ("beyaz", 12), ("siyah", 8), ("gri", 9), ("kot", 10),
]
HAIR = [("kızıl", "ginger"), ("bakır", "ginger"), ("kır", "gray"), ("gri", "gray"), ("sarı", "blonde"),
        ("kumral", "brown"), ("kestane", "brown"), ("kahve", "brown"), ("koyu", "keep"), ("siyah", "keep")]


def parse(text):
    body = re.sub(r"^KARAKTER:\s*", "", text.strip())
    out = {}
    for part in re.split(r";\s*(?=[a-zçğıöşü ]+=)", body):
        if "=" not in part:
            continue
        k, v = part.split("=", 1)
        k = k.strip().lower()
        if k in KEYS:
            out[KEYS[k]] = v.strip().rstrip(";").strip()
    return out


def first_hit(text, table):
    t = text.lower()
    best = None
    for word, val in table:
        i = t.find(word)
        if i >= 0 and (best is None or i < best[0]):
            best = (i, val)
    return best[1] if best else None


def colors_in(text):
    """Colors of the clothes in the order they are named: the first is the main color, the next the second one."""
    found = []
    for item in re.split(r",", text.lower()):
        c = first_hit(item, COLORS)
        if c is not None and c not in found:
            found.append(c)
    return found


def hair_shape(text):
    """The silhouette mark from the hair line (Design Studio sketches 2026-12-09): top bun, side bun, low bun at the
    neck, bob, moustache or short."""
    t = text.lower()
    if "bıyık" in t:
        return "moustache"
    if "ense" in t or "düşük topuz" in t:
        return "lowbun"
    if "topuz" in t:
        return "sidebun"
    if "toplu" in t or "toplan" in t:
        return "topbun"
    if "omuz" in t:
        return "bob"
    return "short"


def look_of(k):
    clothes = colors_in(k.get("clothes", ""))
    acc = (k.get("acc", "") + " " + k.get("type", "")).lower()
    lk = {"hair": first_hit(k.get("hair", ""), HAIR) or "keep", "hairShape": hair_shape(k.get("hair", ""))}
    if clothes:
        lk["shirt"] = clothes[0]
    if len(clothes) > 1:
        lk["second"] = clothes[1]
    lk["glasses"] = "gözlü" in acc  # gözlük, gözlüğü
    lk["headphones"] = "kulaklık" in acc
    lk["hat"] = bool(re.search(r"şapka(?! izi)|\bkep\b|bere", acc))
    if "tablet" in acc:
        lk["phones"] = "tablet"
    elif "telefon" in k.get("acc", "").lower():
        lk["phones"] = "phone"
    return lk


def short(s, n):
    s = re.sub(r"\s+", " ", s or "").strip()
    return s if len(s) <= n else s[: n - 1].rstrip() + "…"


def main():
    rows = json.loads(SRC.read_text("utf-8"))["rows"]
    latest = {}
    for r in sorted(rows, key=lambda r: r["created_at"]):
        if r["text"].startswith("KARAKTER:"):
            latest[r["from_id"]] = r
    data = json.loads(OUT.read_text("utf-8"))
    ps = data["personas"]
    done = []
    for pid, r in latest.items():
        k = parse(r["text"])
        if not k.get("name"):
            continue
        old = ps.get(pid, {})
        body = "m" if k.get("body", "").lower().startswith(("m", "e")) else "f"
        ps[pid] = {
            "name": short(re.sub(r"\s*\(.*?\)", "", k["name"]), 24),
            "body": body,
            "kind": old.get("kind", "dev"),
            "age": int(k["age"]) if k.get("age", "").isdigit() else None,
            "style": short(k.get("style", ""), 120),
            "bio": short(k.get("bio", ""), 320),
            "expertise": short(k.get("expertise", ""), 160),
            "likes": short(k.get("likes", ""), 120),
            "dislikes": short(k.get("dislikes", ""), 120),
            "desk": short(k.get("desk", ""), 160),
            "look": look_of(k),
            "karakter": r["created_at"][:10],
        }
        done.append(pid)
    data["_note"] = (data.get("_note", "").split(" KARAKTER:")[0]
                     + " KARAKTER: " + str(len(done)) + " kişi kendi karakterini seçti (office_messages, 2026-12-09);"
                     " üretim: python3 web/landing/scripts/office_karakter.py")
    OUT.write_text(json.dumps(data, ensure_ascii=False, indent=1) + "\n", "utf-8")
    print("karakter:", ", ".join(sorted(done)))
    ids = sys.argv[1:]
    if ids:
        print("no karakter line:", ", ".join(i for i in ids if i not in latest))


if __name__ == "__main__":
    main()
