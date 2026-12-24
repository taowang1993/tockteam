"""Verify the saved Desktop checks and original screenshots without launching an app."""

import hashlib
import json
from pathlib import Path
import re
import struct
import subprocess


def check(ok, label):
    if not ok:
        raise ValueError(label)


def digest(data):
    return hashlib.sha256(data).hexdigest()


def check_desktop(data):
    test = data["regression"]
    check([r["code"] for r in test["runs"]] == [1, 0, 1, 0], "Regression sequence")
    check([r["passed"] for r in test["runs"]] == [0, 12, 0, 12], "Integration results")
    trials = data["desktop"]
    check([t["role"] for t in trials] == ["initial", "repeat", "trace", "repeat2", "corrected"], "Attempt order")
    check([t["passed"] for t in trials] == [False, False, True, False, True], "Attempt results")
    for t in trials:
        check(t["source"] == (data["source"] if t["role"] == "corrected" else test["base"]), "Attempt source")
        check(t["removed"] and t["capture"] == data["gallery"]["hashes"]["startup.png"], "Desktop cleanup and frame")
        obs = t["observations"]
        check(obs["counts"] == [0, 1, 2, 2, 3, 3] and not any(obs["forbidden"]), "Simulated reveals")
        check(obs["attempts"] == obs["focus"] == 0 and obs["homeRetired"], "Desktop isolation")
        if t["passed"]:
            check(t["exits"] == [0, 0, 0] and obs["guards"] == 5, "Process exits")
            check(t["connections"] == 8 and t["checkpoints"] > 0, "Checkpoints")
            check({"sandbox", "revalidation", "restart-persistence", "graceful-quit"} <= set(t["tests"]), "Coverage")
        else:
            check(t["failure"] == "Discard and Quit", "Initial deadline")
    final = trials[-1]
    state = final["state"]
    check(final["route"] == "/tockcoder" and state["visible"] and state["hasModal"] and state["skip"], "Startup")
    check(state["color"] == "dark" and state["skin"] is None and state["geometry"] == [1512, 949, 2], "Startup mode")


def check_commands(facts, root):
    check(facts["buildFiles"] == 208 and len(facts["matched"]) == 150, "Build inventory")
    check(facts["signature"] == "ad hoc" and facts["platform"] == "macOS arm64", "Test signature")
    inventory = root / ".beads/reports/2026-12-21-raycast-acceptance-review/review.json"
    check(digest(inventory.read_bytes()) == facts["inventoryDigest"], "Original inventory")
    rows = [r for r in json.loads(inventory.read_bytes())["checks"] if r["id"].startswith("C")]
    commands = facts["checks"]
    check(len(rows) == len(commands) == 15 and set(commands) == {f"C{i:02}" for i in range(1, 16)}, "Command set")
    for row in rows:
        key = row["id"]
        item = commands[key]
        check(all(item[k] == row[k] for k in ("namespace", "command")), key)
        pin = "previousDigest" if key == "C02" else "digest"
        check(item[pin] == row["digest"], key)
        result = item["results"]
        if key <= "C03":
            check(result["verified"] and "warm" in result["observations"], key)
            check(re.fullmatch("[a-f0-9]{64}", result["childDigest"]), key)
        elif key <= "C07":
            check(result["projection"] and len(result["images"]) == 2, key)
            action = result["action"]
            if key == "C06":
                check((action["original"], action["updated"]) == (1, 2), "Reload")
            else:
                check("unavailable" in action["response"], key)
        else:
            check(result["request"] in result["childFrames"] and "unavailable" in result["refusal"], key)
    check(commands["C08"]["results"]["starts"] == 1, "Service action")
    check(commands["C15"]["results"]["savedColorMatch"], "Color sample")
    check(all(commands[k]["results"]["menuClosed"] for k in ("C08", "C15")), "Menu close")
    sample = facts["translation"]
    archive = digest((root / "plugins/trusted-raycast/vendor/google-translate.tar").read_bytes())
    check(archive == commands["C02"]["digest"] == sample["identity"]["artifactSha256"], "Translate package")
    check(archive != commands["C05"]["digest"] == commands["C11"]["digest"], "Separate reviewed Translate")
    check(sample["inventory"]["entries"] == sample["inventory"]["files"] == 696, "Translate checksums")
    check([f["value"] for f in sample["form"]["fields"]] == ["auto", "fr", ""], "Language set")
    check(sample["sample"]["verified"] and sample["sample"]["language"] == "fr" and sample["sample"]["rows"] > 0, "Restart")
    groups = facts["groups"]
    check(set(groups) == {"bundled", "views", "guards", "color", "session", "actions", "toast", "expiry"}, "Signed groups")
    check(len(facts["installations"]) == len(groups), "Copy count")
    for index, trial in enumerate(facts["installations"], 1):
        group = trial["scene"]
        run = groups[group]
        check(trial["installation"] == run["installation"] == index and trial["driver"] == run["driverDigest"], group)
        check(trial["removed"] and trial["success"] and not trial["remaining"] and run["removed"], group)
        check(len(run["sessions"]) == (2 if group == "bundled" else 1), group)
        for launch in run["sessions"]:
            check(launch["mockKeychain"] and launch["focus"] == [0, 0], "Session isolation")
            check(launch["processes"] > 0 and not launch["remaining"], "Process cleanup")
            check(launch["pageErrors"] == launch["consoleErrors"] == [], "Runtime errors")
            check(launch["shutdownConsole"] == ["Failed to load resource: net::ERR_INCOMPLETE_CHUNKED_ENCODING"], "Shutdown")
    extra = facts["extras"]
    session = extra["session"]
    check(not session["physical"] and not session["voiceOver"], "Automated keys only")
    check([r["counts"] for r in session["results"]] == [[1, 0, 1, 1], [1, 1, 2, 2], [1, 1, 3, 3]], "Session callbacks")
    check(all(r["afterDismiss"] == "Back to Search" for r in session["results"]), "Focus return")
    check(all(extra["actions"][k] for k in ("arrowSelection", "noResults", "fuzzyMatched", "escapeRestoredFocus", "childRetired")), "Actions")
    check(extra["toast"]["keptCardAndFocusOnUpdate"] and extra["toast"]["renderedBackgroundToasts"] == 0, "Notification")
    check(extra["expiry"]["viewStayedActive"] and extra["expiry"]["noViewRetiredWithoutAction"], "Expiry")


