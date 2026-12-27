"""Reconcile the December 27 launcher coverage snapshot with local Git (Python 3.10+)."""
from collections import Counter
from difflib import SequenceMatcher
from hashlib import sha256
from itertools import product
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


def check_followup(builds, cases):
    """Check the new receipt against the tested revision and the earlier inventories."""
    payload = (HERE / "followup.json").read_bytes()
    need(digest(payload) == "b3db828fc808dd22906aff3fb8da701b28365173a41008fb835b13d6b89e6847", "Changed follow-up receipt")
    record = json.loads(payload)
    rev = "1594c80cc065d1d28797c8ec0d1b7dcedd38b251"
    need(record["testedRevision"] == rev and record["previousSourceRevision"] == SOURCE,
         "Follow-up revisions")
    paths = git("diff", "--name-only", SOURCE, rev, "--", ".", ":(exclude).beads/reports").decode().splitlines()
    need(record["changedFiles"] == {path: digest(pinned(path, rev)) for path in paths}, "Source changes")
    index = pinned(f"{ARCHIVE}/compatibility.json", rev)
    named = record["namedSourceTests"]
    need(named["catalogSha256"] == digest(index) and named["passed"] == len(cases), "Test catalog")
    need(all(row["file"] not in paths for row in json.loads(index)["tests"]), "Named tests changed")
    groups = named["lineNumbersByCatalogOrder"]
    expected = Counter(row["run"] for row in cases.values())
    need({key: len(rows) for key, rows in groups.items()} == expected, "Named results by run")
    for tag, rows in groups.items():
        need(len(set(rows)) == len(rows) and all(type(i) is int and i > 0 for i in rows), tag)
    suite = record["macSuite"]
    extra = sum(r["matchedSkipped"] for r in suite["supplementaryRuns"].values())
    need(suite["tests"] == suite["pass"] + suite["skipped"] and
         suite["fail"] == suite["cancelled"] == suite["todo"] == 0, "Local Mac tests")
    need(extra == suite["skipsPassedSeparately"] and
         extra + suite["priorLinuxOnly"] + len(suite["notRun"]) == suite["skipped"], "Skipped tests")

    outputs = builds["outputs"]
    for key, files in (("source", outputs | builds["sourceSuite"]), ("desktop", outputs)):
        actual = digest(json.dumps(files, sort_keys=True, separators=(",", ":")).encode())
        need(record["builds"][key + "InventorySha256"] == actual, key + " inventory")
    contents = {p: digest(pinned(p, rev)) for p in ("LICENSE", "THIRD_PARTY_NOTICES.md")}
    for folder in ("trusted-raycast", "trusted-raycast-kaomoji", "trusted-raycast-can-i-use"):
        path = folder + "/artifact.tar"
        contents["dist/" + path] = outputs[path]
    mac = record["macPackage"]
    need(mac["contentsSha256"] == contents and mac["runtimeNoticesMatch"], "Package notices and archives")
    need(not mac["appLaunched"] and not mac["installed"] and mac["removed"], "Static Mac check")
    install = record["installed"]
    need(install["changedReleaseInputs"] == [p for p in paths if not p.startswith("tests/")],
         "Installation changes")
    need(not install["freshnessPassed"] and not install["refreshedRecords"] and
         not record["releaseApproved"] and record["cleanupVerified"], "Release status")


def check_builds(data):
    """Rebuild the ordered inventories and separate direct files from runtime copies."""
    suite = json.loads((HERE / "cases.json").read_bytes())
    review = json.loads(pinned(f"{REVIEW}/results.json"))
    live = json.loads(pinned(f"{REVIEW}/clipboard-paste-live.json"))
    installed = json.loads(pinned(f"{REVIEW}/followup.json"))
    files, changes = data["outputs"], data["sourceSuite"]
    need(data["source"] == suite["source"] == SOURCE and len(files) == 208, "Build source")

    def manifest(entries):
        return digest((json.dumps(entries, indent=2) + "\n").encode())

    need(manifest(files) == live["localReceipts"]["clean.json"], "Paste build")
    need(manifest(files | changes) == suite["buildManifestSha256"], "Source build")
    need(live["archive"] == installed["installed"]["archive"] == installed["controlArchive"],
         "Recorded application archive")
    for label, size in (("sourceSuite", 21), ("alternateLayout", 12)):
        patch = data[label]
        need(len(patch) == size and patch.keys() <= files.keys()
             and all(files[k] != v for k, v in patch.items()), label)
    for label, entries in (("alternateLayout", 260296), ("outputs", 256499)):
        record = data["stages"][label]
        need(record["source"] == review["installed"]["source"] and record["entries"] == entries,
             "Earlier Mac stages")

    package = json.loads(pinned("package.json", SOURCE))["build"]

    def matches(name, patterns):
        return any(name == pat or (pat.endswith("/**") and name.startswith(pat[:-2]))
                   for pat in patterns)

    direct = {}
    for path, sha in files.items():
        name = f"dist/{path}"
        if matches(name, package["files"]):
            direct[name] = dict(sha256=sha, unpacked=matches(name, package["asarUnpack"]))
    actual = digest(json.dumps(direct, sort_keys=True, separators=(",", ":")).encode())
    recorded = installed["files"]
    need(actual == recorded["expectedSha256"] == recorded["actualSha256"]
         == recorded["reinstalledSha256"] and len(direct) == 150, "Installed entries")

    runtime = data["stagedRuntime"]
    need(any(v.get("from") == ".stage" and "dsh-runtime/**/*" in v["filter"]
             for v in package["extraResources"]), "Staged resources")
    need(len(runtime) == 35 and data["alternateLayout"].keys() <= runtime.keys(), "Runtime paths")
    for path, dest in runtime.items():
        key = Path(path)
        owner = key.parent.name or "desktop"
        need(path in files and f"dist/{path}" not in direct
             and dest == f"node_modules/@tockteam/{owner}/dist/{key.name}", path)
    first = {k for k in changes if f"dist/{k}" in direct}
    staged = changes.keys() & runtime.keys()
    other = changes.keys() - first - staged
    need(len(first) == 4 and len(staged) == 15
         and other == {"main.js.map", "plugins/trusted-raycast/renderer.js.map"}, "Build paths")
    need(digest(encoded(data)) == "eb22a5c130b30e7261df27d441effb559d25ac754c54fafb82ee884dcfc95bff",
         "Changed stage receipt extract")
    return first, staged, other


BRANCH_BOOK = ".beads/reports/launcher-current-clause-reconciliation/current-clause-reconciliation.json"
ISSUE = "tockteam-qwzg."
LIMITS = {"H08": "skipped", "H16": "visual-check-waived", "X01": "inconclusive",
          "X02": "restriction-retained", "R06": "approval-withheld"}


