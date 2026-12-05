# NEXORA architecture

One static build, no server. Everything below runs in the browser.

## Layers, bottom to top

```
src/js/i18n.js      copy (ar/en) + per-module completeness notes        data
src/js/data.js      the seed data set                                   data
src/js/store.js     Store: IndexedDB driver, migration, export/import   data
src/js/tenancy.js   Tenancy: company / user / role, can() gate          data
src/js/domain.js    calculations over stored data (KPIs, progress)      logic
src/js/insights.js  Stats + computeInsights() + answerQuery()           logic
src/js/twin.js      biData() + twinRun(): BI, funnel, aging, projection logic
src/js/or.js        simplex, Hungarian, transport, EOQ, CPM, forecast   logic
src/js/api.js       API adapter: the server seam                        seam
src/js/core.js      shell, router helpers, modal, toasts, a11y, storage UI
src/js/charts.js    SVG charts (no library)
src/js/app.js       views: dashboard, CRM, projects, tasks, personal, settings
src/js/app2.js      views: finance, HR, inventory
src/js/app3.js      views: OR screens (lazy bundle)
src/js/app4.js      views: AI, BI, twin, automation, Customer 360, search, wiring
src/js/app5.js      the ledger screen (lazy bundle, with ledger.js)
```

Rule that the code follows: views render, they do not compute. Every number a screen shows
comes from `domain.js`, `insights.js`, `twin.js` or `or.js`. Copy never sits in a view; it
goes through `t(key)` from `i18n.js`, and both languages are required.

## Data flow

1. `Store.init()` opens IndexedDB (`nexora`, store `kv`), migrates a v0.1 `localStorage`
   payload once, and loads two documents: business (`Store.data`) and personal
   (`Store.personal`). If IndexedDB is missing it falls back to `localStorage`, then memory,
   and `Store.storage` says which one is live.
2. Views read `Store.data` through the helpers in `domain.js`. Writes go through
   `Store.add / update / remove`, which stamp `companyId`, `ownerId` and `updatedAt` and then
   schedule a debounced persist plus an `emit()` so every mounted view re-renders.
3. `Store.exportJSON()` / `Store.importJSON()` are the backup path used by Settings.

## Routing

`location.hash` is the router: `#/crm/customers`, `#/finance/invoices`, `#/crm/customer/<id>`,
`#/or/lp`. `route()` in `app.js` splits it, `renderPage()` picks the view, and the nav marks
the active item with `aria-current="page"`. The back control on Customer 360 returns to the
customer list.

## Bundles and caching

`build.py` writes `dist/app.html` (a 1.7 KB shell with one stylesheet link and one script tag),
`dist/assets/app.css`, `dist/assets/app.core.js`, `dist/assets/app.or.js` and `dist/assets/app.ledger.js`. Asset URLs carry
a content hash, so a new build is never served from a stale cache. The OR screens live in the
lazy bundle (`LAZY_BUNDLES` in `app4.js`) and load the first time an OR route opens. `or.js`
itself stays in core because the inventory screen computes EOQ too. The ledger is a second lazy bundle: `ledger.js` and the ledger screen ship together
in `app.ledger.js`, so the double-entry engine costs the first screen nothing.

`dist/index.html` is the landing page and is self-contained by design: its CSS and JS are
inlined so the first screen paints from one request. It does **not** ship the whole platform
dictionary. `build.py` prunes `i18n.js` for the landing build to the keys the landing bundle
references (7 of 550 today, 18 once whole lines carrying a used key are kept), and minifies the
landing CSS. That took the page from 142 KB raw / 43 KB gzip to 83 KB raw / 26 KB gzip. A line
carrying several keys is kept whole, so pruning never splits a string; `tests/landing.py`
fails the build if a platform-only key comes back.

## Tests

```
tests/run.js            node, no DOM: 84 assertions over domain, finance and the OR engine
tests/build_ui.py       assembles dist/tests.html from tests/ui/
tests/ui/_head.html     harness: iframe, ok(), go(), click(), setv()
tests/ui/NN-name.js     one file per module, numbered, run in order
tests/ui/85-a11y.js     skip link, landmarks, names, dialog, keyboard, contrast, focus ring
tests/ui/90-empty-states.js  every route with data emptied: no NaN, undefined or invented text
tests/ui/99-recovery.js last, because it resets the database
tests/landing.py        the landing page carries only the copy it uses, inside its size limits
budget.py               raw + gzip size of every shipped file against a budget
```

Each UI file starts with `section("name")`, so `dist/tests.html` prints a per-module
`MODULE name pass= fail=` line before the assertion log. The document title carries the totals:
`TESTS pass=246 fail=0`. The exact chrome flags the browser suite needs are in
`docs/TESTING.md`; without them the run either crashes on a null iframe document or hangs on the
web font request.
