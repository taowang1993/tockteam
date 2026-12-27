"""Reconcile the December 26 record offline. Uses Python 3.10+ and local Git history."""
from collections import Counter
from difflib import SequenceMatcher
from fnmatch import fnmatchcase
from hashlib import sha256
import json
from pathlib import Path
import runpy
import subprocess

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
REPORTS = ROOT / ".beads/reports"
REVIEW = "dcbe23f5da1769af112eb5f614721ed7b3c98ce3"
INSTALLED = "a365f6bdf9734a744aa6e800d42f0f140b38b8d6"
FOLLOWUP = "3b9f2aa51684a70db29a786952d94afbcc20c7089a77280a1c69266ba5078a56"
PASTE = "8166b5e06d005d5d4ad8c600440833d736ebf2018d83e871897f8338faa6066d"
SELECTIONS = "129b10ea960d3718c18baffd9669375740f2a8cdbe991e35339df97f02a27a4b"
DECISIONS = "2886999d4a82c522436df2b6cd4205dbb27e61af0925001acb756ced8340be05"
RESULTS = "e2b408ba5b21fbf046b0ed09298c15d75af0ee589a440b78aa15be53dac753b4"
FINDER_GRANT = "252f4fb2a1d3376635071f7b3c996a7cc076f99cc54a02d32fe1b16086070022"
FINDER_DENIAL = "33d02066a768e550606787b1673fbe699cfa339aea1d74704a2848068ba78e4b"


def digest(payload):
    return sha256(payload).hexdigest()


def git(*args):
    return subprocess.check_output(
        ["git", "--no-replace-objects", "--no-lazy-fetch", *args], cwd=ROOT, timeout=60
    )


def read(path):
    return json.loads(git("show", f"{REVIEW}:{path}"))


def report(path):
    return read(".beads/reports/" + path)


def check_references(summary):
    folder = "2026-12-18-raycast-overnight/"
    index = report(folder + "compatibility.json")
    rows = report(folder + "ledger.json")["rows"]
    assert len({r["group"] for r in rows}) == 37 and len(rows) == 131
    assert [r["index"] for r in rows if r["exclusion"]] == [123, 124, 125]
    assert len({t["title"] for t in index["tests"]}) == 250
    refs = index["references"]
    assert len({r["id"] for r in refs}) == len(refs) == 510
    links = Counter((r["id"], n) for r in refs for n in r["clauses"])
    assert links == Counter((key, r["index"]) for r in rows for key in r["source"] + r["tests"])
    assert links.total() == summary["entries"] == 629
    assert len(links) == summary["uniquePairs"] == 628
    assert {key: n for key, n in links.items() if n > 1} == {("e121", 54): 2}
    for name in ("2026-12-21-raycast-reconciliation", "2026-12-22-launcher-source"):
        wording = (REPORTS / name / "report.md").read_text(encoding="utf-8")
        assert "628 distinct" in wording and "629 distinct" not in wording, name

    helper = REPORTS / folder / "verify.py"
    assert helper.read_bytes() == git("show", f"{REVIEW}:{helper.relative_to(ROOT)}")
    blobs = runpy.run_path(str(helper))["git_files"]
    base = dict(blobs(ROOT, index["source"], index["files"]))
    current = dict(blobs(ROOT, REVIEW, index["files"]))
    assert len(base) == len(current) == 217
    changed = {p for p, old in base.items() if old != current[p]}
    assert len(changed) == 21
    # Recompute offsets from matching blocks to distinguish repeated lines.
    moved, locations = {}, set()
    for path, old in base.items():
        assert digest(old) == index["files"][path]["sha256"]
        before, after = old.splitlines(), current[path].splitlines()
        if path in changed:
            blocks = SequenceMatcher(None, before, after, autojunk=False).get_matching_blocks()
        for ref in (r for r in refs if r["path"] == path):
            i = j = ref["line"] - 1
            if path in changed:
                (j,) = (b + i - a for a, b, size in blocks if a <= i < a + size)
            assert digest(before[i]) == digest(after[j]) == ref["sha256"], ref["id"]
            locations.add((path, j))
            if i != j:
                moved[ref["id"]] = j + 1
    assert len(locations) == 508 and len(moved) == 81
    assert digest(json.dumps(moved, sort_keys=True).encode()) == summary["movesSha256"]


def check_reinstall(result):
    installed = result["installed"]
    if result["platform"] == "linux":
        installed = installed["deb"]
    key = "reinstallSettings" if result["platform"] == "darwin" else "reinstall"
    saved = installed["renderer"]["settingsRoundTrip"]
    restored = installed[key]["settings"]
    assert saved["restored"] == 0.5 and saved["changed"] == restored["restored"] == 0.6
    assert restored["runtimeReady"] == "ready" and restored["processTreesGone"] is True


