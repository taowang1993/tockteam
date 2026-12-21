"""Verify the saved TockLauncher records and original capture bytes offline."""
from collections import Counter
from hashlib import sha256
from pathlib import Path
from statistics import median
from struct import unpack
import json

if not __debug__:
    raise SystemExit("Run Python with assertions enabled.")

here = Path(__file__).resolve().parent
read = lambda p: json.loads(p.read_text(encoding="utf-8"))
digest = lambda p: sha256(p.read_bytes()).hexdigest()
data = read(here / "results.json")
build = data["build"]
assert build["revision"] == "9ea90fca3fb749b6a1536fa27c0c59d4df3d23d8"
assert build["tests"]["tests"] == build["tests"]["pass"] == 466
assert build["buildFileHashesMatched"] == len(build["outputs"]) == 208
manifest = (json.dumps(build["outputs"], indent=2, ensure_ascii=False) + "\n").encode("utf-8")
assert build["manifestSha256"] == [sha256(manifest).hexdigest()] * 2
assert build["checks"]["focused"]["files"] == 47
assert build["tests"]["skipped"] == build["tests"]["cancelled"] == build["tests"]["fail"] == 0
assert all(v["exit"] == 0 for v in build["checks"].values())

tracker = data["tracker"]
baseline = here.parent / "2026-12-21-raycast-acceptance-review/review.json"
assert digest(baseline) == tracker["baselineSha256"]
old = read(baseline)
assert len(old["originalItems"]) == 13
assert tracker["originalOpen"] == [x["id"] for x in old["originalItems"] if x["after"] != "closed"]
assert tracker["originalClosed"] == [x["id"] for x in old["originalItems"] if x["after"] == "closed"]
assert len(tracker["originalClosed"]) == 2 and len(tracker["originalOpen"]) == 11
assert tracker["passed"] == ["A01", "A02", "A03", "A04", "A05"]
remaining = [x for x in old["checks"] if x["id"] not in tracker["passed"]]
assert len({x["id"] for x in old["checks"]}) == 72
assert tracker["remaining"] == [x["id"] for x in remaining]
assert tracker["byParticipation"] == Counter(x["participation"] for x in remaining)
assert tracker["manualBySession"] == Counter(x["flow"] for x in remaining if x["id"].startswith("H"))
assert tracker["dependencies"] == ["X01", "X02"]
assert tracker["targeted"] == sum(tracker["manualBySession"].values()) == 17
assert tracker["release"] == len(remaining) - tracker["targeted"] - len(tracker["dependencies"]) == 48

benchmark = data["menu"]["benchmark"]
prior = here.parent / "2026-10-30-raycast-menu-snapshot-progress/proof.json"
assert digest(prior) == benchmark["previousReportSha256"]
old_run = read(prior)["cases"]["after"]["result"]["measurement"]
assert benchmark["previous"] == old_run["measurements"]["savedDesktopMenuRestore"]
assert benchmark["ownTemporaryRootRemoved"]
native = data["menu"]["native"]
assert native["fixture"] == {"files": 25415, "directories": 329, "bytes": 3292041188, "symlinks": 0}
assert len(native["wireHashes"]) == 64 and native["profileRemoved"]
for label, runs in (("Original", benchmark["previous"]), ("Same benchmark", benchmark["current"]),
                    ("Live Mac", native["samples"])):
    assert len(runs) == 3
    for row in runs:
        assert 0 < row["maxEventLoopGapMs"] < row["wallMs"]
        if label == "Live Mac":
            assert row["value"] and row["normalExit"] and not row["extensionChild"]
            assert row["closedOnce"] == row["wireMatches"] == 64 and not any(row["callbacks"].values())
            assert len(row["discovery"]) == len(row["revisions"]) == 8
            assert all(item["verified"] == item["jobs"] == 8 for item in row["discovery"])
            assert all(item["jobs"] == 8 for item in row["revisions"])
        else:
            assert row["restoredButtons"] == row["simulatedNativeClosed"] == 64
            assert row["runtimeCalls"] == row["errors"] == 0
    gap = [x["maxEventLoopGapMs"] for x in runs]
    print(label, "median restore %.3f ms, median gap %.3f ms, worst gap %.3f ms" %
          (median(x["wallMs"] for x in runs), median(gap), max(gap)))

