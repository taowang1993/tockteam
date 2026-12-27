"""Check retained receipts against their original Git trees. No app or service starts here."""
from collections import Counter
from hashlib import sha256
from pathlib import Path
import argparse
import json
import re
import subprocess


HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
SOURCE = "595362105d12d60b09761735934441d350adbc76"
COVERAGE = ".beads/reports/2026-12-27-launcher-coverage"
REVIEW = ".beads/reports/2026-12-27-launcher-review"
FIXES = ".beads/reports/2026-12-27-launcher-remediation"


def git(*args):
    return subprocess.check_output(["git", "--no-replace-objects", "--no-lazy-fetch", *args], cwd=ROOT, timeout=60)


def blob(path, source=SOURCE):
    return git("show", f"{source}:{path}")


def prior(directory, name):
    return json.loads(blob(f"{directory}/{name}.json"))


def digest(raw):
    return sha256(raw).hexdigest()


def canonical(value):
    return digest(json.dumps(value, sort_keys=True, separators=(",", ":")).encode())


def tree(source):
    paths = {}
    for record in git("ls-tree", "-rz", source).split(b"\0"):
        if record:
            metadata, path = record.split(b"\t", 1)
            paths[path.decode()] = metadata.split()[-1].decode()
    return paths


def check_references(record, current):
    inventory = prior(COVERAGE, "ownership")
    baseline = inventory["sources"]["tested"]
    original = tree(baseline)
    refs = inventory["paths"]
    assert len(refs) == 798
    assert all(original[p] == v["blob"] for p, v in refs.items())
    changed = {p for p in refs if original[p] != current[p]}
    assert len(changed) == 11 and changed == record["changed"].keys()
    assert sum(len(v["lines"]) for v in refs.values()) == 510
    # Identical blobs preserve all their citations. Check every line in the other files.
    for path in changed:
        delta = record["changed"][path]
        assert delta["blob"] == current[path]
        moved = {"e338": [361, 371]} if path == "src/user-raycast-menu-native.mm" else {}
        assert delta["mapped"] == moved
        lines = refs[path]["lines"]
        assert moved.keys() <= lines.keys()
        if lines:
            old = blob(path, baseline).splitlines()
            new = blob(path).splitlines()
            for key, number in lines.items():
                before, after = moved.get(key, [number, number])
                assert number == before and old[before - 1] == new[after - 1], (path, key)
    denial = prior(REVIEW, "copy")
    assert all(current[p] == pin for p, pin in denial["productionFiles"].items())
    receipt = denial["receipt"]
    assert receipt["retired"] and receipt["removed"] and receipt["evidence"]["unchanged"]
    assert receipt["evidence"]["denied"] == {"lookup": 1100, "result": "refused"}


def check_runs(record, logs):
    catalog = blob(COVERAGE + "/cases.json")
    assert digest(catalog) == record["catalog"]
    titles = [item["title"] for item in json.loads(catalog)["passed"]]
    rows = prior(COVERAGE, "coverage")["clauses"]
    assert set(rows) == {str(i) for i in range(131)}
    assert len({v["group"] for v in rows.values()}) == 37
    assert all(v["passedCases"] for v in rows.values())
    assert {i for v in rows.values() for i in v["passedCases"]} == set(range(1, 251))
    assert len(titles) == len(set(titles)) == len(record["cases"]) == 250
    runs = record["runs"]
    assert record["initialPreflight"]["exit"] == record["initialPreflight"]["totals"]["fail"] == 1
    assert len(set(record["controls"])) == 3
    assert {"prepare", "build", "types"} <= runs.keys()
    for key, run in runs.items():
        assert run["exit"] == 0 and re.fullmatch("[a-f0-9]{64}", run["log"]), key
        if "totals" in run:
            t = run["totals"]
            assert t["fail"] == t["cancelled"] == t["todo"] == 0
            assert t["tests"] == t["pass"] + t["skipped"] > 0
            assert t["skipped"] == {"ci": 48, "preflight": 1}.get(key, 0)
    assert runs["ci"]["totals"]["pass"] == 7935
    assert runs["preflight"]["totals"]["pass"] == 95
    assert runs["edges"]["totals"]["pass"] == 118 and runs["capacity"]["totals"]["pass"] == 2
    slots = list(map(tuple, record["cases"]))
    assert len(set(slots)) == 250 and Counter(k for k, _ in slots)["ci"] == 237
    skips = record["skips"]
    assert len(skips) == len({x["line"] for x in skips}) == len({x["title"] for x in skips}) == 48
    repeats = [(tuple(x["passed"]), x["title"]) for x in skips if "passed" in x]
    assert len(repeats) == len({k for k, _ in repeats}) == 37
    assert all(k != "ci" for (k, _), _ in repeats)
    assert all(("ci", x["line"]) not in slots for x in skips)
    expected = [(slot, title, True) for slot, title in [*zip(slots, titles), *repeats]]
    expected += [(("ci", x["line"]), x["title"], False) for x in skips]
    for (k, line), _, _ in expected:
        assert 0 < line <= runs[k]["lines"]
    if logs:
        # Private logs stay outside the repository. Require the full named evidence set.
        supplied = {}
        for path in logs:
            key = path.stem
            raw = path.read_bytes()
            assert path.suffix == ".log" and key not in supplied and digest(raw) == runs[key]["log"]
            supplied[key] = raw.decode().splitlines()
            assert len(supplied[key]) == runs[key]["lines"]
        for (k, line), title, passed in expected:
            pattern = (r"\s*" + ("✔" if passed else "﹣") + " " + re.escape(title)
                       + r" \([\d.]+ms\)(?: # .*)?" if k == "ci" else r" *ok \d+ - " + re.escape(title))
            assert re.fullmatch(pattern, supplied[k][line - 1]), (k, line)


