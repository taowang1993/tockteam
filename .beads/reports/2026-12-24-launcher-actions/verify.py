"""Check the reviewed Action evidence in a checkout with full Git history."""
from hashlib import sha256
import json
from pathlib import Path
import struct
import subprocess


def require(condition, label):
    if not condition:
        raise ValueError(label)


def digest(data):
    return sha256(data).hexdigest()


def verify(folder, repo):
    def blob(revision, name):
        return subprocess.check_output(["git", "show", f"{revision}:{name}"], cwd=repo)

    payload = (folder / "checks.json").read_bytes()
    require(digest(payload) == "1f3f257c3863a12002c61c107cdd4683e6274d8cdd7e7c1ff8118613b277643f", "Report checksum")
    data = json.loads(payload)
    source = data["source"]
    require(not data["releaseApproved"] and not data["physicalInput"], "Scope")
    baseline = data["baseline"]
    for path, pin in baseline["prior"].items():
        require(digest(blob(source, ".beads/reports/" + path)) == pin, path)
    trash = baseline["restored"]
    require(digest(blob(trash["revision"], trash["file"])) == trash["digest"], "Trash receipt")
    warning = baseline["originalCase"]
    require(not warning["diagnosticRecovered"] and warning["directReferences"] == 4, "Linear")
    require(b"cleanupReasons" not in blob(warning["warning"], "src/user-raycast-manager.ts"), "Earlier diagnostic")
    require(b"cleanupReasons" in blob(warning["added"], "src/user-raycast-manager.ts"), "Later diagnostic")
    require(baseline["inventory"]["paused"] == 9 and baseline["inventory"]["skipped"] == 1, "Physical checks")

    owners = baseline["owners"]
    require({key for key, item in owners.items() if item == "tockteam-qwzg.8.9"} == {"A02", "A03"}, "Assigned checks")
    require(all(owners[f"H{i:02}"] == ("tockteam-qwzg.7" if i <= 11 else "tockteam-qwzg.10.4.5") for i in range(9, 18)), "Physical check owners")
    scope = data["scope"]
    require((scope["groups"], scope["total"], scope["citedTests"]) == (37, 131, 250), "Inventory")
    rows = scope["actionClauses"]
    require([row["index"] for row in rows] == [*range(41, 55), *range(82, 88)], "Action clauses")
    require(len({title for row in rows for title in row["coveredBy"]}) == 33, "Action tests")
    require([row["index"] for row in rows if not row["installed"]] == [84], "Prior gap")
    require(scope["actionDescendants"] == 43, "Action issues")
    for key, item in scope["historicalEvidence"].items():
        if item["storage"] == "Git":
            require(digest(blob(scope["archiveCommit"], item["receipt"])) == item["digest"], key)
        else:
            require(item["storage"] == "Local archive" and item["verifiedLocally"], key)

    tests = data["focused"]
    names = [name for suite in tests.values() for name in suite["files"]]
    require(len(names) == len(set(names)) == 145, "Test files")
    require(sum(suite["tests"]["pass"] for suite in tests.values()) == 1257, "Test total")
    for group, suite in tests.items():
        counts = suite["tests"]
        require(counts["tests"] == counts["pass"] and not any(counts[k] for k in ("fail", "skipped", "cancelled", "todo")), group)
    require(set(names) == set(data["testFiles"]), "Test inventory")
    for name, pin in data["testFiles"].items():
        require(digest(blob(source, name)) == pin, name)

    previous = json.loads(blob(source, ".beads/reports/2026-12-24-launcher-desktop/checks.json"))
    archive = previous["commands"]["archive"]
    require(archive == previous["installed"]["archive"] and previous["desktop"][-1]["passed"], "Desktop and installation")
    require(set(previous["commands"]["checks"]) == {f"C{i:02}" for i in range(1, 16)}, "Commands")
    require(len(previous["hosted"]["install"]["jobs"]) == 3 and data["installations"] == {"macOS": 12, "Windows": 7, "Linux": 8}, "Installations")
    require(len(data["builds"]) == 3, "Builds")
    for build in data["builds"]:
        require(build["retired"] and build["archive"] == archive and build["outputs"] == 208 and build["source"] == source, "Build identity")
        sig = build["signature"]
        require(sig["application"] and sig["input"] == sig["packaged"], "App signature and helper digest")
        require(sig["helper"] == {"arm64": 0, "x86_64": 1, "all": 1}, "Helper architecture scope")
    timing = data["chooserTiming"]
    require(timing["firstUse"]["error"] == "Mac read timed out" and timing["firstUse"]["tempRemoved"], "First attempt")
    require(timing["limitMs"] == 5000 and timing["boundedMs"] and max(timing["boundedMs"]) < 5000, "Second attempt")

    cases = data["desktop"]
    require(set(cases) == {"direct", "open-with", "extension-actions", "submenu-form"}, "Desktop runs")
    for key, record in cases.items():
        require(record["archive"] == archive and record["childCommands"] == 1 and record["checkpoints"] >= 2, key)
        require(not record["errors"] and not record["remaining"] and record["exit"] == 0, key)
        require(record["profileAndCopyRemoved"] and record["defaultHandlersUnchanged"], key)
    for key, count in [("direct", 3), ("open-with", 2)]:
        case = cases[key]
        require(case["viewerQuit"] and len(case["deliveries"]) == count, key)
        for sequence, receipt in enumerate(case["deliveries"], 1):
            require(receipt["sequence"] == sequence and receipt["bytes"] == 73, key)
            require(receipt["pathMatched"] and receipt["acknowledged"] and receipt["focused"], key)
            require(receipt["sha256"] == "d33e7fd4826334997a56fb59eed5a94308a4986692be42eec6fb91f7b00f2754", key)
    chooser = cases["open-with"]
    require(chooser["viewerUnregistered"] and chooser["lookups"] == 2 and chooser["eligibleTestViewers"] == 1, "Chooser")
    trial = data["firstLaunch"]
    admission = trial["admission"]
    require(admission["externalOnly"] and admission["pathSeparate"] and admission["distinctInodes"], "Independent preflight")
    require(admission["installed"] == admission["helper"] == sig["packaged"], "Same helper bytes")
    require(trial["clickToLookupMs"] == [145, 153], "In-app timing")
    cold = trial["desktop"]
    require(cold["deliveries"] == chooser["deliveries"] and cold["viewerUnregistered"], "First use")
    require(cold["screens"] == chooser["screens"] and len(trial["identicalFrames"]) == 13, "Chooser captures")
    require(not cold["remaining"] and not cold["errors"] and cold["exit"] == 0 and cold["profileAndCopyRemoved"], "Final cleanup")
    panel = cases["extension-actions"]
    require(panel["staleOptionDetached"] and panel["focusRestored"] and panel["checks"]["detailDestructiveShortcut"] == 1, "Action search")
    form = cases["submenu-form"]
    require(form["draftRestored"] and form["nestedMenu"] and form["lazyOpenCount"] == 1 and form["shortcutOpenCount"] == 2, "Form")

    default = data["sdk"]["default-file"]
    front = data["sdk"]["foreground-apps"]
    require(default["received"] == {"count": 1, "sameBytes": True, "samePath": True, "windowVisible": True}, "Default viewer")
    require(default["deliveries"][0]["defaultMatchedBeforeDispatch"] and len(default["deliveries"]) == 1, "Dispatch")
    require([(r["mode"], r["viewer"]) for r in front["observed"]] == [("view", "A"), ("menu-bar", "B")], "Foreground")
    require(front["viewAfterRecapture"] == front["menuOnReturn"] == "A" and front["newView"] == front["menuAfterCancellation"] == "B", "Ownership")
    require(front["abortedRejected"] and front["staleRejected"] and front["inFlightHelpersRetired"] == 2, "Cancellation")
    for result in [default, front]:
        require(result["code"]["worker"]["applications-helper"] == sig["packaged"] and result["cleanup"] and result["childrenRetired"], "Worker")

    gallery = data["gallery"]
    html = (folder / "review.html").read_bytes()
    require(digest(html) == gallery["sha256"] and gallery["centered"], "Gallery")
    require(len(gallery["images"]) == 26 and {f.name for f in folder.glob("*.png")} == set(gallery["images"]), "Screenshot set")
    for name, (key, original) in gallery["images"].items():
        contents = (folder / name).read_bytes()
        shots = [row["sha256"] for row in cases[key]["screens"] if row["name"] == original]
        require(original != "launcher.png" and shots == [digest(contents)], name)
        require(struct.unpack(">II", contents[16:24]) == (3024, 1898) and html.count(f'src="{name}"'.encode()) == 1, name)


if __name__ == "__main__":
    directory = Path(__file__).resolve().parent
    verify(directory, directory.parents[2])
    print("Verified 20 clauses, 1,257 focused tests, five Desktop runs, two SDK checks and 26 images.")