def check_installs(data, checks):
    catalog = "scripts/ueli/installed-evidence-catalog.json"
    platforms = {"macOS": "darwin", "Windows": "win32", "Linux": "linux"}
    paths = {p: f"scripts/ueli/evidence/installed-{p.lower()}.json" for p in platforms}
    allowed = {catalog, *paths.values(), ".agents/references/architecture.md",
               ".agents/references/usage.md", "tests/user-raycast-menu-refresh-owner.test.ts",
               "tests/user-raycast-refresh-settings-main.test.ts"}
    assert set(git("diff", "--name-only", INSTALLED, REVIEW).decode().splitlines()) == allowed
    snapshot = read(catalog)
    assert snapshot["publication"] and not any(snapshot["publication"].values())
    rows = snapshot["rows"]
    planned = {r["catalogId"]: r["report"] for r in checks if r["id"].startswith("I")}
    assert len(rows) == len(planned) == len({r["id"] for r in rows}) == 27
    assert Counter(r["platform"] for r in rows) == data["byPlatform"] == {
        "macOS": 12, "Windows": 7, "Linux": 8,
    }
    for platform, path in paths.items():
        blob = git("show", f"{REVIEW}:{path}")
        result = json.loads(blob)
        assert result["sourceCommit"] == INSTALLED == data["source"]
        assert result["result"] == "passed" and result["platform"] == platforms[platform]
        assert result["cleanup"]["processTreesGone"] and result["cleanup"]["temporaryInstallRemoved"]
        check_reinstall(result)
        for r in (r for r in rows if r["platform"] == platform):
            proof = r["evidence"]
            assert r["required"] and r["state"] == "hosted-verified"
            assert proof["reference"] == path == planned[r["id"]]
            assert proof["result"] == "passed" and proof["commit"] == INSTALLED
            assert proof["reportSha256"] == digest(blob) == data["sha256"][platform]


def check_inventory(data):
    baseline = report("2026-12-23-launcher-acceptance/review.json")
    keyboard = report("2026-12-24-launcher-keyboard/checks.json")
    rows = baseline["checks"]
    statuses = {r["id"]: r["result"] for r in rows}
    assert len(statuses) == len(rows) == 72 and not keyboard["releaseApproved"]
    assert set(keyboard["passed"]) == {"H09", "H10", "H11", "H12", "H14", "H15"}
    for key in keyboard["passed"]:
        assert statuses[key] == "paused"
        statuses[key] = "scoped-evidence"
    assert Counter(statuses.values()) == keyboard["inventory"]
    assert {k for k, v in statuses.items() if v == "paused"} == {"H13", "H16", "H17"}
    # Only count a matching, signed run once. Keep the restricted-tool record intact.
    assert data["acceptedSigned"] == ["H13", "H17"] and data["pendingShortcuts"] == ["H16"]
    for key in data["acceptedSigned"]:
        statuses[key] = "scoped-evidence"
    assert Counter(statuses.values()) == data["observations"]
    assert [k for k, v in statuses.items() if v == "paused"] == data["pendingShortcuts"]
    for name, package in baseline["packages"].items():
        blob = git("show", f"{REVIEW}:plugins/trusted-raycast/vendor/{name}.tar")
        assert digest(blob) == package["sha256"] == data["packages"][name]["digest"]
    check_installs(data["installed"], rows)
    return statuses


def check_decisions(history, record):
    # Keep the original observations intact, including the missing banner capture.
    assert record["review"] == "7bdf0f2c67cc3e6597288e9280c0e424dbb51f11"
    assert record["releaseApproved"] is False
    assert history["H16"] == "paused" and history["X01"] == "blocked"
    assert record["outcomes"] == {
        "H08": "skipped", "H16": "visual-check-waived", "X01": "inconclusive",
        "X02": "restriction-retained", "R06": "approval-withheld",
    }
    current = history | record["outcomes"]
    assert len(current) == 72 and Counter(current.values())["scoped-evidence"] == 67
    assert {k for k in current if history[k] != current[k]} == {"H16", "X01"}
    assert all(current[f"H{i:02}"] == "scoped-evidence" for i in range(9, 18) if i != 16)

    prefix = "tockteam-qwzg"
    closed = {k: v["issue"] for k, v in record["closed"].items()}
    assert closed == {"H16": prefix + ".10.4.5", "X01": prefix + ".6.6"}
    remaining = (".7", ".8.4", ".8.5", ".8.33", ".8.34", ".8.35")
    parents = ("", ".6", ".8", ".10", ".10.4")
    assert sorted(record["remaining"]) == sorted(prefix + suffix for suffix in remaining)
    assert sorted(record["parentRecords"]) == sorted(prefix + suffix for suffix in parents)


def check_selection_decisions(previous):
    payload = (HERE / "selection-decisions.json").read_bytes()
    assert digest(payload) == SELECTIONS
    update = json.loads(payload)
    assert update["releaseApproved"] is False
    assert update["parentRecords"] == previous["parentRecords"]
    assert not git("diff", "--name-only", REVIEW, update["review"], "--", ".", ":(exclude).beads/reports")
    prefix = "tockteam-qwzg"
    assert set(update["closed"]) == {prefix + ".8.33", prefix + ".8.34"}
    assert update["remaining"] == [k for k in previous["remaining"] if k not in update["closed"]]
    assert len(update["remaining"]) == 4 and prefix + ".8.35" in update["remaining"]
    # The SDK, cancellation and permission records are checked separately below.
    proof = report("2026-12-20-raycast-installed-access-retry/proof.json")
    selection = proof["steps"][0]
    assert proof["adHoc"] and proof["passed"] and selection["matched"] and selection["retired"]
    assert selection["received"] == dict(phase="selection", fieldMatches=True, selectionMatches=True)


