"""Check the saved test evidence without starting Desktop or making network requests."""
from hashlib import sha256
import json
from pathlib import Path


def require(condition, label):
    if not condition:
        raise ValueError(label)


def verify(data, keyboard):
    require(data["releaseApproved"] is False and data["newPhysicalPasses"] == 0, "Review scope")
    require(data["source"] == "c84ec4ee37a29c3d81a73e891e3f73a5de5e833b", "Tested source")
    require(data["longRunSource"] == "9a6cdbacac012e3dc9948c058c9eac157a7935ef", "Idle source")
    require(data["keyboardRecordSha256"] == sha256(keyboard).hexdigest(), "Keyboard record")
    prior = json.loads(keyboard)
    keys = data["physicalChecks"]
    require(keys == {k: prior[k] for k in ("passed", "pending", "skipped")}, "Physical results")
    require(keys["pending"] == ["H13", "H16", "H17"] and keys["skipped"] == ["H08"], "Open checks")
    require(data["root"] == {
        "tests": 7962, "pass": 7914, "skipped": 48, "fail": 0, "cancelled": 0, "todo": 0
    }, "Root suite")
    cases = data["coverage"]
    require(cases["root"] + cases["additional"] == cases["target"] == 250, "Named cases")
    require(data["comparedBuildFiles"] == 208 and
            data["changedFromInstalledBuild"] == ["main.js", "main.js.map"], "Build comparison")
    require(data["baseForInstalledRecords"] == "65395fcdec49b1fa167585f97c63a9b88f5cf516" and
            data["catalogAtOriginalCommit"] == {"macOS": 12, "Windows": 7, "Linux": 8}, "Original records")
    require(data["stalePaths"] == ["scripts/ueli/installed-evidence.mjs", "src/user-raycast-paste.ts"],
            "Current installation review")
    require(data["shortcutScenarios"] == 8 and len(set(data["negativeControls"])) == 9, "Controls")

    trials = {row["fault"]: row for row in data["pasteTiming"]}
    require(len(trials) == len(data["pasteTiming"]) == 11, "Paste timing cases")
    for name, row in trials.items():
        require(row["dispatches"] == int(name == "recovered") and row["discarded"] == 2, name)
    for name in ("owner", "requested", "target", "past-deadline", "total-delay"):
        require(trials[name]["polls"] == 1, name)
    for name in ("during-activate", "prepared-too-late"):
        require(trials[name]["polls"] == 0, name)
    for name in ("deadline", "past-deadline", "prepared-too-late", "total-delay"):
        require(trials[name]["elapsed"] >= (1000 if "deadline" in name else 5000), name)

    periods = data["idlePeriods"]
    require([r["idleMinutes"] for r in periods] == [15, 60, 120, 240], "Idle periods")
    require(data["runSeconds"] >= 435 * 60, "Total duration")
    for lap, row in enumerate(periods, 1):
        require(row["elapsedSeconds"] >= 60 * row["idleMinutes"], "Elapsed time")
        require(299 <= row["expiryCheckedAtSeconds"] < row["elapsedSeconds"], "Passphrase expiry")
        require(row["commandsBeforeResume"] == lap - 1, "Unexpected activation")
        for counter in ("commandsAfter", "alerts", "notifications", "simulatedWrites"):
            require(row[counter] == lap, counter)


if __name__ == "__main__":
    root = Path(__file__).resolve().parent
    record = (root / "results.json").read_bytes()
    verify(json.loads(record), (root.parent / "2026-12-24-launcher-keyboard/checks.json").read_bytes())
    require(sha256(record).hexdigest() == "90627b81793d5f2f5477be7feb58250a44d7b139777d90fce6e9f67cbc2e0055", "Saved results changed")
    print("Verified four idle periods, 11 Paste cases and 250 named checks. Three physical checks remain.")
