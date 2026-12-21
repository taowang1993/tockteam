"""Check the reference changes and reconstruct the clause ledger with Python 3.10+."""
import argparse
from collections import Counter
import csv
import hashlib
import json
from pathlib import Path
import re
import runpy
import sys

HERE = Path(__file__).resolve().parent
OLD = HERE.parent / "2026-12-18-raycast-overnight"
ART = HERE.parent / "2026-12-21-raycast-automatic-checks"


def check(value, label):
    if not value:
        raise ValueError(label)


def sha(data):
    return hashlib.sha256(data).hexdigest()


def pinned(path, digest):
    data = path.read_bytes()
    check(sha(data) == digest, path)
    return data


def references(index, ledger, change, files):
    paths = index["files"]
    original = dict(files(index["source"], paths))
    current = dict(files(change["revision"], paths))
    check(index["source"] == change["indexRevision"], "Index revision")
    check(all(sha(original[p]) == paths[p]["sha256"] for p in paths), "Original files")
    updated = {p: sha(data) for p, data in current.items() if data != original[p]}
    check(len(updated) == 10 and updated == change["changes"], "Changed files")
    refs = index["references"]
    check(len(paths) == len({r["path"] for r in refs}) == 217, "Source and test files")
    check(len(refs) == len({r["id"] for r in refs}) == 510, "Reference IDs")
    positions, moves = {}, {}
    by_file = {p: data.splitlines() for p, data in current.items()}
    for r in refs:
        key, path, line = r["id"], r["path"], r["line"]
        before = original[path].splitlines()[line - 1]
        check(sha(before) == r["sha256"], key)
        lines = by_file[path]
        if lines[line - 1:line] != [before]:
            check(lines.count(before) == 1, f"Missing or ambiguous {key}")
            moves[key] = lines.index(before) + 1
        positions[key] = f"{path}:{moves.get(key, line)}"
    check(moves == change["lines"] and len(moves) == 34, "Relocated lines")
    check(len(set(positions.values())) == 508, "Distinct locations")
    rows = ledger["rows"]
    check(len(rows) == 131 and len({r["group"] for r in rows}) == 37, "Clause count")
    for i, row in enumerate(rows):
        # Clause 54 lists e121 twice. Count each reference once per clause.
        check(row["index"] == i and set(row["source"] + row["tests"]) ==
              {r["id"] for r in refs if i in r["clauses"]}, i)
    check(sum(len(r["clauses"]) for r in refs) == 629, "Clause references")
    check({s for r in rows for s in r["namedCases"]} == {t["title"] for t in index["tests"]},
          "Named tests")
    receipts = list(ledger["receipts"].values())
    tracked = [r for r in receipts if r["location"] == "Git"]
    check(len(receipts) == 104 and len(tracked) == 60, "Historical receipts")
    archived = dict(files(index["original"]["commit"], sorted({r["file"] for r in tracked})))
    check(all(sha(archived[r["file"]]) == r["sha256"] for r in tracked), "Tracked receipts")
    check(all(r["status"] == "Matched" and r["sha256"] == r["observedSha256"]
              for r in receipts), "Recorded digests")
    return positions


def check_log(folder, entry, checks):
    tag = entry["tag"]
    tap = pinned(folder / f"{tag}.log", entry["tap"]).decode()
    start, end = (json.loads((folder / f"{tag}.{k}.json").read_bytes()) for k in ("start", "end"))
    check(start["command"][1:] == ["--test", "--test-reporter=tap", "--test-concurrency=1",
                                   entry["file"]] and start["pid"] == end["pid"] and
          end["log"] == entry["tap"] and end["retired"] and end["code"] == 0, tag)
    for k in ("pass", "skipped", "fail", "cancelled", "todo"):
        check(re.findall(rf"^# {k} (\d+)$", tap, re.M) == [entry.get(k, "0")], tag)
    top = re.findall(r"^ok (\d+) - (.+)$", tap, re.M)
    check([int(i) for i, _ in top] == list(range(1, int(entry["top"]) + 1)), tag)
    for pos, title in checks.items():
        check([int(i) for i, text in top if text == title] == [pos], title)


