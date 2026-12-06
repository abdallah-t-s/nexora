# Phase log

What each phase shipped and how it was checked. Dates are the working day in Cairo.

| Phase | Shipped | Checked by |
| --- | --- | --- |
| v0.1 | First working build: dashboard, CRM, projects, tasks, finance, HR, inventory, OR centre, personal space, localStorage store, ar/en | manual pass in a headless browser |
| P2 | IndexedDB store with migration from localStorage, full export/import, split bundles with content hashes, lazy OR bundle, tenancy fields and `can()` gate | `node tests/run.js`, backup round-trip test in the UI harness, headless reload check (`storage: "indexeddb"`) |
| P3 | Notification store with read state, recovery path (export/reset/import), settings upgrade, automation rules with run log and no duplicates | automation and recovery assertions in the harness |
| P4 | Customer 360 page, per-module completeness notes, English display of user-entered names, bidi fixes, back-button label | Customer 360 and i18n assertions |
| P5 | AI and Insights: local insights engine (ten rule types), natural-language query bar with eleven intents, honest panels for what needs a model and a server | `20-insights-ai.js`: findings computed from data, no invented text on empty data |
| P6 | BI dashboards (segments, aging, funnel, ABC, collection rate) and the digital twin (levers with a live projection) | `21-bi-twin.js`: totals reconcile with the ledger, levers move the output |
| P7 | Test harness split into one file per module with named assertions per module, plus the empty-data probe across every route | `tests/build_ui.py` prints a `MODULE` line per file; `90-empty-states.js` renders 19 routes with data emptied |
| P8 | Accessibility: skip link, focusable main, `aria-current`, accessible names on every control, dialog role plus focus trap and return, polite toasts, visible focus ring, reduced motion; contrast measured against WCAG AA | `85-a11y.js`: 17 assertions, including computed contrast ratios for every palette pair |
| P9 | Budget and docs: `budget.py` with per-file gzip budgets, architecture map, seam doc, this log, how to add a module | `python3 budget.py` prints raw/gzip per file and `BUDGET PASS` |
| P10 | Calendar and Knowledge modules, per-module coverage matrix, and a faster landing page: the platform dictionary is pruned to the keys the landing uses and the landing CSS is minified, so the page is 40% smaller. Fixed a clipped hero badge and a deploy uploader that could corrupt multi-byte characters | `22-calendar.js`, `23-knowledge.js`, `tests/landing.py`, and a byte-for-byte `cmp` of all five live files against `dist/` |

## Current numbers

- `node tests/run.js` — 84/84.
- `dist/tests.html` — 246/246.
- `tests/landing.py` — 14/14.
- P15: module 5.6 (AI knowledge agent) as its own lazy bundle: the text of the company's own notes, documents and contracts is indexed on the device with Arabic normalisation, a question is answered by quoting the passages that match with the record they came from (and refused when nothing matches), a record summarises by its strongest sentences in reading order, dates/amounts/percentages/emails are extracted as written, related records are linked by term overlap, and near-identical records are reported as duplicates or as conflicts with both sets of figures. A summary saves back as a note. `node tests/run.js` 881/881, `dist/tests.html` 1079/1079, `budget.py` PASS (new bundle inside 14 KB gzip, first load 97.5 KB).
- P14: module 5.4 (AI sales agent) as its own lazy bundle: every open opportunity scored out of 100 with each part named and shown (value, stage, probability, deadline, the source's win rate from your own decided deals, an owner), the next step as a rule over the record that becomes a real task, an offer draft built from the customer's figures and saved, loss reasons with the unrecorded ones named, and a probability-weighted forecast. No rate is invented: a source with fewer than two decided deals reads "not enough history". To stay inside the 90 KB core ceiling the operations and AI module notes moved into their own bundles. `node tests/run.js` 867/867, `dist/tests.html` 1067/1067, `budget.py` PASS (new bundle 7.9 KB gzip, first load 97.5 KB).
- P13: module 6.16 (AI + operations research) as its own lazy bundle. A problem written in Arabic or English is read into stock, demand, unit cost, lead times and a deadline, the transportation model is solved by the real engine, the result is explained with the constraints that bound it and the difference from a hand-built plan, and the decision becomes a project with one task per lane. The language step is a stated grammar that refuses anything outside it rather than guessing. `node tests/run.js` 850/850, `dist/tests.html` 1053/1053, `budget.py` PASS (the new bundle 8.7 KB gzip, first load 98 KB of 100 KB).
- P11: inventory purchasing (reorder plan, purchase orders, receiving) and the dependency schedule; source and tests published to the repo so the site can be rebuilt from `main`.
- Landing page 83 KB raw / 26 KB gzip; first load (shell + CSS + core) 87 KB gzip; OR screens load later at 9.6 KB gzip.
