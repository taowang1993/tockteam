"""Verify the current source report against the fixed December compatibility index."""
import argparse
import json
import runpy
from collections import Counter
from hashlib import sha256
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
PREVIOUS = HERE.parent / "2026-12-21-raycast-reconciliation"
INDEX = HERE.parent / "2026-12-18-raycast-overnight"
ACCEPTANCE = HERE.parent / "2026-12-21-raycast-acceptance-review"


def require(value, label):
    if not value:
        raise ValueError(label)


def checked(path, digest):
    content = path.read_bytes()
    require(sha256(content).hexdigest() == digest, path.name)
    return content


def verify(logs, ledger_mode):
    checked(PREVIOUS / "verify.py", "4bf8a6e30010362b732db417fe7b3de37ebc334be4f6b1b711463dd9862cf245")
    checked(INDEX / "verify.py", "88a20abadacbaf5e6e0eb411f99f41266cd3ba77b6e3eed37a51d3d56fe1a7c6")
    old = runpy.run_path(str(PREVIOUS / "verify.py"))
    git_files = runpy.run_path(str(INDEX / "verify.py"))["git_files"]
    index = json.loads(checked(INDEX / "compatibility.json", "2eff3faf9fe1314b684eb69f16c49e5df3c314569b6ac528252e8b02ce706bee"))
    ledger = json.loads(checked(INDEX / "ledger.json", "686eee4c8216185beb82844557324cac197ad7edb2485597d8ab27c364364ffb"))
    delta = json.loads(checked(HERE / "results.json", "a3d516890eff40eff16cbd79cced78d15d8627f4e322c707db7361c521809a2e"))
    data = json.loads(checked(HERE / "checks.json", "1dab97d9ac86fec5566180a62b63253e644d16a3f0d1c3302a76af95947bd339"))
    revision = delta["revision"]
    require(data["source"] == revision == "647dd3af88a5b05fb228f92de2c290d888465e03", "Revision")
    positions = old["references"](index, ledger, delta, lambda ref, paths: git_files(ROOT, ref, paths))
    # Keep the historical verifier and its results immutable. Supply this run's TSV.
    old["runs"].__globals__["HERE"] = HERE
    old["runs"](index, delta, logs)
    old["reconcile"](ledger["rows"], delta, positions, ledger_mode)
    original = json.loads((ACCEPTANCE / "review.json").read_bytes())
    require(set(data["reviewed"]) == {item["id"] for item in original["originalItems"]}, "Original items")
    require(Counter(data["reviewed"].values()) == {"closed": 4, "in_progress": 8, "blocked": 1}, "Status")
    require([(run["source"], run["passes"], run["skips"], run["failed"], run["cancelled"])
             for run in data["ci"]] == [(revision, 7890, 49, 0, 0), (data["review"], 7891, 49, 0, 0)], "Root suites")
    require({k: v["passed"] for k, v in data["checks"].items()} == {
        "inventory": 2, "artwork": 5, "owned": 27, "appinfo": 9, "idle": 1, "packages": 21, "bundled": 26, "translate": 1,
    }, "Optional checks")
    pack = data["notices"]
    require(len(pack["files"]) == pack["pack"]["verified"] == 54, "Package files")
    require(sum(len(x["members"]) for x in pack["archives"].values()) == 11, "Archive members")
    commands = data["commands"]
    expected = {x["id"]: x for x in original["checks"] if x.get("namespace") == "reviewed"}
    require(len(expected) == 12 and set(commands) == {"readiness-" + k for k in expected} | {
        "local-C04", "local-C06", "local-C07", "local-C08", "translate-C05", "translate-C11", "menu-C09",
    }, "Command runs")
    for key, entry in commands.items():
        phase, case = key.split("-")
        for field in ("command", "digest"):
            require(entry[field] == expected[case][field], key)
        blocked = case in {"C12", "C13", "C14"}
        require(entry["registrationRequired"] == blocked and entry["ready"] != blocked, key)
        require(not blocked or not entry["simulated"], key)
        require(phase == "readiness" or entry["reportedSuccesses"] > 0, key)
        require(entry["groupsStopped"] == (2 if phase == "menu" else 1), key)
    require(len(data["builds"]) == 9 and sum(data["builds"].values()) == 142, "Reviewed files")
    require(len(data["removed"]) == 7 and all(data["removed"].values()), "Run cleanup records")
    if not ledger_mode:
        print("Verified 131 clauses, 510 references, 250 named passes and 19 controlled command records.")
        if logs:
            print("Verified the original TAP logs for all 135 files and the cleanup report.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--logs", type=Path, help="Also verify the original individual TAP logs")
    parser.add_argument("--ledger", action="store_true", help="Print all clauses and their evidence as TSV")
    options = parser.parse_args()
    verify(options.logs, options.ledger)