def check_history():
    ledger = prior(".beads/reports/2026-12-18-raycast-overnight", "ledger")
    roster = ledger["roster"]
    archived = ledger["receipts"]
    rows = prior(COVERAGE, "coverage")["clauses"]
    hashes = []
    assert Counter(v["location"] for v in archived.values()) == {"Local archive": 44, "Git": 60}
    for key, item in archived.items():
        assert item["status"] == "Matched" and item["sha256"] == item["observedSha256"]
        hashes.append(item["sha256"])
        if item["location"] == "Git":
            data = blob(item["file"], roster)
            assert len(data) == item["observedBytes"] and digest(data) == item["sha256"], key
    assert len(set(hashes)) == 104
    assert digest("".join(sorted(hashes)).encode()) == "dbefd7d8e725292b43bca3011613a79c16025e43d65ad1531a0c636a0df2c66f"
    missing = set()
    for key, row in rows.items():
        scenes = row["archivedScenes"]
        assert scenes == ledger["rows"][int(key)]["historical"]
        assert set(scenes["installed"]) <= set(archived)
        assert set(scenes["desktop"]) <= set(archived)
        if not scenes["desktop"]:
            missing.add(int(key))
    assert missing == {80, 84, 105, 106, 108, 128, 130}

    # Read actual installed results. Scene membership is an index, not a pass flag.
    def result(key):
        return json.loads(blob(archived[key]["file"], roster))

    cold = result("installed-form-isolation-and-common-shortcuts")
    forms = cold["forms"]
    assert [forms[k] for k in ("installationCount", "commandCount", "formCount", "distinctSavedChoiceMarkers")] == [2, 4, 8, 8]
    shortcuts = cold["shortcuts"]["rows"]
    assert len({r["name"] for r in shortcuts if r["rendered"] and r["macOS"] and r["windows"]}) == 17
    bundled = result("installed-five-visible-bundled-common-shortcuts")
    assert bundled["originalCommonShortcuts"] == 6 and bundled["visibleShortcutsVerified"] == 5
    assert cold["cleanup"]["remaining"] == bundled["cleanup"]["remaining"] == 0


