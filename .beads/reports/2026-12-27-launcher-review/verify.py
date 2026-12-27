"""Replay the December 27 review from Git, optionally checking the private PNGs."""
import argparse
from collections import Counter
from hashlib import sha256
import json
from pathlib import Path
import subprocess

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
SOURCE = "c206941fdf481b843c26a7c75fa34365f4b3a40f"
EVIDENCE = "08fb7903596b2e337343498bb1cb5270aacdcd8a"
PRIOR = ".beads/reports/2026-12-27-launcher-coverage"
LIMITS = ".agents/references/tocklauncher.md"
CREDITS = "THIRD_PARTY_NOTICES.md"
CATALOG = "scripts/ueli/installed-evidence-catalog.json"


def require(condition, message):
    if not condition:
        raise ValueError(message)


def git(*args):
    return subprocess.check_output(
        ["git", "--no-replace-objects", "--no-lazy-fetch", *args], cwd=ROOT, timeout=60
    )


def content(path, commit=EVIDENCE):
    return git("show", f"{commit}:{path}")


def digest(data):
    return sha256(data).hexdigest()


def reports():
    rows = json.loads(content(CATALOG))["rows"]
    expected = {"macOS": 12, "Windows": 7, "Linux": 8}
    require(Counter(r["platform"] for r in rows) == expected, "Platform counts")
    require(len({r["id"] for r in rows}) == len(rows), "Repeated install record")
    result = {}
    for system in expected:
        name = f"scripts/ueli/evidence/installed-{system.lower()}.json"
        data = content(name)
        report = json.loads(data)
        entries = [item for item in rows if item["platform"] == system]
        require(report["sourceCommit"] == SOURCE and report["result"] == "passed", system)
        for row in entries:
            item = row["evidence"]
            require(row["state"] == "hosted-verified" and item["commit"] == SOURCE
                    and item["reference"] == name, row["id"])
            require(item["reportSha256"] == digest(data), f"{system} report digest")
        cleanup = report["cleanup"]
        require(cleanup["processTreesGone"] is True and cleanup["temporaryInstallRemoved"] is True,
                f"{system} cleanup")
        app = report["installed"]
        if system == "Linux":
            packages = [app["appImage"], app["deb"], app["deb"]["reinstall"]]
        else:
            packages = [app, app["reinstallSettings" if system == "macOS" else "reinstall"]]
        require(all(p["package"].get("noticesVerified") is True for p in packages), f"{system} notices")
        result[system] = dict(records=len(entries), packages=len(packages), report=digest(data))
    return result


def check_icons(data):
    """Validate the two observations separately from the unsuccessful runner exits."""
    require(data["source"] == SOURCE and data["scope"] == "separate-electron"
            and data["clipboardUsed"] is False, "Fixture scope")
    outputs = json.loads(content(f"{PRIOR}/builds.json"))["outputs"]
    expected = ("user-raycast/menu-native.node", "user-raycast/applications-helper",
                "user-raycast-alert-preload.cjs")
    require(data["components"] == {key: outputs[key] for key in expected}, "Native component mismatch")
    require(len(data["attempts"]) == 3, "Live attempts")
    for run in data["attempts"]:
        require(run["exit"] == 1 and all(run[key] is True for key in ("removed", "idle", "retired")),
                "Runner outcome or cleanup")

    state = data["inspection"]
    menu, sheet = state["menu"], state["modal"]
    require(menu["title"] == "Finder Menu Artwork" and menu["event"] == "action-0"
            and menu["delegate"] == "TockTeamExtensionMenu" and menu["started"] == menu["stopped"] == 1
            and all(menu[k] is True for k in ("visible", "attached", "during"))
            and menu["after"] is False, "Native menu lifecycle")
    require(state["jsTransitions"] is False and menu["tracking"] == [], "Unobserved JavaScript events")
    require(menu["display"] == sheet["display"] and sheet["parentFocused"] is False
            and all(sheet[k] is True for k in ("parent", "visible", "focused", "modal", "sourceMatched",
                                              "canonicalTint")), "Modal ownership or artwork")
    require(sheet["requested"] == [520, 420] and sheet["frame"] == [520, 388]
            and sheet["frame"] == [sheet["width"], sheet["height"]]
            and sheet["viewport"] == [*sheet["frame"], 2] and sheet["png"] == [1040, 776],
            "Preserve the measured size discrepancy")
    require(data["dismissed"] == dict(errors=[], closed=True, dismissed=True) and not state["errors"],
            "Confirmation dismissal")
    require(state["projection"] == dict(viewport=[1512, 949, 2], png=[3024, 1898], mode="dark",
                                        skin=None, title="Finder Artwork Confirmation"), "Review capture")
    require(len(state["samples"]) == 9 and all(p["rgba"] == [192, 255, 238, 255]
                                               for p in state["samples"]), "Review tint")
    images = data["pictures"]
    require(images["menu.png"]["tinted"] == menu["tinted"] == 582 and
            images["native-modal.png"]["tinted"] == images["modal.png"]["tinted"] == sheet["tinted"] == 5384,
            "Measured icon pixels")
    # This is the original compact JSON written before the runner's frame-size assertion.
    require(digest(json.dumps(state, separators=(",", ":")).encode()) ==
            "b061e33f3d27a510ea9a429e7d718a2c42ded14d17f40c14857fc7f9ffe60b44", "Capture record")


