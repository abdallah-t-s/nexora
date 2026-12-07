#!/usr/bin/env python3
"""Build NEXORA.

The platform is split so the first paint stays small and the heavy parts load on
demand:

  dist/index.html          landing page, fully self-contained (CSS + JS inlined)
  dist/app.html            the platform shell: stylesheet link + one core script
  dist/assets/app.css      all platform CSS
  dist/assets/app.core.js  everything the first screen needs
  dist/assets/app.or.js    the Operations Research bundle (math + OR screens),
                           fetched only when the OR route is opened

Asset URLs carry a content hash so a new build is never served from an old cache.
"""
import hashlib
import pathlib
import re
import subprocess
import sys

ROOT = pathlib.Path(__file__).resolve().parent
SRC = ROOT / "src"
OUT = ROOT / "dist"
ASSETS = OUT / "assets"
OUT.mkdir(exist_ok=True)
ASSETS.mkdir(exist_ok=True)


def read(*parts):
    return SRC.joinpath(*parts).read_text(encoding="utf-8")



def minify_css(text):
    """Conservative CSS minifier: strips comments and collapses whitespace, never
    touches anything inside url() or quotes, and never removes a space around - or +
    so calc() expressions keep working."""
    out, i, n = [], 0, len(text)
    while i < n:
        c = text[i]
        if c == "/" and i + 1 < n and text[i + 1] == "*":
            j = text.find("*/", i + 2)
            i = n if j < 0 else j + 2
            continue
        if c in "\"'":
            j = i + 1
            while j < n:
                if text[j] == "\\":
                    j += 2
                    continue
                if text[j] == c:
                    j += 1
                    break
                j += 1
            out.append(text[i:j])
            i = j
            continue
        if text.startswith("url(", i):
            j = text.find(")", i)
            j = n if j < 0 else j + 1
            out.append(text[i:j])
            i = j
            continue
        if c in " \t\r\n":
            j = i
            while j < n and text[j] in " \t\r\n":
                j += 1
            prev = out[-1][-1] if out and out[-1] else ""
            nxt = text[j] if j < n else ""
            if prev and nxt and prev not in "{};:,>" and nxt not in "{};:,>" and not (prev == ")" and nxt == "{"):
                out.append(" ")
            i = j
            continue
        out.append(c)
        i += 1
    return "".join(out).replace(";}", "}")


def bundle_css(files):
    return "\n".join(read("css", f) for f in files)


def strip_comments(text):
    """Drop comment-only lines before shipping. The source keeps every comment; the browser
    does not need them, and on a 3G phone the core bundle is the download that matters.
    Only whole lines are removed, so a `//` inside a string is never touched."""
    out, in_block = [], False
    for line in text.split("\n"):
        t = line.strip()
        if in_block:
            if "*/" in t:
                in_block = False
                rest = t.split("*/", 1)[1].strip()
                if rest:
                    out.append(rest)
            continue
        if t.startswith("/*"):
            if "*/" not in t[2:]:
                in_block = True
            continue
        if t.startswith("//"):
            continue
        out.append(line)
    return "\n".join(out)


def bundle_js(files):
    return "\n".join("/* ---- %s ---- */\n%s" % (f, strip_comments(read("js", f))) for f in files)


def check_js(path):
    """A bundle that does not parse ships as a blank screen with an error toast, so the build refuses it."""
    try:
        r = subprocess.run(["node", "--check", str(path)], capture_output=True, text=True)
    except FileNotFoundError:
        return
    if r.returncode != 0:
        raise SystemExit("BUNDLE SYNTAX ERROR in %s\n%s" % (path.name, r.stderr))


def write_asset(name, text):
    p = ASSETS / name
    p.write_text(text, encoding="utf-8")
    if name.endswith(".js"):
        check_js(p)
    h = hashlib.sha256(text.encode("utf-8")).hexdigest()[:8]
    return p, h


LANDING_HEAD = """<!doctype html>
<html lang="ar" dir="rtl" data-theme="dark">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>{title}</title>
<meta name="description" content="{desc}">
<meta name="theme-color" content="#0B1535">
<meta property="og:title" content="{title}">
<meta property="og:description" content="{desc}">
<meta property="og:type" content="website">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='8' fill='%237545E8'/%3E%3Cpath d='M9 23V9h3.6l6.8 9.1V9H23v14h-3.6l-6.8-9.1V23z' fill='%23F8FAFF'/%3E%3C/svg%3E">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=IBM+Plex+Sans+Arabic:wght@400;500;600;700&display=swap" rel="stylesheet">
<style>
{css}
</style>
</head>
<body>
<div id="root"></div>
<div id="overlay" class="overlay"></div>
<div id="toasts" class="toasts" role="status" aria-live="polite"></div>
<script>
{js}
</script>
</body>
</html>
"""