def check_observations(data):
    # Preserve the distinction between successful historical reads, current
    # refusal and a no-prompt check that never delivered a Finder event.
    earlier = report("2026-12-20-raycast-installed-access-retry/proof.json")
    assert earlier["passed"] and earlier["pasteAttempts"] == 1
    assert [s["kind"] for s in earlier["steps"] if s["matched"]] == ["selection", "paste"]
    replay = report("2026-12-19-raycast-finder-budget/record.json")["post"]
    assert digest(git("show", f"{REVIEW}:src/user-raycast-finder-selection.h")) == replay["header"]
    assert sorted(r["files"] for r in replay["rounds"]) == [4, 24]
    for run in replay["rounds"]:
        first, canceled, late, fresh = run["reads"]
        assert run["passed"] and first["delivered"] and fresh["delivered"]
        assert first["items"] == fresh["items"] == run["files"]
        assert canceled["ownerCancelled"] and not canceled["delivered"]
        assert late["unsettledAfterReply"] and not late["delivered"]
    finder = report("2026-12-19-raycast-finder-sdk/session.json")
    assert [r["files"] for r in finder["checks"] if r["result"] == "matched"] == [24, 4]
    mac = data["separateMac"]
    assert mac["selectedText"]["reason"] == "permission"
    assert mac["receiver"] == "permission-refused" and mac["nativePasteCalls"]["write"] == 0
    assert mac["finder"]["code"] == -1744 and mac["finder"]["sent"] == 0
    assert not mac["finder"]["prompt"] and all(mac["cleanup"].values())

    prior = data["handsOn"]
    assert prior["H13"] == dict(emptyFocused=3, cancel=True, reload=True, submissions=1)
    assert prior["H17"]["escapeReturnedToSearch"] and not prior["H17"]["appActivationConfirmed"]
    assert not prior["H16"]["bannerCaptured"] and mac["notification"] == "denied"
    events = mac["delivery"]
    assert events.index("NOTICE_FAILED") < events.index("WARNING")
    assert events.count("WARNING") == mac["counts"]["attempts"] == 1
    assert mac["switched"] and mac["sustained"] and min(mac["initialMs"], mac["afterMs"]) > 4000
    assert mac["search"] and mac["dismissal"] == "dialog-request-close" and not mac["escaped"]

    assert data["handsOn"]["imageCount"] == 10 and data["handsOn"]["events"] == 93
    h = data["physicalEscape"]
    assert h["signed"] and not h["generatedInput"] and h["attempts"] == h["escapes"] == 1
    assert h["source"] == REVIEW and h["activated"] and h["cleanSearch"]
    assert min(h["initialMs"], h["afterMs"]) > 4000 and h["removed"] and h["retired"]
    assert h["keysRestored"] and h["screenshots"] == 7 and h["notification"] == "denied"
    assert h["warningClosedBy"] == "timer" and h["warningCount"] == 1
    assert h["driverAction"] == "none" and not h["buttonAtKeydown"]
    samples = h["cancelSamplesMs"]
    for times in samples.values():
        assert 0 <= times[0] < 100 and all(0 < b - a < 500 for a, b in zip(times, times[1:]))
    for phase, duration in (("before", "initialMs"), ("after", "afterMs")):
        assert 4000 < samples[phase][-1] <= h[duration] < samples[phase][-1] + 500
    active = h["activeDuringSwitch"]
    assert len(active) == len(samples["switching"]) and active[0] and active[-1]
    assert False in active
    # H17 checks focus during reactivation and then the outcome of a physical Esc.
    # The original driver only classified Esc if Cancel still held focus at keydown.
    ready, changed, key, search = h["timeline"]
    assert ready == [0, "ready", "cancel", True]
    assert changed == [h["focusChangedAfterReadyMs"], "focus", "dialog", True]
    assert key[1:] == ["Escape", h["focusAtKeydown"], True] and h["focusAtKeydown"] == "dialog"
    assert search[1:] == ["focus", "search", True] and 0 < changed[0] < key[0] < search[0]
    assert search[0] - key[0] == h["searchAfterKeyMs"] == 113
    images = h["captures"]
    assert len(images) == h["screenshots"]
    assert images["01-retry"] == images["03-reactivated"] != images["05-search"]
    assert images["02-retry-review"] == images["04-reactivated-review"] != images["06-search-review"]
    assert data["localReceiptSha256"]["physical"] != data["localReceiptSha256"]["native"]
    stopped = data["interruptedRun"]
    assert stopped["plannedMinutes"] == 400 and stopped["exit"] != 0
    assert stopped["removed"] and stopped["retired"]
    assert stopped["checkpoints"] == [0, 1, 5.25, 15, 30, 60, 90, 120, 180]
    assert 180 * 60 < stopped["durationSeconds"] < 240 * 60
    test = data["simulatedShortcut"]
    assert test["mode"] == "pilot" and not test["deviceEffects"]
    assert test["summary"] == dict(samples=16, ignored=5, refocus=6, submitted=1, warnings=2)
    marks = [0, 1, 5.25, 10, 15, 20, 25, 30, 45, 60, 75, 90, 100, 110, 115, 120]
    assert [sample[0] for sample in test["samples"]] == marks
    for minute, ms, warnings, retained, attempts, submits, focus in test["samples"]:
        assert 0 <= ms < 60000
        assert warnings == int(minute >= 15) + int(minute >= 110)
        assert retained == int(15 <= minute < 30) and attempts == 6 + int(minute >= 10)
        assert submits == int(minute >= 115) and focus == sum(t <= minute for t in marks[7:13])
    sdk = data["sdkFixture"]
    assert sdk["paste"]["pairs"] == 38 and sdk["paste"]["outcomeChanges"] == 0
    assert sdk["reopen"]["staleRejected"] == 3 * sdk["reopen"]["freshSucceeded"] == 63
    assert sdk["reopen"]["staleWrites"] == 0 and sdk["reopen"]["freshWrites"] == 12


