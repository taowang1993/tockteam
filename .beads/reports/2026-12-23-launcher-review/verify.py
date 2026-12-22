"""Recheck the review from the repository root without starting Desktop or using the network."""
import io
import json
import subprocess
import sys
from collections import Counter
from hashlib import sha256
from pathlib import Path

HERE = Path(__file__).resolve().parent
SOURCE = "6c4b3886c1561f30fccaf8710dec4402df609f20"
RECORDS = "ec479ca54c5bf991f7da8d855e84e88f2230b421"
CI_RUN = 51122234669
INSTALL_RUN = 51131918244


def check(value, label):
    if not value:
        raise ValueError(label)


def digest(data):
    return sha256(data).hexdigest()


def git(*args, payload=None):
    return subprocess.check_output(["git", "--no-replace-objects", "--no-lazy-fetch", *args],
                                   input=payload, timeout=90)


def blobs(revision, names):
    request = "".join(f"{revision}:{name}\n" for name in names)
    stream = io.BytesIO(git("cat-file", "--batch", payload=request.encode()))
    for name in names:
        fields = stream.readline().split()
        check(len(fields) == 3 and fields[1] == b"blob", name)
        content = stream.read(int(fields[2]))
        check(len(content) == int(fields[2]) and stream.read(1) == b"\n", name)
        yield name, content
    check(not stream.read(), "Unexpected Git data")


def anchors(summary):
    root = ".beads/reports/2026-12-18-raycast-overnight/"
    index = json.loads(git("show", f"{SOURCE}:{root}compatibility.json"))
    ledger = json.loads(git("show", f"{SOURCE}:{root}ledger.json"))
    check((index["groups"], index["clauses"], len(ledger["exclusions"])) == (37, 131, 3), "Scope")
    paths = index["files"]
    original = dict(blobs(index["source"], paths))
    current = dict(blobs(SOURCE, paths))
    check(len(paths) == 217 and all(digest(original[p]) == paths[p]["sha256"] for p in paths), "Index")
    changed = {k: digest(v) for k, v in current.items() if v != original[k]}
    check(changed == summary["changed"] and len(changed) == 16, "Source changes")
    before = {k: v.splitlines() for k, v in original.items()}
    after = {k: v.splitlines() for k, v in current.items()}
    moves, positions = {}, {}
    for row in index["references"]:
        key, path, n = row["id"], row["path"], row["line"]
        line = before[path][n - 1]
        check(digest(line) == row["sha256"] and key not in positions, key)
        if after[path][n - 1:n] != [line]:
            check(after[path].count(line) == 1, f"Missing or ambiguous {key}")
            moves[key] = after[path].index(line) + 1
        positions[key] = (path, moves.get(key, n))
    check(moves == summary["lines"] and len(moves) == 53, "Relocated references")
    check(len(positions) == 510 and len(set(positions.values())) == 508, "Anchor count")
    tests = index["tests"]
    check(len(tests) == summary["cases"] == 250, "Named cases")
    check(len({row["file"] for row in tests}) == summary["caseFiles"] == 135, "Named files")
    check((summary["passed"], summary["skipped"]) == (1929, 1), "File totals")