def tracker_changes(original):
    """Retain decisions as scoped evidence, never as blanket feature acceptance."""
    decisions = json.loads(pinned(f"{REVIEW}/decisions.json"))
    selections = json.loads(pinned(f"{REVIEW}/selection-decisions.json"))
    paste = json.loads(pinned(f"{REVIEW}/clipboard-paste-live.json"))
    actions = json.loads(pinned(".beads/reports/2026-12-24-launcher-actions/checks.json"))
    for item in (actions, decisions, selections, paste):
        need(item["releaseApproved"] is False, "Unexpected release decision")
    need(actions["source"].startswith("161efa41"), "Action review")
    need(paste["passed"] and paste["pasteAttempts"] == 1 and paste["matchedOutputs"] == 208,
         "Paste evidence")
    need(paste["buildRemoved"] and paste["privateRootsRemoved"] and paste["processesStopped"],
         "Paste cleanup")
    need(decisions["outcomes"] == LIMITS, "Decision limits")
    changes = {ISSUE + "8.9": dict(closedAt="2026-12-24T11:02:21Z",
                                  evidence="2026-12-24-launcher-actions/checks.json")}
    for name, record in decisions["closed"].items():
        changes[record["issue"]] = dict(closedAt=record["closedAt"],
                                        evidence=f"2026-12-26-launcher-verification/decisions.json#closed/{name}")
    for filename, doc in (("selection-decisions", selections), ("clipboard-paste-live", paste)):
        for key, record in doc["closed"].items():
            changes[key] = dict(closedAt=record["closedAt"],
                                evidence=f"2026-12-26-launcher-verification/{filename}.json#closed/{key}")
    need(set(changes) == {ISSUE + k for k in ("8.9", "10.4.5", "6.6", "8.33", "8.34", "8.35")},
         "Tracker transitions")
    need({issue for issue, status in original.items() if status != "closed"} ==
         set(changes) | set(paste["remaining"]) | {ISSUE + "8"}, "Unexpected prior status")
    issues = {key: "closed" if key in changes else status for key, status in original.items()}
    need(set(paste["remaining"]) == {ISSUE + k for k in ("7", "8.4", "8.5")}, "Open work")
    need(set(paste["parentRecords"]).isdisjoint(paste["remaining"]), "Parent count")
    return dict(issues=issues, updates=changes, decisions=decisions["outcomes"],
                remaining=paste["remaining"], parents=paste["parentRecords"])


def access_evidence(refs, load=pinned):
    """Scope the Mac receipts to their measured behavior and compare the same source slice."""
    checks = {}
    review = Path(REVIEW).name

    def add(key, path, kind, clauses, *apis):
        data = load(f".beads/reports/{path}.json")
        doc = json.loads(data)
        if key == "budget":
            doc = doc["post"]
        checks[key] = dict(path=path + ".json", sha256=digest(data), kind=kind, clauses=clauses,
                           apis=list(apis), source=doc.get("source") or doc["revision"])
        return doc

    budget = add("budget", "2026-12-19-raycast-finder-budget/record", "native-timing", [80, 81])
    sdk = add("sdk", "2026-12-19-raycast-finder-sdk/session", "installed-sdk", [79, 81], "getSelectedFinderItems")
    need(budget["cleaned"] == sdk["cleanup"] == dict(verifiedIdle=True, installationAndProfile=2,
                                                     buildRemoved=True), "Finder cleanup")
    need([r["files"] for r in budget["rounds"]] == [4, 24], "Finder timing")
    for r in budget["rounds"]:
        reads = r["reads"]
        need(r["passed"] and [t["mode"] for t in reads] == ["control", "cancel", "crossed", "control"]
             and all(t["retired"] and t["delivered"] == (t["mode"] == "control") for t in reads)
             and reads[0]["items"] == reads[3]["items"] == r["files"]
             and reads[1]["cancelled"] and reads[2]["cancelled"] and reads[2]["late"], "Finder cancellation")
    need(not sdk["errors"] and sdk["runnerExit"] == 0 and len({x["host"] for x in sdk["checks"]}) == 1
         and [(x["files"], x["selectedRows"], x["result"]) for x in sdk["checks"]] ==
         [(24, 24, "matched"), (4, 4, "matched")], "Finder SDK")

    denied = add("refusal", "2026-12-20-raycast-mac-paste/proof", "installed-refusal", [79, 81], "getSelectedText")
    need(denied["selection"]["actionAttempted"] and "permission" in denied["selection"]["outcome"]
         and not denied["pasteAttempts"] and denied["cleanup"]["processesStopped"], "Early refusal")
    effects = [41, 78, 79, 80, 81]
    previous = add("previous", "2026-12-20-raycast-installed-access-retry/proof", "installed-before-fix",
                   effects, "getSelectedText", "Action.Paste")
    need(previous["passed"] and previous["receiverExactMatch"] and previous["pasteAttempts"] == 1
         and not previous["remainingTestInstallations"], "Earlier insertion")
    native = add("native", f"{review}/results", "controlled-target", [78, 79, 81])["separateMac"]
    calls = native["nativePasteCalls"]
    need(native["selectedText"]["reason"] == "permission" and native["receiver"] == "permission-refused"
         and calls["target"] == 1 and sum(calls.values()) == 1, "Controlled refusal")
    grant = add("grant", f"{review}/finder-grant", "isolated-permission", [81])
    denial = add("denial", f"{review}/finder-denial", "isolated-permission", [81])
    need(grant["sendReplaced"] and grant["initial"]["prompts"] == denial["access"]["prompts"] == 1
         and grant["initial"]["authorization"] == [-1744, 0] and grant["relaunch"]["preflight"] == 0
         and grant["relaunch"]["prompts"] == denial["relaunch"]["prompts"] == 0
         and denial["access"]["statuses"] == [-1744, -1743, -1743] and denial["relaunch"]["preflight"] == [-1743]
         and all(r["removed"] and not r["finderEvents"] and not r["selectionRead"] and not r["desktopChanged"]
                 for r in (grant, denial)), "Finder permission boundaries")
    dispatch = add("dispatch", f"{review}/paste-dispatch", "simulated", [41, 78, 80, 81],
                   "Clipboard.paste", "Action.Paste")
    samples = dispatch["cases"]
    need(len(set().union(*samples.values())) == 39 and len(dispatch["extraNative"]) == 23
         and len(samples["accepted"]) == 3 and len(samples["stoppedAfterPublication"]) == 10, "Dispatch cases")
    need(dispatch["services"] == "simulated" and not dispatch["livePasteVerified"] and not dispatch["realInput"]
         and not dispatch["realClipboard"] and dispatch["routes"] == checks["dispatch"]["apis"]
         and dispatch["retiredWorkers"] == dispatch["removedFixtures"] == 78, "Simulated routes")
    blocked = add("blocked", f"{review}/clipboard-paste", "preflight", [81])
    need(blocked["choice"] == "Blocked" and not blocked["pasteAttempts"] and not blocked["steps"]
         and blocked["earlierAccessCheck"]["checks"] == 14 and len(blocked["access"]) == 1
         and not blocked["access"][0]["paste"] and not blocked["access"][0]["selection"], "Access only")
    live = add("live", f"{review}/clipboard-paste-live", "installed-attended", effects, "getSelectedText", "Action.Paste")
    scene = "scripts/raycast-owned-external-effects-scene.mjs"
    fixture = load(scene, live["source"])
    need(fixture == load(scene, previous["source"]) == load(scene, denied["source"])
         and b"await getSelectedText()" in fixture and b"React.createElement(Action.Paste," in fixture
         and b"Clipboard.paste" not in fixture, "External test API")
    before, after = live["steps"]
    need(live["passed"] and live["choice"] == "Run Check" and live["pasteAttempts"] == 1
         and [(x["selection"], x["paste"]) for x in live["access"]] == [(False, False)] * 7 + [(True, True)] * 2
         and [x["stage"] for x in live["access"]] == ["before"] * 8 + ["after"]
         and live["access"][-2]["at"] <= live["readyAt"] < live["decisionAt"] <= live["access"][-1]["at"]
         and before["status"] == "External Selected Text Matched" and after["status"] == "External Paste Succeeded"
         and before["received"] == dict(phase="selection", fieldMatches=True, selectionMatches=True)
         and after["received"] == dict(phase="paste", fieldMatches=True, selectionMatches=False)
         and all(s["stableForeground"] and s["retired"] and s["matched"] for s in live["steps"])
         and live["processesStopped"] and live["buildRemoved"], "Live receiver confirmation")

    files = {r["path"] for r in refs if r["kind"] != "test" and set(r["clauses"]).intersection(effects)}
    for pins in (dispatch["files"], {"src/" + k: v for k, v in grant["productionFiles"].items()}):
        need(all(digest(load(k, live["source"])) == h for k, h in pins.items()), "Access inputs")
        files.update(pins)
    current = manifest(live["source"], sorted(files))
    need(len(files) == 22 and current.keys() == files, "Access source set")
    for key, check in checks.items():
        prior = manifest(check["source"], sorted(files))
        changed = sorted(k for k in files if prior.get(k) != current[k])
        need(len(changed) == {"budget": 5, "sdk": 5, "refusal": 5, "previous": 3}.get(key, 0)
             and "src/user-raycast-finder-selection.h" not in changed, "Mac source changes")
        check["changedFiles"] = changed
    return dict(comparedTo=live["source"], sourceFiles=sorted(files), scene=scene, sceneSha256=digest(fixture),
                checks=checks)


