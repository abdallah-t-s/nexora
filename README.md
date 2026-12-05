# NEXORA — Intelligent Business & Life OS (v1)

A working browser version of NEXORA: business management, operations research and a personal
space in one connected interface, in Arabic and English, with data stored on the device.

- Landing page: `index.html`
- The platform: `app.html`
- Arabic / English: language switch in the header (full RTL / LTR)
- Data: `IndexedDB` on the visitor's own device (sized for real data volume), with a one-time
  migration from the v0.1 `localStorage` store and a `localStorage` fallback only where
  IndexedDB is unavailable. Not shared across devices or users. Export and import a JSON
  backup from Settings.

## What actually works in v1

- Command Center with charts computed from the data (revenue vs expenses, pipeline, task mix, project progress, cash flow).
- CRM: customers and leads with a staged pipeline (create / edit / delete / move stage), and a
  Customer 360 page per customer (invoices, billed / paid / outstanding / overdue, projects, leads, open tasks).
- Projects: list, per-project overview, Gantt from task dates, task table.
- Tasks: full CRUD, filters, search, inline status.
- Finance: invoices (mark paid), expenses, month-by-month cash flow.
- HR: employees, departments, payroll, performance.
- Inventory: items, reorder points, stock value, per-item EOQ.
- Operations Research centre, computed in the browser: linear programming (simplex + shadow
  prices by re-solve), transportation (LP), assignment (Hungarian), EOQ / reorder point,
  critical path (forward and backward pass), forecasting (trend + seasonality, MAPE), M/M/1 queueing.
- Automation: a rule builder over your own data. Eight conditions (overdue invoice, invoice over
  an amount, low stock, overdue task, pending leave, idle customer, large expense this month,
  project deadline) and three actions (create a task, write a note, raise a task to urgent).
  Each rule shows how many records it matches right now; a rule that cannot work is refused on
  save. The run log records matched / created / changed / skipped, and every created record
  carries a marker so a second run never duplicates. Rules run when you press Run, because a
  browser tab cannot run while it is closed.
- Personal Life space on a separate store, isolated from business data.
- AI and Insights (limited): a local engine computes ten kinds of finding from your own data
  (revenue and expense trend, margin, overdue receivables, customer concentration, pipeline
  health, task overload, project slippage, stock reorder risk, seasonality) and shows the
  numbers behind each one. The question bar maps plain Arabic or English to eleven real local
  queries. The screen says plainly what it computes and that a real language model needs an
  API key and a server, with the adapter seam named.
- BI: segments, receivable aging, sales funnel, ABC analysis of customers and collection rate,
  all computed from the ledger.
- Digital twin (limited): a projection of the next months from revenue growth, price, expense
  and collection levers, with every assumption printed under the result.
- Global search, notifications computed from data, dark/light theme, full keyboard access.

## Not built (and shown as such)

Accounts, a shared database, a real language model, scheduled or background automation,
webhooks, email and outside integrations. They need a server. The AI screen says so instead of
faking a model: it runs the local engine and marks the part that needs an API key and a server.
The Automation screen builds and runs real rules on this browser's data and names what it cannot
do: background runs, scheduling and webhooks, with `API.automationHook()` as the seam. See
`docs/SEAMS.md` for the exact contract a backend has to implement.

## Architecture — where the seams are

```
dist/app.html            the platform shell: one stylesheet link and one script tag (1.5 KB)
dist/assets/app.css      all platform CSS (hashed URL, cached by the browser)
dist/assets/app.core.js  everything the first screen needs
dist/assets/app.or.js    the OR screens, fetched only when the OR route is opened
dist/index.html          the landing page, self-contained

src/js/store.js    Store     the data layer: init (IndexedDB open + migration)/list/get/add/
                              update/remove/export/import/on, and the localStorage fallback
src/js/tenancy.js  Tenancy   company / user / role and the permission check every view asks
src/js/domain.js             calculations over stored data (KPIs, progress, alerts, personal stats)
src/js/api.js      API       adapter for anything that needs a server (AI, integrations, search)
src/js/i18n.js               all copy, Arabic and English, plus per-module completeness notes
src/js/app*.js               views and wiring (render only)
src/js/auto.js               the automation rule engine and its screen, loaded as its own bundle
src/js/app6.js, app7.js      HR and calendar screens, each its own bundle (app.hr.js, app.cal.js)
src/js/insights.js           the local insights engine and the question bar
src/js/twin.js               BI aggregates and the digital-twin projection
src/js/or.js                 the maths: simplex, Hungarian, transportation, EOQ, CPM, forecast, queue
src/js/app3.js               the OR screens (lazy bundle)
```

Loading strategy: the first paint loads the shell, the stylesheet and the core bundle, then the
app renders. The OR screens are a separate file fetched the first time the OR route is opened
(`LAZY_BUNDLES` in `src/js/app4.js`), so the dashboard never pays for them. Asset URLs carry a
content hash, so a new build is never served from a stale cache. `or.js` stays in the core
bundle because the inventory screen computes EOQ as well.

To move to a server:

1. Replace `Store`'s IndexedDB driver (`idbOpen`/`idbGet`/`idbPut`, `init`, `persistNow`)
   with HTTP calls to the same method names. Nothing above the store changes.
2. Fill `Tenancy` from the signed-in session; `Tenancy.can()` already gates every write.
3. Point `API.aiChat` and `API.listIntegrations` at real endpoints; the UI already handles
   "not available" states.
4. Personal collections stay a separate, permission-scoped resource.

## Build

```
python3 build.py     # writes dist/index.html, dist/app.html and dist/assets/{app.css,app.core.js,app.or.js}
```