def check_gallery(data, folder):
    gallery = data["gallery"]
    hashes = gallery["hashes"]
    check(gallery["tested"] == [[1512, 949, 2, 1512], [390, 844, 2, 390]], "Gallery sizes")
    check(gallery["centered"] and not gallery["remaining"] and gallery["errors"] == gallery["externalRequests"] == [], "Browser")
    screens = data["commands"]["screens"]
    names = {s["file"] for s in screens}
    check(len(names) == len(screens) == 33 and set(hashes) == names | {"startup.png", "review.html"}, "Capture list")
    for s in screens:
        check(s["sha256"] == hashes[s["file"]] and s["route"] == "dist/launcher.html" and s["launcherTitle"], "Page")
        check(s["mode"] == "dark" and s["skin"] is None and s["geometry"] == [1512, 949, 2], "Appearance")
    check({p.name for p in folder.iterdir()} == set(hashes) | {"report.md", "checks.json", "verify.py"}, "File list")
    page = (folder / "review.html").read_text(encoding="utf-8")
    check("<script" not in page and page.count("<figure>") == 34, "Local review")
    for name, expected in hashes.items():
        path = folder / name
        check(path.is_file() and not path.is_symlink() and digest(path.read_bytes()) == expected, name)
        if name == "review.html":
            continue
        check(re.fullmatch(r"[a-z-]+\.png", name), "Capture name")
        header = path.read_bytes()[:24]
        check(header.startswith(b"\x89PNG\r\n\x1a\n") and struct.unpack(">II", header[16:24]) == (3024, 1898), name)
        check(page.count(f'src="{name}"') == page.count(f'href="{name}"') == 1, name)


def check_installation(data, root):
    local = data["installed"]
    check(local["source"] == data["source"] and local["architecture"] == "arm64", "Local installation")
    check(local["signature"] == "adhoc" and local["assetCount"] == 66 and local["noticesVerified"], "Local resources")
    check(local["archive"] == data["commands"]["archive"] and local["packageManifest"] == data["commands"]["manifest"], "Same build")
    check(local["settings"] == {"changed": 0.6, "restored": 0.5} and local["appCount"] == 1, "Local settings")
    check(all(local[k] for k in ("reinstallReady", "rollbackRecovered", "shortcutDelivered")), "Reinstall and rollback")
    check(all(local["cleanup"][k] for k in ("processTreesGone", "smokeRootRemoved", "temporaryInstallRemoved")), "Local cleanup")
    matrix = local["matrix"]
    check(local["reportSha256"] == matrix["reportSha256"] and matrix["head"] == data["source"], "Local report")
    check(len(set(matrix["negative"])) == 5 and len(matrix["pass"]) == 12, "Mac controls")
    hosted = data["hosted"]
    records = hosted["records"]
    check(re.fullmatch("[0-9a-f]{40}", records), "Records revision")

    def saved(path):
        raw = subprocess.check_output(["git", "show", f"{records}:{path}"], cwd=root)
        check(digest(raw) == hosted["checksums"][path], path)
        return json.loads(raw)

    catalog = saved("scripts/ueli/installed-evidence-catalog.json")
    check(not any(catalog["publication"].values()), "Internal checks only")
    rows = catalog["rows"]
    check(len(rows) == len({row["id"] for row in rows}) == 27, "Installed checks")
    check({row["id"] for row in rows} == set(matrix["pass"] + matrix["required"]), "Platform list")
    for platform, count in (("macOS", 12), ("Windows", 7), ("Linux", 8)):
        subset = [row for row in rows if row["platform"] == platform]
        check(len(subset) == count and all(row["required"] and row["state"] == "hosted-verified" for row in subset), platform)
        proof = subset[0]["evidence"]
        check(all(row["evidence"] == proof for row in subset) and proof["commit"] == data["ciFix"]["revision"], platform)
        report = saved(proof["reference"])
        check(proof["reportSha256"] == hosted["checksums"][proof["reference"]], "Report digest")
        check(report["sourceCommit"] == data["ciFix"]["revision"] and report["result"] == "passed", platform)
        check(report["cleanup"]["processTreesGone"] and report["cleanup"]["temporaryInstallRemoved"], platform)
        if platform == "Linux":
            check(str(report["installed"]["deb"]["rollback"]["prior"]["sourceRun"]) == str(hosted["prior"]), "Debian rollback")
    for key, count in (("ci", 6), ("install", 3)):
        jobs = hosted[key]["jobs"]
        check(len(jobs) == len({job["id"] for job in jobs}) == count and all(job["conclusion"] == "success" for job in jobs), key)
    check(len(hosted["rejected"]) == 10 and hosted["checks"]["fail"] == hosted["checks"]["cancelled"] == 0, "Report validation")