def check_mac(rec, data):
    source = rec["source"]
    assert source == "62b7f3b31123f179ffc35458dae34dfebf579727"
    assert git("rev-parse", source + "^").decode().strip() == REVIEW
    assert not git("diff", "--name-only", REVIEW, source, "--", ".", ":(exclude).beads/reports")
    assert rec["releaseApproved"] is False and data["pendingShortcuts"] == ["H16"]
    banner = rec["banner"]
    main = git("show", f"{source}:src/main.ts").decode()
    assert f"const title = '{banner['deliveryTitle']}', body = '{banner['deliveryBody']}'" in main
    assert banner["preflight"] == "allowed" and banner["deliveredCount"] == 1
    assert banner["signals"] == [
        "OBSERVER", "REGISTERED", "HIDDEN", "CALLBACK", "REQUESTED", "RETURNED", "NOTICE_SHOW"
    ]
    assert banner["reason"] == "displayShared" and banner["history"] and banner["historyRemoved"]
    assert not any(banner[k] for k in ("generatedInput", "physicalInput", "visibleWhenClosed",
                                      "popup", "bannerCaptured", "accepted"))
    times = banner["timesMs"]
    assert times["appRequested"] == 0 < times["storedByMac"] < times["muted"]
    assert times["muted"] == times["noPopup"] == times["history"] < times["delivered"] < times["cleared"]
    assert banner["adHoc"] and banner["keysRestored"] and banner["removed"]
    assert banner["tests"] == 18 and banner["identical"] == 3895
    assert len(rec["localReceiptSha256"]) == 8
    assert all(len(bytes.fromhex(h)) == 32 for h in rec["localReceiptSha256"].values())

    desktop = rec["desktop"]
    assert desktop["exits"] == [0, 0, 0] and desktop["checkpoints"] == 43
    assert desktop["finderAttempts"] == desktop["focusChanges"] == 0 and desktop["removed"]
    assert desktop["pixels"] == [3024, 1898] and len(bytes.fromhex(desktop["startupSha256"])) == 32

    mac = rec["installed"]
    assert mac["signature"] == "adhoc" and mac["architecture"] == "arm64"
    assert mac["archive"] == rec["controlArchive"] and mac["validationFailureRecovered"]
    assert mac["changed"] == mac["reinstalled"] == 0.6 and mac["appProcesses"] == 1
    assert mac["toggleDelivered"] and mac["processTreesGone"] and mac["removed"]
    assert mac["action"] == "Base64Conversion" and mac["providerCount"] == 24
    contract = read("scripts/ueli/desktop-release-contract.json")["foundation"]
    assert mac["assetCount"] == len(contract["launcherAssets"]) + 1 == 66
    files = rec["files"]
    assert files["built"] == data["build"]["restored"] == 208
    assert files["missing"] == files["extra"] == files["different"] == []
    assert files["vendor"] == {k: v["digest"] for k, v in data["packages"].items()}
    check_notices(rec["notices"], data["build"], source)
    check_files(files, rec["notices"], contract["launcherAssets"], source)


def check_files(files, notices, assets, source):
    # Derive the packaged file list from the release contract, Git and the recorded build.
    sums = dict(files["otherOutputs"])
    for asset in assets:
        sums[asset["path"]] = asset["sha256"]
    sums["dist/launcher-assets/tockteam-logo.svg"] = digest(git("show", f"{source}:assets/tockteam-logo.svg"))
    for key, directory in (("google-translate", "trusted-raycast"),
                           ("kaomoji-search", "trusted-raycast-kaomoji"),
                           ("can-i-use", "trusted-raycast-can-i-use")):
        sums[f"dist/{directory}/artifact.tar"] = files["vendor"][key]
    prefix = "dist/user-raycast/third-party-notices/"
    sums[prefix + "inventory.json"] = notices["inventorySha256"]
    sums[prefix + "raycast-builtin-image-provenance.json"] = notices["imageProvenanceSha256"]
    for _, _, filename, _, sha in notices["inventory"]:
        sums[prefix + filename] = sha

    build = read("package.json")["build"]
    computed = {}
    for path, sha in sums.items():
        assert len(bytes.fromhex(sha)) == 32 and any(fnmatchcase(path, p) for p in build["files"])
        computed[path] = dict(sha256=sha, unpacked=any(fnmatchcase(path, p) for p in build["asarUnpack"]))
    assert sum(item["unpacked"] for item in computed.values()) == files["external"] == 73
    assert len(computed) == files["packed"] + files["external"] == 150
    encoded = json.dumps(computed, sort_keys=True, separators=(",", ":")).encode()
    assert digest(encoded) == files["expectedSha256"] == files["actualSha256"] == files["reinstalledSha256"]
    check_command_evidence(computed, files["vendor"])