`app.html` is a small shell. The CSS, the core bundle and the lazy operations-research bundle
are separate files with a content hash in the URL, so a change busts the cache. The OR bundle
loads only when the OR route opens.

## How to run locally

Needs Python 3 only (no packages). Run `python3 build.py`, then serve `dist/` over http:
`cd dist && python3 -m http.server 8080` and open `http://localhost:8080/app.html`.
IndexedDB needs http or https; over `file://` the app falls back to localStorage.

## How to update

1. Edit files in `src/js/` (logic in `domain.js` / `or.js`, storage in `store.js`, copy in
   `i18n.js`, pages in `app*.js`). Keep strings in `i18n.js` in both languages.
2. `python3 build.py`, then run both test layers (below). Do not ship on a red run.
3. Deploy only the changed files in `dist/`.

## Recovery

The data lives only in the browser. Settings > Export JSON writes a full backup (business and
personal data, schema version, storage engine). Settings > Import restores it after a wipe or
on another browser; a malformed file is rejected without touching current data. The test
suite runs this: export, reset, import, then every collection count and tenant field matches.
The source and history are in the GitHub repo, so the project itself can be rebuilt from `main`.

## Docs

- `docs/ARCHITECTURE.md` — layer map, data flow, routing, bundles, test layout.
- `docs/SEAMS.md` — the storage, server and AI seams and what a backend must implement.
- `docs/PHASES.md` — what each phase shipped and how it was checked.
- `docs/ADD-A-MODULE.md` — the ten steps a new module follows.
- `docs/COVERAGE.md` — every section of the specification with its real status and where it lives.
- `docs/TESTING.md` — how to run all three suites, and the browser flags they need.

## Tests

Two layers, neither of them deployed with the site.

1. `node tests/run.js` — 147 assertions, no DOM, with a per-module pass/fail summary at the end. The OR engine (simplex, shadow prices by
   re-solve, Hungarian checked against brute force over every assignment, transportation
   checked against an enumeration optimum, EOQ/ROP from the closed form, CPM duration and
   critical path, forecast on a clean trend, M/M/1 queueing) and the finance and domain
   calculations (revenue, expenses, profit, receivable, weighted pipeline, stock value,
   monthly cash flow, task stats, project progress, personal budget and goals, computed
   alerts). Each expected value is computed independently inside the test, not copied from
   the code under test.
2. `dist/tests.html` — 296 assertions driving the real pages in an iframe: CRUD on every
   module, pipeline moves, invoice payment, OR results rendered, personal-space isolation,
   backup round-trip and rejection of a malformed file, language and theme switching, global
   search, alerts, the tenancy/permission model, the insights engine and question bar, the BI
   and twin numbers, accessibility (skip link, accessible names on ten screens, dialog focus
   trap and return, keyboard search shortcut, computed contrast ratios, focus ring), every
   route with data emptied, and the recovery path.

   The harness is built from `tests/ui/`: one numbered file per module, each starting with
   `section("name")`, so the run prints a `MODULE name pass= fail=` line per file.
   `python3 tests/build_ui.py` assembles `dist/tests.html` from them.

```
node tests/run.js
python3 tests/landing.py
google-chrome --headless=new --disable-gpu --no-sandbox --allow-file-access-from-files \
  --host-resolver-rules='MAP * ~NOTFOUND' --virtual-time-budget=1800000 \
  --dump-dom "file://$PWD/dist/tests.html" | grep -o 'TESTS pass=[0-9]* fail=[0-9]*'
```

Both chrome flags matter: without file access the harness cannot reach the iframe it drives,
and without the resolver rule the page hangs on the web font request and never finishes.

## Deploy (GitHub Pages)

Live: https://abdallah-t-s.github.io/nexora/ and https://abdallah-t-s.github.io/nexora/app.html
Repo: https://github.com/abdallah-t-s/nexora — Pages serves `main` / root.

Publish the contents of `dist/` (plus README) to the repo root on `main`. With git:
`git add -A && git commit -m update && git push`. Pages then rebuilds in about a minute.
After deploying, open the live URL and compare it with the local build (for example
`curl -s URL | cmp - dist/app.html`) and confirm the visit counter still renders.
There are no keys or tokens in the repo; the counter uses a public hit endpoint only.

## Verified behaviour

- 147 unit assertions (node), 296 UI assertions (headless browser) and 14 landing build checks,
  all passing. They cover CRM, pipeline, tasks, finance, HR,
  inventory, all seven OR models against known answers, personal-space isolation,
  export/import round-trip and rejection of a malformed backup, language switch, theme,
  search and alerts.
- IndexedDB round-trip checked in a headless browser over http: write in one load, read back
  after a full reload (`storage: "indexeddb"`, marker present).
- Size: the landing page is 83 KB raw / 26 KB gzip, and the app's first load (shell, CSS, core)
  is 87 KB gzip; the OR screens load later at 9.6 KB. `python3 budget.py` fails the build if any
  file or the first-load total goes over its limit.
- Visit counter: real, from abacus.jasoncameron.dev; the live page read 13 then 14 after a
  reload, and the service API returned the same value.
- Bundle budget, measured by `python3 budget.py` on the shipped files (gzip): `app.html` 834 B,
  `app.css` 7.1 KB, `app.core.js` 71.2 KB, `app.or.js` 7.5 KB, `index.html` 37.8 KB. First load
  is 79.1 KB gzip against a 100 KB budget; the OR bundle arrives later at 7.5 KB.
- Accessibility: WCAG AA contrast for every text pair in the dark palette (body text 18.2:1,
  muted text 5.9:1 on the page and 5.4:1 on cards, white on violet 5.3:1), keyboard reach for
  every control, Ctrl+K or `/` to the search box, Escape out of dialogs.
