"""Check the archived audit against the local TockLauncher gallery. No network or app access."""
from collections import Counter
from hashlib import sha256
import json
from pathlib import Path
import re
from struct import unpack

if not __debug__:
    raise SystemExit("Run Python with assertions enabled.")

here = Path(__file__).resolve().parent
root = here.parents[2]
data = json.loads((here / "evidence.json").read_text(encoding="utf-8"))
page = (here / "index.html").read_text(encoding="utf-8")
doc = (here / "report.md").read_text(encoding="utf-8")
reference = root / ".agents/uiux/tocklauncher/tocklauncher.html"
gallery = reference.read_bytes()
assert sha256(gallery).hexdigest() == data["reference"]["sha256"]
states = json.loads(gallery.decode().split("const states = ", 1)[1].splitlines()[0].rstrip(";"))
assert len(states) == 153 and len({s["group"] for s in states}) == 16
assert data["viewport"] == [1512, 949] and data["scale"] == 2 and data["skin"] is None
assert data["primary"] == "dark" and data["secondary"] == "light"


def image(path, expected):
    png = path.read_bytes()
    assert png[:8] == b"\x89PNG\r\n\x1a\n" and unpack(">II", png[16:24]) == (3024, 1898), path
    assert sha256(png).hexdigest() == expected, path


frames = {(f["id"], f["mode"]): f for f in data["frames"]}
assert len(frames) == len(data["frames"]) == 306
for state in states:
    for theme in ("dark", "light"):
        frame = frames[state["id"], theme]
        assert frame["group"] == state["group"]
        assert re.fullmatch("[0-9a-f]{64}", frame["measured"])
        image(reference.parent / state["now"][theme], frame["gallery"])
changes = [f for f in frames.values() if f["measured"] != f["gallery"]]
assert len(changes) == 16
assert Counter(f["replay"] for f in changes) == {
    "Fixed clock reproduced gallery": 10,
    "Changes confined to UUID output box": 4,
    "Back focus and missing empty footer group": 2,
}
assert all(f["replayDigest"] == f["gallery"] for f in changes if f["replay"].startswith("Fixed"))
assert len(data["themeChecks"]) == 12 and sum(s["states"] for s in data["themeChecks"]) == 918
assert not any(s["status"] or s["issues"] for s in data["themeChecks"])

payload = json.loads(page.split('<script id="dataset" type="application/json">', 1)[1].split("</script>", 1)[0])
findings = data["findings"]
illustrations = data["illustrations"]
assert payload == {"findings": findings, "images": illustrations, "palette": data["colorStudy"]["trial"]}
assert data["confirmed"] == len(findings) == 7
assert [f["severity"] for f in findings] == ["High"] * 2 + ["Medium"] * 4 + ["Low"]
assert len(re.findall(r"^\d+\. \*\*", doc, re.M)) == 7
names = []
for index, finding in enumerate(findings, 1):
    assert index == finding["number"] and f"index.html#finding-{index}" in doc
    assert finding["title"] in doc and finding["impact"] and finding["verified"]
    for path, line in finding["locations"]:
        assert f"../../../{path}#L{line}" in doc and (root / path).is_file()
    names.extend(frame[0] + "-" + theme for frame in finding["frames"] for theme in ("light", "dark"))
assert len(names) == 38 and len(illustrations) == 30 and set(names) == set(illustrations)
owned = set()
for name, figure in illustrations.items():
    path = (here / figure["file"]).resolve()
    if path.parent == here / "captures":
        owned.add(path)
    else:
        assert path.parent == reference.parent / "screenshots" and path.name == name + ".png"
        original = frames[tuple(name.rsplit("-", 1))]
        assert figure["sha256"] == original["measured"] == original["gallery"]
    image(path, figure["sha256"])
study = data["colorStudy"]
assert study["views"] == 14 and study["samples"] == 30 and study["unchangedGeometry"]
assert len(study["trial"]) == 3
for key, sample in study["trial"].items():
    path = (here / sample["file"]).resolve()
    assert path == here / "captures" / f"trial-{key}-{sample['mode']}.png"
    assert sample["before"] < 4.5 < sample["after"]
    image(path, sample["sha256"])
    owned.add(path)
assert len(owned) == 15 and set((here / "captures").iterdir()) == owned
for link in re.findall(r"\]\(([^)]+)\)", doc):
    if link.startswith("#"):
        assert link == "#activation-checks" and "## Activation Checks" in doc
    elif not link.startswith("https://"):
        assert (here / link.split("#")[0]).is_file(), link

traces = {case["which"]: case for case in data["lateReply"]}
assert len(traces) == 6 and data["keyboard"]["steps"] == 116
for control in ("enter-before-reply", "shortcut-before-reply"):
    case = traces[control]
    assert case["phases"]["typed"]["query"] == "Atlas" and case["executed"] == ["sample"]