def check_package(record):
    package = record["static"]
    assert package["revision"] == SOURCE and package["static"]
    assert not package["launched"] and not package["installed"]
    assert package["assets"] == 66 and package["signature"] == "adhoc"
    assert all(x["exit"] == 0 for x in package["checks"].values())
    inventory = record["inventory"]
    old = prior(COVERAGE, "builds")["outputs"]
    assert len(old) == 208 and canonical(old) == inventory["previous"]
    delta = package["changed"]
    assert len(delta) == 10 and all(old[k] != v for k, v in delta.items())
    signed = {**old, **delta}
    assert canonical(signed) == inventory["mac"]
    alternate = inventory["alternateChanges"]
    assert len(alternate) == 21 and all(signed[k] != v for k, v in alternate.items())
    assert canonical({**signed, **alternate}) == inventory["alternate"]
    review = prior(REVIEW, "coverage")
    assert review["documentationAccepted"] and not review["releaseApproved"]
    path = ".agents/references/tocklauncher.md"
    reviewed = blob(path, review["source"])
    assert digest(reviewed) == review["limitsSha256"]
    header = b"### Bundled Trusted Compatibility Features\n"
    assert reviewed.split(header, 1)[1].split(b"\n##", 1)[0] == blob(path).split(header, 1)[1].split(b"\n##", 1)[0]
    hashes = package["hashes"]
    assert len(hashes) == 5 and hashes["THIRD_PARTY_NOTICES.md"] == review["creditsSha256"]
    for key, value in hashes.items():
        assert (signed[key[5:]] if key.startswith("dist/") else digest(blob(key))) == value
    icons = prior(FIXES, "icons")
    assert icons["exit"] == 0 and icons["status"]["retired"] and icons["status"]["removed"]
    assert all(signed[k] == v for k, v in icons["components"].items())
    observed = icons["inspection"]
    assert observed["jsTransitions"] and observed["menu"]["tracking"] == [True, False]
    modal = observed["modal"]
    assert modal["frame"] == modal["requested"] == [520, 420]
    assert modal["viewport"] == [520, 420, 2] and not observed["errors"]
    provider = prior(FIXES, "linear-revocation")
    assert all(signed["user-raycast/" + f["name"]] == f["sha256"] for f in provider["runtime"])
    trial = provider["live"]["attempts"][-1]
    result = trial["result"]
    assert trial["exit"] == 1 and result["cleanupStatus"] == "unconfirmed"
    assert result["cleanupReasons"] == ["http-401"] and result["accessCheck"] == "denied"
    assert result["localTokensCleared"] and result["querySucceeded"]
    assert record["staleGuard"]["exit"] == 1 and record["released"] is False
    return signed


def check_native_history(signed):
    actions = prior(".beads/reports/2026-12-24-launcher-actions", "checks")
    front = actions["sdk"]["foreground-apps"]
    assert front["inFlightHelpersRetired"] == 2 and front["childrenRetired"] and front["cleanup"]
    assert front["staleRejected"] and front["abortedRejected"]
    assert all(x["matchedPathAndId"] for x in front["observed"])
    assert [(x["mode"], x["viewer"]) for x in front["observed"]] == [("view", "A"), ("menu-bar", "B")]
    assert [front[k] for k in ("viewAfterRecapture", "newView", "menuAfterCancellation", "menuOnReturn")] == ["A", "B", "B", "A"]
    assert front["code"]["worker"]["child.mjs"] == signed["user-raycast/child.mjs"]
    # The new signature and API have different digests. Preserve the original evidence scope.
    stable = ["src/user-raycast-" + name for name in
              ("applications.m", "applications.ts", "manager.ts", "application-open.ts")]
    for p in stable:
        assert blob(p, actions["source"]) == blob(p)
    paste = prior(".beads/reports/2026-12-26-launcher-verification", "clipboard-paste-live")
    assert paste["passed"] and paste["processesStopped"] and paste["pasteAttempts"] == 1
    assert paste["clipboardBridge"] == signed["user-raycast/clipboard-native.node"]
    finder = prior(".beads/reports/2026-12-19-raycast-finder-sdk", "session")
    assert finder["runnerExit"] == 0 and finder["cleanup"]["verifiedIdle"]
    assert [(c["files"], c["result"]) for c in finder["checks"]] == [(24, "matched"), (4, "matched")]


def check_mac(mac, inventory):
    reference = prior(REVIEW, "checks")
    desktop, commands = mac["desktop"], mac["commands"]
    assert desktop["source"] == commands["source"] == SOURCE
    assert desktop["shutdowns"] == 3 and desktop["connections"] == 8 and desktop["checkpoints"] > 0
    assert desktop["startup"] == reference["desktop"]["startup"]
    assert desktop["finderAttempts"] == desktop["focus"] == desktop["leftover"] == 0
    assert desktop["removed"] and desktop["idle"] and desktop["inMemoryWrites"] == 6
    assert commands["outputs"] == inventory["inventory"]["mac"]
    assert commands["archive"] == inventory["static"]["archive"]
    assert commands["matched"] == 150 and commands["translationFiles"] == 696
    assert commands["liveTranslation"] is False and commands["refusals"] == 12
    ledger = prior(COVERAGE, "observations")["checks"]
    groups = {"bundled": 2, "views": 1, "guards": 1, "color": 1}
    keys = [f"C{n:02}" for n in range(1, 16)]
    assert commands["confirmed"] == keys
    assert Counter(ledger[k]["namespace"] for k in keys) == {"bundled": 3, "reviewed": 12}
    assert Counter(ledger[k]["scene"] for k in keys) == {"bundled": 3, "views": 4, "guards": 7, "color": 1}
    for key in keys:
        check = ledger[key]
        assert re.fullmatch("[a-f0-9]{64}", check["digest"])
        assert check["phases"].keys() == {"boot", "render", "action", "effect"}
        assert all(check["phases"].values())
    assert Counter(s["scene"] for s in commands["sessions"]) == groups
    assert commands["reports"].keys() == groups.keys()
    for name, report in commands["reports"].items():
        assert report["success"] and report["idle"] and report["removed"]
        assert report["sessions"] == groups[name] and report["observed"] > report["leftover"] == 0
    for session in commands["sessions"]:
        assert session["observed"] > 0 and session["remaining"] == 0 and session["mockKeychain"]
        assert session["shutdownConsole"] == ["Failed to load resource: net::ERR_INCOMPLETE_CHUNKED_ENCODING"]
    captures = commands["captures"]
    assert len(captures) == len({s["file"] for s in captures}) == 15
    assert Counter(s["scene"] for s in captures) == {"bundled": 7, "views": 8}
    def by_name(batch):
        return {s["file"]: (s["scene"], s["textSha256"]) for s in batch}
    assert by_name(captures) == by_name(reference["commands"]["captures"])
    differences = commands["pixelDifferences"]
    originals = {v["file"]: v["sha256"] for v in reference["commands"]["captures"]}
    assert differences.keys() == originals.keys()
    for v in captures:
        name = v["file"]
        count, peak = differences[name]
        assert 0 <= count <= 61 and peak == (1 if count else 0)
        assert (originals[name] == v["sha256"]) == (count == 0)
    assert sum(count for count, _ in differences.values()) == 179
    assert sum(count == 0 for count, _ in differences.values()) == 8




