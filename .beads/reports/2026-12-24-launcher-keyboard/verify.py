"""Replay the saved observations. This verifier never opens the test application."""
from collections import Counter
from hashlib import sha256
import json
from pathlib import Path
import struct


def require(value, reason):
    if not value:
        raise ValueError(reason)


def check_results(data):
    require(data["passed"] == ["H09", "H10", "H11", "H12", "H14", "H15"], "Physical observations")
    require(data["pending"] == ["H13", "H16", "H17"] and data["skipped"] == ["H08"], "Outstanding checks")
    require(not data["releaseApproved"], "Release scope")
    toast = data["toast"]
    require(toast["quit"] == 0 and all(toast["cleanup"].values()) and not toast["diagnostics"], "Toast cleanup")
    for key, label, trigger, counts in [
        ("H09", "Record Primary", "Return", [1, 0, 1, 1]),
        ("H10", "Record Secondary", "Space", [1, 1, 2, 2]),
        ("H11", "Dismiss Notification", "Return", [1, 1, 3, 3]),
    ]:
        r = toast["records"][key]
        require((r["label"], r["expectedKey"], r["counts"]) == (label, trigger, counts), key)
        require(r["keyDown"] == r["keyboardClick"] == 1 and r["repeat"] == r["otherClick"] == 0, key)
        require(r["childUnchanged"] and r["focusAfterDismiss"] == "Back to Search", key)
        require(r["dismissedBy"] == ("keyboard" if key == "H11" else "app-scoped setup"), key)

    shortcuts = data["shortcuts"]
    conflict, silent, menu = [shortcuts[key] for key in ("conflict", "silent", "menu")]
    require(toast["source"] == conflict["source"] == silent["source"] == data["sources"][0], "First source")
    require(menu["source"] == data["sources"][1] and shortcuts["compiled"] == 208, "Retry source")
    for run in (conflict, silent, menu):
        require(run["removed"] and min(run["stopped"].values()) > 0 and run["rendererErrors"] == 0, "Cleanup")
        times = [event["time"] for event in run["events"]]
        require(times == sorted(times), "Event order")
        require(all(e["fixture"] for e in run["events"] if e["kind"] == "sdk"), "Test extension")
    require((conflict["exit"], silent["exit"], menu["exit"]) == (1, 1, 0), "Whole-run status")
    require(conflict["taps"] == 2 and conflict["delivered"] == 1 and not conflict["openedWhileHeld"], "H12 ownership")
    require(conflict["status"] == ["Control+Shift+J", "unavailable"], "H12 contention")
    require(conflict["reloaded"] == ["Control+Shift+J", "registered"], "H12 recovery")
    opened, closed = conflict["events"]
    require(opened["type"] == "open" and opened["command"] == "view" and closed["type"] == "close", "H12 activation")
    require(conflict["heldAt"] < conflict["deliveredAt"] < conflict["releasedAt"] < opened["time"], "H12 delivery")
    field = conflict["field"]
    require(field["empty"] and field["fieldSelected"] and not field["windowFocused"] and not field["focusable"], "H13 limit")

    def silent_command(events):
        key, launch, ready, done = events
        require([e["type"] for e in events] == ["open", "launching", "ready", "outcome"], "Silent activation")
        require(key["command"] == launch["mode"] == "no-view" and key["activation"] == "automatic", "Silent shortcut")
        require(launch["session"] == ready["session"] == done["session"] > 0, "Silent owner")
        require(done["action"] == "run" and done["success"], "Silent result")
        return done

    require(silent["taps"] == 1 and silent["visible"] == [False], "H14 physical input")
    silent_command(silent["events"])
    require(menu["operatorSelected"] and menu["visible"] == [False], "H15 selection")
    key, ready, *other, selected, changed, done = menu["events"]
    require(key["command"] == "menu" and ready["menu"] == "ready" and ready["item"] and ready["loading"], "H15 ready")
    result = silent_command(other)
    require(ready["session"] == selected["session"] == changed["session"] == done["session"] != result["session"], "H15 owner")
    require(result["time"] < selected["time"] and selected["selected"] and selected["commandMenu"], "H15 order")
    require(changed["menu"] == "chosen" and ready["handler"] == done["action"] == "action-0" and done["success"], "H15 action")
    samples = menu["samples"]
    require(samples[0]["title"] == "Shortcut Menu Ready …" and samples[0]["at"] < result["time"], "H15 native label")
    require(samples[-1]["title"] == "Menu Item Chosen" and samples[-1]["at"] >= selected["time"], "H15 native update")
    for sample in samples:
        require(sample["display"] == menu["display"] == shortcuts["display"]["id"], "Menu display")
        require(all(sample[p] for p in ("visible", "enabled", "attached", "window")), "Menu state")
    require(all(row == ["", "unassigned"] for row in menu["cleared"].values()), "Retired settings")
    require(all(menu["available"][k] for k in "JKM"), "Released keys")


def verify(folder):
    raw = (folder / "checks.json").read_bytes()
    require(sha256(raw).hexdigest() == "8b7864c47200d169b72b0fefe564f6fdcfa44f9db1c8317f5ad80765a232f7b7", "Record checksum")
    data = json.loads(raw)
    check_results(data)
    baseline = (folder.parent / "2026-12-24-launcher-actions" / "checks.json").read_bytes()
    require(sha256(baseline).hexdigest() == data["baseline"], "Previous review")
    inventory = Counter(json.loads(baseline)["baseline"]["inventory"])
    inventory["paused"] -= len(data["passed"])
    inventory["scoped-evidence"] += len(data["passed"])
    require(inventory == data["inventory"] and sum(inventory.values()) == 72, "Inventory")
    frames = data["screenshots"]
    require({p.name for p in folder.glob("*.png")} == set(frames) and len(frames) == 11, "Screenshot list")
    for name, record in frames.items():
        image = (folder / name).read_bytes()
        require(image[:8] == b"\x89PNG\r\n\x1a\n" and sha256(image).hexdigest() == record["sha256"], name)
        require(record["css"] == [1512, 949] and record["scale"] == 2, name)
        require(list(struct.unpack(">II", image[16:24])) == record["pixels"] == [3024, 1898], name)
        require(record["theme"] == "dark" and record["skin"] is None, name)
    print("6 physical checks verified, 3 pending, 1 skipped. All 11 screenshots match.")


if __name__ == "__main__":
    verify(Path(__file__).resolve().parent)