for control in ("reply-during-menu", "no-matches", "failed"):
    assert traces[control]["phases"]["settled"]["focus"] == "body"
assert traces["reply-during-menu"]["phases"]["escape"]["menu"] == "Actions for Atlas Design"
assert traces["arrived-first"]["phases"]["escape"]["focus"] == "launcher-search"
entries = data["keyboard"]["entry"]
assert len(entries) == 10
for events in entries.values():
    assert events[0]["focus"] == "Back to Search" and events[1]["query"] == [""]
    assert events[3]["focus"] == "Search Extension" and events[4]["query"] == ["a"]
assert data["trials"]["before"] == data["trials"]["after"] == 123 and data["trials"]["typeCheck"]
assert data["trials"]["changesApplied"] is False


trials = data["extraInputs"]
assert trials["themes"] == ["dark", "light"]
for phase in ("current", "experiment"):
    before = {row["action"]: row for row in trials[phase] if row["phase"] == "pending"}
    after = {row["action"]: row for row in trials[phase] if row["phase"] == "settled"}
    assert len(before) == len(after) == 5
    for name in ("footer", "menu", "double", "composition", "row"):
        assert before[name]["executed"] == (["sample"] if phase == "current" and name != "row" else [])
        assert after[name]["executed"] == (["atlas"] if name != "row" else [])
        assert not before[name]["errors"] and not after[name]["errors"]
assert len(trials["background"]) == 10
for case in trials["background"]:
    assert not case["executed"] and case["stable"]["focus"] == "launcher-search"
    assert bool(case["errors"]) == (case["action"] == "pending-enter")


def luminance(rgb):
    values = [c / 255 for c in rgb]
    linear = [v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4 for v in values]
    return sum(c * k for c, k in zip(linear, (.2126, .7152, .0722)))


def contrast(ink, base):
    dark, light = sorted([luminance(ink), luminance(base)])
    return (light + .05) / (dark + .05)


samples = data["contrast"]["samples"]
assert len(samples) == data["contrast"]["checked"] == 30
below = [m for m in samples if m["ratio"] < 4.5]
assert len(below) == 9 and sum(m["case"].endswith("-light") for m in below) == 7
for m in samples:
    assert abs(contrast(m["ink"], m["background"]) - m["ratio"]) < .00006
for m in below:
    proposed = [84, 84, 94] if m["case"].endswith("-light") else [165, 165, 175]
    assert contrast(proposed, m["background"]) > 4.76
tried = {(row["case"], row["label"]): row for row in study["result"]}
assert len(tried) == len(below)
for m in below:
    row = tried[m["case"], m["label"]]
    assert row["ratio"] == m["proposed"] and abs(contrast(row["ink"], m["background"]) - row["ratio"]) < .00006
assert min(tried.get((m["case"], m["label"]), m)["ratio"] for m in samples) == study["sampleMinimum"] >= 4.5
idle, partial, dark, light = data["longChecks"]
assert idle["ms"] >= 10800000 and idle["after"] == idle["before"]
assert len(idle["after"]) == 5 and all(idle["after"].values()) and idle["esc"] and idle["search"]
assert partial["outcome"] == "interrupted" and partial["mode"] == "dark"
assert partial["verifiedCycles"] == 451 and partial["plannedCycles"] == 469
checkpoints = partial["completedCheckpoints"]
assert [s["index"] for s in checkpoints] == list(range(0, 451, 30))
assert checkpoints[-1]["elapsed"] >= 13500000
assert all(s["items"] == 157 and s["unique"] == s["ids"] for s in checkpoints)
for replay, mode in [(dark, "dark"), (light, "light")]:
    assert replay["mode"] == mode and replay["outcome"] == "completed"
    assert replay["cycles"] == replay["rejected"] == 469
    assert replay["queries"] == 938 and replay["ms"] >= 468000 and replay["executions"] == 0
    assert replay["delayedErrors"] == 117 and replay["delayedReplies"] == 352
    assert [t["index"] for t in replay["snapshots"]] == [*range(0, 451, 30), 468]
    assert all(t["ids"] == t["unique"] for t in replay["snapshots"])
    samples_ms = sorted(replay["waitsMs"])
    assert len(samples_ms) == 469 and min(samples_ms) >= 0
    assert replay["timingMs"] == {"median": samples_ms[234], "p95": samples_ms[445], "max": samples_ms[-1]}
assert data["reader"]["sha256"] == sha256(page.encode()).hexdigest()
assert data["reader"]["ok"] and not data["reader"]["failures"]
print("Verified 306 gallery frames, 918 skin checks, 38 viewer states, 3 color comparisons, activation checks, idle state, 1 partial session, 2 replays and 7 findings.")