CHECKS = "5346fae3aa3e990ec9ca215cbf844f24a6a3c0c3"


def worker_cases(raw):
    lines = raw.decode().splitlines()
    return {
        "log": digest(raw),
        "titles": canonical([line for line in lines if re.match(r"^ *ok \d+ - ", line)]),
        "tally": {k: int(v) for k,v in re.findall(
            r"^# (tests|pass|fail|skipped|todo|cancelled) (\d+)$",raw.decode(),re.MULTILINE)},
        "copyPairs": lines.count("# Verified worker and API copies"),
    }


def check_worker(pkg, record, signed, worker_log=None):
    assert pkg["source"] == CHECKS and not pkg["installed"] and not pkg["uiLaunched"]
    changed = ["tests/fixtures/user-raycast-command-relay.ts", "tests/fixtures/user-raycast-node-script.ts", "tests/user-raycast-helper-runtime.test.ts", "tests/user-raycast-node-script.test.ts"]
    assert git("diff", "--name-only", SOURCE, CHECKS).decode().splitlines() == changed
    first, proof = pkg["first"], pkg["verification"]
    assert first["tally"] == {"tests": 551, "pass": 543, "fail": 8, "skipped": 0, "cancelled": 0, "todo": 0}
    assert first["failed"] == [12, 270, 321, 322, 491, 492, 493, 494] and first["exit"] == 1
    assert first["sameCases"] and first["retired"] and first["removed"]
    assert first["archive"] == pkg["archive"] and proof["focused"] == 42 and proof["types"]
    plain, spaced, long = proof["probe"]
    assert plain["length"] == spaced["length"] < long["length"]
    assert not plain["spaces"] and not long["spaces"] and spaced["spaces"]
    assert plain["exit"] == long["exit"] == 0 and spaced["errno"] == "ENOENT"
    assert proof["red"] != proof["green"]
    assert pkg["archive"] == record["static"]["archive"]
    assert pkg["outputs"] == record["inventory"]["mac"]
    assert pkg["architecture"] == "arm64" and pkg["runtimeVersion"] == "24.20.0"
    assert pkg["runtime"] == "9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a"
    assert pkg["adapter"] == "97022a5a886d2f686bb9adbcaf6c3999c5be146e0257795dbc42dfc8be2394ca"
    assert pkg["code"] == 0 and pkg["retired"] and pkg["removed"] and pkg["idle"]
    assert set(pkg["entries"]) == {"child.mjs", "api.mjs"}
    for filename, value in pkg["entries"].items():
        assert signed["user-raycast/" + filename] == value
    native = pkg["native"]
    assert set(native) == {"applications-helper", "file-dialog-native.node", "clipboard-native.node", "menu-native.node"}
    for name, obj in native.items():
        assert obj["verified"] and obj["slices"] == ["arm64", "x86_64"]
        assert obj["sha256"] == signed["user-raycast/" + name]
    tests = pkg["tests"]
    assert len(tests) == len(set(tests)) == 68
    assert sum(k.endswith(".test.ts") for k in tests) == 60
    assert sum(k.startswith("fixtures/") for k in tests) == 8
    assert all(re.fullmatch(r"(?:fixtures/)?user-raycast-[a-z0-9-]+(?:\.test)?\.ts", k) for k in tests)
    new_refs = {k: digest(blob("tests/" + k, CHECKS)) for k in tests}
    assert canonical(new_refs) == pkg["inputs"]
    new_helper = "fixtures/user-raycast-node-script.ts"
    old_refs = {k: digest(blob("tests/" + k)) for k in tests if k != new_helper}
    assert canonical(old_refs) == first["originalInputs"]
    assert sorted(k for k in tests if new_refs[k] != old_refs.get(k)) == first["changed"]
    assert pkg["signedRun"]["tally"] == {"tests": 551, "pass": 551, "fail": 0, "skipped": 0, "todo": 0, "cancelled": 0}
    for k in ("tally", "titles", "copyPairs"):
        assert pkg["signedRun"][k] == pkg["rehearsal"][k]
    assert pkg["signedRun"]["log"] != pkg["rehearsal"]["log"]
    assert pkg["signedRun"]["copyPairs"] == 574
    if worker_log:
        assert worker_cases(worker_log.read_bytes()) == pkg["signedRun"]



