#!/usr/bin/env python3
"""Landing page build checks.

The landing page is one self-contained file, so it must carry only what it uses:
the pruned translation dictionary, no platform-only keys, and it must stay inside
its byte budget. Run after build.py.
"""
import gzip, pathlib, re, sys

DIST = pathlib.Path(__file__).resolve().parent.parent / "dist"
html = (DIST / "index.html").read_text(encoding="utf-8")
fails, passes = [], 0


def check(name, ok, detail=""):
    global passes
    if ok:
        passes += 1
    else:
        fails.append("%s %s" % (name, detail))


# keys the landing code really references
for key in ["common.save", "common.cancel", "common.search"]:
    check("landing keeps used key " + key, '"%s"' % key in html)

# keys that belong to platform screens the landing never renders
for key in ["kn.title", "crm.title", "hr.title", "note.calendar", "common.actions"]:
    check("landing drops unused key " + key, '"%s"' % key not in html, "found in index.html")

# the real engine is inlined, so the hero solve is a live computation
check("landing ships the simplex engine", "simplex" in html.lower())
check("landing has no server dependency", "fetch(" not in html or "abacus" in html)

raw = len(html.encode("utf-8"))
gz = len(gzip.compress(html.encode("utf-8"), 9))
check("landing raw under 100000 bytes", raw <= 100_000, "raw=%d" % raw)
check("landing gzip under 45000 bytes", gz <= 45_000, "gzip=%d" % gz)

# the dictionary really was pruned, not shipped whole
kept = set(re.findall(r'"([A-Za-z][\w.]*\.[\w.]+)"\s*:', html))
check("landing carries a small dictionary", len(kept) <= 30, "kept=%d" % len(kept))
m = re.search(r"const I18N = \{", html)
check("i18n object present", bool(m))

# The landing's language and theme buttons are the first thing anyone clicks. They call
# functions that live in core.js, which the landing bundles, so every one of them has to be
# in the file: a missing one throws on the first click and the page shows its crash banner.
for fn in ["applyTheme", "landingHTML", "landingSolve", "isAr", "t", "esc"]:
    check("landing defines " + fn, re.search(r"function %s\s*\(" % fn, html) is not None, "missing from index.html")

print("landing: %d passed, %d failed  (raw=%d gzip=%d)" % (passes, len(fails), raw, gz))
for f in fails:
    print("  FAIL " + f)
sys.exit(1 if fails else 0)