retries = data["startupAndFocusRetries"]
assert [(x["case"], x["preflight"]) for x in retries] == [("default-file", False), ("foreground-apps", True)]
assert all(x["exit"] == 1 and x["retired"] for x in retries)
apps = data["applications"]
direct, switched = apps["default-file"], apps["foreground-apps"]
assert direct["received"] == {"count": 1, "samePath": True, "sameBytes": True, "windowVisible": True}
assert [(q["lookup"], q["viewer"]) for q in direct["observed"]] == [("default", "A")]
assert not switched["deliveries"] and all(q["lookup"] == "frontmost" for q in switched["observed"])
assert len(direct["deliveries"]) == 1 and direct["deliveries"][0]["shellResult"] == ""
assert direct["deliveries"][0]["defaultMatchedBeforeDispatch"]
assert [(q["mode"], q["viewer"]) for q in switched["observed"]] == [("view", "A"), ("menu-bar", "B")]
assert switched["abortedRejected"] and switched["staleRejected"] and switched["inFlightHelpersRetired"] == 2
assert switched["viewAfterRecapture"] == switched["menuOnReturn"] == "A"
assert switched["newView"] == switched["menuAfterCancellation"] == "B"
for item in apps.values():
    assert item["childrenRetired"] and item["receiversRemoved"] and item["profileRemoved"]
    assert item["preflight"]["command"] == "node --version"
    assert len(item["workerStartMs"]) == len(item["observed"])
    assert all(0 < t < 15000 for t in item["workerStartMs"])
    assert item["verified"]["worker"]["applications-helper"] == build["sha256"]["helper"]
    assert all(x["matchedPathAndId"] for x in item["observed"])

art = data["artwork"]
sample_count = 0
for label, item in art.items():
    assert not item["diagnostics"] and item["profileRemoved"]
    assert all(x["geometry"] == [1512, 949, 2] and x["visible"] and x["skin"] is None for x in item["photos"].values())
    if label == "file-icons":
        (result,) = item["results"]
        assert result["siblingNoNativeArtwork"] and not result["externalRequests"]
        captures = result["captures"]
        assert len(captures) == 12 and captures[0]["rasterSha256"] != captures[6]["rasterSha256"]
        for batch in (captures[:6], captures[6:]):
            assert sum(len(x["placements"]) for x in batch) == 10
            assert len({x["rasterSha256"] for x in batch}) == 1
            assert all(p["changedSamples"] > 0 for x in batch for p in x["pixels"])
        continue
    dark, light = item["results"]
    assert dark["digest"] == light["digest"]
    for result in (dark, light):
        assert result["actualBrowserDecode"] and result["actualScreenshotPixels"] and result["childRetired"]
        assert result["requests"] > 0 and result["actionCalls"] == 1
        assert [s["scene"] for s in result["scenes"]] == ["grid", "list-actions", "detail", "picker"]
        for scene in result["scenes"]:
            name = f'{label}-{result["theme"]}-{scene["scene"]}.png'
            assert item["photos"][name]["sha256"] == scene["screenshotSha256"]
            assert scene["pixels"] and scene["elements"]
        if label == "source-images":
            pixels = {q["name"]: q["rgba"][:3] for x in result["scenes"] for q in x["pixels"]}
            assert pixels["pair"] == pixels["list-icon"] == pixels["metadata-icon"] == pixels["dropdown-icon"]
            assert pixels["tint"] == pixels["action-tint"] == ([0, 0, 255] if result is dark else [255, 0, 0])
            assert pixels["circle-clipped"] != pixels["circle"]
            assert pixels["rounded-clipped"] != pixels["rounded"]
    assert len(light["switches"]) == 4
    for ref, switch in zip(dark["scenes"], light["switches"], strict=True):
        assert switch["sameChild"]
        delta = []
        for a, b in zip(ref["pixels"], switch["samples"], strict=True):
            assert (a["name"], a["x"], a["y"]) == (b["name"], b["x"], b["y"])
            delta.append(max(abs(x - y) for x, y in zip(a["rgba"], b["rgba"], strict=True)))
        assert delta == switch["delta"] and max(delta) == 0
        sample_count += len(delta)
assert sample_count == 59

gallery = here / "review.html"
assert digest(gallery) == data["gallery"]["sha256"]
states = json.loads(gallery.read_text(encoding="utf-8").split("const states = ")[1].split("const $ = s =>")[0])
photos = {name: image for group in [*art.values(), *apps.values()] for name, image in group["photos"].items()}
assert len(states) == len(photos) == 42
assert data["gallery"]["receivers"] == sum(len(x["photos"]) for x in apps.values()) == 5
assert data["gallery"]["launcher"] == sum(len(x["photos"]) for x in art.values()) == 37
assert set(photos) == {p.name for p in (here / "screenshots").iterdir()} == {Path(x["src"]).name for x in states}
for state in states:
    path = here / state["src"]
    assert not path.is_symlink() and path.parent == here / "screenshots"
    metadata = photos[path.name]
    assert digest(path) == metadata["sha256"] and state["theme"] == metadata["appearance"]
    assert unpack(">II", path.read_bytes()[16:24]) == (state["width"] * 2, state["height"] * 2)
cleanup = data["cleanup"]
assert cleanup["buildsRemoved"] == 2 and cleanup["temporaryProfilesRemoved"] and cleanup["appCopiesAbsent"]
assert all(x["removed"] for x in cleanup["viewerRuns"])
assert sum(x["unregistered"] for x in cleanup["viewerRuns"]) >= 1
assert {x["label"] for x in cleanup["installations"] if x["fullCheck"]} == {"native-menu", *apps, *art}
assert all(item["removed"] and item["idle"] and item["appAbsent"] and item["handlersUnchanged"] for item in cleanup["installations"])
print("A01 through A05 verified. All 42 images match. 17 operator checks, 48 release checks, 2 dependencies.")
