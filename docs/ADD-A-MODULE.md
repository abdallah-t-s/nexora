# How to add a module

The steps below are the same ones every existing module followed. Nothing is registered in
two places by accident: the nav item, the route, the view and the copy are all explicit.

1. **Copy** — add the keys to `src/js/i18n.js` in both languages (`nav.<name>`, `<name>.title`,
   `<name>.sub`, field labels, the note text `note.<name>`). Arabic first, then English; a
   missing key shows the key name, which is how you catch it.
2. **Logic** — put any calculation in `domain.js` (or a new logic file such as `insights.js`),
   not in the view. A view may only read what the logic returns.
3. **View** — add `view<Name>()` to `app.js`, `app2.js` or `app4.js`. It returns an HTML string
   built from `t()` copy and the domain functions. Use the shared pieces: `kpi()`,
   `dataTable()`, `rowActions()`, `icon()`, `badge()`.
4. **Route** — handle the name in `renderPage()` and add `{ id: "<name>", icon, label: t("nav.<name>"), group }`
   to the nav list in `shellHTML()`.
5. **Status** — add the module to `MODULE_STATE` in `app.js` as `complete`, `limited` or
   `server`, and write the `note.<name>` sentence that says what is limited. Never leave a
   module reading as finished when it is not.
6. **Writes** — go through `Store.add / update / remove` so `companyId`, `ownerId` and
   `updatedAt` are stamped and the change is persisted. Gate destructive actions on
   `Tenancy.can()`.
7. **Bundle** — a new logic file must be listed in `build.py`'s `bundle_js([...])` in dependency
   order. A heavy screen goes into `app3.js` (the lazy bundle) instead of core.
8. **Tests** — add `tests/ui/NN-<name>.js` with `section("<name>")` and named assertions
   (create, edit, delete, the computed number, the empty state). Add the route to the list in
   `90-empty-states.js` and to the ten screens in `85-a11y.js`. If the module has real maths,
   add assertions to `tests/run.js` too, with the expected value computed inside the test.
9. **Build and check** — `python3 build.py && python3 tests/build_ui.py && node tests/run.js`,
   then run `dist/tests.html` headless and `python3 budget.py`. A red run or a `BUDGET FAIL`
   means do not ship.
10. **Docs** — one line in `docs/PHASES.md` for the phase that added it.