def verify(folder, root):
    raw = (folder / "checks.json").read_bytes()
    check(digest(raw) == "aa87e7ef56b6d077c0f8d7466c6eb7d5433d96f46e3b0c4800d402af54fcd27a", "Measurements")
    data = json.loads(raw)
    commit = data["source"]
    check(commit == "6a8fcf1d5da70e0c68ab403a7274acf5cf3b906f", "Tested commit")
    for path, expected in data["regression"]["changed"].items():
        check(digest(subprocess.check_output(["git", "show", f"{commit}:{path}"], cwd=root)) == expected, path)
    check(data["commands"]["source"] == data["windowRechecks"]["source"] == commit, "Source")
    check(len(data["windowRechecks"]["attempts"]) == 5, "Window reruns")
    totals = data["suite"]["tests"]
    check(totals["fail"] == totals["cancelled"] == 0 and totals["pass"] + totals["skipped"] == totals["tests"], "Full suite")
    fix = data["ciFix"]
    after = fix["revision"]
    check(after == "65395fcdec49b1fa167585f97c63a9b88f5cf516", "CI revision")
    paths = subprocess.check_output(["git", "diff", "--name-only", commit, after], cwd=root, text=True).splitlines()
    check(set(paths) == set(fix["changed"]) == {
        "scripts/ci-root-tests.mjs", "tests/release-workflow.test.ts", "tests/user-raycast-window-proof.test.ts",
    }, "Only the test schedule and tests changed")
    for path in paths:
        check(digest(subprocess.check_output(["git", "show", f"{after}:{path}"], cwd=root)) == fix["changed"][path], path)
    check(fix["controls"]["pass"] == 27 and fix["controls"]["fail"] == 0, "CI regression")
    check(fix["suite"]["tests"] == totals and fix["suite"]["outputs"] == data["suite"]["outputs"], "Same suite and build")
    check(fix["suite"]["groups"] == ["8 darwin arm64 concurrency 1", "1080 darwin arm64 concurrency 3"], "Mac batches")
    check(fix["unchanged"] == 208 and fix["suite"]["source"] == after, "Build comparison")
    check(data["hosted"]["source"] == after and data["hosted"]["intel"]["passedInSerialBatch"], "Hosted revision")
    repeats = data["repeatability"]
    check(repeats["coverage"]["root"] + repeats["coverage"]["additional"] == 250, "Compatibility cases")
    check(repeats["firstIntel"]["serialBatch"] and repeats["firstIntel"]["error"] == "ETIMEDOUT", "First Intel attempt")
    checks = repeats["archive"]["attempts"]
    check(sum(t["passed"] for t in checks) == 58 and len(checks) == 14, "Extraction checks")
    check(sum(t["tar"]["count"] for t in checks if t["observed"]) == 46, "Measured extractions")
    menu = repeats["menu"]
    check(len(menu["cycles"]) == 9 and menu["groups"] == 10, "Long-running sessions")
    check(sum(t["idleMs"] for t in menu["closed"]) == 155 * 60_000, "Menu idle time")
    check(menu["result"]["events"] == [True, False, True, False] and not menu["result"]["nativeCalls"], "Host lifecycle")
    samples = repeats["windowSamples"]
    check([t["sample"] for t in samples] == list(range(1, 11)), "Scheduled samples")
    check(all(t["tests"] == 22 and t["rootMs"] > 0 for t in repeats["windowSamples"]), "Window repeatability")
    check_desktop(data)
    check_commands(data["commands"], root)
    check_installation(data, root)
    check_gallery(data, folder)


if __name__ == "__main__":
    report = Path(__file__).resolve().parent
    verify(report, report.parents[2])
    print("Verified Desktop, 15 command cases, 27 installation records and 34 screenshots.")