ROSTER = ".beads/reports/launcher-current-clause-reconciliation/current-clause-reconciliation.json"


def links(value):
    if isinstance(value, list):
        for item in value:
            yield from links(item)
    if isinstance(value, dict):
        if "path" in value and "sha256" in value:
            yield value
        else:
            for item in value.values():
                yield from links(item)


def audit_archive(work=None):
    """Check references at the cited revisions, retaining partial and excluded results."""
    inventory = prior(COVERAGE, "archive")
    roster = inventory["roster"]
    pool = json.loads(blob(ROSTER, roster))["receipts"]
    index = json.loads(blob(ROSTER))["receipts"]
    assert not inventory["releaseApproved"]
    assert len(pool) == 377 and set(pool) == set(inventory["records"]) | set(inventory["otherRecords"])
    refs, tiers, links_by_row, refs_by_git = [], {}, {}, {}
    private = 0
    if work:
        assert work.is_absolute() and work.resolve(strict=True) == work and work.name == "work"
    for name, item in pool.items():
        row = inventory["records"].get(name)
        if row:
            assert row["clauses"] == sorted(set(item["clauses"]))
            assert row["tier"] == item["tier"]
            if row["tier"] in ("installed", "desktop", "native"):
                assert item.get("observation")
                tiers[name] = item["tier"]
                for n in row["clauses"]:
                    links_by_row.setdefault(n, []).append(name)
        for obj in links(item):
            path, sha = obj["path"], obj["sha256"]
            assert re.fullmatch("[0-9a-f]{64}", sha)
            refs.append(sha)
            if ".beads/reports/" in path:
                at = obj.get("commit", roster)
                path = ".beads/reports/" + path.split(".beads/reports/", 1)[1]
            elif "object" in obj:
                at = item["proofHead"]
                path = "/".join(Path(path).parts[-2:])
            else:
                private += 1
                if work:
                    file = Path(path)
                    assert file.is_absolute() and file.resolve(strict=True) == file and file.is_file()
                    cache = ROOT / ".cache"
                    assert file.is_relative_to(work) or (
                        file.is_relative_to(cache)
                        and file.relative_to(cache).parts[0].startswith(
                            ("raycast-private-mac-package.noindex-", "raycast-installed-proof.noindex-")
                        )
                    )
                    assert digest(file.read_bytes()) == sha, name
                continue
            assert re.fullmatch("[0-9a-f]{40}", at)
            key = (at, path)
            if key not in refs_by_git:
                refs_by_git[key] = digest(blob(path, at))
            assert refs_by_git[key] == sha, name
    assert len(refs) == 725 and len(set(refs)) == 678 and private == 297
    assert Counter(tiers.values()) == {"installed": 94, "desktop": 22, "native": 1}
    assert sum(map(len, links_by_row.values())) == 312
    assert set(range(131)) - links_by_row.keys() == {84, 105, 106, 108}
    # The broader index extended six older lists. Inspect the observed cases separately.
    extensions = {name: sorted(set(v.get("clauses", [])) - set(index[name].get("clauses", [])))
                  for name, v in pool.items() if name in index}
    assert {k: v for k, v in extensions.items() if v} == {
        "current-installed-form-presentation": [36], "current-installed-command-arguments": [116],
        "current-installed-form-editing": [36], "current-installed-search-fallbacks": [115],
        "native-open-with-two-chooser-deliveries": [45, 83], "current-installed-accessible-form-choices-2026-11-22": [55],
    }
    assert links_by_row.pop(115) == ["current-installed-search-fallbacks"]
    return {n: sorted(v) for n, v in links_by_row.items()}