def coverage(index, passed):
    ledger = json.loads(pinned(f"{ARCHIVE}/ledger.json"))
    branch = json.loads(pinned(BRANCH_BOOK))
    older = json.loads(pinned(".beads/reports/2026-12-23-launcher-acceptance/review.json"))
    for path, expected in ledger["checksums"].items():
        need(digest(pinned(path, ledger["roster"])) == expected, path)
    frozen = [json.loads(line) for line in pinned(f"{BOOK}/clauses.jsonl", ledger["roster"]).splitlines()]
    archive = json.loads(pinned(BRANCH_BOOK, ledger["roster"]))
    rows, refs = ledger["rows"], index["references"]
    need(len(rows) == len(frozen) == len(archive["clauses"]) == len(branch["clauses"]) == 131,
         "Incomplete clause catalog")
    need(len({r["group"] for r in rows}) == 37, "Group count")
    links = Counter((ref["id"], i) for ref in refs for i in ref["clauses"])
    need(links == Counter((key, r["index"]) for r in rows for key in r["source"] + r["tests"]),
         "Forward and reverse references differ")
    need(len(links) == 628 and links.total() == 629 and
         {pair: n for pair, n in links.items() if n > 1} == {("e121", 54): 2}, "Link count")
    need(len(ledger["receipts"]) == 104, "Missing receipts")
    for name, item in ledger["receipts"].items():
        source = archive["receipts"][name][item["field"]]
        need(item["status"] == "Matched" and item["sha256"] == item["observedSha256"]
             == source["sha256"] and item["observedBytes"] > 0, name)
        # A single older Git record omitted the original byte count. Check its blob directly.
        if item["location"] == "Git":
            content = pinned(item["file"], ledger["roster"])
            need(digest(content) == item["sha256"] and len(content) == item["observedBytes"], name)
        else:
            need(item["location"] == "Local archive", name)
        if name == "installed-fallback-composition-a8a7":
            need(item["bytes"] is None and item["observedBytes"] == 6596, name)
        else:
            need(item["bytes"] == item["observedBytes"], name)
    status = older["sourceEvidence"]["issueStatus"]
    need(set(status) == {k for r in rows for k in [r["beads"], *r["related"]]}, "Tracker owners")
    tracker = tracker_changes(status)
    controls = {c["id"]: dict(title=c["title"], status=c["status"], receipts=c["receipts"])
                for c in branch["approvedLauncherControls"]}
    need(len(controls) == ledger["controls"] == 6, "Adjacent controls")
    lookup = {ref["id"]: ref for ref in refs}
    tests = {c["title"]: i for i, c in enumerate(index["tests"], 1)}
    need(tests.keys() == passed.keys(), "Test results missing")
    result, used, receipts = {}, set(), set()
    for i, row in enumerate(rows):
        need(i == row["index"], "Clause order")
        base, then, local = frozen[i], archive["clauses"][i], branch["clauses"][i]
        for field in ("index", "group", "clause", "beads", "implementation", "exclusion",
                      "requirementAcceptance"):
            need(base[field] == then[field] == local[field] == row[field], f"{i} {field}")
        for field in ("source", "tests", "related"):
            need(base[field] == row[field], f"{i} {field}")
        for field, kind in (("source", "source"), ("tests", "test")):
            need(row[field] and all(lookup[k]["kind"] == kind for k in row[field]), f"{i} {kind}")
        titles = {title for k in row["tests"] for title in lookup[k]["cases"]}
        need(titles and sorted(titles) == row["namedCases"] and titles <= passed.keys(), f"{i} tests")
        used.update(titles)
        for tier in ("desktop", "installed"):
            need(row["branchHistory"][tier] == local[tier]["status"], f"{i} branch {tier}")
            need(base["historical" + tier.title()] == then[tier]["status"], f"{i} archive {tier}")
            need(row["historical"][tier] == then[tier]["receipts"], f"{i} receipts {tier}")
            receipts.update(row["historical"][tier])
        owners = [row["beads"], *row["related"]]
        result[str(i)] = dict(group=row["group"], clause=row["clause"],
                              implementation=row["implementation"], source=row["source"],
                              tests=row["tests"], passedCases=sorted(tests[t] for t in titles),
                              earlierBranch=row["branchHistory"], archivedScenes=row["historical"],
                              owner=owners[0], related=owners[1:],
                              laterDecisions=[k for k in dict.fromkeys(owners) if k in tracker["updates"]],
                              catalogAcceptance=row["requirementAcceptance"])
    need(used == passed.keys() and receipts == ledger["receipts"].keys(), "Unlinked proof")
    decisions = [(i, k) for i, r in result.items() for k in r["laterDecisions"]]
    need(len(decisions) == len(set(decisions)) == 28 and {k for _, k in decisions} == tracker["updates"].keys(),
         "Tracker decision links")
    need([i for i, r in enumerate(rows) if r["exclusion"]] == [123, 124, 125], "Scope exclusions")
    need([i for i, r in enumerate(rows) if r["implementation"] == "partial"] == [110, 111], "Partial")
    need([i for i, r in enumerate(rows) if r["implementation"] == "acceptance-only"] ==
         older["sourceEvidence"]["acceptanceClauses"] == [126, 127, 128, 129, 130], "Final gates")
    access = access_evidence(refs)
    checks = access.pop("checks")
    return dict(source=SOURCE, snapshot=SNAPSHOT, releaseApproved=False,
                exclusions=ledger["exclusions"], **tracker, controls=controls,
                accessSources=access, accessEvidence=checks, clauses=result)


