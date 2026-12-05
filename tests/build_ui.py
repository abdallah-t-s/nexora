#!/usr/bin/env python3
"""Assemble dist/tests.html from tests/ui/_head.html, every NN-module.js file in
numeric order, and tests/ui/_tail.html. One file per module keeps each module's
assertions together; the harness prints a pass/fail line per module."""
import pathlib
import re
import subprocess
import tempfile

root = pathlib.Path(__file__).resolve().parent
ui = root / "ui"
parts = [(ui / "_head.html").read_text(encoding="utf-8")]
for f in sorted(ui.glob("[0-9][0-9]-*.js")):
    parts.append(f.read_text(encoding="utf-8"))
parts.append((ui / "_tail.html").read_text(encoding="utf-8"))
html = "".join(p if p.endswith("\n") else p + "\n" for p in parts)
out = root.parent / "dist" / "tests.html"
out.write_text(html, encoding="utf-8")
print("wrote", out, "from", len(parts) - 2, "module files")

# Guard: every module file is concatenated into one function scope, so a duplicated
# top-level const silently kills the whole run (the page just stays on "running…").
# Syntax-check the assembled script before anyone runs it.
m = re.search(r"<script>(.*?)</script>", html, re.S)
if not m:
    print("HARNESS BUILD ERROR: no <script> block found")
    raise SystemExit(1)
with tempfile.NamedTemporaryFile("w", suffix=".js", delete=False) as fh:
    fh.write(m.group(1))
    tmp = fh.name
chk = subprocess.run(["node", "--check", tmp], capture_output=True, text=True)
if chk.returncode != 0:
    print("HARNESS SYNTAX ERROR:\n" + chk.stderr.strip())
    raise SystemExit(1)
print("harness syntax ok")