def check_copy(data):
    require(data["source"] == SOURCE and data["base"] == EVIDENCE and
            data["revision"] == "6482332eb887602cd484b91a1eb4be9cb05617fd" and
            data["tree"] == "8ed671ae1fdc83c9d6b759bc205f88ac8508522b", "Hosted revision")
    require(data["scope"] == "native-copy-bridge" and data["operation"] == "copy" and
            data["runner"]["testsPassed"] == 7 and data["runner"]["image"] == "macos-15-arm64",
            "Native Copy scope")
    require(set(data["testFiles"]) == {
        ".github/workflows/launcher-clipboard-refusal.yml", "scripts/launcher-clipboard-refusal.mjs",
        "tests/fixtures/launcher-clipboard-host.mm", "tests/launcher-clipboard-refusal.test.mjs",
    }, "Unexpected test paths")
    receipt = data["receipt"]
    require(receipt["revision"] == data["revision"] and receipt["retired"] is True
            and receipt["removed"] is True, "Native Copy cleanup")
    proof = receipt["evidence"]
    accepted = dict(lookup=0, result="accepted")
    require(proof["control"] == proof["recovery"] == accepted and proof["unchanged"] is True
            and proof["denied"] == dict(lookup=1100, result="refused"), "Native Copy refusal")
    require(data["run"] == 52115257158 and data["recorded"] < data["deletedAt"] and
            all(data["jobs"][name]["conclusion"] == "success" for name in ("clipboard-refusal", "cleanup")),
            "Hosted result or branch cleanup")
    files = data["productionFiles"]
    require(len(files) == 6 and "src/user-raycast-clipboard-native.mm" in files and
            "src/user-raycast-mac-clipboard.ts" in files, "Missing Copy sources")
    for revision in (SOURCE, EVIDENCE):
        actual = {}
        for entry in git("ls-tree", "-r", revision, "--", *files).decode().splitlines():
            meta, path = entry.split("\t", 1)
            actual[path] = meta.split()[-1]
        require(actual == files, "Copy source mismatch")


def coverage():
    owners = json.loads(content(f"{PRIOR}/ownership.json"))["paths"]
    clauses = json.loads(content(f"{PRIOR}/coverage.json"))["clauses"]
    tree = {}
    for record in git("ls-tree", "-rz", SOURCE).split(b"\0"):
        if record:
            meta, name = record.split(b"\t", 1)
            tree[name.decode()] = meta.split()[-1].decode()
    changes = {name: tree[name] for name, item in owners.items() if tree[name] != item["blob"]}
    citations = sum(len(item["lines"]) for item in owners.values())
    require(not any(owners[k]["lines"] for k in changes), "Changed citations need review")
    limits, credits = digest(content(LIMITS)), digest(content(CREDITS))
    # Only the two exact documents reviewed by the owner on December 27.
    require(limits == "f78516459f2b3c7d9a3ff0f884a9f2a688cabbb100ebda09496a28a2f9ef4629"
            and credits == "f41e0f687f470eec2a3537ba1883a9f0f19429b3eae3db512d2cae494c0ab1ea",
            "Outside the recorded documentation decision")
    require(content(LIMITS) == content(LIMITS, SOURCE) and content(CREDITS) == content(CREDITS, SOURCE),
            "Review and installed source documents differ")
    icons = (HERE / "icons.json").read_bytes()
    check_icons(json.loads(icons))
    copy = (HERE / "copy.json").read_bytes()
    check_copy(json.loads(copy))
    return dict(limitsSha256=limits, creditsSha256=credits, documentationAccepted=True,
                releaseApproved=False, nativeGaps=[], copyEvidenceSha256=digest(copy),
                separateIconEvidenceSha256=digest(icons),
                source=SOURCE, evidence=EVIDENCE, clauses=len(clauses),
                groups=len({entry["group"] for entry in clauses.values()}),
                files=len(owners), citations=citations, changes=changes, installs=reports())