def artwork_routes(masks, icons):
    routes = ("grid", "grid-filter", "grid-empty", "list", "list-filter",
              "list-empty", "actions", "detail", "dropdown", "labels")
    modes = ("light", "dark")
    samples = masks["results"]
    shots = icons["screenshots"]
    cases = masks["sampleCases"]
    need(len(cases) == 14 and len(set(masks["profiles"])) == 8, "Mask inputs")
    need(set(masks["profiles"]) == set(icons["profiles"]), "Palette mismatch")
    need(Counter((x["route"], x["mode"], x["case"]) for x in samples) ==
         Counter(product(routes, modes, cases)), "Missing or duplicate image combination")
    need(Counter((x["route"], x["mode"], x["variant"]) for x in shots) ==
         Counter(product(routes, modes, ("natural", "circle", "rounded"))), "Missing file icon")
    for x in samples:
        need(x["stages"][-1] == "visible" and 0 < x["samples"] <= x["rendered"], x["route"])
    for x in shots:
        need(x["first"] == x["last"] and x["frames"][-1] == "visible", x["file"])
        need(x["covered"] == (2 if x["route"] == "list-filter" else 0), x["file"])
        need(x["changed"] and min(x["changed"]) > 0 and
             x["changed"] == [sum(delta >= 24 for delta in row) for row in x["controls"]], x["file"])
    matrix = {}
    for route in routes:
        group = [r for r in samples if r["route"] == route]
        icons_here = [r for r in shots if r["route"] == route]
        matrix[route] = dict(imageCases=len(group), centerSamples=sum(r["samples"] for r in group),
                             fileIconFrames=len(icons_here),
                             fileIconPlacements=sum(len(r["controls"]) for r in icons_here),
                             coveredIcons=sum(r["covered"] for r in icons_here))
    need(sum(r["centerSamples"] for r in matrix.values()) == 868 and
         sum(r["fileIconPlacements"] for r in matrix.values()) == 186, "Visible samples")
    return matrix


def artwork_history(ledger):
    """Resolve additional records separately from the earlier list of scenes."""
    roster = ledger["roster"]
    saved = json.loads(pinned(BRANCH_BOOK, roster))
    linked = {}
    for i in (110, 111):
        clause = saved["clauses"][i]
        keys = set(clause["otherReceipts"] + clause["desktop"]["receipts"] + clause["installed"]["receipts"])
        need(keys == {k for k, item in saved["receipts"].items() if i in item.get("clauses", [])},
             "Artwork record membership")
        for key in sorted(keys):
            linked.setdefault(key, []).append(i)
    result = {}
    for key, ids in sorted(linked.items()):
        item = saved["receipts"][key]
        rec = item["receipt"]
        path = rec["path"]
        folder = ".beads/reports/"
        archived = folder in path
        if archived:
            content = pinned(folder + path.split(folder, 1)[1], roster)
            need(digest(content) == rec["sha256"] and len(content) == rec["bytes"], key)
        result[key] = dict(clauses=ids, tier=item["tier"], sha256=rec["sha256"],
                           git=archived, priorSceneIndex=key in ledger["receipts"])
    need(len(result) == len({r["sha256"] for r in result.values()}) == 38, "Artwork provenance")
    need(sum(r["git"] for r in result.values()) == 30 and
         sum(r["priorSceneIndex"] for r in result.values()) == 9, "Artwork scope")
    return result


def artwork(extract=None):
    if extract is None:
        extract = json.loads((HERE / "artwork.json").read_bytes())
    tests, native = extract["sourceTests"], extract["nativeOffscreen"]
    need(digest(json.dumps([tests, native], sort_keys=True).encode()) ==
         "fb2ca2ca2016c3f7da5aa7aab7b8037c8fed7e7641cdb14b119c3a1642eec903", "Artwork log extract")
    catalog = json.loads((HERE / "cases.json").read_bytes())
    names = {r["title"] for r in catalog["passed"]}
    for title, entry in tests.items():
        line = pinned(entry["path"], SOURCE).decode().splitlines()[entry["line"] - 1]
        need(line.startswith("test('" + title + "',") and entry["namedCatalog"] == (title in names), title)
    need(len(tests) == 23 and len(names.intersection(tests)) == 2, "Artwork source overlap")
    spec = pinned(native["test"], native["source"])
    need(digest(spec) == native["sha256"] and spec == pinned(native["test"], SOURCE), "AppKit test")
    need(spec.decode().splitlines()[native["line"] - 1].startswith("test('" + native["title"] + "',"),
         "AppKit test title")
    need(git("diff", "--name-only", native["source"], SOURCE).decode().splitlines() ==
         ["tests/user-raycast-menu-refresh-owner.test.ts"], "Offscreen source drift")

    def saved(name):
        return json.loads(pinned(".beads/reports/" + name + ".json"))

    masks = saved("2026-12-20-raycast-image-masks/proof")
    icons = saved("2026-12-20-raycast-file-icons/proof")
    bar = saved("2026-12-18-raycast-menu-icons/manifest")
    scenes = saved("2026-12-22-launcher-renderers/results")
    index = json.loads(pinned(f"{ARCHIVE}/compatibility.json"))
    paths = {ref["path"] for ref in index["references"]
             if ref["kind"] == "source" and {110, 111}.intersection(ref["clauses"])}
    paths.update(icons["sources"])
    need(len(paths) == 13 and icons["source"] == masks["menu"]["after"]["source"], "Image scope")
    for path, expected in masks["patch"].items():
        need(digest(pinned(path, SOURCE)) == expected, path)
    subject = "src/user-raycast-menu-native.mm"
    changes = sorted(git("diff", "--name-only", icons["source"], SOURCE, "--", *sorted(paths))
                     .decode().splitlines())
    need(changes == ["scripts/user-raycast-applications-build.mjs", subject], "Source changes")
    drawing = pinned(subject, SOURCE).splitlines()[134:245]
    need(drawing == pinned(subject, icons["source"]).splitlines()[134:245]
         and b"static NSImage *artworkImage" in b"\n".join(drawing), "Menu drawing")
    pairs = {}
    for suffix, mode in product(("grid", "list", "actions", "detail", "form", "tags"), ("light", "dark")):
        image = f"extension-{suffix}-{mode}.png"
        pair = scenes["galleryPairs"][image]
        need(pair["before"] == pair["after"], image)
        pairs[image] = pair["after"]
    comparison = {key: info["maxChannelDelta"] for key, info in bar["comparison"].items()}
    need(len(bar["sha256"]) == 16 and len(comparison) == 8 and
         all(v == (2 if k.endswith("-open") else 0) for k, v in comparison.items()), "Menu comparison")
    ledger = json.loads(pinned(f"{ARCHIVE}/ledger.json"))
    return dict(source=SOURCE, fullAcceptance=False, sourceTests=tests, nativeOffscreen=native,
                historical=artwork_history(ledger), routes=artwork_routes(masks, icons),
                maskSource=masks["source"], fileIconSource=icons["source"],
                comparedPaths=sorted(paths), ownershipChanges=changes,
                earlierRendererPairs=pairs, retainedMenu=dict(frames=16, maxChannelDeltas=comparison))



