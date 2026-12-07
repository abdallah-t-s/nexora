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
    # the digital-twin maths moved out of the core: it rides with the twin screen and
    # the BI screen that reads it, so the first paint does not pay for either
    "assets/app.twin.js": 12_000,
    "assets/app.bi.js": 6_000,
    "assets/app.ledger.js": 6_000,
    "assets/app.hr.js": 6_000,
    "assets/app.cal.js": 6_000,
    "assets/app.pcal.js": 8_000,
    "assets/app.docs.js": 8_000,
    # the companies screen (module 4.2) rides in the team bundle: one lazy file for
    # the two screens that deal with the company, its people and their roles
    "assets/app.team.js": 8_000,
    # module 11 security screen (five tabs) and the finance+inventory screen, each its
    # own lazy file so the first paint never pays for them
    # the security screen now carries its own module note, moved out of the core so the
    # first paint does not pay for a screen the visitor may never open
    "assets/app.security.js": 9_000,
    "assets/app.finance.js": 8_000,
    # module 7.4 events and webhooks: the event log, the outbox, signing and the receiver
    # The events bundle carries the whole screen in both languages plus its own hash and
    # signature code, and it only loads when that screen opens, so it pays for itself.
    # raised from 13k when the events screen gained the outside link: the whole inbound
    # path (link building, signature check, arrival card, both languages) lives here
    "assets/app.events.js": 16_000,
    # module 4.11 communication: channels, mentions, files, meetings
    "assets/app.collab.js": 12_000,
    "assets/app.api.js": 8_000,
    "assets/app.planner.js": 9_000,
    "assets/app.contracts.js": 10_000,
    "assets/app.quality.js": 10_000,
    "assets/app.innovation.js": 10_000,
    "assets/app.procurement.js": 12_000,
    # module 6.16: the language layer, the model and the screen, in their own lazy file so
    # the first paint never pays for them; it carries its own copy in both languages
    "assets/app.aior.js": 10_000,
    # module 5.4 sales agent: the scoring rules and the screen, in their own lazy file
    "assets/app.sales.js": 13_000,
    # module 5.6 knowledge agent: retrieval, summarising, extraction and the screen
    "assets/app.knowledgeagent.js": 14_000,
    # module 5.5 operations agent: indicators, findings, bottlenecks, load and the screen
    "assets/app.opsagent.js": 14_000,
    # module 4.13 customer portal: the package logic and the screen
    "assets/app.portal.js": 20_000,
    # module 7.5 integrations: consent registry, iCalendar and vCard, and the screen
    "assets/app.integrations.js": 20_000,
    # module 5.7 agent workforce: the thirteen agents, the lead agent and the screen
    "assets/app.workforce.js": 22_000,
    # module 9.16 industry intelligence: thirteen packs of indicators, procedures and checklists
    "assets/app.industry.js": 30_000,
    # module 9.18 ESG and sustainability: the indicator engine and the screen
    "assets/app.esg.js": 26_000,
    "assets/app.globalbi.js": 20_000,
    "assets/app.competitive.js": 24_000,
    "assets/app.eco.js": 26_000,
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