def check_mac(checks):
    # Verify internal agreement and prior public anchors. The private PNGs stay on the test Mac.
    baseline = json.loads(content(f"{PRIOR}/builds.json"))["stages"]
    prior = json.loads(content(f"{PRIOR}/followup.json"))
    layouts = checks["layouts"]
    for key, label in (("mac", "outputs"), ("root", "alternateLayout")):
        item, old = layouts[key], baseline[label]
        require(item["previous"] == old["fullAndQuickSha256"], "Different baseline stage")
        require(sum(v["paths"] for v in item["artifacts"].values()) == old["entries"], "Path count")
        require(item["artifacts"]["dist"]["file"] == 208, "Build output count")
        require(len(item["cleanups"]) == 2 and item["manifest"] != item["previous"], "Separate stages")
        for pair in item["cleanups"]:
            require(pair["full"] == item["manifest"] == pair["refresh"], "Stage mismatch")
            require(pair["idle"] is True and pair["removed"] is True, "Stage cleanup")
        for rev in (old["source"], SOURCE):
            notice = content(CREDITS, rev)
            require(item["notices"][rev[:8]] == ["0o644", "file", len(notice), digest(notice)],
                    "Staged notice differs from Git")
        require(item["relocation"] == dict(shims=251, references=1506, syntax=True, rootAbsent=True,
                                           yaml="4.3.2", dsh="0.1.2-rc.1", metadataAbsent=True),
                "Relocation mismatch")
    require(len(set(checks["differences"])) == 12, "Layout comparison")
    desktop, matrix = checks["desktop"], checks["commands"]
    require(desktop["source"] == matrix["source"] == SOURCE, "Desktop source")
    require(desktop["removed"] is True and desktop["idle"] is True and desktop["leftover"] == 0,
            "Desktop cleanup")
    require((desktop["shutdowns"], desktop["checkpoints"], desktop["connections"],
             desktop["focus"], desktop["finderAttempts"]) == (3, 50, 8, 0, 0), "Desktop checks")
    require(matrix["archive"] == prior["macPackage"]["asarSha256"] and matrix["matched"] == 150,
            "Signed package identity")
    require(matrix["outputs"] == layouts["mac"]["outputs"], "Signed build outputs")
    require(matrix["refusals"] == 12 and matrix["liveTranslation"] is False, "Observed command limits")
    ledger = json.loads(content(f"{PRIOR}/observations.json"))["checks"]
    commands = sorted(k for k in ledger if k.startswith("C"))
    require(matrix["confirmed"] == commands and len(commands) == 15, "Command identities")
    groups = {"bundled": 2, "views": 1, "guards": 1, "color": 1}
    require(Counter(s["scene"] for s in matrix["sessions"]) == groups, "Missing session")
    require(set(matrix["reports"]) == groups.keys(), "Installation groups")
    for name, row in matrix["reports"].items():
        require(row["sessions"] == groups[name] and row["leftover"] == 0
                and all(row[k] is True for k in ("idle", "removed", "success")), "Install cleanup")
    for session in matrix["sessions"]:
        require(session["mockKeychain"] is True and session["remaining"] == 0, "Session isolation")
        require(session["shutdownConsole"] == ["Failed to load resource: net::ERR_INCOMPLETE_CHUNKED_ENCODING"],
                "Shutdown messages changed")
    earlier = json.loads(content(".beads/reports/2026-12-24-launcher-desktop/checks.json"))["commands"]
    expected = {s["file"]: (s["textSha256"], s["scene"]) for s in earlier["screens"]
                if s["scene"] in ("bundled", "views") and s["file"] != "translate-sample.png"}
    current = matrix["captures"]
    require(len(expected) == len(current) == 15 and expected ==
            {s["file"]: (s["textSha256"], s["scene"]) for s in current}, "Screenshot text or scene")


def compare_centered(native, size, larger, review_size):
    width, height = size
    wide, tall = review_size
    require(0 < width <= wide and 0 < height <= tall and
            (wide - width) % 2 == (tall - height) % 2 == 0, "Unaligned capture sizes")
    require(len(native) == width * height * 4 and len(larger) == wide * tall * 4, "RGBA byte count")
    left, top = (wide - width) // 2, (tall - height) // 2
    stride = width * 4
    for row in range(height):
        start = 4 * ((row + top) * wide + left)
        require(native[row * stride:(row + 1) * stride] == larger[start:start + stride],
                f"Native and review pixels differ on row {row}")
    return width * height


def check_captures(directory):
    # coverage() has already verified the digest of icons.json. Check the original bytes
    # before decoding and compare the two views without resampling or color conversion.
    data = json.loads((HERE / "icons.json").read_bytes())
    images = {}
    for name in ("menu.png", "native-modal.png", "modal.png"):
        png = (directory / name).read_bytes()
        require(digest(png) == data["pictures"][name]["sha256"], f"Capture digest for {name}")
        if name != "menu.png":
            images[name] = subprocess.check_output(
                ["magick", "png:-", "-depth", "8", "rgba:-"], input=png, timeout=15
            )
    state = data["inspection"]
    return compare_centered(images["native-modal.png"], state["modal"]["png"],
                            images["modal.png"], state["projection"]["png"])


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--captures", type=Path, help="Private capture directory, requires ImageMagick 7")
    args = parser.parse_args()
    saved = json.loads((HERE / "coverage.json").read_bytes())
    require(coverage() == saved, "The recorded review differs from the pinned evidence")
    check_mac(json.loads((HERE / "checks.json").read_bytes()))
    print("Verified the saved Mac build, Desktop and 15 command records.")
    print("Verified 798 files, 510 citations, 27 installation records and seven package checks.")
    print("Verified both icon records. The three live runner exits remain unsuccessful.")
    print("Verified the hosted native Copy refusal, unchanged control text, recovery and cleanup record.")
    if args.captures:
        count = check_captures(args.captures)
        print(f"Verified three PNG digests and matched all {count:,} native confirmation pixels.")
    print("The recorded decision covers the feature limits and credits only.")


if __name__ == "__main__":
    main()
