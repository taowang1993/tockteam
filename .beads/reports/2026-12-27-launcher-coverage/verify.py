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



BOOK = ".beads/reports/2026-12-14-raycast-tinycast-coverage"
TINYCAST = "6fc6aa1b909ca24e3cd25e35c078a7c808ca34a9"


def manifest(rev, paths):
    result = {}
    for entry in git("ls-tree", "-rz", rev, "--", *paths).split(b"\0"):
        if entry:
            head, name = entry.split(b"\t", 1)
            mode, kind, oid = head.split()
            need(mode == b"100644" and kind == b"blob", name)
            result[name.decode()] = oid.decode()
    return result


def provenance(frozen, paths):
    # First-parent history identifies the integration commit, including a merge.
    log = git("log", "--first-parent", "--no-renames", "--name-only", "--format=:%H",
              "-z", f"{frozen}..{SOURCE}")
    latest = {}
    for field in log.decode().split("\0"):
        field = field.lstrip("\n")
        if field.startswith(":"):
            commit = field[1:]
        elif field in paths:
            latest.setdefault(field, commit)
    return latest


def inventory(index):
    catalog = index["original"]
    roster = catalog["commit"]
    proof = json.loads(pinned(f"{BOOK}/proof.json", roster))
    need(proof["tinycast"] == TINYCAST, "Tinycast scope")
    pin = proof["inputs"]["frozen"]
    payload = pinned(pin["path"], pin["commit"])
    need(digest(payload) == pin["sha256"], "Frozen ledger")
    pins = {r["path"]: r["sha256"] for r in json.loads(payload)["sourcePins"]}

    def original(name):
        payload = pinned(catalog["directory"] + name + ".json", roster)
        need(digest(payload) == catalog[name], name)
        return json.loads(payload)

    old_tests = {(c["file"], c["name"]) for c in original("cases")}
    tests = {(c["file"], c["title"]) for c in index["tests"]}
    need(tests == old_tests and len(tests) == 250, "Named test inventory")
    refs = index["references"]
    old_refs = original("coordinates")
    need(len(refs) == len(old_refs) == len({r["id"] for r in refs}) == 510, "Reference IDs")
    for old, ref in zip(old_refs, refs):
        key = ref["id"]
        need(all(ref[k] == old[k] for k in ("id", "kind", "path", "cases", "clauses")), key)
        need(ref["catalogLine"] == old["line"], key)
        need((ref["sha256"] == old["sha256"]) == (key != "e315"), key)
    return proof["sources"], pins