def installations(proof):
    check(git("rev-parse", RECORDS + "^").decode().strip() == SOURCE, "Record parent")
    delta = git("diff", "--name-only", SOURCE, RECORDS).decode().splitlines()
    check(len(delta) == 6 and sorted(proof["checksums"]) == delta, "Record paths")
    contents = dict(blobs(RECORDS, delta))
    check({k: digest(v) for k, v in contents.items()} == proof["checksums"], "Record digests")
    catalog = json.loads(contents["scripts/ueli/installed-evidence-catalog.json"])
    rows = catalog["rows"]
    check(len({r["id"] for r in rows}) == len(rows) == 27, "Installation count")
    check(Counter(r["platform"] for r in rows) == {"macOS": 12, "Windows": 7, "Linux": 8}, "Platforms")
    check(catalog["publication"] and all(v is False for v in catalog["publication"].values()), "Publication")
    for row in rows:
        ref = row["evidence"]
        data = contents[ref["reference"]]
        report = json.loads(data)
        check(ref["reportSha256"] == digest(data), row["id"])
        check(report["sourceCommit"] == ref["commit"] == SOURCE, "Report source")
        check(report["result"] == ref["result"] == "passed", row["id"])
        check(report["version"] == ref["version"] and report["platform"] == ref["platform"], row["id"])
        check(report["cleanup"]["processTreesGone"] and report["cleanup"]["temporaryInstallRemoved"], "Cleanup")
        check(report["cleanup"]["smokeRootRemoved"] is (row["platform"] == "macOS"), "Upload folders")
        receipt = proof["archives"][row["platform"]]
        check(receipt["reportSha256"] == ref["reportSha256"], "Downloaded report")
    check(proof["commit"] == RECORDS and proof["source"] == SOURCE, "Tested and recorded revisions")
    check(proof["install"] == INSTALL_RUN and proof["ci"] == CI_RUN, "GitHub run IDs")
    check(proof["prior"] == 50957292958, "Linux recovery run")
    check(len(proof["refused"]) == 10, "Negative checks")
    for attribution, count in (("ciJobs", 6), ("installJobs", 3)):
        jobs = proof[attribution]
        check(len({j["id"] for j in jobs}) == len(jobs) == count, attribution)
        check(all(j["conclusion"] == "success" for j in jobs), attribution)


def selection(data):
    extra = data["separate"]
    revision = extra["source"]
    check(not git("diff", "--name-only", SOURCE, revision, "--", "tests", "scripts/ci-root-tests.mjs",
                  ".github/workflows/ci.yml"), "Same test inputs")
    files = git("ls-tree", "--name-only", f"{SOURCE}:tests").decode().splitlines()
    tests = {name for name in files if name.endswith((".test.ts", ".test.mjs"))}
    modules = {name for name in tests if name.endswith(".test.mjs")}
    staged = {"tocktutor-graph-validation-contrast.test.ts", "user-raycast-detail-proof.test.ts",
              "user-raycast-detail-markdown-proof.test.ts"}
    check(staged <= tests and len(modules) == 18 and len(tests) == 1109, "Test inventory")
    check(extra["javascript"]["files"] == sorted(modules), "JavaScript inventory")
    check(extra["javascript"]["skippedFiles"] == ["model-selection-menu.test.mjs", "tockcoder-panel.test.mjs"],
          "Separate display tests")
    check([extra["javascript"][k] for k in ("tests", "pass", "skipped", "fail", "cancelled")] ==
          [225, 223, 2, 0, 0], "JavaScript results")
    check(extra["staged"]["files"] == sorted(staged) and extra["staged"]["passed"] == len(staged),
          "Staged runtime")
    check((extra["staged"]["run"], extra["staged"]["job"]) == (51193546744, 158118467255), "Runtime job")
    arm, = [job for job in data["hostedMac"] if job["name"] == "Core checks (macOS arm64)"]
    batches = [int(line.split()[3]) for line in arm["counts"] if line.startswith("Root test files: ")]
    for key in ("local", "preview"):
        result = data[key]
        check(result["inventoryFiles"] == len(tests), "File inventory")
        check(result["batchSizes"] == batches == [7, 1081], "Mac batches")
        check(result["selectedFiles"] == sum(batches) == len(tests - modules - staged), "Mac selection")
        check(result["outputs"] == 208 and result["removed"], key)
        check([result[k] for k in ("tests", "pass", "skipped", "fail", "cancelled")] == [7952, 7903, 49, 0, 0], key)


