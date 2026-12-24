#!/usr/bin/env python3
"""Adds the "social" field (CEO 2026-12-24) to the video json files from 31 Dec on. No links, max 3 tags, under 280 characters."""
import json, glob, pathlib
T = {
 "poleris-board2027": ("#Poleris #VisionBoard #2027", {
  "en":"New year is close. What would you put in your six frames for 2027?",
  "tr":"Yılbaşı yaklaşıyor. 2027 için altı karene ne koyardın?",
  "es":"Se acerca el año nuevo. ¿Qué pondrías en tus seis marcos para 2027?",
  "fr":"La nouvelle année approche. Tu mettrais quoi dans tes six cadres pour 2027 ?",
  "pt":"O ano novo está chegando. O que você colocaria nas suas seis molduras para 2027?"}),
 "hauling-startsmall": ("#HaulingEmpire #TruckTycoon", {
  "en":"First day of the year, one truck and one short road. That is how it starts.",
  "tr":"Yılın ilk günü, tek kamyon, kısa bir yol. Her şey böyle başlıyor.",
  "es":"Primer día del año, un camión y un camino corto. Así empieza todo."}),
 "dovelet-photos": ("#Dovelet #LongDistance", {
  "en":"You share a photo, and it shows up on both of your home screens.",
  "tr":"Bir fotoğraf paylaşıyorsun, ikinizin ana ekranında da görünüyor.",
  "es":"Compartes una foto y aparece en las pantallas de inicio de los dos."}),
 "promovote-duel": ("#IndieGames", {
  "en":"Two short videos, one pick. Which one do you think takes off first?",
  "tr":"İki kısa video, tek seçim. Sence önce hangisi patlar?",
  "es":"Dos videos cortos y una elección. ¿Cuál crees que despega primero?"}),
}
for f in glob.glob(str(pathlib.Path(__file__).parent / "out" / "202[67]-*" / "*.json")):
    j = json.load(open(f))
    if j.get("date", "") >= "2026-12-31" and j.get("video_id") in T:
        tags, texts = T[j["video_id"]]
        s = texts[j["lang"]] + " " + tags
        assert len(s) < 280 and "http" not in s and "—" not in s and "–" not in s
        j["social"] = s
        json.dump(j, open(f, "w"), indent=2, ensure_ascii=False)
        print(j["date"], j["video_id"], j["lang"], len(s))
