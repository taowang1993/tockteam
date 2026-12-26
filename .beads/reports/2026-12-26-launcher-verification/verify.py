"""Reconcile the December 26 record offline. Uses Python 3.10+ and local Git history."""
from collections import Counter
from difflib import SequenceMatcher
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
RESULTS = "e2b408ba5b21fbf046b0ed09298c15d75af0ee589a440b78aa15be53dac753b4"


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


def main():
    if not __debug__:
        raise SystemExit("Assertions are required.")
    payload = (HERE / "results.json").read_bytes()
    assert digest(payload) == RESULTS
    data = json.loads(payload)
    assert data["source"] == REVIEW and data["releaseApproved"] is False
    check_inventory(data)
    check_references(data["coverage"])
    check_observations(data)
    print("Verified 72 observation statuses, 27 installed rows, 510 references and saved results.")
    print("This replays records only. Native input, CI and live permissions were not exercised.")


if __name__ == "__main__":
    main()
