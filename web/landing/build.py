#!/usr/bin/env python3
"""Builds the home page (public/index.html), the full screen feed (public/izle.html), creator profiles (public/creators/*.html)
and translations (public/i18n.js) from content/promos.json and content/ui.json.

Run: python3 web/landing/build.py   (then deploy with npx wrangler deploy)
"""
import html
import json
from pathlib import Path

ROOT = Path(__file__).parent
PUB = ROOT / "public"
data = json.loads((ROOT / "content/promos.json").read_text())
ui = json.loads((ROOT / "content/ui.json").read_text())
EN = ui["en"]
creators = data["creators"]
promos = data["promos"]
e = html.escape

# Logo mark B (founder pick 2026-12-08): white ring, navy circle, yellow and white chevrons.
LOGO = """<span class="logo-mark" aria-hidden="true"><svg viewBox="0 0 1024 1024"><circle cx="512" cy="512" r="440" fill="#fff"/><circle cx="512" cy="512" r="400" fill="#0B1B3A"/><path d="M282 525 512 295l230 230" fill="none" stroke="#FFD60A" stroke-width="104"/><path d="M282 715 512 485l230 230" fill="none" stroke="#fff" stroke-width="104"/></svg></span>"""

LANG_SELECT = """<label class="lang-pick"><span class="visually-hidden" data-i18n="lang_label">Language</span>
        <select class="lang-select" aria-label="Language">
          <option value="en">EN</option><option value="es">ES</option><option value="tr">TR</option>
        </select></label>"""


def t(key):
    return e(EN[key])


def head(title, desc, canonical, og_image, extra_css="", og_type="website"):
    return f"""<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <meta name="apple-itunes-app" content="app-id=6819894584">
  <title>{e(title)}</title>
  <meta name="description" content="{e(desc)}">
  <link rel="canonical" href="{canonical}">
  <meta name="theme-color" content="#0B1B3A">
  <meta property="og:type" content="{og_type}">
  <meta property="og:url" content="{canonical}">
  <meta property="og:title" content="{e(title)}">
  <meta property="og:description" content="{e(desc)}">
  <meta property="og:image" content="{og_image}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:image" content="{og_image}">
  <link rel="icon" href="/favicon.svg" type="image/svg+xml">
  <link rel="preload" href="/fonts/geist-latin.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="stylesheet" href="/styles.css">
  <link rel="stylesheet" href="/feed.css">{extra_css}
  <script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit" async defer></script>
  <script src="/i18n.js" defer></script>
  <script src="/feed.js" defer></script>
</head>"""


SHEET = f"""  <div class="sheet-backdrop" hidden></div>
  <div class="sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-title" hidden>
    <button type="button" class="sheet-close" aria-label="Close"><svg><use href="/icons.svg#i-x"/></svg></button>
    <div class="sheet-body">
      <h2 id="sheet-title" class="sheet-title">{t('s_join_t')}</h2>
      <p class="sheet-text">{t('s_join_p')}</p>
      <form class="sheet-form" novalidate>
        <label class="field">
          <span data-i18n="f_email">{t('f_email')}</span>
          <input type="email" name="email" required autocomplete="email" placeholder="{t('f_placeholder')}" data-i18n-placeholder="f_placeholder">
        </label>
        <div class="sheet-turnstile"></div>
        <button type="submit" class="btn btn-wide" data-i18n="f_submit">{t('f_submit')}</button>
        <p class="form-msg" role="status" aria-live="polite"></p>
        <p class="fine"><span data-i18n="f_fine">{t('f_fine')}</span> <a href="/privacy" data-i18n="f_privacy">{t('f_privacy')}</a></p>
      </form>
      <div class="sheet-done" hidden>
        <p class="done-title"><svg><use href="/icons.svg#i-check-circle"/></svg><span data-i18n="d_title">{t('d_title')}</span></p>
        <div class="perk-reveal" hidden>
          <p class="sheet-text" data-i18n="p_text">{t('p_text')}</p>
          <div class="code-row">
            <code class="perk-code"></code>
            <button type="button" class="btn btn-small btn-ghost" data-copy data-i18n="p_copy">{t('p_copy')}</button>
          </div>
          <a class="btn btn-wide perk-link" target="_blank" rel="sponsored noopener" data-i18n="p_shop">{t('p_shop')}</a>
          <p class="fine" data-i18n="p_fine">{t('p_fine')}</p>
        </div>
        <p class="sheet-text done-default" data-i18n="d_default">{t('d_default')}</p>
      </div>
    </div>
  </div>"""


