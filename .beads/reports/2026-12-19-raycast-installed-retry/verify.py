"""Check the saved Mac results and gallery without starting TockTeam."""

from collections import Counter
from hashlib import sha256
import json
from pathlib import Path
import struct


def check(condition, label):
    if not condition:
        raise ValueError(label)


def verify(folder):
    earlier = folder.parent / "2026-12-19-raycast-automated-checks"
    previous = (earlier / "results.json").read_bytes()
    first = json.loads(previous)
    data = json.loads((folder / "results.json").read_bytes())
    check(sha256(previous).hexdigest() == data["previousReportSHA256"], "Earlier results")
    check(data["previousSource"] == first["build"], "Earlier build")
    comparison = data["built"]
    check(comparison["total"] == 208 and not comparison["differences"], "Matching build outputs")
    check(comparison["tested"] == data["source"], "Source")
    check(data["archive"]["signatureVerified"] and data["archive"]["detached"], "Signature")
    check(data["tests"] == dict(files=106, passed=857, failed=0, skipped=0), "Focused tests")
    check(all(s["exit"] == 0 and s["retired"] for s in data["setup"].values()), "Preparation")
    check(all(data["cleanup"][k] for k in (
        "verifiedIdle", "rootRemoved", "appRemoved", "profileAbsent", "handlersUnchanged"
    )), "Teardown")

    earlier_ids = set(first["installedPassed"])
    passed = {c["scenario"] for c in data["checks"]}
    pending = set(data["summary"]["incomplete"])
    check(len(earlier_ids) == 13 and earlier_ids == set(data["previouslyPassed"]), "Earlier scenarios")
    check(len(passed) == len(data["checks"]) and passed == set(data["summary"]["passed"]), "Results")
    check(not passed & pending and passed | pending == set(first["installedPending"]), "Remaining cases")
    check(len(data["suite"]) == 24 and set(data["suite"]) == earlier_ids | passed | pending, "Coverage")
    check(len(data["otherAttempts"]) + len(passed) == sum(data["summary"]["attempts"].values()), "Attempts")
    for case in data["checks"]:
        name = case["scenario"]
        check(case["processGroupsGone"] and case["profileAbsent"] and not case["diagnostics"], name)
        check(case["process"]["exit"] == 0 and case["process"]["retired"], name)
        check(not case["display"]["primary"] and not case["display"]["mirrored"], name)
        check(len(case["checkpoints"]) == 3 * len(case["launches"]), name)
        check(all(c["focusedWindowCount"] == 0 for c in case["checkpoints"]), name)
        for run in case["launches"]:
            c = run["closed"]
            check(c["shutdown"] and c["exit"] == 0 and c["retired"] and not c["remaining"], name)
            check(run["geometry"]["ready"] and run["geometry"]["scale"] == 2, name)
    for case in data["otherAttempts"]:
        check(case["profileAbsent"] and case["processGroupsGone"], case["scenario"])

    gallery = (folder / "review.html").read_text(encoding="utf-8")
    states, _ = json.JSONDecoder().raw_decode(gallery.split("const states = ", 1)[1])
    photos = data["screenshots"]
    check(set(x["scenario"] for x in photos) == passed, "Screenshots per scenario")
    check(Counter(p.name for p in (folder / "screenshots").glob("*.png")) ==
          Counter(x["file"] for x in photos), "PNG inventory")
    previous_photos = [s for s in first["screenshots"] if s["source"] == "Signed Mac"]
    check(len(previous_photos) == 46, "Earlier Mac captures")
    for i, (state, shot) in enumerate(zip(states, photos + previous_photos, strict=True)):
        latest = i < len(photos)
        path = (folder if latest else earlier) / "screenshots" / shot["file"]
        check(path.is_file() and not path.is_symlink(), path)
        check((folder / state["src"]).resolve() == path.resolve() and shot["title"] == state["title"], path)
        check(state["run"] == ("current" if latest else "previous"), path)
        check((state["width"], state["height"], state["scale"]) == (1512, 949, 2), path)
        if latest:
            frame = shot["state"]
            check(frame["colorScheme"] == state["theme"] == "dark" and frame["skin"] is None, path)
            check(frame["geometry"] == [1512, 949, 2] and frame["visible"] == "visible", path)
        png = path.read_bytes()
        check(sha256(png).hexdigest() == shot["sha256"] and len(png) == shot["bytes"], path)
        check(png[:8] == b"\x89PNG\r\n\x1a\n" and struct.unpack(">II", png[16:24]) == (3024, 1898), path)
    print(f"Signed Mac checks {len(earlier_ids | passed)}/24. Latest {len(passed)}/11. Images {len(states)}.")


if __name__ == "__main__":
    verify(Path(__file__).resolve().parent)