def source(data):
    check(data["source"] == SOURCE and data["ci"] == CI_RUN, "Source revision")
    for case in data["regressions"]:
        check(git("merge-base", case["commit"], SOURCE).decode().strip() == case["commit"], "History")
        actual = {k: digest(v) for k, v in blobs(case["commit"], case["files"])}
        check(actual == case["files"], "Regression paths")
        check(all(v.get("fail", 0) == v.get("cancelled", 0) == 0 for v in case["checks"]), "Regressions")
    desktop = data["desktop"]
    check(not git("diff", "--name-only", desktop["source"], SOURCE, "--", "src", "plugins", "scripts", "assets"),
          "App and smoke sources")
    check(desktop["attempts"] == desktop["focus"] == 0 and desktop["homeRetired"], "Desktop effects")
    check(desktop["counts"] == [0, 1, 2, 2, 3, 3] and not any(desktop["forbidden"]), "Reveal checkpoints")
    selection(data)
    preview = data["preview"]
    check(preview["focused"]["pass"] == 82 and len(preview["changedOutputs"]) == 24, "Preview coverage")
    check([v["enabled"] for v in preview["recovery"]] == [True, False], "Settings cases")
    for outcome in preview["recovery"]:
        check(all(outcome[k] for k in ("keptExisting", "blockedWithoutPreview", "blockedAfterFailedPreview",
                                       "upgraded", "recoveredExactPrior")), "Preview recovery")
    active = data["sessions"]
    check(len(active) == 19 and sum(row["ready"] for row in active) == 16, "Command sessions")
    blocked = {row["session"] for row in active if row["registrationRequired"] and not row["ready"]}
    check(blocked == {"readiness-C12", "readiness-C13", "readiness-C14"}, "Provider boundary")
    anchors(data["map"])


def builds(acceptance, outstanding):
    raw = (HERE / "builds.json").read_bytes()
    check(digest(raw) == "7863e917c0e966f495d3f05850bd5cc33bf6cf106d26f93a2e9164fb3661986f", "Build record")
    facts = json.loads(raw)
    runs = facts["builds"]
    check(facts["source"] == SOURCE and len(runs) == 2, "Build revision")
    check(len({r[k] for r in runs for k in ("inventory", "refresh")}) == 1, "Build agreement")
    check(runs[0]["removed"] <= runs[1]["started"], "Separate builds")
    for run in runs:
        moved = run["relocation"]
        check(run["started"] < run["removed"] and run["commands"] == 15, "Build cleanup")
        check(moved["syntax"] and moved["rootAbsent"] and moved["metadataAbsent"], "Moved runtime")
        check((moved["shims"], moved["references"]) == (251, 1506), "Command wrappers")
    check(sum(r["paths"] for r in facts["artifacts"].values()) == 260296, "Staged paths")
    scope = facts["scope"]
    check(set(scope["openEntries"]) == outstanding, "Outstanding entries")
    reports = ".beads/reports/2026-12-"
    previous = json.loads(git("show", f"{SOURCE}:{reports}21-raycast-mac-verification/results.json"))
    check(previous["acceptance"]["status"] == scope["originalItems"], "Original issues")
    commands = json.loads(git("show", f"{SOURCE}:{reports}22-launcher-mac/checks.json"))["commands"]
    check(scope["revisions"]["C01–C15"] == commands["source"], "Mac commands")
    requested = {c["id"]: c for c in acceptance if c["id"].startswith("C")}
    check(len(requested) == 15 and requested.keys() == commands["checks"].keys(), "Command IDs")
    for key, row in requested.items():
        check(all(commands["checks"][key][k] == row[k] for k in ("namespace", "command", "digest")), key)
    catalog = json.loads(git("show", f"{RECORDS}:scripts/ueli/installed-evidence-catalog.json"))
    platforms = {r["id"]: r["platform"] for r in catalog["rows"] if r["required"]}
    check({r["catalogId"]: r["platform"] for r in acceptance if "catalogId" in r} == platforms,
          "Required platforms")
    changes = git("diff", "--name-only", scope["revisions"]["R03"], SOURCE).decode().splitlines()
    check(changes and all(path.startswith("tests/") for path in changes), "Desktop comparison")