def supporting_files(record):
    primary = record.get("receipt")
    if primary and "path" in primary:
        return {"receipt": primary}
    # Seven multipart records use individual steps rather than one result file.
    return {key: ref for key, ref in (primary or record).items()
            if isinstance(ref, dict) and {"sha256", "path"} <= ref.keys()}


def attachments(value, trail=()):
    if isinstance(value, list):
        for i, item in enumerate(value):
            yield from attachments(item, (*trail, str(i)))
    elif isinstance(value, dict):
        if "path" in value and "sha256" in value:
            yield ".".join(trail), value
        else:
            for key, item in value.items():
                yield from attachments(item, (*trail, key))


def archive_attachments(saved, roster, linked):
    """Include nested files and controls without assigning extra clauses to a record."""
    pool = saved["receipts"]
    controls = saved["approvedLauncherControls"]
    need(controls == json.loads(pinned(BRANCH_BOOK))["approvedLauncherControls"], "Control drift")
    uses = {}
    for control in controls:
        for name in control["receipts"]:
            uses.setdefault(name, []).append(control["id"])
    need(len(uses) == 13 and uses.keys() <= pool.keys() and uses.keys() & linked.keys() == {"signed-native-glyphs"},
         "Control receipt links")
    lookup, other, digests = {}, {}, []
    local = 0
    for key, item in sorted(pool.items()):
        parts = {}
        for field, ref in attachments(item):
            recorded = ref["path"]
            path = None
            revision = ref.get("commit", roster)
            if ".beads/reports/" in recorded:
                path = ".beads/reports/" + recorded.split(".beads/reports/", 1)[1]
            elif "object" in ref:
                revision = item["proofHead"]
                path = "/".join(Path(recorded).parts[-2:])
                need(manifest(revision, [path]).get(path) == ref["object"], "Historical source object")
            else:
                local += 1
            if path:
                lookup.setdefault(revision, {}).setdefault(path, []).append(ref)
            need(field not in parts and len(ref["sha256"]) == 64 and ref.get("bytes", 0) >= 0, key)
            parts[field] = dict(sha256=ref["sha256"], git=bool(path))
            digests.append(ref["sha256"])
        need(bool(parts), key)
        if key not in linked:
            other[key] = dict(tier=item["tier"], status=item.get("status"), controls=uses.get(key, []), proofs=parts)
    need(len(other) == 19 and sum(bool(x["controls"]) for x in other.values()) == 12, "Unassigned records")
    need(len(digests) == 725 and len(set(digests)) == 678 and local == 297, "File coverage")
    helper = REPO / ARCHIVE / "verify.py"
    need(helper.read_bytes() == pinned(f"{ARCHIVE}/verify.py"), "Changed Git helper")
    blobs = runpy.run_path(str(helper))["git_files"]
    for revision, refs in lookup.items():
        found = set()
        for name, data in blobs(REPO, revision, sorted(refs)):
            found.add(name)
            for ref in refs[name]:
                need(digest(data) == ref["sha256"] and ref.get("bytes", len(data)) == len(data), name)
        need(found == refs.keys(), "Missing historical file")
    return dict(references=len(digests), distinctDigests=len(set(digests)), git=len(digests) - local, local=local), other


def supplement():
    """Separate scene receipts, supporting records and contextual cross-references."""
    ledger = json.loads(pinned(f"{ARCHIVE}/ledger.json"))
    roster = ledger["roster"]
    saved = json.loads(pinned(BRANCH_BOOK, roster))
    pool, earlier = saved["receipts"], ledger["receipts"]
    linked = {}
    for clause in saved["clauses"]:
        names = clause["desktop"]["receipts"] + clause["installed"]["receipts"] + clause["otherReceipts"]
        for name in set(names):
            linked.setdefault(name, set()).add(clause["index"])
    need(set(linked) == {k for k, item in pool.items() if item.get("clauses")}, "Orphan clauses")
    need(len(linked) == 358 and set(earlier) <= linked.keys(), "Receipt index")
    result, context = {}, {}
    for key, indices in sorted(linked.items()):
        item = pool[key]
        explicit = set(item["clauses"])
        need(explicit <= indices, key)
        extra = sorted(indices - explicit)
        if extra:
            context[key] = extra
        if key in earlier:
            claim = earlier[key]
            refs = {claim["field"]: item[claim["field"]]}
        else:
            refs = supporting_files(item)
        need(bool(refs), key)
        proofs = {field: dict(sha256=ref["sha256"], git=".beads/reports/" in ref["path"])
                  for field, ref in refs.items()}
        result[key] = dict(clauses=sorted(explicit), contextOnly=extra, tier=item["tier"],
                           previousScenes=key in earlier, proofs=proofs)
    need(context == {
        "installed-oauth-refusals-and-per-extension-uninstall": [108],
        "installed-public-source-prepare-a8a7": [114],
        "current-artwork-recovery-mac-release": [128, 130],
    }, "Unreviewed contextual links")
    files, extra_records = archive_attachments(saved, roster, result)
    all_refs = [p for r in result.values() for p in r["proofs"].values()]
    need(len(all_refs) == 377 and len({p["sha256"] for p in all_refs}) == 369, "Receipt overlap")
    need(sum(p["git"] for p in all_refs) == 298, "Tracked evidence")
    need(sum(len(item["clauses"]) for item in result.values()) == 917, "Clause links")
    check_provider_limits(lambda name: json.loads(pinned(pool[name]["receipt"]["path"], roster)))
    return dict(roster=roster, releaseApproved=False, attachments=files, records=result, otherRecords=extra_records)


