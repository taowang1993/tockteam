"""Replay the signed timings and optionally the archived compact drawing control."""
import argparse
import json
import xml.etree.ElementTree as ET
from collections import Counter
from hashlib import sha256
from pathlib import Path

REPORTS = Path(__file__).resolve().parents[1]
SESSIONS = ("mac-menu-performance/result", "mac-menu-trace/result",
            "menu-discovery/result", "menu-discovery/signed")


def timing(trial):
    w = trial["window"]
    assert w["durationMs"] == 500 and w["stepMs"] == 8 and w["windowElapsedMs"] >= 500
    assert trial["restored"] == trial["closed"] == 64 and not any(trial["callbacks"].values())
    assert trial["onExtendedDisplay"] and trial["retired"] and trial["exit"] == {"code": 0, "signal": None}
    first, cpu = w["firstTickMs"], w["firstTickCpuMs"]
    assert 0 < cpu <= first + 0.1 and cpu <= w["windowCpuMs"] <= w["windowElapsedMs"] + 0.1
    later = w["maxLaterGap"]
    assert first <= later["startMs"] < later["endMs"] <= w["windowElapsedMs"]
    assert abs(later["endMs"] - later["startMs"] - later["durationMs"]) < 1e-6
    gap = w["maxPostPublicationGap"]
    assert gap["durationMs"] == max(first, later["durationMs"])
    assert gap == (later if first < later["durationMs"] else
                   {"startMs": 0, "endMs": first, "durationMs": first})
    assert trial["longestPauseMs"] == max(trial["maxThroughFirstTickMs"], gap["durationMs"])
    return dict(firstMs=first, firstCpuMs=cpu, firstCpuPercent=100 * cpu / first,
                firstResidualMs=first - cpu, laterCpuMs=w["windowCpuMs"] - cpu,
                laterMaxMs=later["durationMs"], postMaxMs=gap["durationMs"],
                postMaxIsLater=gap["startMs"] > 0, callbacks=w["callbackCount"])


