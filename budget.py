#!/usr/bin/env python3
"""Bundle budget for NEXORA. Measures every shipped file raw and gzipped and fails
if any file or the first-load total goes over its budget. Run after build.py."""
import gzip, pathlib, sys

DIST = pathlib.Path(__file__).parent / "dist"
# file -> budget in gzipped bytes
BUDGET = {
    "app.html": 3_000,
    "assets/app.css": 12_000,
    # Raised from 85k when the HR screens moved to their own bundle (assets/app.hr.js):
    # the core keeps the HR maths so the dashboard can raise a leave alert, and the
    # screens load on demand. The next feature must go into a bundle, not into core.
    "assets/app.core.js": 90_000,
    "assets/app.or.js": 12_000,
    "assets/app.ledger.js": 6_000,
    "assets/app.hr.js": 6_000,
    "assets/app.cal.js": 6_000,
    "assets/app.pcal.js": 8_000,
    "assets/app.docs.js": 8_000,
    # the companies screen (module 4.2) rides in the team bundle: one lazy file for
    # the two screens that deal with the company, its people and their roles
    "assets/app.team.js": 8_000,
    "index.html": 45_000,
}
# what a phone downloads before the app is interactive
FIRST_LOAD = ["app.html", "assets/app.css", "assets/app.core.js"]
FIRST_LOAD_BUDGET = 100_000


def measure(rel):
    p = DIST / rel
    if not p.exists():
        return None
    raw = p.read_bytes()
    return len(raw), len(gzip.compress(raw, 9))


def main():
    rows, ok = [], True
    total = 0
    for rel, budget in BUDGET.items():
        m = measure(rel)
        if not m:
            print("MISSING " + rel)
            ok = False
            continue
        raw, gz = m
        if rel in FIRST_LOAD:
            total += gz
        flag = "PASS" if gz <= budget else "OVER"
        if gz > budget:
            ok = False
        rows.append((rel, raw, gz, budget, flag))
    for rel, raw, gz, budget, flag in rows:
        print("%-22s raw %7d  gzip %6d  budget %6d  %s" % (rel, raw, gz, budget, flag))
    flag = "PASS" if total <= FIRST_LOAD_BUDGET else "OVER"
    if total > FIRST_LOAD_BUDGET:
        ok = False
    print("%-22s            gzip %6d  budget %6d  %s  (app.html + css + core)"
          % ("first load", total, FIRST_LOAD_BUDGET, flag))
    print("BUDGET " + ("PASS" if ok else "FAIL"))
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
