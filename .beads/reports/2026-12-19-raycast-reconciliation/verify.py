"""Verify the focused run offline with Python 3.10+ and the recorded Git objects."""
import argparse
import csv
import hashlib
import json
from pathlib import Path
import re
import runpy

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
PRIOR = HERE.parent / "2026-12-18-raycast-overnight"
REV = "3947369cdbc1404fb8bb95e18ad0f0e41ecb7bfd"


def check(ok, why):
    if not ok:
        raise ValueError(why)


def sha(data):
    return hashlib.sha256(data).hexdigest()


def pinned(path, expected):
    data = path.read_bytes()
    check(sha(data) == expected, str(path))
    return data


def check_bindings(index, ledger, blobs):
    # Identify references by ID. Two pairs intentionally point at shared lines.
    refs = index["references"]
    rows = ledger["rows"]
    check(len(rows) == 131 and len({r["group"] for r in rows}) == 37, "Clause coverage")
    check(len(refs) == len({r["id"] for r in refs}) == 510, "Reference count")
    check(len(index["files"]) == len({r["path"] for r in refs}) == 217, "File count")
    for i, row in enumerate(rows):
        check(row["index"] == i and set(row["source"] + row["tests"]) ==
              {r["id"] for r in refs if i in r["clauses"]}, f"Clause {i}")
    check(sum(len(r["clauses"]) for r in refs) == 629, "Link count")
    check({s for row in rows for s in row["namedCases"]} == {t["title"] for t in index["tests"]},
          "Cases differ from ledger")
    original = index["original"]
    catalog = original["directory"] + "coordinates.json"
    coords = blobs(original["commit"], [catalog])[catalog]
    check(sha(coords) == original["coordinates"], "Original catalog changed")
    entries = {r["id"]: r for r in json.loads(coords)}
    source = blobs(REV, index["files"])
    previous = blobs(index["source"], index["files"])
    changes = set()
    for file, data in previous.items():
        check(sha(data) == index["files"][file]["sha256"], file)
        if data != source[file]:
            changes.add(file)
    check(len(changes) == 6, "Changed files")
    positions = set()
    moved = relocated = edits = 0
    for ref in refs:
        file, n, key = ref["path"], ref["line"], ref["id"]
        entry = entries[key]
        check(all(ref[k] == entry[k] for k in ("path", "kind", "clauses", "cases")), key)
        before = previous[file].splitlines()[n - 1]
        check(sha(before) == ref["sha256"], key)
        lines = source[file].splitlines()
        if key == "e315":
            check(b"timeout: 45_000" in before, key)
            check(sha(before.replace(b"timeout: 45_000", b"timeout: 20000")) == entry["sha256"], key)
            edits += 1
        else:
            check(sha(before) == entry["sha256"], key)
        if lines[n - 1:n] != [before]:
            check(lines.count(before) == 1, f"Ambiguous move for {key}")
            n = lines.index(before) + 1
            relocated += 1
        moved += n != entry["line"]
        positions.add((file, n))
    check((len(positions), moved, relocated, edits) == (508, 80, 32, 1), "Line movement")
    records = list(ledger["receipts"].values())
    tracked = [r for r in records if r["location"] == "Git"]
    check(len(records) == 104 and len(tracked) == 60, "Historical evidence")
    data = blobs(original["commit"], sorted({r["file"] for r in tracked}))
    for r in tracked:
        check(sha(data[r["file"]]) == r["sha256"], r["file"])
    check(all(r["status"] == "Matched" and r["observedSha256"] == r["sha256"]
              for r in records), "Receipt index")