def check_command_evidence(computed, vendor):
    # Compare the signed command run with the later installation, including unpacked helpers.
    archive = git("show", f"{REVIEW}:.beads/reports/2026-12-24-launcher-desktop/checks.json")
    assert digest(archive) == "aa87e7ef56b6d077c0f8d7466c6eb7d5433d96f46e3b0c4800d402af54fcd27a"
    previous = json.loads(archive)["commands"]
    assert previous["source"] == "6a8fcf1d5da70e0c68ab403a7274acf5cf3b906f"
    installed = {path.removeprefix("dist/"): entry["sha256"] for path, entry in computed.items()}
    before = previous["matched"]
    assert len(installed) == len(computed) == 150 and installed.keys() == before.keys()
    assert {path for path in installed if installed[path] != before[path]} == {
        "launcher.js", "launcher.js.map", "main.js", "user-raycast/applications-helper",
        "user-raycast/clipboard-native.node", "user-raycast/file-dialog-native.node",
        "user-raycast/menu-native.node",
    }

    inventory = report("2026-12-23-launcher-acceptance/review.json")["checks"]
    commands = previous["checks"]
    rows = {row["id"]: row for row in inventory if row["id"].startswith("C")}
    assert commands.keys() == rows.keys() == {f"C{i:02}" for i in range(1, 16)}
    reviewed = set()
    bundled = {}
    for key, item in commands.items():
        row = rows[key]
        assert row["result"] == "scoped-evidence"
        assert all(item[field] == row[field] for field in ("namespace", "command"))
        assert item["previousDigest" if key == "C02" else "digest"] == row["measuredDigest"]
        if item["namespace"] == "bundled":
            assert item["digest"] == row["currentDigest"]
            bundled[item["command"].split("/")[0]] = item["digest"]
        else:
            assert item["namespace"] == "reviewed"
            reviewed.add(item["digest"])
    assert bundled == vendor and len(bundled) == 3 and len(reviewed) == 9
    assert commands["C02"]["digest"] != commands["C05"]["digest"] == commands["C11"]["digest"]


def check_notices(notices, build, source):
    for name in ("LICENSE", "THIRD_PARTY_NOTICES.md"):
        assert digest(git("show", f"{source}:{name}")) == notices["packed"][name]
    provenance = "assets/raycast/builtin-image-provenance.json"
    assert notices["imageProvenanceSha256"] == digest(git("show", f"{source}:{provenance}"))
    packages = git("show", f"{source}:pnpm-lock.yaml").decode().split("\npackages:\n")[1]
    keys = {line[2:-1].strip("'") for line in packages.split("\nsnapshots:")[0].splitlines()
            if line.startswith("  ") and not line.startswith("   ") and line.endswith(":")}
    rows = notices["inventory"]
    assert len(rows) == len({r[0] for r in rows}) == len({r[2] for r in rows}) == build["runtimeNotices"] == 47
    assert len(rows) + len(notices["packed"]) + 2 == notices["verifiedFiles"] == 51
    inventory = []
    for name, version, filename, origin, sha in rows:
        assert f"{name}@{version}" in keys and len(bytes.fromhex(sha)) == 32
        entry = dict(name=name, version=version, file=filename, supplemental=origin is None)
        if origin is None:
            assert name == "@nodable/entities" and filename == "_nodable_entities.LICENSE"
        else:
            assert origin == "LICENSE"
            entry["source"] = origin
        if name == "lucide":
            proof = read(provenance)["lucide"]
            assert sha == proof["licenseSha256"] and version == proof["version"]
        inventory.append(entry)
    assert sum(r["supplemental"] for r in inventory) == build["supplemental"] == 1
    assert digest((json.dumps(inventory, indent=2) + "\n").encode()) == notices["inventorySha256"]


def check_finder_grant():
    payload = (HERE / "finder-grant.json").read_bytes()
    assert digest(payload) == FINDER_GRANT
    row = json.loads(payload)
    assert row["app"] == "TockLauncher Finder Check" and row["isolated"] and row["adHoc"]
    for name, expected in row["productionFiles"].items():
        for commit in (REVIEW, row["source"]):
            assert digest(git("show", f"{commit}:src/{name}")) == expected
    first, again = row["initial"], row["relaunch"]
    assert first["binary"] == again["binary"]
    assert first["preflight"] == -1744 and first["reader"] == "permission"
    assert first["authorization"] == [-1744, 0] and first["decision"] == "granted"
    assert again["preflight"] == 0 and [first["prompts"], again["prompts"]] == [1, 0]
    # The rejecting sender explains "unavailable" after the grant.
    assert row["sendReplaced"] and [first["stubCalls"], again["stubCalls"]] == [0, 1]
    assert again["reader"] == "unavailable" and row["finderEvents"] == 0
    assert row["removed"] and not row["selectionRead"] and not row["desktopChanged"]
    assert row["denialObserved"] is False
    counts = {"finder": 61, "textAndPaste": 78, "consentReplay": 1, "denialSimulation": 3}
    assert {k: v["passed"] for k, v in row["tests"].items()} == counts
    assert all(v["failed"] == v["skipped"] == 0 for v in row["tests"].values())
    return row