def december():
    rows, pins, samples = {}, set(), {}
    for name in SESSIONS:
        data = json.loads((REPORTS / f"2026-12-18-raycast-{name}.json").read_bytes())
        data = data.get("signedBaseline", data)
        build = data["build"]
        assert build["normalizedMenusMatchingPerTrial"] == 64
        pins.add((build["nativeBridgeSha256"], build["sortedMenuDigestsSha256"],
                  build["helperPins"]["saved-menu-fixed-live-window-01.mjs"]))
        assert [t["trial"] for t in data["trials"]] == [1, 2, 3]
        rows[data["revision"][:8]] = [timing(t) for t in data["trials"]]
        if name != "mac-menu-trace/result":
            continue
        for trim in ("0", "5", "10"):
            counts = Counter()
            for trial in data["trials"]:
                trace = trial["trace"]
                assert trace["matchedProcessAndMainThread"]
                gap = trace["largestPostPublicationGap"]
                assert abs(gap["endAfterIntervalMs"] - gap["startAfterIntervalMs"]
                           - timing(trial)["postMaxMs"]) < 1e-6
                section = gap["byTrimMs"][trim]
                weights = section["firstMatchWeightNs"]
                assert sum(weights.values()) == section["totalWeightNs"] == section["samples"] * 1_000_000
                assert all(ns % 1_000_000 == 0 for ns in weights.values())
                counts.update({key: ns // 1_000_000 for key, ns in weights.items()})
                counts["statusOrCommit"] += section["statusItemOrCommitWeightNs"] // 1_000_000
                counts["total"] += section["samples"]
            assert sum(counts[k] for k in ("drawStatusItemReplica", "connectStatusItemScene", "drawStatusButton",
                                           "appKitStatusItem", "coreAnimationCommit")) == counts["statusOrCommit"]
            samples[trim] = counts
    (bridge, menus, observer), = pins
    assert len(rows) == 4
    return dict(nativeDigest=bridge, menuDigest=menus, observerDigest=observer, trials=rows, gapSamples=samples)


def draw(frames):
    app = {name for binary, name in frames if binary == "AppKit"}
    if "-[NSStatusBarButtonCell drawWithFrame:inView:]" not in app:
        return None
    routes = {
        "commit": ("QuartzCore", "CA::Transaction::commit()") in frames,
        "newReplica": "-[NSSceneStatusItem _connectScene:]" in app,
        "settings": "-[NSSceneStatusItem scene:didUpdateSettings:]" in app,
        "timer": "-[NSStatusItem _updateReplicantsUnlessMenuIsTracking:]" in app,
    }
    route, = [key for key, present in routes.items() if present]
    assert ("-[NSStatusItem _redrawReplicantSnapshot:sourceView:]" in app) == (route != "commit")
    image = any(name.endswith(" drawImage:withFrame:inView:]") for name in app)
    title = any(name.endswith((" drawTitle:withFrame:inView:]",
                               " _configureAndDrawTitleWithCellFrame:controlView:]")) for name in app)
    assert not (image and title)
    return route, "image" if image else "title" if title else "other"


def checked(path, pin):
    data = path.read_bytes()
    assert len(data) == pin["bytes"] and sha256(data).hexdigest() == pin["sha256"], path
    return data


def compact_pairs(app, menu_digest, modes):
    result = app["savedMenuRestore"]["result"]
    assert app["checksPassed"] and app["cleanupPassed"] and not app["remainingOwned"]
    assert result["noFullRosterAuthentication"] and result["restored"]
    wires = dict(result["wires"])
    assert len(wires) == len(result["wires"]) == 64
    assert sha256(json.dumps(wires, sort_keys=True, separators=(",", ":")).encode()).hexdigest() == menu_digest
    reads, metrics = result["readbacks"], result["metrics"]
    assert reads["count"] == 64 * len(metrics) and reads["matchStructure"] and reads["controlMatchPrior"]
    assert reads.get("fieldsMatchTreatment", True)
    assert [m["pass"] for m in metrics] == list(range(1, len(metrics) + 1))
    pairs = []
    for start in range(0, len(metrics), len(modes)):
        block = {}
        for m in metrics[start:start + len(modes)]:
            assert m["count"] == m["matchingWires"] == m["closed"] == 64 and not any(m["callbacks"].values())
            w = m["observation"]
            assert w["durationMs"] == 500 and w["stepMs"] == 8 and w["windowElapsedMs"] >= 500
            gap = max(w["firstTickMs"], w["maxLaterGap"]["durationMs"])
            assert gap == w["maxPostPublicationGap"]["durationMs"]
            block[m["mode"]] = dict(number=m["pass"], gapMs=gap, cpuMs=w["windowCpuMs"])
        assert set(block) == modes
        normal, blank = block["control"], block["blank"]
        pairs.append(dict(passes=block, gapDeltaMs=normal["gapMs"] - blank["gapMs"],
                          cpuDeltaMs=normal["cpuMs"] - blank["cpuMs"]))
    return pairs


def comparisons(menu_digest):
    modes = {"control", "blank"}
    sessions = {}
    for name, expected in (("content-control", modes), ("four-arm", modes | {"image-only", "title-only"})):
        folder = REPORTS / f"launcher-saved-menu-button-{name}/evidence"
        pin = json.loads((folder / "verification.json").read_bytes())["consumer"]
        app = json.loads(checked(folder / "app.json", pin))
        sessions[name] = compact_pairs(app, menu_digest, expected)
        assert len(sessions[name]) == 4
    return sessions


def events(data, pid):
    root = ET.fromstring(data)
    ids = {node.get("id"): node for node in root.iter() if "id" in node.attrib}

    def resolve(node):
        return ids[node.get("ref")] if "ref" in node.attrib else node

    for row in root.iter("row"):
        fields = {child.tag: resolve(child) for child in row}
        if int(resolve(fields["process"].find("pid")).text) != pid:
            continue
        thread = fields["thread"]
        if thread.get("fmt", "").startswith("Main Thread "):
            yield int(resolve(thread.find("tid")).text), fields, resolve


def november(archive, menu_digest):
    reference = json.loads((REPORTS / "launcher-saved-menu-scene-attribution/assessment.json").read_bytes())
    pins = {Path(p["path"]).name: p for p in reference["pins"]}
    exported = json.loads(checked(archive / "export.json", pins["export.json"]))["exports"]
    app = json.loads(checked(archive / "app.json", pins["result.json"]))
    result = app["savedMenuRestore"]["result"]
    pid = app["savedMenuRestore"]["pid"]
    assert pid == result["profiler"]["targetPid"] == app["sessions"][0]["rootPid"]
    pairs = compact_pairs(app, menu_digest, {"control", "blank"})
    assert len(pairs) == 2

    def load(name):
        return events(checked(archive / f"trace-{name}.xml", exported[name]), pid)

    markers = Counter((int(row["event-time"].text), row["event-type"].text, tid)
                      for tid, row, _ in load("signposts")
                      if row["subsystem"].text == "ai.deepseek.tockteam.proof"
                      and row["signpost-name"].text == "TockSavedMenuTail")
    assert len(markers) == 16 and set(markers.values()) == {2}
    times, types, tids = zip(*sorted(markers))
    assert types == ("Begin", "End") * 8 and len(set(tids)) == 1 and len(set(times)) == 16
    windows = list(zip(times[::2], times[1::2]))
    bins = [Counter() for _ in windows]
    for tid, row, resolve in load("samples"):
        if tid != tids[0] or row["thread-state"].text != "Running":
            continue
        time = int(row["sample-time"].text)
        for counts, (start, end) in zip(bins, windows):
            if start <= time <= end:
                assert int(row["weight"].text) == 1_000_000
                counts["total"] += 1
                frames = [resolve(frame) for frame in row["tagged-backtrace"].findall("frame")]
                match = draw({(resolve(f.find("binary")).get("name"), f.get("name"))
                              for f in frames if f.find("binary") is not None})
                if match:
                    route, content = match
                    counts.update(["drawing", route, content])
                break

    passes = []
    for index, (metric, known) in enumerate(zip(result["metrics"], reference["passes"], strict=True)):
        w = metric["observation"]
        assert metric["mode"] == known["mode"] and metric["sameTurn"]
        t0, t1, _, t3 = times[4 * index:4 * index + 4]
        assert abs((t1 - t0) / 1e6 - w["firstTickMs"]) < 0.05
        assert abs((t3 - t0) / 1e6 - w["windowElapsedMs"]) < 0.05
        early, late = bins[2 * index:2 * index + 2]
        for counts, phase in ((early, "first"), (late, "late")):
            assert counts["total"] == known[phase]["runningSamples"]
            assert counts["drawing"] == known[phase]["buckets"]["buttonDrawing"]
            if metric["mode"] == "blank":
                assert counts["image"] == counts["title"] == 0
        passes.append(dict(mode=metric["mode"], firstMs=w["firstTickMs"], firstCpuMs=w["firstTickCpuMs"],
                           laterCpuMs=w["windowCpuMs"] - w["firstTickCpuMs"], early=early, late=late))
    assert len(passes) == 4
    return passes, pairs


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("Run with assertions enabled")
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--archive", type=Path, help="November archive containing the original XML and JSON")
    parser.add_argument("--check", action="store_true", help="Compare the replay with the saved report")
    args = parser.parse_args()
    current = december()
    output = {"signed": current, "pairs": comparisons(current["menuDigest"])}
    if args.archive:
        output["compact"], output["pairs"]["scene-attribution"] = november(args.archive, current["menuDigest"])
    if args.check:
        saved = json.loads(Path(__file__).with_name("result.json").read_bytes())
        if not args.archive:
            del saved["compact"], saved["pairs"]["scene-attribution"]
        assert saved == output, "Replay differs from the saved report"
        print("Verified 12 signed launches and", sum(map(len, output["pairs"].values())), "compact pairs")
    else:
        print(json.dumps(output, indent=2, sort_keys=True, allow_nan=False))
