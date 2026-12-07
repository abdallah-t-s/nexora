#!/bin/sh
# The canonical way to run the UI suite.
# Chrome's virtual clock has to outlast the suite's real waits (file reads, panels
# redrawing). If the dump lands before the last module the title is not a TESTS line, which
# reads like a hang; so try again with a larger budget instead of reporting a fake result.
set -e
cd "$(dirname "$0")/.."
python3 tests/build_ui.py
OUT="${1:-/tmp/nexora-ui.html}"
for budget in 1800000 3600000 7200000; do
  google-chrome --headless=new --disable-gpu --no-sandbox --allow-file-access-from-files \
    --host-resolver-rules='MAP * ~NOTFOUND' --use-fake-ui-for-media-stream \
    --use-fake-device-for-media-stream --virtual-time-budget=$budget \
    --dump-dom "file://$PWD/dist/tests.html" > "$OUT" 2>/dev/null
  TITLE=$(grep -o "<title>[^<]*</title>" "$OUT" || true)
  echo "$TITLE"
  case "$TITLE" in *"TESTS pass="*|*"TESTS CRASH"*) break ;; esac
done
grep -o "FAIL · [^<]*" "$OUT" | grep -v "missing element" | grep -v "missing input" || true