def check_provider_limits(receipt):
    """Keep synthetic authorization and removal distinct from provider confirmation."""
    flow = receipt("signed-current-oauth-state-verifier-and-token-exchange")
    need(flow["scope"]["localhostOnly"] and flow["scope"]["syntheticCredentials"]
         and [r["status"] for r in flow["tokenExchanges"]] == [400, 200]
         and flow["cleanup"]["callbackListenerReleased"] and flow["cleanup"]["tokenListenerReleased"],
         "Local callback and exchange")
    recovery = receipt("signed-oauth-owner-cancel-cold-recovery-and-removal")
    local = recovery["observations"]
    need(recovery["scope"]["syntheticProviderOnly"] and not recovery["scope"]["nativeProviderRevocation"]
         and local["restore"]["renderedMarker"] == "Cold Credential Read Matched"
         and local["cleanup"]["credentialStoreEmpty"] and local["cancellation"]["callbackListenerClosed"]
         and local["uninstall"]["noProviderRevocationRequested"], "Local removal")
    installed = receipt("installed-oauth-refusals-and-per-extension-uninstall")
    need(all(installed["operations"][k] == "refused" for k in ("getTokens", "setTokens", "removeTokens"))
         and all(installed["beforeRemoval"].values()) and installed["afterRemoval"]["primaryCredentialFileAbsent"]
         and installed["afterRemoval"]["siblingCredentialFileUnchanged"]
         and installed["afterRemoval"]["siblingColdReadMatched"], "Installed refusal")

    warnings = receipt("signed-current-oauth-cleanup-warning-diagnostics")
    cases = {r["scenario"]: r for r in warnings["results"]}
    need(warnings["scope"]["syntheticProviderOnly"] and not warnings["scope"]["realProviderRevocationVerified"]
         and len(cases) == len(warnings["results"]) == warnings["cleanup"]["originalWorkersRetired"] == 15
         and all(r["warningCount"] == 1 and r["noPrivateDiagnosticInView"] for r in cases.values())
         and cases["mixed-unauthorized"]["counts"] == dict(attempted=2, confirmed=1, failed=1)
         and cases["all-unauthorized"]["counts"] == dict(attempted=2, confirmed=0, failed=2), "Cleanup warnings")
    test = receipt("signed-linear-cleanup-redirect-loopback")["verification"]
    need(not test["actualProviderContact"] and test["requests"] == [["POST", "/revoke"]]
         and test["warnings"][0]["reasons"] == ["http-307"] and test["workerRetired"], "Local redirect")
    original = receipt("current-53b6-signed-offline-linear")
    later = receipt("current-signed-linear-offline-continuity-1bcea8cf")
    need(original["pass"] == later["originalOfflinePasses"] == 8 and later["newTestsRun"] == 0
         and original["usedOnlySyntheticProviderAndLocalLoopback"] and not later["originalWarningCauseKnown"]
         and all(not x["actualProviderContact"] and not x["liveRevocationConfirmed"]
                 for x in (original, later)), "Offline continuity")

    owners = json.loads((HERE / "ownership.json").read_bytes())["paths"]
    paths = {k: [line for ref, line in v["lines"].items() if 386 <= int(ref[1:]) <= 417]
             for k, v in owners.items()}
    cited = [k for k, lines in paths.items() if lines]
    changes = git("diff", "--name-only", test["product"], SOURCE, "--", *cited).decode().splitlines()
    need(len(cited) == 19 and changes == ["src/main.ts", "src/user-raycast-child.ts",
                                         "src/user-raycast-install.ts"], "OAuth source changes")
    for path in changes:
        before = pinned(path, test["product"]).splitlines()
        current = pinned(path, SOURCE).splitlines()
        for line in paths[path]:
            window = current[line - 4:line + 3]
            need(len(window) == 7 and sum(before[i:i + 7] == window for i in range(len(before))) == 1,
                 f"Changed OAuth citation in {path}")


def check_mac_examples(earlier, later):
    """Tie real, bounded Mac observations to the relevant source owners."""
    old = earlier["applications"]["foreground-apps"]
    new = later["sdk"]["foreground-apps"]
    for run in (old, new):
        need([(r["mode"], r["lookup"], r["viewer"], r["matchedPathAndId"])
              for r in run["observed"]] == [("view", "frontmost", "A", True),
                                          ("menu-bar", "frontmost", "B", True)], "App capture")
        need(run["viewAfterRecapture"] == run["menuOnReturn"] == "A" and
             run["newView"] == run["menuAfterCancellation"] == "B", "Captured and current apps")
        need(run["staleRejected"] and run["abortedRejected"] and run["inFlightHelpersRetired"] == 2
             and run["childrenRetired"] and not run["deliveries"], "Lookup cancellation")
    need(old["profileRemoved"] and old["receiversRemoved"] and new["cleanup"], "Viewer cleanup")
    need(not git("diff", "--name-only", later["source"], SOURCE, "--",
                 "src/user-raycast-manager.ts", "src/user-raycast-applications.ts",
                 "src/user-raycast-applications.m", "src/user-raycast-open.ts"), "App owners changed")

    art = earlier["artwork"]
    captures = [x for x in earlier["cleanup"]["installations"] if x["label"] in art]
    need(Counter(x["label"] for x in captures if x["fullCheck"]) == Counter(art.keys()),
         "Completed installations")
    need(all(x["idle"] and x["removed"] and x["appAbsent"] for x in captures)
         and all(x["profileRemoved"] for x in art.values()), "Artwork cleanup")
    need(sum(len(x["photos"]) for x in art.values()) == 37, "Installed images")
    for name, count in (("source-images", 30), ("raster-images", 29)):
        dark, light = art[name]["results"]
        need((dark["theme"], light["theme"]) == ("dark", "light") and
             len(dark["scenes"]) == len(light["switches"]) == 4, name)
        samples = []
        for original, switch in zip(dark["scenes"], light["switches"], strict=True):
            need(switch["sameChild"] and original["pixels"] == switch["samples"], name)
            need(len(switch["delta"]) == len(original["pixels"]), name)
            samples.extend(switch["delta"])
        need(samples == [0] * count, name)
    icons, = art["file-icons"]["results"]
    need(sum(len(x["placements"]) for x in icons["captures"]) == 20 and
         icons["siblingNoNativeArtwork"] and not icons["externalRequests"], "Installed Finder icons")
    paths = json.loads((HERE / "artwork.json").read_bytes())["comparedPaths"]
    need(git("diff", "--name-only", earlier["build"]["revision"], SOURCE, "--", *paths)
         .decode().splitlines() == ["scripts/user-raycast-applications-build.mjs"], "Image owners changed")


def command_phases(k, case, mode, mac, later):
    """Record the furthest observed step, including refusals before a view could render."""
    r = case["results"]
    if case["namespace"] == "bundled":
        directory, title, action = {
            "C01": ("trusted-raycast-can-i-use", "Node.textContent", "Open in Browser"),
            "C02": ("trusted-raycast", "Auto-Detect -> French", "Add Language Set"),
            "C03": ("trusted-raycast-kaomoji", "Upside Down Lenny", "Copy"),
        }[k]
        child = directory + "/child.mjs"
        name = case["command"].split("/")[0]
        need(case["digest"] == mac["matched"][directory + "/artifact.tar"] == later["vendor"][name]
             and r["childDigest"] == mac["matched"][child] == later["otherOutputs"]["dist/" + child]
             and "warm" in r["observations"], k)
        return dict(boot="worker-observed", render=title, action=action, effect=r["verified"])

    if k in ("C04", "C05", "C06", "C07"):
        action = r["action"]
        need(mode == "view" and r["projection"] and len(r["images"]) == 2, k)
        if k == "C06":
            need(action["original"] == 1 and action["updated"] == 2 and action["projection"] == r["projection"], k)
            effect = "Fixture list refreshed"
        else:
            effect = action["response"]
            need("unavailable" in effect, k)
        if k == "C05":
            need(r["controls"] == [dict(kind="network", method="undici.dispatch", fixture=True)] * 4, k)
        return dict(boot="worker-observed", render=r["projection"], action=action["label"], effect=effect)

    frames = r["childFrames"]
    need(r["request"] in frames and "unavailable" in r["refusal"], k)
    if k in ("C12", "C13", "C14"):
        need(frames == ["oauth-credentials", "error"], k)
        return dict(boot="credential-request", render="stopped-before-ready",
                    action=r["request"], effect=r["refusal"])
    need(frames[0] == "ready" and "outcome" in frames, k)
    if mode == "menu-bar":
        need(r["menuClosed"] and ((k == "C08" and r["starts"] == 1)
             or (k == "C15" and r["savedColorMatch"])), k)
        effect = "One start request for fixture-service. " if k == "C08" else "Requested #3B82F6. "
        return dict(boot="ready", render="menu-projection", action="Start" if k == "C08" else "Copy",
                    effect=effect + r["refusal"])
    need(mode == "no-view" and k in ("C09", "C10", "C11"), k)
    return dict(boot="ready", render=mode, action=r["request"], effect=r["refusal"])