def check_recovery(item, record):
    assert item["source"] == CHECKS and item["outputs"] == record["inventory"]["mac"]
    assert item["smoke"] == digest(blob("scripts/launcher-electron-smoke.mjs"))
    assert item["initialDriver"] == "d330696965927d88248e675a56a8efef88c907e08fc50ba0d066d0afe50178f9"
    assert item["driver"] == "960238ee0ea6727d5da9a6fa5ad524a7f211b50edaf460b9b25a3f3394f632c6"
    assert item["startup"] == "ca2b8a0277eb5f2be9e8af9e0869f91972510d114ccaa5ceb8ddf5a19a09a991"
    assert len(item["early"]) == 2 and all(0 <= click <= update for click, update in item["early"])
    assert len(item["barrier"]) == 2 and all(ms >= 0 for ms in item["barrier"])
    assert len(item["settled"]) == 2
    for result in item["settled"]:
        assert result["ok"] and result["after"] > result["before"] > 0
        assert result["settled"] >= result["pressed"] >= 0
    historical = prior(COVERAGE, "coverage")["clauses"]["115"]["archivedScenes"]
    name = "current-installed-search-fallbacks"
    assert historical == {"desktop": [name], "installed": [name]}
    index = prior(".beads/reports/launcher-current-clause-reconciliation", "current-clause-reconciliation")
    assert index["receipts"][name]["clauses"] == [89, 90]
    for k, code, closed in (("first", 1, 1), ("second", 1, 1), ("rerun", 0, 3)):
        run = item[k]
        assert run["mockKeychain"] and run["checkpoints"] > 0 and run["closed"] == closed
        assert run["focus"] == run["nativeAttempts"] == run["leftover"] == 0
        assert run["idle"] and run["removed"] and run["code"] == code
    assert item["coldRestart"]
    assert len({item[k]["log"] for k in ("first", "second", "rerun")}) == 3
    check_installation(item)


def check_installation(item):
    seeds = item["seed"]
    assert len(set(seeds.values())) == 6 and all(re.fullmatch("[a-f0-9]{64}", s) for s in seeds.values())
    steps = item["steps"]
    assert [v["label"] for v in steps] == ["updated", "enabled", "disabled", "recovered", "cold", "removed"]
    assert [v["phase"] for v in steps] == ["initial"] * 4 + ["restart"] * 2
    assert [v["installedCount"] for v in steps] == [3] * 5 + [2]
    assert [v["enabled"] for v in steps] == [False, True, False, False, False, False]
    assert [v["previous"] for v in steps] == [True] * 3 + [False] * 3
    assert [v["digest"] for v in steps] == [seeds["update"]] * 3 + [seeds["before"]] * 2 + [seeds["legacy"]]
    for row in steps:
        assert row["readback"] and row["disk"] and row["legacyUnchanged"] and row["otherUnchanged"]
        assert not row["executionMarker"] and row["errors"] == 0




ROUTES = "e4970034d01586a574f5476e95fd3d4192260fdc"


def check_routes(route, record):
    assert route["source"] == ROUTES and route["tests"].keys() == {"red", "green", "focused"}
    assert len(set(route["tests"].values())) == 3
    smoke = "scripts/launcher-electron-smoke.mjs"
    assert git("diff", "--name-only", CHECKS, ROUTES).decode().splitlines() == [smoke]
    assert digest(blob(smoke, ROUTES)) == route["smoke"] == "340ca24c514e725005853eb00e44943d62ccb1d696c8124dc7400a4a7207fd28"
    prior_run, final = route["desktop"]
    assert prior_run["driver"] != final["driver"]
    assert prior_run["seed"]["update"] == final["seed"]["update"]
    fixture = digest((HERE / "offline.cjs").read_bytes())
    for run, source, adapter in ((prior_run, CHECKS, True), (final, ROUTES, False)):
        assert run["source"] == source and run["adapter"] is adapter
        assert run["fixture"] == fixture and run["startup"] == "ca2b8a0277eb5f2be9e8af9e0869f91972510d114ccaa5ceb8ddf5a19a09a991"
        summary = run["summary"]
        assert summary["code"] == summary["nativeAttempts"] == summary["focus"] == summary["leftover"] == 0
        assert summary["mockKeychain"] and summary["idle"] and summary["removed"]
        assert summary["closed"] == 3 and summary["checkpoints"] > 0
        view = run["phases"]
        assert view["phases"] == ["launching", "ready", "patch"]
        assert all(view[k] for k in ("visible", "valid", "error", "controlled", "privatePath", "start", "one", "search"))
        assert not view["failed"]
        # Each observer can also see later steps. Its first click must open the requested route.
        assert [row[0] for row in run["clicks"]] == ["tutor", "coder", "tutor"]
        check_installation(run)
    assert record["released"] is False


