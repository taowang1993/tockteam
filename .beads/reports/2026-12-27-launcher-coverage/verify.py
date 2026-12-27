"""Reconcile the December 27 launcher coverage snapshot with local Git (Python 3.10+)."""
from collections import Counter
from difflib import SequenceMatcher
from hashlib import sha256
import json
from pathlib import Path
import runpy
import subprocess

HERE = Path(__file__).resolve().parent
REPO = HERE.parents[2]
ARCHIVE = ".beads/reports/2026-12-18-raycast-overnight"
REVIEW = ".beads/reports/2026-12-26-launcher-verification"
SOURCE = "dcbe23f5da1769af112eb5f614721ed7b3c98ce3"
SNAPSHOT = "a6107367c307e70ecd11fcd17baa67f85482e581"
CASES = "9ff3378c93d86425e05959ce94c977fe1bffc2d3b849a5e5368c939932e87a9e"


def need(ok, message):
    if not ok:
        raise ValueError(message)


def digest(data):
    return sha256(data).hexdigest()


def git(*args):
    return subprocess.check_output(
        ["git", "--no-replace-objects", "--no-lazy-fetch", *args], cwd=REPO, timeout=60
    )


def pinned(name, revision=SNAPSHOT):
    return git("show", f"{revision}:{name}")


def check_cases(index, data):
    """Require one successful output line per title and one title per line."""
    files = {item["title"]: item["file"] for item in index["tests"]}
    need(len(files) == len(index["tests"]) == 250, "Ambiguous catalog titles")
    need(data["source"] == SOURCE, "Wrong test revision")
    runs = data["runs"]
    need(set(runs) == {"ci"} | {f"case{i}" for i in range(9)}, "Missing runs")
    for name, run in runs.items():
        result = run["totals"]
        need(result["tests"] == result["pass"] + result["skipped"], name)
        need(all(result[key] == 0 for key in ("fail", "cancelled", "todo")), name)
    need(sum(r["totals"]["pass"] for k, r in runs.items() if k != "ci") == 158, "Focused runs")
    passed, seen = {}, set()
    for row in data["passed"]:
        title, name, line = row["title"], row["run"], row["line"]
        need(row["status"] == "passed" and title in files and title not in passed, title)
        need(name in runs and type(line) is int and 1 <= line <= runs[name]["lines"], title)
        need((name, line) not in seen, "Duplicate test result")
        if name != "ci":
            need(runs[name]["file"] == files[title], "Wrong focused file")
        seen.add((name, line))
        passed[title] = row
    need(passed.keys() == files.keys(), "Missing test results")
    counts = Counter(r["run"] for r in passed.values())
    need(counts == {"ci": 237, "case0": 3, "case1": 4, "case2": 2, "case3": 4}, "Run split")
    return passed


def evidence():
    index = json.loads(pinned(f"{ARCHIVE}/compatibility.json"))
    summary = json.loads(pinned(f"{REVIEW}/results.json"))
    payload = (HERE / "cases.json").read_bytes()
    need(digest(payload) == CASES, "Changed result extract")
    data = json.loads(payload)
    need(data["source"] == summary["source"], "Review revision")
    need(data["indexSha256"] == summary["localReceiptSha256"]["index"], "Index receipt")
    need(data["runs"]["ci"]["totals"] == summary["coverage"]["rootSuite"], "Main suite")
    return index, check_cases(index, data)


if __name__ == "__main__":
    _, cases = evidence()
    print(f"Confirmed {len(cases)} distinct named test records at {SOURCE[:8]}.")
    print("Offline evidence check only. No tests or native actions were repeated.")