APP_SHELL = """<!doctype html>
<html lang="ar" dir="rtl" data-theme="dark">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>{title}</title>
<meta name="description" content="{desc}">
<meta name="theme-color" content="#0B1535">
<meta property="og:title" content="{title}">
<meta property="og:description" content="{desc}">
<meta property="og:type" content="website">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='8' fill='%237545E8'/%3E%3Cpath d='M9 23V9h3.6l6.8 9.1V9H23v14h-3.6l-6.8-9.1V23z' fill='%23F8FAFF'/%3E%3C/svg%3E">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=IBM+Plex+Sans+Arabic:wght@400;500;600;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="assets/app.css?v={cssv}">
</head>
<body>
<div id="root"><div class="boot" role="status" aria-live="polite"><span class="boot-mark">N</span><span class="boot-text">NEXORA</span></div></div>
<div id="overlay" class="overlay"></div>
<div id="toasts" class="toasts" role="status" aria-live="polite"></div>
<script src="assets/app.core.js?v={jsv}"></script>
</body>
</html>
"""

BOOT_CSS = """
.boot{min-height:100vh;display:flex;align-items:center;justify-content:center;gap:12px;
  background:#0B1535;color:#F8FAFF;font-family:Inter,system-ui,sans-serif}
.boot-mark{width:40px;height:40px;border-radius:12px;background:#7545E8;display:flex;align-items:center;
  justify-content:center;font-weight:700;font-size:20px}
.boot-text{font-weight:600;letter-spacing:.08em;color:#8490A8}
"""


def prune_i18n(i18n_text, used_source):
    """Keep only the translation lines whose keys appear in the code that will ship.

    The landing page is one self-contained file, so shipping the whole platform
    dictionary there would be most of the page. Keys are matched literally against
    the bundle source; a line carrying several keys is kept whole when any of them
    is used, so pruning never splits a string."""
    keys = set(re.findall(r'"([A-Za-z][\w.]*\.[\w.]+)"\s*:', i18n_text))
    used = {k for k in keys if k in used_source}
    kept = []
    for line in i18n_text.split("\n"):
        line_keys = re.findall(r'"([A-Za-z][\w.]*\.[\w.]+)"\s*:', line)
        if not line_keys or any(k in used for k in line_keys):
            kept.append(line)
    return "\n".join(kept), len(keys), len(used)


def build_landing():
    css = minify_css(bundle_css(["core.css", "landing.css"]))
    body = bundle_js(["core.js", "or.js", "landing.js"])
    i18n_text, nkeys, nused = prune_i18n(read("js", "i18n.js"), body)
    js = "/* ---- i18n.js (pruned: %d of %d keys) ---- */\n%s\n%s" % (nused, nkeys, i18n_text, body)
    html = LANDING_HEAD.format(
        title="NEXORA — نظام تشغيل الأعمال والحياة | Intelligent Business & Life OS",
        desc="نيكسورا: منصة واحدة لإدارة الأعمال والحياة — عربي وإنجليزي، مع محرك بحوث عمليات يحسب فعليًا. NEXORA, one platform for business and life.",
        css=css, js=js)
    p = OUT / "index.html"
    p.write_text(html, encoding="utf-8")
    return p, len(html)