def avatar(c, cls="who-avatar", size=40):
    a = c["avatar"]
    if "img" in a:
        return f'<img src="{a["img"]}" width="{size}" height="{size}" alt="" class="{cls}">'
    mono = "who-mono" if cls == "who-avatar" else f"{cls}-mono"
    return f'<span class="{cls} {mono}" aria-hidden="true">{e(a["mono"])}</span>'


def hashtags(p, cls="reel-hashtags"):
    if not p.get("tags"):
        return ""
    links = " ".join(f'<a href="/explore?tag={e(tag)}">#{e(tag)}</a>' for tag in p["tags"])
    return f'<p class="{cls}">{links}</p>'


def reel(p, first):
    cid = p["creator"]
    c = creators[cid]
    v = p["video"]
    tags = []
    if c.get("status") == "soon":
        tags.append(f'<span class="tag-soon" data-i18n="tag_soon">{t("tag_soon")}</span>')
    elif c.get("status") == "ios_soon":
        tags.append(f'<span class="tag-soon" data-i18n="tag_ios_soon">{t("tag_ios_soon")}</span>')
    if c.get("perk"):
        tags.append(f'<button type="button" class="tag-perk" data-sheet="perk"><svg><use href="/icons.svg#i-gift"/></svg><span data-i18n="perk_tag">{t("perk_tag")}</span></button>')
    tags.append(f'<span class="tag-lang" data-lang-chip hidden>{e(ui[p["lang"]]["lang_name"])}</span>')
    if c.get("cta", {}).get("android") == "soon":
        tags.append(f'<span class="tag-soon" data-i18n="tag_android_soon">{t("tag_android_soon")}</span>')
    if p.get("link"):
        key = {"shop": "cta_shop", "appstore": "cta_appstore"}.get(p.get("linkKind"), "cta_etsy")
        cta = f'<a class="btn btn-small btn-ghost" href="{e(p["link"])}" target="_blank" rel="sponsored noopener"><span data-i18n="{key}">{t(key)}</span> <svg class="ext"><use href="/icons.svg#i-arrow-up-right"/></svg></a>'
        android = c.get("cta", {}).get("android")
        if p.get("linkKind") == "appstore" and android and android.startswith("https://"):
            cta += f'<a class="btn btn-small btn-ghost" href="{e(android)}" target="_blank" rel="sponsored noopener"><span data-i18n="cta_googleplay">{t("cta_googleplay")}</span> <svg class="ext"><use href="/icons.svg#i-arrow-up-right"/></svg></a>'
    elif c.get("cta", {}).get("type") == "notify":
        cta = f'<button type="button" class="btn btn-small" data-sheet="notify" data-i18n="cta_notify">{t("cta_notify")}</button>'
        android = c.get("cta", {}).get("android")
        if android and android.startswith("https://"):
            cta = f'<a class="btn btn-small" href="{e(android)}" target="_blank" rel="sponsored noopener"><span data-i18n="cta_googleplay">{t("cta_googleplay")}</span> <svg class="ext"><use href="/icons.svg#i-arrow-up-right"/></svg></a>' + cta.replace('class="btn btn-small"', 'class="btn btn-small btn-ghost"')
    else:
        cta = ""
    disc = "disc_" + c["disclosure"]
    return f"""    <article class="reel" data-reel data-id="{p['id']}" data-creator="{cid}" data-lang="{p['lang']}" aria-label="{e(p['title']['en'])}">
      <div class="reel-bg" style="background-image:url(/media/{v}-poster.jpg)" aria-hidden="true"></div>
      <div class="stage">
        <video class="reel-video" poster="/media/{v}-poster.jpg" muted loop playsinline preload="{'metadata' if first else 'none'}" aria-label="{e(p['title']['en'])}">
          <source src="/media/{v}.mp4" type="video/mp4">
          <source src="/media/{v}.webm" type="video/webm">
        </video>
        <div class="paused-badge" aria-hidden="true"><svg><use href="/icons.svg#i-play"/></svg></div>
        <div class="reel-info">
          <a class="who" href="/@{cid}" aria-label="{e(c['name'])}">
            {avatar(c)}
            <span>
              <span class="who-name">{e(c['name'])}</span>
              <span class="who-kind" data-ct="kind">{e(c['kind']['en'])}</span>
            </span>
          </a>
          <h2 class="reel-title" data-t="title">{e(p['title']['en'])}</h2>
          <p class="reel-desc" data-t="desc">{e(p['desc']['en'])}</p>
          {hashtags(p)}
          <div class="reel-tags">{''.join(tags)}</div>
          <div class="reel-cta">{cta}</div>
          <p class="reel-disclosure" data-i18n="{disc}">{t(disc)}</p>
        </div>
        <div class="progress" aria-hidden="true"><i></i></div>
      </div>
      <div class="rail">
        <button type="button" class="rail-btn rail-up" data-sheet="vote"><svg><use href="/icons.svg#i-fire"/></svg><span data-i18n="rail_up">{t('rail_up')}</span></button>
        <button type="button" class="rail-btn" data-sheet="vote"><svg><use href="/icons.svg#i-thumbs-down"/></svg><span data-i18n="rail_down">{t('rail_down')}</span></button>
        <button type="button" class="rail-btn" data-sheet="save"><svg><use href="/icons.svg#i-bookmark-simple"/></svg><span data-i18n="rail_save">{t('rail_save')}</span></button>
        <button type="button" class="rail-btn" data-share><svg><use href="/icons.svg#i-share-fat"/></svg><span data-i18n="rail_share">{t('rail_share')}</span></button>
      </div>
    </article>"""


