# Testing NEXORA

Three suites, all runnable offline with no server and no network. Run them in this order after
every change to `src/`.

## 1. Unit tests (node, no DOM)

```
node tests/run.js
```

Covers the domain layer and the OR engine directly: finance totals, invoice and payment
arithmetic, KPI helpers, simplex, Hungarian assignment, transportation, EOQ, CPM, forecasting,
queueing, knapsack, zero-sum games, decision trees, discrete simulation, shortest path and max
flow. Each assertion has a name; the last line is `TESTS pass=N fail=0`.

## 2. Landing page checks

```
python3 build.py
python3 tests/landing.py
```

`index.html` is one self-contained file, so it must carry only what it uses. This checks that
the pruned translation dictionary still contains the keys the landing code references, that
platform-only keys (`crm.title`, `kn.title`, `note.calendar`) are **not** shipped, that the
simplex engine is inlined, and that the file stays under its raw and gzip limits.

## 3. Browser suite

```
python3 tests/build_ui.py
google-chrome --headless=new --disable-gpu --no-sandbox --allow-file-access-from-files \
  --host-resolver-rules='MAP * ~NOTFOUND' --virtual-time-budget=180000 \
  --dump-dom "file://$PWD/dist/tests.html" > /tmp/tests.html
grep -o "<title>[^<]*</title>" /tmp/tests.html
```

The last line prints `TESTS pass=N fail=0`. Give the budget room: the suite now drives 28 module files and their waits, and a budget that is too small dumps the page while it still says `running…` with no result lines at all, which looks like a crash. Read the results from that title, or from the
`#out` block in the dump.

Two flags are not optional:

- `--allow-file-access-from-files` — the harness reaches into an iframe (`tests.html` loads
  `app.html`); without it `contentDocument` is null and every test crashes with
  `Cannot read properties of null`.
- `--host-resolver-rules='MAP * ~NOTFOUND'` — `app.html` links Google Fonts. With no network the
  request hangs, virtual time never advances, and the dump catches the page still saying
  `running…`.

`tests/build_ui.py` concatenates `tests/ui/_head.html`, every `NN-*.js` file in numeric order and
`_tail.html` into `dist/tests.html`, then runs `node --check` on the assembled script. That guard
exists because every module shares one function scope: a duplicated top-level `const` used to
kill the whole run silently, leaving the page stuck on `running…`.

## 4. Size budget

```
python3 budget.py
```

Prints raw and gzip bytes per shipped file against its budget and ends with `BUDGET PASS` or
`OVER`. First load is `app.html` + `app.css` + `app.core.js`.

## Deploy check

After every deploy, compare the live bytes with the local build instead of assuming success:

```
curl -s -o /tmp/live.html "https://abdallah-t-s.github.io/nexora/index.html?cb=$RANDOM"
cmp /tmp/live.html dist/index.html && echo IDENTICAL
```

A live file that differs by a few bytes is not a caching artifact. Check for `U+FFFD`
(`grep -c $'\xef\xbf\xbd'`) before blaming anything else: splitting a base64 payload at a fixed
byte count cuts multi-byte UTF-8 sequences in half, and the editor then stores replacement
characters. `dist/` is the source of truth; the repo copy must match it byte for byte.