def check_finder_denial(grant):
    payload = (HERE / "finder-denial.json").read_bytes()
    assert digest(payload) == FINDER_DENIAL
    row = json.loads(payload)
    assert row["isolated"] and row["verifiedIdentity"] and row["app"] == grant["app"]
    assert row["binary"] == grant["initial"]["binary"]
    for name, expected in grant["productionFiles"].items():
        assert digest(git("show", f"{row['source']}:src/{name}")) == expected
    assert row["reset"] == dict(service="AppleEvents", scope="test app only", success=True)
    # Consent required, followed by a refusal that persists without another prompt.
    statuses = [-1744, -1743, -1743]
    assert row["access"] == dict(statuses=statuses, decisions=["denied", "denied"], prompts=1)
    assert row["reader"] == dict(preflight=statuses, responses=["permission"] * 3)
    assert row["relaunch"] == dict(preflight=[-1743], responses=["permission"], prompts=0)
    assert row["senderCalls"] == row["finderEvents"] == 0
    assert not row["selectionRead"] and not row["desktopChanged"] and row["removed"]
    replay = row["sdkReplay"]
    assert replay["passed"] == 3 and replay["failed"] == replay["skipped"] == 0


def check_paste():
    payload = (HERE / "clipboard-paste.json").read_bytes()
    assert digest(payload) == PASTE
    run = json.loads(payload)
    revision = run["source"]
    assert revision == "ada06adc42295a2152d5f48637657848e05a5a12"
    assert run["releaseApproved"] is False
    assert run["after"] == "c84ec4ee37a29c3d81a73e891e3f73a5de5e833b"
    git("merge-base", "--is-ancestor", run["after"], revision)
    previous = report("2026-12-20-raycast-installed-access-retry/proof.json")["source"]
    git("merge-base", "--is-ancestor", previous, run["after"])
    assert digest(git("show", f"{previous}:src/user-raycast-paste.ts")) != run["sourceFile"]
    assert run["archive"] == json.loads((HERE / "followup.json").read_bytes())["controlArchive"]
    assert digest(git("show", f"{revision}:src/user-raycast-paste.ts")) == run["sourceFile"]
    assert run["adHoc"] and run["matchedOutputs"] == 208 and run["extended"]
    native = {"applications-helper", "clipboard-native.node", "file-dialog-native.node", "menu-native.node"}
    assert run["signatures"] == {name: dict(arm64=0, x86_64=0, all=0) for name in native}
    assert run["tested"] == dict(focused=199, receivers=16, driver=10)
    assert run["homePreserved"] and run["mockKeychain"] and not run["driverPermissionChanges"]
    assert not run["clipboardReadByDriver"]
    assert run["processesStopped"] and run["privateRootsRemoved"] == 4 and run["buildRemoved"]
    assert run["issues"] == dict(errors=0, consoleErrors=0, failedRequests=0)
    assert run["access"] and [row["at"] for row in run["access"]] == sorted(row["at"] for row in run["access"])
    assert run["initialAttempt"] == dict(reason="signature-output-parser", appLaunched=False,
                                         removed=True, validFormatsTested=3, negativeCases=7)
    assert all(len(value) == 64 and int(value, 16) > 0 for value in run["localReceipts"].values())
    assert set(run["localReceipts"]) == {"clean.json", "slices.json", "session/outcome.json",
                                         "session/cleanup.json", "cleanup.json"}
    earlier = run["earlierAccessCheck"]
    assert earlier["result"] == "Blocked" and earlier["checks"] == 14
    assert earlier["cleanedUp"] and earlier["pasteAttempts"] == 0
    assert earlier["ended"] < run["access"][0]["at"] and len(earlier["receipt"]) == 64
    assert run["retryPreparation"] == dict(reason="controller-name-check", appLaunched=False,
                                           removed=True, matchingInputs=True)
    assert not run["passed"] and run["pasteAttempts"] == 0
    assert not run["steps"] and not run["captures"]
    assert all(item["stage"] == "before" for item in run["access"])
    assert not any(item["selection"] and item["paste"] for item in run["access"])
    assert run["choice"] == "Blocked" and run["decisionAt"] is None