NAV = {
    "feed": '<a href="/" class="topnav-link" data-i18n="nav_feed">{}</a>',
    "explore": '<a href="/explore" class="topnav-link" data-i18n="nav_explore">{}</a>',
    "duel": '<a href="/duel" class="topnav-link" data-i18n="nav_duel">{}</a>',
    "how": '<a href="/about" class="topnav-link topnav-how" data-i18n="nav_how">{}</a>',
}


def topbar(gid, nav_feed=False, links=None):
    if links is None:
        links = ["feed", "explore"] if nav_feed else ["explore", "duel", "how"]
    left = "\n      ".join(NAV[k].format(t("nav_" + k)) for k in links)
    cls = "topbar topbar-solid" if nav_feed else "topbar"
    return f"""  <header class="{cls}">
    <a href="/" class="logo" aria-label="PromoVote home">
      {LOGO.format(gid=gid)}
      <span>PromoVote</span>
    </a>
    <nav class="topnav" aria-label="Main">
      {left}
      {LANG_SELECT}
      <a class="btn btn-small" data-store-link href="https://apps.apple.com/app/id6819894584" data-i18n="nav_get_app">{t('nav_get_app')}</a>
    </nav>
  </header>
  <script src="/store-link.js" defer></script>"""


ARROW_UR = '<svg class="hm-ext" width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M3 9l6-6M4 3h5v5"/></svg>'
HOME_LANGS = ["tr", "en", "de", "fr", "es", "pt"]