def check_again(rerun, record, old_log=None, new_log=None, source=CHECKS):
    assert rerun["source"] == source and rerun["outputs"] == record["outputs"]
    assert sum(rerun["batches"]) == 1089 and rerun["processes"] > 0
    assert rerun["retired"] and not rerun["desktop"] and rerun["unchangedTitles"]
    assert rerun["added"] in blob("tests/user-raycast-node-script.test.ts", CHECKS).decode()
    for name in ("prepare", "build", "types", "preflight", "ci"):
        assert rerun["runs"][name]["exit"] == 0
    expected = record["runs"]["ci"]["totals"]
    assert rerun["runs"]["preflight"]["totals"] == record["runs"]["preflight"]["totals"]
    assert rerun["runs"]["ci"]["totals"] == {**expected, "tests": expected["tests"] + 1, "pass": expected["pass"] + 1}
    if new_log:
        assert old_log, "Also supply the original named logs"
        def results(path, receipt):
            raw = path.read_bytes()
            assert digest(raw) == receipt["log"]
            return Counter(re.findall(r"^[ \t]*(✔|﹣) (.+) \([\d.]+ms\)(?: # .*)?$", raw.decode(), re.MULTILINE))
        old = results(old_log, record["runs"]["ci"])
        new = results(new_log, rerun["runs"]["ci"])
        assert new == old + Counter({("✔", rerun["added"]): 1})



def check_freshness(gate):
    assert gate["source"] == ROUTES and gate["checks"] == "c206941fdf481b843c26a7c75fa34365f4b3a40f"
    assert gate["stale"] == 27 and gate["contract"] == gate["release"] == 1
    catalog = json.loads(blob("scripts/ueli/installed-evidence-catalog.json", ROUTES))
    assert Counter(x["platform"] for x in catalog["rows"]) == {"macOS": 12, "Windows": 7, "Linux": 8}
    reports = {}
    for row in catalog["rows"]:
        evidence = row["evidence"]
        assert evidence["commit"] == gate["checks"] and evidence["result"] == "passed"
        assert row["required"] and row["state"] == "hosted-verified"
        path = evidence["reference"]
        if path not in reports:
            reports[path] = digest(blob(path, ROUTES))
        assert evidence["reportSha256"] == reports[path]
    assert len(reports) == 3
    changes = git("diff", "--name-only", gate["checks"], ROUTES).decode().splitlines()
    assert gate["changes"] == [
        ".agents/references/tocklauncher.md", "scripts/launcher-electron-smoke.mjs",
        "src/user-raycast-desktop-alert.ts", "src/user-raycast-menu-native.mm", "src/user-raycast-oauth-client.ts",
    ]
    assert all(name in changes for name in gate["changes"])
    message = f"- installed evidence commit has later runtime changes: {gate['checks']}: {', '.join(gate['changes'])}\n"
    assert digest(message.encode()) == gate["log"]


def check_unrepeated(record):
    previous = "dcbe23f5da1769af112eb5f614721ed7b3c98ce3"
    cases = [s["title"] for s in record["skips"] if "passed" not in s]
    assert len(cases) == 11
    names = ["launcher-custom-browser", "launcher-os-trash", "launcher-packaged", "search-index-consumer",
             "trusted-raycast-manager", "trusted-raycast-native-effects"]
    paths = ["tests/" + name + ".test.ts" for name in names]
    assert not git("diff", "--name-only", previous, SOURCE, "--", *paths)
    assert not git("diff", "--name-only", previous, ROUTES, "--", *paths)


