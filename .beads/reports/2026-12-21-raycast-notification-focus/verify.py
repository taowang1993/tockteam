"""Verify the recorded launcher notification focus checks offline."""
import hashlib
import json
import re
import struct
import subprocess
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = subprocess.check_output(["git", "rev-parse", "--show-toplevel"], text=True).strip()
data = json.loads((HERE / "results.json").read_text())


def require(condition, reason):
    if not condition:
        raise SystemExit("Verification failed for " + str(reason))


def digest(contents):
    return hashlib.sha256(contents).hexdigest()


def source(rev, path, expected):
    require(re.fullmatch("[0-9a-f]{40}", rev), rev)
    blob = subprocess.check_output(["git", "show", rev + ":" + path], cwd=ROOT)
    require(digest(blob) == expected, path)


labels = ["dismiss-ready", "dismiss-closed", "primary-ready", "primary-done",
          "secondary-ready", "secondary-done", "pending-focus", "tab-away", "awaited-reply"]
targets = ["Dismiss Notification", "Back to Search", "Record Primary", "Record Primary",
           "Record Secondary", "Record Secondary", "ARTICLE", "Actions", "Actions"]
before = ["dismiss-closed", "primary-done", "secondary-done"]
pages = (HERE / "index.html").read_bytes()
require(digest(pages) == data["review"], "gallery")
listed = []
for stage in ("before", "after"):
    passed = stage == "after"
    tests = data["focused"][stage]
    require(tests["cleanup"]["idle"] and tests["cleanup"]["removed"], "focused cleanup")
    for filename, sha in tests["inputs"].items():
        source(data["after" if filename.startswith("tests/") else stage], filename, sha)
    unit = tests["unit"]
    require(unit["tests"] == 16 and unit["fail"] == (0 if passed else 4), "unit regression")
    require(unit["pass"] == (16 if passed else 12) and not unit["skipped"], "unit pass count")
    if passed:
        require(tests["controls"]["pass"] == 32 and tests["controls"]["code"] == tests["types"]["code"] == 0, "controls")
    for theme in ("dark", "light"):
        name = stage + "-" + theme
        run = data["runs"][name]
        control = run["control"]
        require(control["theme"] == theme and control["source"] == data[stage], name)
        for filename, sha in control["inputs"].items():
            if filename not in {"scripts/session-toast-browser-probe.mjs", "dist/launcher.css"}:
                source(data[stage], filename, sha)
        require(not run["workers"] and not run["errors"] and run["cleanup"]["removed"] and run["cleanup"]["idle"], name)
        require(run["receipts"] == [["dismiss", 1, 0, 0, 1], ["primary", 2, 1, 0, 2], ["secondary", 3, 1, 1, 3]], name)
        require(run["dismissals"] == ["Back to Search" if passed else "BODY"] * 3, name)
        require(run["events"] == {"toastApplied": 3 + passed, "toastAction": 2, "toastDismiss": 3 + passed}, name)
        require([shot["label"] for shot in run["shots"]] == (labels if passed else before), name)
        for shot in run["shots"]:
            label = shot["label"]
            leaf = name + "-" + label + ".png"
            require(leaf == shot["file"], leaf)
            listed.append(leaf)
            path = HERE / leaf
            require(path.is_file() and not path.is_symlink(), leaf)
            png = path.read_bytes()
            require(png[:8] == bytes.fromhex("89504e470d0a1a0a") and struct.unpack(">II", png[16:24]) == (3024, 1898), leaf)
            require(digest(png) == shot["sha256"], leaf)
            require(shot["theme"] == shot["scheme"] == theme and shot["skin"] is None and not shot["skinApplied"], leaf)
            require(shot["css"] == [1512, 949] and shot["dpr"] == 2 and shot["inside"] == [381, 237, 1131, 712], leaf)
            require(shot["route"] == "index.html" and shot["mode"] == "session-toast" and shot["visible"] and shot["fits"], leaf)
            require(shot["focus"] == (targets[labels.index(label)] if passed else "BODY") and shot["focusVisible"] == passed, leaf)
            present = label not in ("dismiss-closed", "awaited-reply")
            require([shot["role"], shot["live"]] == (["status", "polite"] if present else [None, None]), leaf)

require(len(listed) == 24 and sorted(listed) == sorted(p.name for p in HERE.glob("*.png")), "screenshot inventory")
for attr in ("href", "src"):
    require(sorted(re.findall(attr + '="([^"]+)"', pages.decode())) == sorted(listed), attr)
print("Verified 24 original screenshots, four browser sessions, 48 focused tests and the type check.")

repeat = json.loads((HERE / "repeat.json").read_text())
require(repeat["revision"] == data["after"] and not repeat["gallery"]["errors"], "review version")
require(repeat["galleryCleanup"]["removed"] and repeat["galleryCleanup"]["idle"], "review cleanup")
for theme in ("dark", "light"):
    states = [s for s in repeat["gallery"]["states"] if s["theme"] == theme]
    require(len(states) == 1 and all(states[0][k] for k in ("clean", "fits", "aspect")), "review layout")
    require(sorted(states[0]["shown"]) == sorted(n for n in listed if "-" + theme + "-" in n), theme)
    run = repeat["runs"][theme]
    require(run["cleanup"]["removed"] and run["cleanup"]["idle"] and not run["errors"] and not run["workers"], theme)
    require(run["switchedAction"] == run["switchedDismiss"] == 32, theme)
    require([s["i"] for s in run["progress"]] == [1, *range(8, 65, 8)], theme)
    for step in run["progress"]:
        n = step["i"]
        require(step["worker"] == 1 and step["left"] == n and step["attempts"] == n * 4, theme)
        require(step["counts"] == {"toastRequests": n, "toastPrimary": n - n // 2, "toastSecondary": n // 2}, theme)
    require(run["events"] == {"toastApplied": 64, "toastAction": 64, "toastDismiss": 64}, theme)
print("Verified 128 repeated browser cycles and both gallery themes.")