def check_live_paste(run):
    blocked = json.loads((HERE / "clipboard-paste.json").read_bytes())
    assert run["source"] == "3e7be1109bb7040f42637a7826a2d7b773be2e7f"
    assert run["focusedSource"] == blocked["source"]
    assert not git("diff", "--name-only", blocked["source"], run["source"], "--", ".", ":(exclude).beads/reports")
    for key in ("sourceFile", "after", "adHoc", "archive", "bundle", "matchedOutputs", "clipboardBridge",
                "signatures", "tested", "extended", "homePreserved", "mockKeychain", "clipboardReadByDriver",
                "driverPermissionChanges", "privateRootsRemoved", "processesStopped", "buildRemoved", "issues"):
        assert run[key] == blocked[key], key
    assert run["releaseApproved"] is False and run["passed"] is True
    assert run["choice"] == "Run Check" and run["pasteAttempts"] == 1
    checks = run["access"]
    assert len(checks) == 9 and [r["stage"] for r in checks] == ["before"] * 8 + ["after"]
    assert all(not r["selection"] and not r["paste"] for r in checks[:-2])
    assert all(r["selection"] and r["paste"] for r in checks[-2:])
    times = [r["at"] for r in checks]
    assert blocked["ended"] < times[0] and times == sorted(set(times))
    assert times[-2] <= run["readyAt"] < run["decisionAt"] <= times[-1]

    read, paste = run["steps"]
    assert times[-1] < read["invoked"] < read["completed"] < paste["invoked"] < paste["completed"] <= run["ended"]
    for step, kind, status in ((read, "selection", "External Selected Text Matched"),
                               (paste, "paste", "External Paste Succeeded")):
        assert step["kind"] == kind and step["status"] == status
        assert all(step[k] is True for k in ("matched", "actionAttempted", "retired", "stableForeground", "receiverArmed"))
        assert step["received"] == dict(phase=kind, fieldMatches=True, selectionMatches=kind == "selection")

    captures = run["captures"]
    assert len(captures) == 6
    for suffix, size in (("", [1500, 950]), ("-desktop", [3024, 1898])):
        for state, label in (("selection-ready", "External Selection Ready"), ("selection-result", read["status"]),
                             ("paste-ready", "External Paste Ready")):
            image = captures[state + suffix]
            assert image["size"] == size and image["visible"] == label
            assert len(bytes.fromhex(image["sha256"])) == 32
        assert captures["paste-ready" + suffix]["sha256"] == captures["selection-ready" + suffix]["sha256"]
        assert captures["selection-result" + suffix]["sha256"] != captures["selection-ready" + suffix]["sha256"]

    previous = json.loads((HERE / "selection-decisions.json").read_bytes())
    issue = "tockteam-qwzg.8.35"
    assert set(run["closed"]) == {issue} and run["closed"][issue]["closedAt"] > run["ended"]
    assert run["remaining"] == [k for k in previous["remaining"] if k != issue]
    assert run["parentRecords"] == previous["parentRecords"]


def check_paste_dispatch():
    payload = (HERE / "paste-dispatch.json").read_bytes()
    assert digest(payload) == "fb32f024e53cc7fddfdc95d1342463ef7acdfbc4eb4239a8d3c497e161058885"
    run = json.loads(payload)
    source = run["source"]
    assert source == "b44633fbf6bb773ec0dc0812cbe0022c2ba1e23e"
    assert not git("diff", "--name-only", REVIEW, source, "--", ".", ":(exclude).beads/reports")
    assert len(run["files"]) == 15
    for name, sha in run["files"].items():
        assert digest(git("show", f"{source}:{name}")) == sha
    assert run["services"] == "simulated" and run["signed"] == "ad-hoc"
    assert all(run[key] is False for key in ("releaseApproved", "livePasteVerified", "realClipboard", "realInput"))
    assert run["compiled"] == ["arm64", "x86_64"] and run["host"] == "arm64"
    assert {Path(link).name for link in run["links"]} == {
        "CoreFoundation", "Foundation", "libSystem.B.dylib", "libc++.1.dylib", "libobjc.A.dylib"
    }
    assert run["routes"] == ["Clipboard.paste", "Action.Paste"]
    cases = run["cases"]
    losses = ("axOff", "bundle", "gone", "other", "path", "postOff", "reused", "terminated")
    assert cases["accepted"] == ["baseline-ok", "delayed-arrived", "recovery-ok"]
    assert cases["blockedBeforeCommit"] == sorted(["activation-" + k for k in losses] + [
        "activation-rejectActivation", "delayed-clear", "delayed-owner", "delayed-timeout",
        "denied-axOff", "denied-postOff"
    ])
    assert cases["blockedAtCommit"] == ["before-" + k for k in losses]
    assert cases["publicationFailed"] == ["write-refused", "write-threw"]
    assert cases["stoppedAfterPublication"] == ["after-" + k for k in losses] + ["write-clear", "write-owner"]
    assert cases["inputException"] == ["write-downThrows", "write-upThrows"]
    matrix = [name for group in cases.values() for name in group]
    assert len(matrix) == len(set(matrix)) == 39
    extra = set(run["extraNative"])
    assert len(extra) == 23 and not extra.intersection(matrix) and {"capacity", "expiry"} <= extra
    stats = run["counters"]
    assert stats["extraNative"] == dict(allocated=34, disposed=34, activated=1, keyPairs=0,
                                       prepared=0, published=0, writes=0, hides=0, committed=0)
    each = stats["perRoute"]
    assert each == dict(allocated=111, disposed=111, activated=29, keyPairs=5,
                        prepared=37, published=15, writes=17, hides=3, committed=25)
    assert each["hides"] == len(cases["accepted"])
    assert each["keyPairs"] == each["hides"] + len(cases["inputException"])
    assert each["published"] == each["keyPairs"] + len(cases["stoppedAfterPublication"])
    assert each["writes"] == each["published"] + len(cases["publicationFailed"])
    assert each["committed"] == each["writes"] + len(cases["blockedAtCommit"])
    assert stats["publicWorker"] == {k: v * len(run["routes"]) for k, v in each.items()}
    assert run["cleanupVerified"] is True
    assert run["retiredWorkers"] == run["removedFixtures"] == len(matrix) * len(run["routes"]) == 78