def build_app():
    css = bundle_css(["core.css", "app.css"]) + BOOT_CSS
    # or.js holds the maths (the inventory screen computes EOQ too), so it stays in
    # the core bundle; app3.js is only the OR screens and is fetched on demand.
    core = bundle_js(["i18n.js", "data.js", "tenancy.js", "cryptox.js", "secx.js", "store.js", "domain.js", "insights.js", "api.js",
                      "core.js", "charts.js", "or.js", "app.js", "app4.js"])
    orjs = bundle_js(["app3.js"])
    ledgerjs = bundle_js(["ledger.js", "app5.js"])
    hrjs = bundle_js(["app6.js"])
    caljs = bundle_js(["app7.js"])
    autojs = bundle_js(["auto.js"])
    riskjs = bundle_js(["app8.js"])
    inteljs = bundle_js(["intel.js", "app9.js"])
    # the digital-twin maths lives with the twin screen and the BI screen that reads it,
    # not in the first paint: neither is on the way to the first screen
    twinjs = bundle_js(["twin.js", "twinx.js", "app10.js"])
    contjs = bundle_js(["contx.js", "app11.js"])
    storyjs = bundle_js(["storyx.js", "app12.js"])
    teamjs = bundle_js(["teamx.js", "app13.js"])
    pcaljs = bundle_js(["pcalx.js", "app14.js"])
    docsjs = bundle_js(["docx.js", "app15.js"])
    searchjs = bundle_js(["searchx.js", "app16.js"])
    notifjs = bundle_js(["notifx.js", "app17.js"])
    plansjs = bundle_js(["plansx.js", "app18.js"])
    opsjs = bundle_js(["opsx.js", "app19.js"])
    stratjs = bundle_js(["stratx.js", "app20.js"])
    learnjs = bundle_js(["learnx.js", "app21.js"])
    holdjs = bundle_js(["holdx.js", "app22.js"])
    wfjs = bundle_js(["wfx.js", "app23.js"])
    minejs = bundle_js(["minex.js", "app24.js"])
    nlpjs = bundle_js(["nlpx.js", "app25.js"])
    bijs = bundle_js(["twin.js", "app26.js"])
    persjs = bundle_js(["pxx.js", "app27.js"])
    aijs = bundle_js(["aix.js", "app28.js"])
    secjs = bundle_js(["app.security.js"])
    apijs = bundle_js(["apix.js", "app.api.js"])
    plannerjs = bundle_js(["plx.js", "app.plan5.js"])
    contractjs = bundle_js(["clx.js", "app.contracts.js"])
    qualityjs = bundle_js(["qlx.js", "app.quality.js"])
    innovjs = bundle_js(["ilx.js", "app.innovation.js"])
    procjs = bundle_js(["prx.js", "app.procurement.js"])
    aiorjs = bundle_js(["aiox.js", "app.aior.js"])
    salesjs = bundle_js(["sax.js", "app.sales.js"])
    kagsjs = bundle_js(["kax.js", "app.knowledge5.js"])
    opsagentjs = bundle_js(["oax.js", "app.opsagent.js"])
    portaljs = bundle_js(["portalx.js", "app.portal.js"])
    integjs = bundle_js(["intgx.js", "app.integrations.js"])
    awfjs = bundle_js(["awx.js", "app.workforce.js"])
    indjs = bundle_js(["indx.js", "app.industry.js"])
    esgjs = bundle_js(["esgx.js", "app.esg.js"])
    gbijs = bundle_js(["gbix.js", "app.globalbi.js"])
    cijs = bundle_js(["cix.js", "app.competitive.js"])
    ecojs = bundle_js(["mkx.js", "app.marketplace.js"])
    evtjs = bundle_js(["evtx.js", "app29.js"])
    coljs = bundle_js(["comx.js", "app30.js"])
    finjs = bundle_js(["app2.js"])
    _, cssh = write_asset("app.css", css)
    lazy = [("or", orjs), ("ledger", ledgerjs), ("hr", hrjs), ("cal", caljs), ("auto", autojs),
            ("risk", riskjs), ("intel", inteljs), ("twin", twinjs), ("continuity", contjs),
            ("story", storyjs), ("team", teamjs), ("pcal", pcaljs), ("docs", docsjs), ("search", searchjs), ("notifications", notifjs), ("plans", plansjs), ("operations", opsjs), ("strategy", stratjs), ("learning", learnjs), ("holding", holdjs), ("workflow", wfjs), ("mining", minejs), ("nlp", nlpjs), ("bi", bijs), ("personal", persjs), ("ai", aijs), ("security", secjs), ("api", apijs), ("planner", plannerjs), ("contracts", contractjs), ("quality", qualityjs), ("innovation", innovjs), ("procurement", procjs), ("aior", aiorjs), ("sales", salesjs), ("knowledgeagent", kagsjs), ("opsagent", opsagentjs), ("portal", portaljs), ("integrations", integjs), ("workforce", awfjs), ("industry", indjs), ("esg", esgjs), ("globalbi", gbijs), ("competitive", cijs), ("eco", ecojs), ("finance", finjs), ("events", evtjs), ("collab", coljs)]
    lazyh = {}
    for lname, ljs in lazy:
        _, lh = write_asset("app.%s.js" % lname, ljs)
        lazyh[lname] = lh
    # Version every lazy bundle URL so a browser that visited before a deploy cannot keep
    # running old module code from its cache. app.html already versions app.css and app.core.js.
    for lname, lh in lazyh.items():
        core = core.replace('"assets/app.%s.js"' % lname, '"assets/app.%s.js?v=%s"' % (lname, lh))
    _, coreh = write_asset("app.core.js", core)
    orh = lazyh["or"]
    html = APP_SHELL.format(
        title="NEXORA — المنصة | Platform",
        desc="منصة نيكسورا: مركز قيادة، CRM، مشروعات، مالية، موارد بشرية، مخزون، وبحوث عمليات.",
        cssv=cssh, jsv=coreh)
    p = OUT / "app.html"
    p.write_text(html, encoding="utf-8")
    return p, len(html), {"css": len(css), "core": len(core), "or": len(orjs), "orhash": orh, "ledger": len(ledgerjs), "hr": len(hrjs), "cal": len(caljs), "auto": len(autojs), "risk": len(riskjs), "intel": len(inteljs), "twin": len(twinjs), "continuity": len(contjs), "story": len(storyjs), "team": len(teamjs), "pcal": len(pcaljs), "docs": len(docsjs)}


if __name__ == "__main__":
    p1, s1 = build_landing()
    p2, s2, sizes = build_app()
    print("built", p1, s1, "bytes")
    print("built", p2, s2, "bytes")
    print("assets:", sizes)
    # The percentages we report come from docs/COVERAGE.md, so the build refuses to finish if
    # the totals there stop matching the status tables.
    rc = subprocess.call([sys.executable, str(ROOT / "docs" / "count_coverage.py"), "--check"])
    if rc:
        sys.exit(rc)
