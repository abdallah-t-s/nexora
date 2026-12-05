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

## Current numbers

- `node tests/run.js` — 53/53.
- `dist/tests.html` — 161/161.
- First load (shell + CSS + core) 79 KB gzip; OR bundle loads later at 7.5 KB gzip.