def check_overnight(record):
    assert record["simulated"] is True
    assert record["livePasteVerified"] is False and record["releaseApproved"] is False
    permission = record["permission"]
    probe = "scripts/raycast-owned-external-effects-proof.mjs"
    assert digest(git("show", f"{permission['source']}:{probe}")) == permission["probe"]
    assert permission["counts"] == {"Blocked": 6, "Run Check": 5, "Rejected": 12, "Cancel": 1, "Expired": 1}
    assert permission["choiceShown"] == 12 and permission["readsWithoutAccess"] == 45

    overlap = record["overlap"]
    assert overlap["cases"] == 720 == overlap["orders"] * 4 * 3
    assert overlap["totals"] == dict(paste=100, copy=200, activated=260, discards=960, targetEnded=720, quit=720)
    assert overlap["stoppedAfterActivation"] == overlap["totals"]["activated"] - overlap["totals"]["paste"]

    paste, shortcuts = record["paste"], record["shortcuts"]
    for run in (overlap, paste, shortcuts):
        for path, value in run["files"].items():
            assert digest(git("show", f"{run['source']}:{path}")) == value
    assert paste["files"] == overlap["files"]
    assert paste["source"] == shortcuts["source"]
    assert paste["files"]["src/user-raycast-paste.ts"] == json.loads((HERE / "clipboard-paste.json").read_bytes())["sourceFile"]
    for run, minutes, count in ((paste, 495, 14), (shortcuts, 400, 16)):
        assert run["minutes"] == minutes and run["elapsedSeconds"] >= minutes * 60 - 0.01
        assert run["checkpoints"] == count == len(run["samples"])
        assert all(run[k] is True for k in ("retired", "idle", "removed"))
        assert set(run["private"]) == {"cleanup", "log", "proof", "retirement"}
        assert all(len(bytes.fromhex(value)) == 32 for value in run["private"].values())

    schedule = [0, 1, 5, 15, 30, 60, 120, 180, 240, 300, 360, 420, 480, 495]
    assert paste["firstTimeoutMs"] >= 998 and paste["firstTimeoutPolls"] > 0
    for index, (point, minute) in enumerate(zip(paste["samples"], schedule, strict=True)):
        assert point["offset"] == minute * 60 and point["elapsedMs"] >= minute * 60000 - 2
        assert point["revokedBy"] == ("clear", "replace", "close")[index % 3]
        if index:
            assert point["elapsedLate"] >= 5000
    counts = paste["totals"]
    assert counts["prepared"] == counts["dataCleaned"] == counts["targets"] == counts["targetsCleaned"] == 100
    assert counts["successful"] == counts["writes"] == counts["hides"] == 29
    assert counts["delayed"] == 13 and counts["deadlines"] == counts["quit"] == 1
    assert counts["cancelled"] == 29 and counts["declined"] == 28
    assert counts["stale"] == 118 and counts["replays"] == 811

    schedule = [0, 1, 5.25, 15, 30, 60, 90, 120, 180, 240, 300, 330, 360, 390, 396, 400]
    assert shortcuts["totals"] == dict(samples=16, ignored=5, refocus=6, submitted=1, warnings=2)
    for index, (point, minute) in enumerate(zip(shortcuts["samples"], schedule, strict=True)):
        assert point["minute"] == minute and point["ms"] >= minute * 60000 - 2
        assert point["warnings"] == int(minute >= 30) + int(minute >= 390)
        assert point["retained"] == int(30 <= minute < 120)
        assert point["attempts"] == 6 + int(minute >= 15) and point["submits"] == int(minute >= 396)
        assert point["visibleRetry"] is (minute < 360) and point["passes"] == max(0, min(index - 6, 6))


def main():
    if not __debug__:
        raise SystemExit("Assertions are required.")
    payload = (HERE / "results.json").read_bytes()
    assert digest(payload) == RESULTS
    data = json.loads(payload)
    assert data["source"] == REVIEW and data["releaseApproved"] is False
    history = check_inventory(data)
    followup = (HERE / "followup.json").read_bytes()
    assert digest(followup) == FOLLOWUP
    check_mac(json.loads(followup), data)
    decisions = (HERE / "decisions.json").read_bytes()
    assert digest(decisions) == DECISIONS
    check_decisions(history, json.loads(decisions))
    check_selection_decisions(json.loads(decisions))
    check_references(data["coverage"])
    check_observations(data)
    grant = check_finder_grant()
    check_finder_denial(grant)
    check_paste()
    live = (HERE / "clipboard-paste-live.json").read_bytes()
    assert digest(live) == "3ed4550dd2125060e607505d178c77f5dd625a596b7bf50f1cfd8f4b1362afbd"
    check_live_paste(json.loads(live))
    check_paste_dispatch()
    overnight = (HERE / "overnight.json").read_bytes()
    assert digest(overnight) == "6da3723fda005e4bf6bad05cb99c2536685819d815257a47215bf65f1863234d"
    check_overnight(json.loads(overnight))
    print("Verified the 400-minute shortcut and 495-minute Paste records, including cleanup.")
    print("Verified the simulated Paste records for 62 direct cases and 78 public calls.")
    print("Verified the separate Finder grant, denial, relaunch and SDK replay records.")
    print("Verified 72 observation statuses, 27 installed rows, 510 references and saved results.")
    print("Compared 15 earlier command records and 150 packaged files. Seven files changed.")
    print("Verified the blocked and successful signed Clipboard Paste runs and cleanup.")
    print("Verified five closures and three remaining items. H16 waived, X01 inconclusive, H08 skipped.")
    print("This replays records only. Native input, CI and live permissions were not exercised.")


if __name__ == "__main__":
    main()