def command_matrix(mac, history, builds, files):
    raw = pinned(history["path"], history["commit"])
    need(digest(raw) == history["sha256"], "Original command observations")
    earlier = json.loads(raw)
    admitted = builds["admissionReceipt"]["results"]
    need([x["folder"] for x in admitted if not x["success"]] == ["linear"], "Reviewed builds")
    selected = {(x["folder"] + "/" + c["command"], x["digest"]): c["mode"]
                for x in admitted if x["success"] for c in x["selectedCommands"]}
    need(len(selected) == 12 and len({sha for _, sha in selected}) == 9, "Reviewed commands")
    need(len(earlier) == len(mac["checks"]) == 15, "Command matrix")
    matrix = {}
    for i, old in enumerate(earlier, 1):
        k = f"C{i:02}"
        case = mac["checks"][k]
        need(all(old[p] == case[p] for p in ("namespace", "command"))
             and old["digest"] == case.get("previousDigest", case["digest"])
             and all(old["initial"][p] for p in ("boot", "render", "action", "effect")), k)
        mode = "view"
        if case["namespace"] == "reviewed":
            mode = selected.pop((case["command"], case["digest"]), None)
            need(mode is not None, k)
        entry = dict(scene=old["scene"], phases=command_phases(k, case, mode, mac, files))
        if mode == "view" and entry["phases"]["boot"] == "worker-observed":
            r = case["results"]
            entry["capture"] = [r["image"]] if "image" in r else r["images"]
            for image in entry["capture"]:
                screen, = (s for s in mac["screens"] if s["file"] == image)
                path = ".beads/reports/2026-12-24-launcher-desktop/" + image
                need(screen["scene"] == entry["scene"] and digest(pinned(path)) == screen["sha256"], k)
        matrix[k] = entry
    scenes = Counter(r["scene"] for r in matrix.values())
    need(not selected and scenes == {"bundled": 3, "views": 4, "guards": 7, "color": 1}, "Command scenes")
    sessions = [s for key in scenes for s in mac["groups"][key]["sessions"]]
    need(len(sessions) == 5 and all(s["mockKeychain"] and s["remaining"] == 0 for s in sessions),
         "Isolated command sessions")
    return matrix


