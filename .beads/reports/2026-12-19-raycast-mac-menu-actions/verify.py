"""Recheck the saved Mac Menu Actions evidence without launching an app."""

import hashlib
import json
import struct
from datetime import datetime
from pathlib import Path

if not __debug__:
    raise RuntimeError("Run without -O to enable verification")

root = Path(__file__).resolve().parent
data = json.loads((root / "result.json").read_bytes())
expected = [
    ["Standard", "left-click"],
    ["Option", "left-click"],
    ["Secondary", "right-click"],
    ["Nested", "left-click"],
]
assert [suite["checks"] for suite in data["tests"]] == [214, 8]
assert data["signedLocally"] and data["launched"]
assert data["simulated"]["events"] == data["actions"]["observed"] == expected
assert data["actions"]["stop"] == "four-choices" and data["actions"]["errors"] == 0
assert data["actions"]["groupsGoneAtIdle"] == [True] * 4
assert data["disabledAndRemoved"] and data["shutdown"]["imagesRetired"]
assert data["firstRun"]["expired"] and data["firstRun"]["samples"] == []
for attempt in (data["firstRun"], data):
    assert attempt["shutdown"]["retired"] and attempt["shutdown"]["exit"] == 0
    assert attempt["shutdown"]["signal"] is None and attempt["shutdown"]["errors"] == 0
    for key in ("verifiedIdle", "rootRemoved", "profileAbsent", "appRemoved", "handlersUnchanged"):
        assert attempt["cleanup"][key]

images = data["images"]
assert set(images) == {"ready", "open", "menu", "standard", "option", "secondary", "more"}
for name, frame in images.items():
    png = (root / (name + ".png")).read_bytes()
    assert hashlib.sha256(png).hexdigest() == frame["sha256"], name
    assert list(struct.unpack(">II", png[16:24])) == frame["pixels"]
    assert frame["pixels"] == [n * 2 for n in frame["region"][2:]]

runs = data["openings"]
assert len(runs) == len({r["worker"] for r in runs}) == 4
previous = data["readyAt"]
for run, event, name in zip(runs, expected, ("standard", "option", "secondary", "more")):
    assert [run["choice"], run["type"]] == event
    assert run["openedImage"] == images["open"]["sha256"]
    assert run["closedImage"] == images["ready"]["sha256"] != run["openedImage"]
    times = [previous, run["opened"], images[name]["at"], run["closed"], run["observed"], run["idle"]]
    stamps = [datetime.fromisoformat(t.replace("Z", "+00:00")) for t in times]
    assert stamps == sorted(stamps)
    previous = run["idle"]
assert images["more"]["at"] < data["submenu"]["at"] < runs[-1]["closed"]
assert data["submenu"]["combinedPixels"] == [606, 234]
assert not data["submenu"]["saved"]
print("Verified four actions, four worker exits, seven screenshots and both cleanups.")