def check_refresh(record):
    # The elapsed and accelerated scripts were run in private temporary roots.
    # refresh.mjs reproduces the scenarios with repository-relative imports.
    drivers = record["drivers"]
    assert drivers["overnight"]["source"] == SOURCE
    assert drivers["timing"]["source"] == "2ce37b38d01451919886946fc55c5693324bb71f"
    inputs = record["inputs"]
    assert set(inputs) == {"assets/icon.png"} | {
        "src/user-raycast-" + name + ".ts" for name in (
            "menu-refresh-scheduler", "install", "menu-state", "no-view-refresh", "refresh-policy", "launch"
        )
    }
    for name, pin in inputs.items():
        assert digest(blob(name)) == pin == digest(blob(name, drivers["timing"]["source"]))
    runs = record["runs"]
    assert runs.keys() == {"accelerated", "elapsed", "timing", "timingElapsed"}
    assert len(set(r["log"] for r in runs.values())) == 4
    for tag, run in runs.items():
        timing = tag.startswith("timing")
        real = tag in ("elapsed", "timingElapsed")
        assert run["clock"] is real and run["code"] == 0
        assert all(run[k] for k in ("idle", "removed", "retired"))
        assert run["peakTimers"] == run["peak"] == 1 and run["armed"] == run["active"] == 0
        assert run["elapsed"] >= (31.5 if timing else 481) * 60_000
        if real:
            assert run["seconds"] * 1000 >= run["elapsed"]
        starts = run["starts"]
        assert {k: len(v) for k, v in starts.items()} == run["counts"]
        assert len(starts) == 6 and not starts["manual"]
        times = [t for cmd in starts.values() for t in cmd]
        assert 0 < min(times) <= max(times) <= run["elapsed"]
        for name in ("slow-menu", "slow-command"):
            due, = starts[name]
            assert due >= (30 if timing else 480) * 60_000
        on, off = (7.5, 15.5) if timing else (60, 120)
        assert max(starts["toggled"]) < off * 60_000
        assert run["fired"] >= len(times)
        if timing:
            assert run["early"] == len(run["earlyOffsets"]) == 7 and max(run["earlyOffsets"]) < 0
            assert run["late"] == len(run["lateOffsets"]) == 1 and run["lateOffsets"][0] > 1000
            begin, end = run["hold"]
            assert run["mid"] > 0 and end > begin and not any(begin <= t < end for t in times)
        else:
            assert run["counts"] == {"retry": 64, "brief": 35, "toggled": 6, "manual": 0, "slow-menu": 1, "slow-command": 1}
            assert run["checkpoints"] == {"240": 53, "300": 66, "360": 79, "420": 92, "479": 105}
            for minute, count in run["checkpoints"].items():
                assert sum(t <= int(minute) * 60_000 for t in times) == count
        for key, interval in zip(("retry", "brief", "toggled"), (2, 1, 1) if timing else (7, 13, 9)):
            seq = starts[key]
            assert len(seq) >= 3 and seq[0] >= (interval + (on if key == "toggled" else 0)) * 60_000
            # Retry fails on the first two calls, brief on the second.
            factors = {"retry": (2, 4), "brief": (1, 2), "toggled": (1, 1)}[key]
            for i, (left, right) in enumerate(zip(seq, seq[1:])):
                factor = factors[i] if i < len(factors) else 1
                assert right - left >= interval * factor * 60_000 - 50


def main():
    if not __debug__:
        raise SystemExit("Run this verifier with assertions enabled.")
    args = argparse.ArgumentParser()
    args.add_argument("--logs", nargs="+", type=Path, help="Original private named test logs")
    args.add_argument("--worker-log", type=Path, help="Original test log for the packaged runtime")
    args.add_argument("--work", type=Path, help="Original private evidence directory named work")
    args.add_argument("--rerun-log", type=Path, help="Full root log after the relay fix")
    args.add_argument("--final-log", type=Path, help="Full root log with the route check in place")
    options = args.parse_args()
    rows = audit_archive(options.work)
    assert len(rows) == 126
    record = json.loads((HERE / "current.json").read_bytes())
    assert record["source"] == SOURCE
    current = tree(SOURCE)
    check_references(record, current)
    check_runs(record, options.logs)
    check_history()
    signed = check_package(record)
    check_native_history(signed)
    check_mac(json.loads((HERE / "mac.json").read_bytes()), record)
    check_worker(json.loads((HERE / "worker.json").read_bytes()), record, signed, options.worker_log)
    check_recovery(json.loads((HERE / "recovery.json").read_bytes()), record)
    old_log = next((p for p in options.logs or [] if p.stem == "ci"), None)
    check_again(json.loads((HERE / "rerun.json").read_bytes()), record, old_log, options.rerun_log)
    check_routes(json.loads((HERE / "route.json").read_bytes()), record)
    check_again(json.loads((HERE / "final.json").read_bytes()), record, old_log, options.final_log, ROUTES)
    check_freshness(json.loads((HERE / "gate.json").read_bytes()))
    check_unrepeated(record)
    check_refresh(json.loads((HERE / "refresh.json").read_bytes()))
    print("Checked both menu refresh scenarios with simulated and real clocks.")
    if options.work:
        print("All 725 archived references matched, including 297 private files.")
    print("Checked 131 clauses, 250 case references, 510 citations and both 208-output inventories.")
    if options.logs:
        print("Matched the named tests and skip follow-ups to the original logs.")


if __name__ == "__main__":
    main()
