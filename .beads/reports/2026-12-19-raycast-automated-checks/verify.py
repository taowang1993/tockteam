"""Check the recorded evidence offline. Does not launch TockTeam."""

from collections import Counter
from hashlib import sha256
import json
from pathlib import Path
import struct


def require(ok, description):
    if not ok:
        raise ValueError(description)


def verify(root):
    data = json.loads((root / "results.json").read_text(encoding="utf-8"))
    tests = data["tests"]
    initial = [row for row in tests["logs"].values() if not row["conditionalRerun"]]
    for row in tests["logs"].values():
        require(row["pass"] + row["skipped"] == row["tests"], "Test count")
        require(row["fail"] == row["cancelled"] == row["todo"] == 0, "Incomplete tests")
        require(not row["conditionalRerun"] or row["skipped"] == 0, "Skipped rerun")
    require(sum(row["tests"] for row in initial) == tests["tests"] == 7273, "Initial suite size")
    require(sum(row["skipped"] for row in initial) == len(tests["matched"]) == 39, "Conditional results")
    require(tests["baseFiles"] + len(tests["otherFiles"]) == 951, "File count")
    require(data["typecheckExit"] == 0 and data["buildComparison"]["match"], "Build")
    pairs = data["baselineComparison"]
    require(len(pairs) == 306 and len({p["id"] for p in pairs}) == 153, "Baseline coverage")
    require(len({(p["id"], p["mode"]) for p in pairs}) == 306, "Duplicate baseline")
    require(sum(p["hash"] == p["baseline"] for p in pairs) == 292, "Baseline matches")
    require(all((p["hash"] != p["baseline"]) == ("variation" in p) for p in pairs), "Variations")
    passed = set(data["installedPassed"])
    pending = set(data["installedPending"])
    require(len(passed) == 13 and len(pending) == 11 and not passed & pending, "Separate results")
    require(passed | pending == set(data["suite"]), "Scenario coverage")
    for name, record in data["installedPassed"].items():
        require(record["checkpoints"] and not record["focusedWindows"] and not record["diagnostics"], name)
        require(record["processGroupsGone"] and record["profileAbsent"] and record["launches"], name)
        for run in record["launches"]:
            require(run["exit"] == 0 and run["retired"] and run["shutdown"] and not run["remaining"], name)
    for key in ("rootRemoved", "profileAbsent", "appRemoved", "verifiedIdle", "handlersUnchanged"):
        require(data["cleanup"][key], key)
    for key, run in data["browserRuns"].items():
        require(not run["issues"] and not run["remaining"] and run["removed"], key)
    pos = data["nativeCalendar"]
    require(pos["trigger"] == "indicator" and pos["unchanged"], "Calendar value")
    require(pos["clicked"]["state"]["open"] and not pos["escaped"]["state"]["open"], "Calendar Escape")
    require(pos["escaped"]["state"]["grid"] and pos["escaped"]["state"]["focus"] == "When", "Calendar focus")
    shots = data["screenshots"]
    require(Counter(row["source"] for row in shots) == {"Signed Mac": 46, "Browser": 58}, "Sources")
    for source, expected in (("Signed Mac", passed), ("Browser", pending)):
        require({s["scenario"] for s in shots if s["source"] == source} == expected, source)
    gallery = (root / "review.html").read_text(encoding="utf-8")
    states, _ = json.JSONDecoder().raw_decode(gallery.split("const states = ", 1)[1])
    require(len(states) == len(shots), "Gallery length")
    folder = root / "screenshots"
    require(len({s["file"] for s in shots}) == len(shots), "Duplicate image")
    require({s["file"] for s in shots} == {p.name for p in folder.glob("*.png")}, "Image inventory")
    for entry, state in zip(shots, states):
        name = entry["file"]
        require(state["src"] == "screenshots/" + name and state["theme"] == entry["theme"], name)
        require([state["width"], state["height"], state["scale"]] == [1512, 949, 2], name)
        require(state["title"] == entry["title"], name)
        path = folder / name
        require(not path.is_symlink() and path.is_file(), name)
        image = path.read_bytes()
        require(len(image) == entry["bytes"] and sha256(image).hexdigest() == entry["sha256"], name)
        require(image[:8] == b"\x89PNG\r\n\x1a\n" and struct.unpack(">II", image[16:24]) == (3024, 1898), name)
    print("Verified 7,273 recorded results, 306 comparisons and 104 images. Signed Mac 13/24.")


if __name__ == "__main__":
    verify(Path(__file__).resolve().parent)