def runs(index, change, logs):
    data = pinned(HERE / "runs.tsv", change["runList"])
    entries = list(csv.DictReader(data.decode().splitlines(), delimiter="\t"))
    tests = index["tests"]
    check(len(tests) == len({t["title"] for t in tests}) == 250, "Catalog")
    check(len(entries) == len({e["file"] for e in entries}) == 135, "Individual runs")
    check({e["tag"] for e in entries} == {f"case-{i:03d}" for i in range(135)}, "Run tags")
    seen = set()
    for e in entries:
        path = e["file"]
        digest = change["changes"].get(path, index["files"][path]["sha256"])
        check(e["sha256"] == digest, path)
        check(int(e["skipped"]) == int(path == "tests/raycast-compatibility-matrix.test.ts"), path)
        chosen = {}
        for pair in e["catalog"].split(","):
            key, pos = map(int, pair.split("="))
            check(1 <= key <= len(tests) and key not in seen, pair)
            t = tests[key - 1]
            check(t["file"] == path and 1 <= pos <= int(e["top"]) and pos not in chosen, pair)
            seen.add(key)
            chosen[pos] = t["title"]
        if logs:
            check_log(logs, e, chosen)
    check(sum(int(e["pass"]) for e in entries) == 1927 and len(seen) == 250, "Pass totals")
    if logs:
        teardown = json.loads((logs / "cleanup.json").read_bytes())
        check(teardown["idle"] and teardown["removed"], "Cleanup")


def reconcile(rows, change, positions, display):
    ids = {k for row in rows for k in [row["beads"], *row["related"]]}
    tracker = change["tracker"]
    check(set(tracker) == ids and Counter(tracker.values()) ==
          {"closed": 23, "in_progress": 10, "blocked": 1}, "Issue snapshot")
    art = json.loads(pinned(ART / "results.json", change["artworkReport"]))["artwork"]
    check(sum(len(run["photos"]) for run in art.values()) == 37, "Artwork evidence")
    check([r["index"] for r in rows if r["implementation"] == "partial"] ==
          change["boundedArtwork"] == [110, 111], "Formerly partial")
    check([r["index"] for r in rows if r["exclusion"]] == [123, 124, 125], "Exclusions")
    counts = Counter()
    writer = csv.writer(sys.stdout, delimiter="\t", lineterminator="\n")
    if display:
        writer.writerow(["Index", "Group", "Clause", "Scope", "Named Passes", "Prior Desktop",
                         "Prior Installed", "Full Acceptance", "Owner and Related Issues", "Locations"])
    for row in rows:
        scope = row["implementation"]
        if row["index"] in change["boundedArtwork"]:
            scope = "implemented-within-cited-source-scope"
        counts[scope] += 1
        if display:
            writer.writerow([row["index"], row["group"], row["clause"], scope, len(row["namedCases"]),
                             row["branchHistory"]["desktop"], row["branchHistory"]["installed"],
                             row["requirementAcceptance"],
                             ", ".join(f"{k} ({tracker[k]})" for k in [row["beads"], *row["related"]]),
                             ", ".join(positions[k] for k in dict.fromkeys(row["source"] + row["tests"]))])
    check(counts == {"implemented-within-cited-source-scope": 123, "explicit-exclusion": 3,
                     "acceptance-only": 5}, "Scope totals")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--logs", type=Path, help="Also verify all original individual TAP logs")
    parser.add_argument("--ledger", action="store_true", help="Print the joined clause table as TSV")
    args = parser.parse_args()
    change = json.loads(pinned(HERE / "results.json",
                               "c69b0d0c6e02e8030f162798be5151a9592060782fa51889c55e64b860276272"))
    index = json.loads(pinned(OLD / "compatibility.json",
                              "2eff3faf9fe1314b684eb69f16c49e5df3c314569b6ac528252e8b02ce706bee"))
    ledger = json.loads(pinned(OLD / "ledger.json",
                               "686eee4c8216185beb82844557324cac197ad7edb2485597d8ab27c364364ffb"))
    helper = OLD / "verify.py"
    pinned(helper, "88a20abadacbaf5e6e0eb411f99f41266cd3ba77b6e3eed37a51d3d56fe1a7c6")
    git_files = runpy.run_path(str(helper))["git_files"]

    def blobs(rev, names):
        return git_files(HERE.parents[2], rev, names)

    positions = references(index, ledger, change, blobs)
    runs(index, change, args.logs)
    reconcile(ledger["rows"], change, positions, args.ledger)
    if not args.ledger:
        print("Verified 37 groups, 131 clauses, 510 reference IDs and 250 named passes.")
        if args.logs:
            print("Verified 135 individual TAP logs and cleanup.")