def observations(load=pinned):
    """Match each original question to the measured scope and the separate owner decision."""
    sources = {}

    def report(label, file):
        path = ".beads/reports/" + file
        sources[label] = path
        return json.loads(load(path))

    base = report("baseline", "2026-12-23-launcher-acceptance/review.json")
    original = base["originalInventory"]
    sources["inventory"] = original["file"]
    inventory = load(original["file"])
    need(digest(inventory) == original["sha256"], "Original observation list")
    baseline = json.loads(inventory)
    planned = {r["id"]: r for r in baseline["checks"]}
    rows = {r["id"]: r for r in base["checks"]}
    need(len(planned) == len(rows) == len(base["checks"]) == 72 and planned.keys() == rows.keys(),
         "Observation identifiers")
    observed = {k: r["result"] for k, r in rows.items()}
    need(Counter(observed.values()) == base["entryCounts"], "December 23 counts")
    for k, r in rows.items():
        need(planned[k]["item"] == r["owner"], k)
        if k.startswith(("H", "X")):
            need(planned[k]["outcome"] == r["check"], k)

    keys = report("keyboard", "2026-12-24-launcher-keyboard/checks.json")
    checks = report("verification", "2026-12-26-launcher-verification/results.json")
    final = report("decisions", "2026-12-26-launcher-verification/decisions.json")
    later = report("followup", "2026-12-26-launcher-verification/followup.json")
    for run, ids, tally in ((keys, keys["passed"], keys["inventory"]),
                            (checks, checks["acceptedSigned"], checks["observations"])):
        need(not run["releaseApproved"], "Interim results")
        for k in ids:
            need(observed[k] == "paused", k)
            observed[k] = "scoped-evidence"
        need(Counter(observed.values()) == tally, "Observation count")
    need(set(keys["passed"]) == {"H09", "H10", "H11", "H12", "H14", "H15"}
         and checks["acceptedSigned"] == ["H13", "H17"], "Keyboard results")
    limits = final["outcomes"]
    need(limits == LIMITS, "Review limits")
    need(observed["H16"] == "paused" and observed["X01"] == "blocked" and
         {k for k in observed if observed[k] != "scoped-evidence"} == set(limits), "Open observations")
    result = {}

    def add(k, tier, label, source=None, **more):
        need(k not in result and label in sources, k)
        result[k] = dict(owner=rows[k]["owner"], december23=rows[k]["result"],
                         observation=observed[k], disposition=limits.get(k, observed[k]),
                         tier=tier, record=label, source=source, **more)

    search = report("search", "2026-12-21-raycast-launcher-search/proof.json")
    menu = report("menu", "2026-12-21-raycast-menu-keyboard/proof.json")
    for label, proof, ids in (("search", search, ["H01", "H02"]),
                              ("menu", menu, ["H03", "H04", "H05", "H06", "H07"])):
        need(proof["build"]["signatureVerified"] and proof["checks"]["passed"] == ids, label)
        for k in ids:
            tier = "reported-speech" if k in ("H02", "H07") else "physical-keys"
            add(k, tier, label, proof["build"]["revision"])
    state = search["H01"]["installedSearchState"]
    need(state["converted"] and not state["invoking"] and state["committedSearchTerm"] == "japan"
         and search["H02"]["operator"]["spoken"] == "Packaged Fallback View", "Search")
    names = menu["operator"]["voiceOver"]
    need([x[0] for x in menu["observed"]["samples"]] == ["Standard", "Standard", "Option", "Another", "Nested"]
         and (names["hover"], names["submenu"], names["item"]) == ("Mac Menu", "More Actions", "Nested Action")
         and not names["spokenFullControlNameVerified"], "Spoken menu labels")
    add("H08", "owner-skip", "decisions")
    for k, r in keys["toast"]["records"].items():
        need(k == r["item"] and r["keyDown"] == r["keyboardClick"] == 1
             and r["repeat"] == r["otherClick"] == 0, k)
        add(k, "physical-keys", "keyboard", keys["toast"]["source"])
    for k, name in (("H12", "conflict"), ("H14", "silent"), ("H15", "menu")):
        r = keys["shortcuts"][name]
        need(r["removed"] and not r["rendererErrors"], name)
        add(k, "physical-keys", "keyboard", r["source"])
    manual, esc, banner = checks["handsOn"], checks["physicalEscape"], later["banner"]
    need(manual["H13"] == dict(emptyFocused=3, cancel=True, reload=True, submissions=1), "H13")
    need(esc["signed"] and not esc["generatedInput"] and esc["attempts"] == esc["escapes"] == 1
         and esc["activated"] and esc["cleanSearch"] and esc["focusAtKeydown"] == "dialog", "H17")
    need(banner["history"] and banner["deliveredCount"] == 1 and banner["reason"] == "displayShared"
         and not banner["bannerCaptured"] and not banner["popup"], "H16")
    add("H13", "physical-keys", "verification", manual["source"])
    add("H16", "history-only", "followup", later["source"])
    add("H17", "physical-keys", "verification", esc["source"])

    auto = report("automatic", "2026-12-21-raycast-automatic-checks/results.json")
    sdk = report("sdk", "2026-12-24-launcher-actions/checks.json")
    check_mac_examples(auto, sdk)
    samples = auto["menu"]["native"]["samples"]
    need(len(samples) == 3 and all(x["wireMatches"] == x["closedOnce"] == 64 and x["normalExit"]
                                   for x in samples), "Live restore samples")
    add("A01", "native-menu", "automatic", auto["build"]["revision"])
    for k in ("A02", "A03"):
        add(k, "installed-sdk", "sdk", sdk["source"])
    for k in ("A04", "A05"):
        add(k, "installed-artwork", "automatic", auto["build"]["revision"])

    mac = report("commands", "2026-12-24-launcher-desktop/checks.json")["commands"]
    need(mac["inventoryDigest"] == digest(inventory) and mac["signature"] == "ad hoc"
         and len(mac["installations"]) == 8 and all(x["removed"] and x["success"] and not x["remaining"]
         for x in mac["installations"]), "Installed command sessions")
    history = baseline["historicalInputs"]["controlledCommands"]
    builds = report("reviewedBuilds", "2026-10-29-raycast-reviewed-builds.json")
    matrix = command_matrix(mac, history, builds, later["files"])
    for k, case in mac["checks"].items():
        row = rows[k]
        need(all(planned[k][key] == case[key] == row[key] for key in ("namespace", "command")), k)
        need(case["results"] and planned[k]["digest"] == row["measuredDigest"], k)
        expected = row["measuredDigest"]
        if k == "C02":
            need(case["previousDigest"] == expected != row["currentDigest"], k)
            expected = row["currentDigest"]
        if case["namespace"] == "bundled":
            need(checks["packages"][case["command"].split("/")[0]]["digest"] == expected, k)
        need(case["digest"] == expected, k)
        add(k, "controlled-command", "commands", mac["source"], namespace=case["namespace"],
            command=case["command"], digest=expected, **matrix[k])

    sources["hosted"] = "scripts/ueli/installed-evidence-catalog.json"
    hosted = json.loads(load(sources["hosted"]))["rows"]
    catalog = {item["id"]: item for item in hosted}
    need(len(hosted) == len(catalog) == 27, "Hosted records")
    reports = {}
    for k in (key for key in planned if key.startswith("I")):
        cid = planned[k]["catalogId"]
        need(cid == rows[k]["catalogId"] and cid in catalog, k)
        item = catalog.pop(cid)
        proof = item["evidence"]
        need(item["required"] and item["state"] == "hosted-verified" and proof["result"] == "passed"
             and proof["commit"] == checks["installed"]["source"] and item["platform"] == planned[k]["platform"]
             and proof["reference"] == rows[k]["report"]
             and proof["reportSha256"] == checks["installed"]["sha256"][item["platform"]], k)
        path = proof["reference"]
        if path not in reports:
            reports[path] = load(path)
            body = json.loads(reports[path])
            need(body["sourceCommit"] == proof["commit"] and body["result"] == "passed"
                 and body["cleanup"]["temporaryInstallRemoved"] and body["cleanup"]["processTreesGone"], k)
        need(digest(reports[path]) == proof["reportSha256"], k)
        add(k, "hosted-installation", "hosted", proof["commit"], catalogId=cid)
    need(not catalog and len(reports) == 3 and checks["source"] == SOURCE, "Installation inventory")
    need(checks["coverage"]["rootSuite"]["fail"] == 0 and checks["build"]["restored"] == 208
         and later["desktop"]["removed"] and later["desktop"]["exits"] == [0, 0, 0]
         and later["notices"]["verifiedFiles"] == 51, "Supporting release evidence")

    add("X01", "inconclusive", "decisions")
    add("X02", "restriction", "decisions")
    add("R01", "source-suite", "verification", SOURCE)
    add("R02", "build-comparison", "verification", SOURCE)
    add("R03", "desktop", "followup", later["source"])
    add("R04", "notice-files", "followup", later["source"])
    add("R05", "source-map", "verification", SOURCE)
    add("R06", "decision", "decisions")
    need(result.keys() == planned.keys() and not final["releaseApproved"], "Final inventory")
    return dict(snapshot=SNAPSHOT, commandBaseline=history, records=sources, checks={k: result[k] for k in planned})


if __name__ == "__main__":
    index, cases = evidence()
    print(f"Confirmed {len(cases)} distinct named test records at {SOURCE[:8]}.")
    builds = json.loads((HERE / "builds.json").read_bytes())
    check_builds(builds)
    print("Verified 208 build entries and 150 direct package files against recorded digests.")
    check_followup(builds, cases)
    print("Checked the December 27 follow-up against the source, build and package records at 1594c80c.")
    owners = ownership(index)
    need((HERE / "ownership.json").read_bytes() == encoded(owners), "Source inventory")
    print("Verified 798 files, 510 citations and 425 changes from the frozen snapshot.")
    catalog = coverage(index, cases)
    need((HERE / "coverage.json").read_bytes() == encoded(catalog), "Coverage inventory")
    print("Verified 131 clauses, 37 groups, 104 historical receipt records and six tracker updates.")
    print("Verified ten Mac access records and compared their 22 source files.")
    need((HERE / "artwork.json").read_bytes() == encoded(artwork()), "Artwork evidence")
    print("Verified 38 artwork records, 10 renderer views and the separate AppKit test record.")
    need((HERE / "archive.json").read_bytes() == encoded(supplement()), "Historical supplement")
    print("Verified 358 records with 917 direct clause links, four context links and 19 separate records.")
    print("Checked 428 Git references and the pinned metadata for 297 private references.")
    need((HERE / "observations.json").read_bytes() == encoded(observations()), "Observation ledger")
    print("Verified 72 observations, including 67 scoped results and five separate dispositions.")
    print("Offline evidence check only. No tests or native actions were repeated.")
