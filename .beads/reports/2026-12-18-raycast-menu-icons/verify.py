"""Recheck the archived macOS menu screenshots with Python 3 and ImageMagick."""
import hashlib
import json
from pathlib import Path
import re
import struct
import subprocess

ROOT = Path(__file__).resolve().parent
data = json.loads((ROOT / "result.json").read_bytes())
manifest = json.loads((ROOT / "manifest.json").read_bytes())
labels = ["005", "062"]
phases = ["fresh", "shared"]


def digest(name):
    return hashlib.sha256((ROOT / name).read_bytes()).hexdigest()


def pixels(name):
    assert digest(name) == manifest["sha256"][name]
    size = (372, 68) if name.endswith("-menu.png") else (744, 60)
    assert struct.unpack(">II", (ROOT / name).read_bytes()[16:24]) == size
    raw = subprocess.check_output(
        ["magick", str(ROOT / name), "-depth", "8", "rgba:-"], timeout=10
    )
    assert len(raw) == 4 * size[0] * size[1]
    return [tuple(raw[i:i+4]) for i in range(0, len(raw), 4)]


def delta(a, b):
    assert len(a) == len(b)
    return [max(abs(c-d) for c, d in zip(x, y)) for x, y in zip(a, b)]


def circle(image, slot):
    # Tight box around each circle. Exclude the text and the bottom edge.
    return {(x, y) for y in range(12, 50) for x in range(29, 63)
            if max(image[744*y + 372*slot + x][:3]) < 100}


def screen_slot(key, label):
    seq = data["selectedSequences"][key]
    index = labels.index(label)
    assert seq["requestedTitle"] == "Saved benchmark-" + label
    assert seq["requestedIndex"] == index
    expected = [int(i == index) for i in range(2)]
    assert seq["opens"] == seq["closes"] == seq["samples"] == expected
    assert seq["begin"] < seq["captured"] < seq["end"]
    # AppKit lays out the two items in reverse creation order on this Mac.
    frames = [list(map(int, re.findall(r"-?\d+", s))) for s in seq["beforeAndAfterFrames"]]
    start, y, width, height = seq["region"]
    assert (y, width, height) == (0, 372, 30)
    assert sorted(f[0] for f in frames) == [start, start+186]
    assert all(f[2:] == [186, 30] for f in frames)
    x = frames[index][0]
    assert seq["anchoredMenu"] == [x-4, 31, 186, 34]
    slot = (x-start) // 186
    assert manifest["measurements"][key]["screenPosition"] == ["left", "right"][slot]
    return slot


def verify():
    assert data["interactive"]["menuSha256"] == data["capture"]["menuSha256"]
    assert data["interactive"]["revision"] == data["capture"]["revision"]
    for run in (data["interactive"], data["capture"]):
        assert run["timing"] is False and run["cleanup"]["retired"]
        assert all(run["cleanup"][k] for k in ("rootRemoved", "profileAbsent", "handlersUnchanged"))
        assert [p["phase"] for p in run["phases"]] == phases
        for phase in run["phases"]:
            assert phase["closed"] == 2 and phase["updated"] == [1, 1]
            assert phase["events"]["actions"] == phase["events"]["errors"] == 0
            items = phase["items"]
            assert len(items) == 2
            for index, item in enumerate(items):
                assert item["title"] == "Saved benchmark-" + labels[index]
                assert item["shared"] == (phase["phase"] == "shared")
                assert item["sameAsFirst"] == (index == 0 or item["shared"])
                assert item["opened"] == item["ended"] and item["normal"]
                assert item["valid"] and item["imageStableDuring"] and item["expectedImage"]
    assert len(manifest["sha256"]) == data["rawScreenshots"] == 16
    for label in labels:
        captures = []
        for phase in phases:
            key = phase + "-" + label
            slot = screen_slot(key, label)
            images = {state: pixels(key + "-" + state + ".png")
                      for state in ("before", "open", "closed", "menu")}
            assert images["before"] == images["closed"]
            changes = delta(images["before"], images["open"])
            counts = [sum(v >= 12 and i % 744 // 372 == j for i, v in enumerate(changes))
                      for j in range(2)]
            assert counts[slot] > 10000 and counts[1-slot] < 100
            assert all(v < 12 or i % 744 // 372 == slot or 368 <= i % 744 < 376
                       for i, v in enumerate(changes))
            assert circle(images["before"], 1-slot) == circle(images["open"], 1-slot)
            captures.append(images)
        a, b = captures
        for state in ("before", "open", "closed", "menu"):
            differences = delta(a[state], b[state])
            assert max(differences) <= (2 if state == "open" else 0)
            if state != "menu":
                for side in range(2):
                    assert circle(a[state], side) == circle(b[state], side)
                    assert len(circle(a[state], side)) >= 170
        print(label, "verified open highlight, matching outlines, menu and exact reset")
    assert digest("menu-icons.png") == data["overview"]["sha256"]
    assert digest("menu-icons.html") == data["htmlSha256"]
    assert data["overview"]["pixels"] == [3024, 1898] and not data["overview"]["events"]
    print("Verified all 16 native screenshots and the review page.")


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("Run with assertions enabled.")
    verify()
