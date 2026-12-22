"""Verify the launcher report against the tested Git revision and optional test logs."""
import argparse
import csv
from hashlib import sha256
import json
from pathlib import Path
import runpy

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
SOURCE = "88786886de4775c2ed7380acf109f2aa9dd495a9"


def check(condition, label):
    if not condition:
        raise ValueError(label)


def digest(data):
    return sha256(data).hexdigest()


def pinned(path, expected):
    data = path.read_bytes()
    check(digest(data) == expected, path)
    return data


def check_extras(reports, data):
    original = reports / "2026-12-21-raycast-acceptance-review" / "review.json"
    review = json.loads(pinned(original, "5c7366ce4b118f83025502cc2f855b1a39a0612f645d8cfab9808e5b0cf90f74"))
    raw = pinned(HERE / "commands.json", data["controlled"])
    commands = json.loads(raw)
    check(commands["source"] == SOURCE and commands["notices"]["files"] == data["packageFiles"], "Package")
    check(commands["notices"]["pack"] == data["packageNotices"], "Inventory")
    cases = {c["id"]: c for c in review["checks"] if c.get("namespace") == "reviewed"}
    extra = {"local-C04", "local-C06", "local-C07", "local-C08", "translate-C05", "translate-C11", "menu-C09"}
    check(len(cases) == 12 and set(commands["commands"]) == {"readiness-" + k for k in cases} | extra, "Cases")
    groups = 0
    for name, record in commands["commands"].items():
        phase, key = name.split("-")
        for label in ("command", "digest"):
            check(record[label] == cases[key][label], name)
        blocked = key in {"C12", "C13", "C14"}
        check(record["registrationRequired"] == blocked and record["ready"] != blocked, name)
        check(not blocked or not record["simulated"], name)
        check(phase == "readiness" or record["reportedSuccesses"] > 0, name)
        check(record["groupsStopped"] == (2 if phase == "menu" else 1), name)
        groups += record["groupsStopped"]
    check(groups == commands["control"]["stopped"] == 20, "Cleanup")
    check(len(commands["builds"]) == 9 and sum(commands["builds"].values()) == 142, "Reviewed files")

    # Reuse the offline archive reader with the new revision and its own package inventory.
    base = reports / "2026-12-22-launcher-package"
    if not __debug__:
        raise RuntimeError("The archive checks require assertions.")
    pinned(base / "verify.py", "7d3eba925c93011e546521255de27d6e82c4d7a6e492bebe8ecf509bd0378e1a")
    expected = json.loads(pinned(base / "verified.json", "a1cd16f4bef0dbd32a0f26c15870f5dfc81e50966d68bf6af32dc07c5fa5f6f8"))
    inspect = runpy.run_path(str(base / "verify.py"))["inspect"]
    inspect.__globals__.update(REVISION=SOURCE, SOURCE=HERE / "commands.json")
    checks, supplemental = inspect()
    check(checks == {**expected, "revision": SOURCE}, "Package changes")
    check(supplemental.encode() == (base / "google-translate.sha256").read_bytes(), "Translate index")

    skips = json.loads(pinned(HERE / "skips.json", data["supplement"]))
    suite = data["localSuite"]
    check(skips["revision"] == SOURCE, "Skip evidence")
    check(skips["macLog"] == suite["log"] and suite["passed"] == 7899 and not suite["failed"], "Root suite")
    check(len({s["test"] for s in skips["skipped"]}) == len(skips["skipped"]) == suite["skipped"] == 49, "Skips")
    check(skips["totals"] == {"Supplemental Mac pass": 38, "Needs Linux": 8, "Unrun": 3}, "Counts")
    for state, count in skips["totals"].items():
        check(sum(s["status"] == state for s in skips["skipped"]) == count, state)
    for item in skips["skipped"]:
        if "log" in item:
            key = item["log"]
            check(skips["supplemental"][key]["log"] == data["optional"][key]["log"], key)


