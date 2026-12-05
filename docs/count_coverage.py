#!/usr/bin/env python3
"""Count the statuses in docs/COVERAGE.md and check they add up.

The percentages this project reports rest on the tables in COVERAGE.md, so the totals must be
derived from those tables instead of typed by hand. This script reads every status row, expands
the ranged rows (`5.4-5.7`, `9.8-9.12, 9.14, 9.16-9.18`), counts each status, and compares the
result with the Totals section at the end of the file and with the module numbers the
specification actually uses.

    python3 docs/count_coverage.py           # print the count
    python3 docs/count_coverage.py --check   # print, and exit 1 if the doc disagrees with itself
"""
import pathlib
import re
import sys

DOC = pathlib.Path(__file__).parent / "COVERAGE.md"

# The numbered modules in the specification this platform is built against:
# sections 4 to 9, then the platform systems 10 to 15.
SPEC_RANGES = [("4", 1, 13), ("5", 1, 8), ("6", 1, 17), ("7", 1, 5), ("8", 1, 8), ("9", 1, 18)]
SPEC_SINGLES = ["10", "11", "12", "13", "14", "15"]

WORKING, LIMITED, NEEDS = "working", "limited", "needs"


def spec_ids():
    ids = []
    for major, first, last in SPEC_RANGES:
        ids += ["%s.%d" % (major, i) for i in range(first, last + 1)]
    return ids + SPEC_SINGLES


def expand(cell):
    """'9.8-9.12, 9.14, 9.16-9.18' -> ['9.8', ..., '9.12', '9.14', '9.16', ..., '9.18']"""
    out = []
    for token in re.split(r"[,\s]+", cell.strip()):
        if not token:
            continue
        token = token.replace("\u2013", "-")
        m = re.fullmatch(r"(\d+)\.(\d+)-(\d+)\.(\d+)", token)
        if m:
            a, b, c, d = int(m.group(1)), int(m.group(2)), int(m.group(3)), int(m.group(4))
            if a != c:
                raise ValueError("range crosses a section: " + token)
            out += ["%d.%d" % (a, i) for i in range(b, d + 1)]
            continue
        if re.fullmatch(r"\d+(\.\d+)?", token):
            out.append(token)
            continue
        raise ValueError("cannot read a module number: " + token)
    return out


def status_of(cell):
    text = cell.strip().lower()
    if text.startswith("needs a server"):
        return NEEDS
    if text.startswith("working"):
        return WORKING
    if text.startswith("limited"):
        return LIMITED
    return None


def read_rows():
    rows = []
    for line in DOC.read_text(encoding="utf-8").splitlines():
        if not line.strip().startswith("|"):
            continue
        cells = [c.strip() for c in line.strip().strip("|").split("|")]
        if len(cells) < 3:
            continue
        status = status_of(cells[2])
        if not status:
            continue
        if not re.match(r"^\d", cells[0]):
            continue
        rows.append((cells[0], cells[1], status))
    return rows


def count():
    found = {}
    for cell, name, status in read_rows():
        for module_id in expand(cell):
            if module_id in found:
                raise ValueError("module listed twice: " + module_id)
            found[module_id] = (status, name)
    return found


def stated_totals():
    text = DOC.read_text(encoding="utf-8")
    block = text.split("## Totals", 1)[-1]
    numbers = {}
    for key, pattern in (("working", r"Working: (\d+)"), ("limited", r"Limited: (\d+)"),
                         ("needs", r"Needs a server: (\d+)")):
        m = re.search(pattern, block)
        numbers[key] = int(m.group(1)) if m else None
    return numbers


def main(argv):
    found = count()
    tallies = {WORKING: 0, LIMITED: 0, NEEDS: 0}
    for status, _ in found.values():
        tallies[status] += 1
    total = len(found)
    expected = spec_ids()
    missing = [i for i in expected if i not in found]
    extra = [i for i in found if i not in expected]

    print("modules in the specification: %d" % len(expected))
    print("modules listed in COVERAGE.md: %d" % total)
    print("  Working        %3d  (%.0f%%)" % (tallies[WORKING], 100.0 * tallies[WORKING] / total))
    print("  Limited        %3d  (%.0f%%)" % (tallies[LIMITED], 100.0 * tallies[LIMITED] / total))
    print("  Needs a server %3d  (%.0f%%)" % (tallies[NEEDS], 100.0 * tallies[NEEDS] / total))
    if missing:
        print("MISSING from the doc: " + ", ".join(missing))
    if extra:
        print("NOT IN the spec: " + ", ".join(extra))

    ok = not missing and not extra
    if "--check" in argv:
        stated = stated_totals()
        for key in (WORKING, LIMITED, NEEDS):
            if stated[key] != tallies[key]:
                print("TOTALS WRONG: %s says %s, the tables count %d" % (key, stated[key], tallies[key]))
                ok = False
        if "Working: %d modules" % tallies[WORKING] not in DOC.read_text(encoding="utf-8"):
            print("TOTALS WRONG: the Working line is not %d" % tallies[WORKING])
            ok = False
        print("COVERAGE " + ("PASS" if ok else "FAIL"))
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