def ownership(index):
    history, pins = inventory(index)
    files = index["files"]
    names = sorted(pins.keys() | files.keys())
    need((len(pins), len(files), len(names)) == (758, 217, 798), "Custody set")
    summary = json.loads(pinned(f"{REVIEW}/results.json"))
    paste = json.loads(pinned(f"{REVIEW}/clipboard-paste-live.json"))
    sources = dict(frozen=history["frozen"], catalog=history["catalog"],
                   december18=index["source"], hosted=summary["installed"]["source"],
                   tested=SOURCE, paste=paste["source"], snapshot=SNAPSHOT)
    trees = {k: manifest(rev, names) for k, rev in sources.items()}
    current = trees["tested"]
    need(len(current) == 798 and trees["paste"] == current == trees["snapshot"], "Review scope")
    need(not git("diff", "--name-only", SOURCE, SNAPSHOT, "--", ".", ":(exclude).beads/reports"),
         "Unexpected changes outside reports")
    hosted_diff = git("diff", "--name-only", sources["hosted"], SOURCE, "--", ".",
                      ":(exclude).beads/reports").decode().splitlines()
    need(set(hosted_diff) == {
        ".agents/references/architecture.md", ".agents/references/usage.md",
        "scripts/ueli/evidence/installed-linux.json", "scripts/ueli/evidence/installed-macos.json",
        "scripts/ueli/evidence/installed-windows.json", "scripts/ueli/installed-evidence-catalog.json",
        "tests/user-raycast-menu-refresh-owner.test.ts", "tests/user-raycast-refresh-settings-main.test.ts"
    }, "Hosted source differences")

    helper = REPO / ARCHIVE / "verify.py"
    need(helper.read_bytes() == pinned(f"{ARCHIVE}/verify.py"), "Changed Git helper")
    blobs = runpy.run_path(str(helper))["git_files"]
    for path, content in blobs(REPO, sources["frozen"], pins):
        need(digest(content) == pins[path], path)
    baseline = dict(blobs(REPO, sources["december18"], files))
    tested = dict(blobs(REPO, SOURCE, files))
    old = dict(blobs(REPO, sources["catalog"], files))
    paths = {p: dict(blob=current[p], frozenPin=p in pins, lines={}) for p in names}
    moved, locations = {}, set()
    by_path = {p: [] for p in files}
    for ref in index["references"]:
        by_path[ref["path"]].append(ref)
    for path, refs in by_path.items():
        need(refs and digest(baseline[path]) == files[path]["sha256"], path)
        before, after = baseline[path].splitlines(), tested[path].splitlines()
        catalog = old[path].splitlines()
        if before == after:
            offsets = {}
        else:
            blocks = SequenceMatcher(None, before, after, autojunk=False).get_matching_blocks()
            offsets = {i: b + i - a for a, b, n in blocks for i in range(a, a + n)}
        for ref in refs:
            key, i = ref["id"], ref["line"] - 1
            j = i if before == after else offsets.get(i)
            need(j is not None and 0 <= i < len(before), key)
            need(digest(before[i]) == ref["sha256"] == digest(after[j]), key)
            original_line = catalog[ref["catalogLine"] - 1]
            if key == "e315":
                original_line = original_line.replace(b"timeout: 20000", b"timeout: 45_000")
            need(original_line == after[j], key)
            paths[path]["lines"][key] = j + 1
            locations.add((path, j + 1))
            if i != j:
                moved[key] = j + 1
    need(len(moved) == 81 and len(locations) == 508, "Projected locations")
    need(digest(json.dumps(moved, sort_keys=True).encode()) == summary["coverage"]["movesSha256"],
         "December 26 offsets")

    def diff(key):
        return {p: trees[key].get(p) for p in names if current[p] != trees[key].get(p)}

    frozen, base, hosted = diff("frozen"), diff("december18"), diff("hosted")
    latest = provenance(sources["frozen"], current)
    need(latest.keys() == frozen.keys(), "Missing integration commits")
    need((len(frozen), len(base), len(hosted)) == (425, 83, 2), "Scope differences")
    need([len(d.keys() & files.keys()) for d in (frozen, base, hosted)] == [118, 21, 0],
         "Cited file differences")
    return dict(tinycast=TINYCAST, sources=sources, hostedChangesOutsideReports=hosted_diff,
                paths=paths, fromFrozen={p: dict(blob=oid, integratedBy=latest[p])
                                        for p, oid in frozen.items()},
                fromDecember18=base, fromHosted=hosted)


def encoded(data):
    """Keep each path or record on a separate line for review."""
    fields = []
    for name, items in data.items():
        if isinstance(items, dict):
            body = ",\n".join("    " + json.dumps(k) + ": " + json.dumps(v, ensure_ascii=False)
                              for k, v in items.items())
            value = "{\n" + body + "\n  }"
        else:
            value = json.dumps(items, ensure_ascii=False)
        fields.append("  " + json.dumps(name) + ": " + value)
    return ("{\n" + ",\n".join(fields) + "\n}\n").encode()

if __name__ == "__main__":
    index, cases = evidence()
    print(f"Confirmed {len(cases)} distinct named test records at {SOURCE[:8]}.")
    owners = ownership(index)
    need((HERE / "ownership.json").read_bytes() == encoded(owners), "Source inventory")
    print("Verified 798 files, 510 citations and 425 changes from the frozen snapshot.")
    print("Offline evidence check only. No tests or native actions were repeated.")