def verify(logs=None, ledger=False):
    reports = ROOT / ".beads" / "reports"
    base = reports / "2026-12-18-raycast-overnight"
    reader = base / "verify.py"
    previous = reports / "2026-12-21-raycast-reconciliation" / "verify.py"
    pinned(reader, "88a20abadacbaf5e6e0eb411f99f41266cd3ba77b6e3eed37a51d3d56fe1a7c6")
    pinned(previous, "4bf8a6e30010362b732db417fe7b3de37ebc334be4f6b1b711463dd9862cf245")
    files = runpy.run_path(str(reader))["git_files"]
    old = runpy.run_path(str(previous))
    index = json.loads(pinned(base / "compatibility.json", "2eff3faf9fe1314b684eb69f16c49e5df3c314569b6ac528252e8b02ce706bee"))
    clauses = json.loads(pinned(base / "ledger.json", "686eee4c8216185beb82844557324cac197ad7edb2485597d8ab27c364364ffb"))
    data = json.loads(pinned(HERE / "checks.json", "a846ea3a4bae68089be9e3c706bc7e4f885f2306021f07c37eb3be5619b23b11"))
    check(data["revision"] == SOURCE and data["indexRevision"] == index["source"], "Revisions")
    check_extras(reports, data)
    view = data["renderer"]
    check(view["states"] == 153 and view["captures"] == 306 and view["errors"] == 0, "Gallery")
    check(view["revision"] == SOURCE and view["baseline"] == "cba61551fc48dc91c138dbb01797bd2f8376169f", "Renderer source")
    current = dict(files(ROOT, SOURCE, index["files"]))
    baseline = dict(files(ROOT, index["source"], index["files"]))
    check(len(current) == len(baseline) == len(index["files"]) == 217, "Source inventory")
    check(all(digest(baseline[k]) == v["sha256"] for k, v in index["files"].items()), "Index")
    updated = {k: digest(v) for k, v in current.items() if v != baseline[k]}
    check(len(updated) == 13 and data["changes"] == updated, "File changes")
    positions = {}
    for ref in index["references"]:
        key, path, start = ref["id"], ref["path"], ref["line"]
        target = data["lines"].get(key, start)
        lines = current[path].splitlines()
        source_line = baseline[path].splitlines()[start - 1]
        check(digest(source_line) == ref["sha256"] and lines[target - 1] == source_line, key)
        if key in data["lines"]:
            check(start != target and lines.count(source_line) == 1, key)
        positions[key] = f"{path}:{target}"
    check(set(data["lines"]) <= positions.keys() and len(data["lines"]) == 52, "Line changes")
    check(len(positions) == 510 and len(set(positions.values())) == 508, "Locations")
    check(sum(len(r["clauses"]) for r in index["references"]) == 629, "Links")
    rows = clauses["rows"]
    check(len(rows) == 131 and len({row["group"] for row in rows}) == 37, "Groups")
    for i, row in enumerate(rows):
        linked = {r["id"] for r in index["references"] if i in r["clauses"]}
        check(i == row["index"] and linked == set(row["source"] + row["tests"]), i)
    old["reconcile"](rows, data, positions, ledger)
    runs = pinned(HERE / "runs.tsv", data["runList"])
    entries = list(csv.DictReader(runs.decode().splitlines(), delimiter="\t"))
    check({item["tag"] for item in entries} == {f"case-{i:03d}" for i in range(135)}, "Logs")
    check(len(entries) == len({item["file"] for item in entries}) == 135, "Test files")
    tests = index["tests"]
    check(len(tests) == 250 and {t["title"] for t in tests} ==
          {t for row in rows for t in row["namedCases"]}, "Names")
    seen = set()
    for item in entries:
        name = item["file"]
        check(digest(current[name]) == item["sha256"], name)
        check(int(item["skipped"]) == int(name == "tests/raycast-compatibility-matrix.test.ts"), name)
        selected = {}
        for entry in item["catalog"].split(","):
            key, pos = map(int, entry.split("="))
            check(1 <= key <= len(tests) and key not in seen, entry)
            check(1 <= pos <= int(item["top"]) and pos not in selected, pos)
            check(tests[key - 1]["file"] == name, entry)
            seen.add(key)
            selected[pos] = tests[key - 1]["title"]
        if logs:
            old["check_log"](logs, item, selected)
    check(len(seen) == 250 and sum(int(e["pass"]) for e in entries) == 1928, "Test totals")
    if logs:
        for name in ("scratch-removed", "cleanup"):
            check(json.loads((logs / f"{name}.json").read_bytes())["removed"], name)
    if not ledger:
        print("Matched 19 controlled sessions, 38 supplemental passes and the known Translate file list discrepancy.")
        print("Verified 37 groups, 131 clauses, 510 references and 250 named tests.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--logs", type=Path, help="Verify the 135 original test logs as well")
    parser.add_argument("--ledger", action="store_true", help="Print the clause table")
    options = parser.parse_args()
    verify(options.logs, options.ledger)