def endurance():
    data = (HERE / "menu.json").read_bytes()
    check(digest(data) == "0868fd9b8afbe07116e64f725f3743042726bd5e6e404ba7b37841fb04b7cec0", "Menu record")
    run = json.loads(data)
    check(run["source"] == "a021fb4658efd9d4c0d5abe12d2f219d83f51f22", "Menu revision")
    check(run["mode"] == "overnight", "Real intervals")
    check(digest((HERE / "menu-probe.ts.txt").read_bytes()) == run["test"], "Menu probe")
    check(len(run["inputs"]) == 8, "Source coverage")
    for revision in (run["source"], SOURCE, run["shortRun"]["source"]):
        files = blobs(revision, run["inputs"])
        check({k: digest(v) for k, v in files} == run["inputs"], "Same menu code")
    minutes = [1, 4, 10, 15, 30, 60, 120, 120]
    check(len(run["cycles"]) == len(run["closed"]) == len(minutes), "All menu intervals")
    elapsed = 0
    for i, (gap, close, sample) in enumerate(zip(minutes, run["closed"], run["cycles"]), 1):
        check(close["cycle"] == sample["cycle"] == i, "Menu interval order")
        check(sample["observedMs"] >= close["idleMs"] == gap * 60000, "Time spent idle")
        check(0 <= sample["retiredMs"] == close["retiredMs"] < 5000, "Worker retirement")
        check(0 <= sample["reopenedMs"] < 5000, "Worker restart")
        elapsed += close["retiredMs"] + sample["observedMs"] + sample["reopenedMs"]
        check(sample["elapsedMs"] >= elapsed, "Monotonic sample")
        elapsed = sample["elapsedMs"]
    check(run["result"]["elapsedMs"] >= elapsed >= 21600000, "Six hours")
    for item in (run, run["shortRun"]):
        check(item["groups"] == item["result"]["sessions"] == 9, "Worker groups")
        check(item["result"]["nativeCalls"] == 0, "Native effects")
        check(item["result"]["events"] == [True, False, True, False], "Host reconnect")
        check(item["test"] == run["test"] and item["removed"], "Same probe and cleanup")


def main():
    facts = (HERE / "review.json").read_bytes()
    check(digest(facts) == "ddd2964a4fbbc5f05b4830dc4bd636f34f0b52f9ec938cdcb93dbbb56ea20544", "Review file")
    data = json.loads(facts)
    source(data)
    installations(data["installation"])
    skipped = data["skipped"]
    check(len({r["test"] for r in skipped}) == len(skipped) == 49, "Skipped cases")
    check(Counter(r["status"] for r in skipped) == {
        "Supplemental Mac pass": 39, "Hosted Linux pass": 8, "Unrun": 2,
    }, "Additional checks")
    prior = ".beads/reports/2026-12-21-raycast-acceptance-review/review.json"
    checks = json.loads(git("show", f"{SOURCE}:{prior}"))["checks"]
    open_ids = set(data["remaining"])
    ids = {r["id"] for r in checks}
    check(open_ids == {*(f"H{i:02}" for i in range(8, 18)), "X01", "X02", "R04", "R06"}, "Open IDs")
    check(len(ids) == len(checks) == 72 and len(open_ids) == 14 and len(ids - open_ids) == 58, "Review count")
    builds(checks, open_ids)
    endurance()
    verifier = HERE / "inventory.py"
    check(digest(verifier.read_bytes()) == "b67debafebe622bfd2c717b6ba7a365ed7ada5038c930b36ad9000a03423c71e", "Inventory verifier")
    inventory = json.loads(subprocess.check_output([sys.executable, "-IB", verifier], timeout=90))
    check(inventory["previewOnly"] and inventory["negatives"] == 5, "Preview guard")
    check(all(inventory[k] == v for k, v in data["preview"]["index"].items()), "Preview inventory")
    print("Verified 1,088 files in the Mac suite and 21 files checked separately.")
    print("Verified 510 references, 27 installation records and 49 skipped-test outcomes.")
    print("The preview preserves 696 files. The approved archive still has the original inventory.")
    print("Both build inventories agree with both refreshes. Verified 15 command identities.")
    print("Verified eight menu restarts across six hours and retirement of all nine worker groups.")
    if "--commands" in sys.argv:
        for batch in data["regressions"]:
            print(f"\n# {batch['commit'][:8]}")
            for run in batch["checks"]:
                print(run["command"])


if __name__ == "__main__":
    main()