def check_logs(root, row, cases, selected):
    file, tag = row["file"], row["run"]
    folder = root / ("individual-mujklryh" if tag.startswith("file-") else "controlled-pu3ltmvk")
    tap = pinned(folder / (tag + ".log"), row["tapSHA256"]).decode()
    begin, end = [json.loads((folder / f"{tag}.{phase}.json").read_bytes())
                  for phase in ("start", "end")]
    check(begin["command"][-1] == file and "--test" in begin["command"] and
          begin["pid"] == end["pid"] and end["log"] == row["tapSHA256"] and
          end["retired"] and end["code"] == int(row["fail"] != "0"), tag)
    for label, value in (("pass", row["pass"]), ("fail", row["fail"]), ("skipped", row["skip"]),
                         ("cancelled", "0"), ("todo", "0")):
        check(re.findall(rf"^# {label} (\d+)$", tap, re.M) == [value], tag)
    if selected:
        titles = re.findall(r"^ok (\d+) - (.+)$", tap, re.M)
        check([int(pos) for pos, _ in titles] == list(range(1, int(row["top"]) + 1)), tag)
        check(len(re.findall(r"^[ \t]*ok \d+ - .+$", tap, re.M)) == int(row["pass"]), tag)
        for pos, title in cases.items():
            check([int(i) for i, s in titles if s == title] == [pos], title)


def check_runs(index, blobs, root):
    raw = pinned(HERE / "runs.tsv", "1e43242a72f445e2cfdc18bc0a7303d081588d1bf13fa9bb3a6a9ee23edf2f5b")
    runs = list(csv.DictReader(raw.decode().splitlines(), delimiter="\t"))
    files = blobs(REV, sorted({r["file"] for r in runs}))
    named = index["tests"]
    check(len(named) == len({t["title"] for t in named}) == 250, "Named tests")
    check(len({t["file"] for t in named}) == 135, "Named files")
    passed, first, seen = {}, {}, set()
    for r in runs:
        file = r["file"]
        check(sha(files[file]) == r["sourceSHA256"], file)
        ok, bad, skipped, top = [int(r[k]) for k in ("pass", "fail", "skip", "top")]
        cases = {}
        if r["catalog"] != "-":
            for pair in r["catalog"].split(","):
                key, pos = map(int, pair.split("="))
                check(1 <= key <= len(named) and key not in seen, pair)
                t = named[key - 1]
                check(t["file"] == file and 1 <= pos <= top and pos not in cases, file)
                seen.add(key)
                cases[pos] = t["title"]
        selected = bad == skipped == 0
        check(file not in passed, f"Repeated pass for {file}")
        if selected:
            check(0 < top <= ok, file)
            passed[file] = ok
        else:
            check(not cases and top == 0 and file not in first, file)
            first[file] = (ok, bad, skipped)
        if root:
            check_logs(root, r, cases, selected)
    check(len(first) == 6 and tuple(map(sum, zip(*first.values()))) == (44, 1, 28), "Retries")
    check(first.keys() <= passed.keys() and len(passed) == 221 and sum(passed.values()) == 2531,
          "File totals")
    check(len(seen) == 250, "Missing named passes")


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--logs", type=Path, help="Also compare the original private TAP logs")
    args = cli.parse_args()
    helper = PRIOR / "verify.py"
    pinned(helper, "88a20abadacbaf5e6e0eb411f99f41266cd3ba77b6e3eed37a51d3d56fe1a7c6")
    git_files = runpy.run_path(str(helper))["git_files"]

    def blobs(rev, names):
        return dict(git_files(ROOT, rev, names))

    index = json.loads(pinned(PRIOR / "compatibility.json",
                              "2eff3faf9fe1314b684eb69f16c49e5df3c314569b6ac528252e8b02ce706bee"))
    ledger = json.loads(pinned(PRIOR / "ledger.json",
                               "686eee4c8216185beb82844557324cac197ad7edb2485597d8ab27c364364ffb"))
    check_bindings(index, ledger, blobs)
    check_runs(index, blobs, args.logs)
    print("Verified 131 clauses, 510 references, 250 named passes and 2,531 passes in 221 files.")
    if args.logs:
        print("Matched all 227 TAP logs, including six superseded runs.")