def build_home():
    """Home page (design hand-off 2026-12-14, TASARIM.md "ana"; owner approved 2026-12-14): headline, the 7 day
    promise, the first promo of today's real drop (GET /v1/drop on the API) with the two call buttons, then the three
    steps. The site does not save calls: a call button explains that and opens the store for the device. Shared links
    (/?v=<slug>) open that promo first. The chain race links stay hidden until the Worker shows them (CHAINS_ON)."""
    items = [{"id": p["id"], "v": p["video"], "c": p["creator"], "n": creators[p["creator"]]["name"], "lang": p["lang"]} for p in promos]
    data = json.dumps({"promos": items, "creators": sorted(creators)}, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
    page_head = head(EN["meta_title"], EN["meta_desc"], "https://promovote.com/", "https://promovote.com/og.png")
    page_head = page_head.replace('  <link rel="preload" href="/fonts/geist-latin.woff2" as="font" type="font/woff2" crossorigin>\n', "")
    page_head = page_head.replace('<link rel="stylesheet" href="/feed.css">', '<link rel="stylesheet" href="/home.css">')
    page_head = page_head.replace('  <script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit" async defer></script>\n', "")
    page_head = page_head.replace('  <script src="/feed.js" defer></script>', '  <script src="/feed.js" defer></script>\n  <script src="/home.js" defer></script>')
    langs = "".join(f'<a href="/?lang={l}" lang="{"pt-BR" if l == "pt" else l}" hreflang="{l}" data-lang-link="{l}">{l.upper()}</a>' for l in HOME_LANGS)
    foot_links = [("/izle", "h_all"), ("/explore", "h_explore"), ("/duel", "h_duel"), ("/about", "h_about"), ("/developers", "h_developers")]
    legal = [("/privacy", "h_privacy"), ("/terms", "h_terms"), ("/cookies", "h_cookies"), ("/guidelines", "h_guidelines"), ("/copyright", "h_copyright"), ("/accessibility", "h_accessibility"), ("/support", "h_support")]
    link = lambda href, key: f'<a href="{href}" data-i18n="{key}">{t(key)}</a>'
    page = f"""{page_head}
<body class="hm" data-home>
  <a class="skip-link" href="#drop" data-i18n="skip">{t('skip')}</a>
  <header class="hm-top">
    <a href="/" class="hm-logo" aria-label="PromoVote home">{LOGO}<span>PromoVote</span></a>
    <nav class="hm-nav" aria-label="Main">
      <a href="/" aria-current="page" data-i18n="h_drop">{t('h_drop')}</a>
      {link('/izle', 'h_all')}
      {link('/explore', 'h_explore')}
      {link('/duel', 'h_duel')}
      <a href="/zincir" data-chain-link hidden data-i18n="h_chain">{t('h_chain')}</a>
    </nav>
  </header>
  <main>
    <section class="hm-hero" id="drop" tabindex="-1">
      <div class="hm-copy">
        <p class="hm-eye" data-i18n="h_drop">{t('h_drop')}</p>
        <h1 class="hm-h1" id="hm-h1"><span data-i18n="h_t1">{t('h_t1')}</span><span class="y" data-i18n="h_t2">{t('h_t2')}</span></h1>
        <p class="hm-p" data-i18n="h_p">{t('h_p')}</p>
        <button type="button" class="hm-btn" id="hm-cta"><span data-i18n="h_cta">{t('h_cta')}</span> <svg width="18" height="14" viewBox="0 0 18 14" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="M1 7h15M10 1l6 6-6 6"/></svg></button>
      </div>
      <div class="hm-card" id="hm-card" aria-live="polite">
        <div class="hm-stage" id="hm-stage">
          <p class="hm-state" id="hm-state" data-i18n="h_loading">{t('h_loading')}</p>
        </div>
        <div class="hm-info" id="hm-info"></div>
        <div class="hm-calls" role="group" aria-labelledby="hm-title">
          <button type="button" class="hm-call" data-call="not_for_me" disabled><span data-i18n="h_down">{t('h_down')}</span></button>
          <button type="button" class="hm-call hm-call-up" data-call="will_blow_up" disabled><span data-i18n="h_up">{t('h_up')}</span> <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 13l7-7 7 7M5 20l7-7 7 7" fill="none" stroke="currentColor" stroke-width="3"/></svg></button>
        </div>
        <div class="hm-app" id="hm-app" hidden>
          <p class="hm-app-t" data-i18n="h_app_t">{t('h_app_t')}</p>
          <p class="hm-app-p" data-i18n="h_app_p">{t('h_app_p')}</p>
          <div class="hm-stores">
            <a class="hm-store" id="hm-ios" href="https://apps.apple.com/app/id6819894584" data-i18n="h_ios">{t('h_ios')}</a>
            <a class="hm-store" id="hm-android" href="https://play.google.com/store/apps/details?id=com.miapera.promovote" data-i18n="h_android">{t('h_android')}</a>
          </div>
          <button type="button" class="hm-app-x" id="hm-app-x" data-i18n="h_close">{t('h_close')}</button>
        </div>
        <a class="hm-all" id="hm-all" href="/izle"><span data-i18n="h_all">{t('h_all')}</span> <svg width="16" height="12" viewBox="0 0 18 14" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="M1 7h15M10 1l6 6-6 6"/></svg></a>
      </div>
    </section>
    <section class="hm-how" aria-labelledby="hm-how-t">
      <h2 id="hm-how-t" data-i18n="h_how">{t('h_how')}</h2>
      <ol class="hm-steps">
        <li><b><i>01</i><span data-i18n="h_s1">{t('h_s1')}</span></b><p data-i18n="h_s1p">{t('h_s1p')}</p></li>
        <li><b><i>02</i><span data-i18n="h_s2">{t('h_s2')}</span></b><p data-i18n="h_s2p">{t('h_s2p')}</p></li>
        <li><b><i>03</i><span data-i18n="h_s3">{t('h_s3')}</span></b><p data-i18n="h_s3p">{t('h_s3p')}</p></li>
      </ol>
    </section>
  </main>
  <footer class="hm-foot">
    <nav class="hm-foot-main" aria-label="More from PromoVote" data-i18n-aria="h_more">
      <a href="/zincir" data-chain-link hidden><span data-i18n="h_chain">{t('h_chain')}</span> {ARROW_UR}</a>
      {' '.join(link(h_, k) for h_, k in foot_links)}
    </nav>
    <nav class="hm-langs" aria-label="Language" data-i18n-aria="h_lang">{langs}</nav>
    <nav class="hm-legal" aria-label="Legal">{' '.join(link(h_, k) for h_, k in legal)}</nav>
  </footer>
  <script type="application/json" id="hm-data">{data}</script>
</body>
</html>
"""
    (PUB / "index.html").write_text(page)


def build_watch():
    """The full screen feed at /izle (the old home page, kept as its own page 2026-12-14): every promo, fair rotation
    and endless watching in public/feed.js, the call rail and the members sheet as before."""
    reels = "\n\n".join(reel(p, i == 0) for i, p in enumerate(promos))
    page = f"""{head(EN['meta_title'], EN['meta_desc'], 'https://promovote.com/izle', 'https://promovote.com/og.png')}
<body class="feed-page">
  <a class="skip-link" href="#feed" data-i18n="skip_feed">{t('skip_feed')}</a>

{topbar('lgf')}

  <main id="feed" class="feed" tabindex="-1" aria-label="Promo feed">

{reels}
  </main>

{SHEET}
</body>
</html>
"""
    (PUB / "izle.html").write_text(page)


def build_profile(cid, c):
    mine = [p for p in promos if p["creator"] == cid]
    tiles = "\n".join(
        f"""        <a class="ptile" href="/?v={p['id']}" data-id="{p['id']}">
          <img src="/media/{p['video']}-poster.jpg" alt="" loading="lazy" width="360" height="640">
          <span class="ptile-dur">0:{p['dur']:02d}</span>
          <span class="ptile-title" data-t="title">{e(p['title']['en'])}</span>
        </a>"""
        for p in mine
    )
    if c.get("perk"):
        box = f"""      <div class="pperk">
        <div>
          <p class="pperk-title"><svg aria-hidden="true"><use href="/icons.svg#i-gift"/></svg><span data-i18n="perk_tag">{t('perk_tag')}</span></p>
          <p class="pperk-sub" data-i18n="pr_perk_p">{t('pr_perk_p')}</p>
        </div>
        <button type="button" class="btn btn-small" data-sheet="perk" data-i18n="pr_perk_b">{t('pr_perk_b')}</button>
      </div>"""
    elif c.get("cta", {}).get("type") == "notify":
        box = f"""      <div class="pperk">
        <div>
          <p class="pperk-title" data-i18n="pr_notify_t">{t('pr_notify_t')}</p>
          <p class="pperk-sub" data-i18n="pr_notify_p">{t('pr_notify_p')}</p>
        </div>
        <button type="button" class="btn btn-small" data-sheet="notify" data-i18n="pr_notify_b">{t('pr_notify_b')}</button>
      </div>"""
    else:
        box = ""
    if c.get("link"):
        links = f'<a class="plink" href="{e(c["link"]["url"])}" target="_blank" rel="sponsored noopener">{e(c["link"]["label"])} <svg aria-hidden="true"><use href="/icons.svg#i-arrow-up-right"/></svg></a>'
        android = c.get("cta", {}).get("android")
        if android == "soon":
            links += f'<span class="plink plink-soon" data-i18n="tag_android_soon">{t("tag_android_soon")}</span>'
        elif android and android.startswith("https://"):
            links += f'<a class="plink" href="{e(android)}" target="_blank" rel="sponsored noopener">Google Play <svg aria-hidden="true"><use href="/icons.svg#i-arrow-up-right"/></svg></a>'
    elif c.get("cta", {}).get("android", "").startswith("https://"):
        links = f'<a class="plink" href="{e(c["cta"]["android"])}" target="_blank" rel="sponsored noopener">Google Play <svg aria-hidden="true"><use href="/icons.svg#i-arrow-up-right"/></svg></a>'
        if c.get("status") == "ios_soon":
            links += f'<span class="plink plink-soon" data-i18n="tag_ios_soon">{t("tag_ios_soon")}</span>'
    elif c.get("status") == "soon":
        links = f'<span class="plink plink-soon" data-i18n="tag_soon">{t("tag_soon")}</span>'
    else:
        links = ""
    disc = "pr_" + c["disclosure"]
    title = f"{c['name']} (@{cid}) | PromoVote"
    desc = c["bio"]["en"]
    page = f"""{head(title, desc, f'https://promovote.com/@{cid}', f'https://promovote.com/media/{c["banner"]}', chr(10) + '  <link rel="stylesheet" href="/profile.css">', 'profile')}
<body class="profile-page" data-creator-page="{cid}">
  <a class="skip-link" href="#main" data-i18n="skip">{t('skip')}</a>
{topbar('lgp', nav_feed=True)}

  <main id="main" class="cprofile">
    <div class="pbanner" style="background-image:url(/media/{c['banner']})" aria-hidden="true"></div>
    <div class="pwrap">
      <section class="phead" aria-labelledby="pname">
        {avatar(c, 'pavatar', 112)}
        <div class="pid">
          <h1 id="pname">{e(c['name'])}</h1>
          <p class="phandle">@{cid}</p>
          <div class="pchips">
            <span class="pchip" data-ct="kind">{e(c['kind']['en'])}</span>
            <span class="pchip pchip-new" data-i18n="pr_new">{t('pr_new')}</span>
          </div>
        </div>
        <div class="pactions">
          <button type="button" class="btn" data-sheet="follow" data-i18n="pr_follow">{t('pr_follow')}</button>
          <button type="button" class="btn btn-ghost picon" data-share aria-label="{t('pr_share')}" data-i18n-aria="pr_share"><svg aria-hidden="true"><use href="/icons.svg#i-share-fat"/></svg></button>
        </div>
      </section>

      <p class="pbio" data-ct="bio">{e(c['bio']['en'])}</p>
      <div class="plinks">{links}</div>
{box}
      <p class="pdisclosure" data-i18n="{disc}">{t(disc)}</p>

      <section class="pgrid-wrap" aria-labelledby="promos-title">
        <h2 id="promos-title" class="ptab" data-i18n="pr_promos">{t('pr_promos')}</h2>
        <div class="pgrid">
{tiles}
        </div>
      </section>
    </div>
  </main>

{SHEET}
</body>
</html>
"""
    (PUB / "creators").mkdir(exist_ok=True)
    (PUB / "creators" / f"{cid}.html").write_text(page)


CATS = ["games", "apps", "shops"]


def interleave(items, key):
    """Round robin by key, so one creator does not fill the top of a grid."""
    groups = {}
    for it in items:
        groups.setdefault(key(it), []).append(it)
    out, lists = [], list(groups.values())
    while any(lists):
        for g in lists:
            if g:
                out.append(g.pop(0))
    return out


def build_explore():
    ordered = interleave(promos, lambda p: p["creator"])
    counts = {}
    for p in promos:
        for tag in p.get("tags", []):
            counts[tag] = counts.get(tag, 0) + 1
    top_tags = sorted(counts, key=lambda k: (-counts[k], k))[:18]
    cat_btns = "\n".join(
        f'          <button type="button" class="xchip" data-cat="{c}" aria-pressed="{"true" if c == "all" else "false"}" data-i18n="cat_{c}">{t("cat_" + c)}</button>'
        for c in ["all", *CATS]
    )
    tag_links = "\n".join(
        f'          <a class="xtag" href="/explore?tag={e(tag)}" data-tag="{e(tag)}">#{e(tag)}</a>' for tag in top_tags
    )
    cards = "\n".join(
        f"""          <a class="xcreator" href="/@{cid}" data-creator="{cid}" data-cat="{c['category']}">
            {avatar(c, 'xcreator-avatar', 56)}
            <span class="xcreator-name">{e(c['name'])}</span>
            <span class="xcreator-kind" data-ct="kind">{e(c['kind']['en'])}</span>
          </a>"""
        for cid, c in creators.items()
    )
    tiles = "\n".join(
        f"""          <a class="ptile" href="/?v={p['id']}" data-id="{p['id']}" data-creator="{p['creator']}" data-cat="{creators[p['creator']]['category']}" data-tags="{' '.join(p.get('tags', []))}">
            <img src="/media/{p['video']}-poster.jpg" alt="" loading="lazy" width="360" height="640">
            <span class="ptile-dur">0:{p['dur']:02d}</span>
            <span class="ptile-who">{e(creators[p['creator']]['name'])}</span>
            <span class="ptile-title" data-t="title">{e(p['title']['en'])}</span>
          </a>"""
        for p in ordered
    )
    extra = chr(10) + '  <link rel="stylesheet" href="/profile.css">' + chr(10) + '  <link rel="stylesheet" href="/explore.css">'
    page = f"""{head(EN['x_meta_title'], EN['x_meta_desc'], 'https://promovote.com/explore', 'https://promovote.com/og.png', extra).replace('</head>', '  <script src="/explore.js" defer></script>' + chr(10) + '</head>')}
<body class="profile-page explore-page">
  <a class="skip-link" href="#main" data-i18n="skip">{t('skip')}</a>
{topbar('lgx', nav_feed=True, links=['feed', 'duel', 'how'])}

  <main id="main" class="xwrap">
    <h1 class="xtitle" data-i18n="x_title">{t('x_title')}</h1>
    <p class="xsub" data-i18n="x_sub">{t('x_sub')}</p>

    <form class="xsearch" role="search" action="/explore">
      <label for="xq" class="visually-hidden" data-i18n="x_search">{t('x_search')}</label>
      <svg aria-hidden="true"><use href="/icons.svg#i-search"/></svg>
      <input id="xq" name="q" type="search" autocomplete="off" enterkeyhint="search" placeholder="{t('x_search_ph')}" data-i18n-placeholder="x_search_ph">
    </form>

    <div class="xchips" role="group" aria-label="{t('x_cat_label')}" data-i18n-aria="x_cat_label">
{cat_btns}
    </div>

    <section class="xsection" aria-labelledby="xtags-h">
      <h2 id="xtags-h" class="xh2" data-i18n="x_tags">{t('x_tags')}</h2>
      <div class="xtags">
{tag_links}
      </div>
    </section>

    <section class="xsection" aria-labelledby="xcreators-h">
      <h2 id="xcreators-h" class="xh2" data-i18n="x_creators">{t('x_creators')}</h2>
      <div class="xcreators">
{cards}
      </div>
    </section>

    <section class="xsection" aria-labelledby="xpromos-h">
      <div class="xhead">
        <h2 id="xpromos-h" class="xh2"><span data-i18n="x_promos">{t('x_promos')}</span> <span class="xcount" aria-live="polite"></span></h2>
        <button type="button" class="xclear" hidden data-i18n="x_clear">{t('x_clear')}</button>
      </div>
      <div class="pgrid xgrid">
{tiles}
      </div>
      <p class="xempty" hidden data-i18n="x_empty">{t('x_empty')}</p>
    </section>

    <section class="xsection xcharts" aria-labelledby="xcharts-h">
      <h2 id="xcharts-h" class="xh2" data-i18n="x_charts">{t('x_charts')}</h2>
      <div class="xperiods" aria-hidden="true">
        <span data-i18n="x_today">{t('x_today')}</span><span data-i18n="x_week">{t('x_week')}</span><span data-i18n="x_month">{t('x_month')}</span>
      </div>
      <p class="xcharts-t" data-i18n="x_charts_t">{t('x_charts_t')}</p>
      <p class="xcharts-p" data-i18n="x_charts_p">{t('x_charts_p')}</p>
    </section>
  </main>

{SHEET}
</body>
</html>
"""
    (PUB / "explore.html").write_text(page)


def build_duel():
    """Duel page (founder decision 2026-10-16): two promos at once, pick the one that blows up first.
    Web test before the app. Pairs are chosen in public/duel.js; picks go to /api/duel (no personal data)."""
    items = [
        {"id": p["id"], "v": p["video"], "c": p["creator"], "n": creators[p["creator"]]["name"],
         "k": creators[p["creator"]]["kind"]["en"], "t": p["title"]["en"], "lang": p["lang"]}
        for p in promos
    ]
    data = json.dumps(items, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
    extra = chr(10) + '  <link rel="stylesheet" href="/duel.css">'
    page = f"""{head(EN['d_meta_title'], EN['d_meta_desc'], 'https://promovote.com/duel', 'https://promovote.com/og.png', extra).replace('</head>', '  <script src="/duel.js" defer></script>' + chr(10) + '</head>')}
<body class="duel-page">
  <a class="skip-link" href="#duel" data-i18n="skip">{t('skip')}</a>
{topbar('lgd', nav_feed=True, links=['feed', 'explore'])}

  <main id="duel" class="dwrap" tabindex="-1">
    <div class="dhead">
      <h1 class="dtitle"><span data-i18n="d_sub">{t('d_sub')}</span></h1>
      <p class="dmeta"><span class="dprogress" aria-live="polite"></span> <span class="dsound" data-i18n="d_sound">{t('d_sound')}</span></p>
    </div>
    <div class="dpair" aria-live="polite"></div>
    <div class="dfoot">
      <button type="button" class="btn dnext" hidden data-i18n="d_next">{t('d_next')}</button>
    </div>
    <section class="dend" hidden aria-labelledby="dend-t">
      <h2 id="dend-t" class="dend-t" data-i18n="d_done_t">{t('d_done_t')}</h2>
      <p class="dend-b" data-i18n="d_done_b">{t('d_done_b')}</p>
      <div class="dend-cta">
        <a class="btn dget-android" href="https://play.google.com/store/apps/details?id=com.miapera.promovote" target="_blank" rel="noopener" hidden><span data-i18n="cta_googleplay">{t('cta_googleplay')}</span></a>
        <a class="btn dget-ios" href="https://apps.apple.com/app/id6819894584" target="_blank" rel="noopener" hidden><span data-i18n="cta_appstore">{t('cta_appstore')}</span></a>
        <button type="button" class="btn btn-ghost dshare" data-i18n="d_share">{t('d_share')}</button>
        <button type="button" class="btn btn-ghost dagain" data-i18n="d_again">{t('d_again')}</button>
      </div>
    </section>
    <script type="application/json" id="duel-data">{data}</script>
  </main>

{SHEET}
</body>
</html>
"""
    (PUB / "duel.html").write_text(page)


def build_i18n():
    out = {
        "ui": ui,
        "promos": {p["id"]: {"title": p["title"], "desc": p["desc"]} for p in promos},
        "creators": {cid: {"kind": c["kind"], "bio": c["bio"]} for cid, c in creators.items()},
    }
    (PUB / "i18n.js").write_text("window.PV_I18N = " + json.dumps(out, ensure_ascii=False, separators=(",", ":")) + ";\n")


if __name__ == "__main__":
    build_home()
    build_watch()
    for cid, c in creators.items():
        build_profile(cid, c)
    build_explore()
    build_duel()
    build_i18n()
    text = "".join(p.read_text() for p in [PUB / "index.html", PUB / "izle.html", PUB / "explore.html", PUB / "duel.html", PUB / "i18n.js", *(PUB / "creators").glob("*.html")])
    assert "—" not in text and "–" not in text, "em or en dash found"
    print(f"built home ({len(promos)} promos for shared links), {len(creators)} profiles, i18n for {', '.join(ui)}")
