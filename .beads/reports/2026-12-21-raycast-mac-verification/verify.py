"""Check the saved Mac runs against pinned Git blobs, without launching an app."""
import argparse
from collections import Counter
import hashlib
import io
import json
from pathlib import Path
import re
import runpy
import subprocess
import tarfile

HERE = Path(__file__).resolve().parent
ROOT = Path(subprocess.check_output(["git", "rev-parse", "--show-toplevel"], text=True).strip())
REPORTS = ROOT / ".beads/reports"
PREVIOUS = REPORTS / "2026-12-18-raycast-overnight"


def require(value, label):
    if not value:
        raise SystemExit("Verification failed for " + str(label))


def sha(data):
    return hashlib.sha256(data).hexdigest()


def pinned(path, digest):
    data = path.read_bytes()
    require(sha(data) == digest, path.name)
    return data


def git(*args):
    return subprocess.check_output(["git", "--no-lazy-fetch", "--no-replace-objects", *args],
                                   cwd=ROOT, text=True, timeout=90).splitlines()


def cleanup(items):
    require(all(x["removed"] and x["idle"] for x in items), "retirement")


pinned(PREVIOUS / "verify.py", "88a20abadacbaf5e6e0eb411f99f41266cd3ba77b6e3eed37a51d3d56fe1a7c6")
git_files = runpy.run_path(str(PREVIOUS / "verify.py"))["git_files"]
data = json.loads(pinned(HERE / "results.json", "187598df1ce32d9391446fe3fcbb2e7c9e05a058e3718fdf94283f902f6f3d4b"))
suite = data["source"]
rev = suite["revision"]
require(rev == "c94d30f927eaffe1bf1dd2737ada0bcc3d9ee7b0", "source")
tests = {n for n in git("ls-tree", "-r", "--name-only", rev, "--", "tests")
         if re.search(r"\.test\.[^/]+$", n)}
require(len(tests) == 1109 and set(suite["held"]) < tests, "test inventory")
earlier = suite["earlierRun"]
require(set(earlier["files"]) == {"tests/user-raycast-menu-build.test.ts", "tests/trusted-raycast-native-effects.test.ts"},
        "prior run note")
require(earlier["files"]["tests/trusted-raycast-native-effects.test.ts"]["configuredSpeechOmitted"], "speech case")
require(set(earlier["files"]) < set(suite["held"]) and earlier["source"] != rev, "excluded inputs")
cleanup([earlier["cleanup"]])
ran = sorted(tests.difference(suite["held"]))
test_files = {name: sha(blob) for name, blob in git_files(ROOT, rev, ran)}
require(len(ran) == suite["files"] == 1106, "executed files")
require(sha(json.dumps(test_files, sort_keys=True, separators=(",", ":")).encode()) == suite["inputs"], "test hashes")
groups = suite["groups"]
totals = {name: (sum(x["passed"] for x in runs.values()), sum(x["skipped"] for x in runs.values()))
          for name, runs in groups.items()}
require(totals == {"regular": (7217, 47), "other": (821, 3), "checkout": (51, 0),
                   "conditional": (46, 0)}, "suite totals")
require(sum(x["count"] for k in ["regular", "other"] for x in groups[k].values())
        + len(groups["checkout"]) == len(ran), "file totals")
linux = suite["linux"]
require(all(test_files[f] == h for f, h in linux["tests"].items()), "Linux test hashes")
require(len(set(linux["titles"])) == 8 and
        not any(linux["machine"][k] for k in ["storage", "network", "sharedFolders"]), "Linux guest")
require(sum(p for p, _ in totals.values()) + 8 == suite["passed"] == 8143, "passes")
require(len(suite["stillSkipped"]) == 3 and suite["earlierTracer"]["revision"] != rev, "scope")
require(Counter(x[0] for x in suite["replays"].values()) ==
        Counter(owned=27, inventory=2, linux=8, idle=1, artwork=5, appinfo=1, bundled=2), "conditional tests")
index = json.loads(pinned(PREVIOUS / "compatibility.json", suite["named"]["index"]))
reconciled = json.loads(pinned(REPORTS / "2026-12-21-raycast-reconciliation/results.json",
                              suite["named"]["reconciled"]))
require(len(index["tests"]) == len(set(map(tuple, suite["named"]["tests"]))) == 250, "named results")
require(len({x["file"] for x in index["tests"]}) == 135, "named files")
require(len(index["files"]) == suite["named"]["references"], "reference files")
require(not git("diff", "--name-only", reconciled["revision"], rev, "--", *index["files"]), "reference changes")
cleanup(suite["cleanup"].values())

stage = data["staging"]
require(stage["revision"] == rev and len(stage["builds"]) == 2, "stages")
require(len({r["start"] for r in stage["builds"]}) == 2, "separate builds")
require(sum(x["paths"] for x in stage["current"].values()) == 260296, "stage size")
require(stage["current"]["dist"]["file"] == suite["outputs"] == 208, "build outputs")
require(stage["changed"] == {".stage/dsh-runtime": ["THIRD_PARTY_NOTICES.md"],
                             ".stage/node-runtime": [], "dist": ["launcher.js", "launcher.js.map"]}, "stage delta")
require(len(stage["linkedOutputs"]) == 21, "dependency layouts")
require(stage["relocated"]["shims"] == 251 and stage["relocated"]["references"] == 1506, "commands")
cleanup([x["cleanup"] for x in stage["builds"]] + [stage["registryCleanup"]])

notices = data["notices"]
require(len(notices["files"]) == notices["receipt"]["verified"] == 54, "packaged file total")
require(notices["tests"]["passed"] == 21 and notices["preFix"]["exit"] == 1, "notice tests")
require(all(test_files[k] == h for k, h in notices["mapping"].items()), "notice test inputs")
blobs = ["LICENSE", "THIRD_PARTY_NOTICES.md"]
for name in notices["archives"]:
    blobs.append(f"plugins/trusted-raycast/vendor/{name}.tar")
sizes = []
for name, blob in git_files(ROOT, rev, blobs):
    if name in ("LICENSE", "THIRD_PARTY_NOTICES.md"):
        require(notices["files"][name] == sha(blob), name)
        if name == "THIRD_PARTY_NOTICES.md":
            text = blob.decode()
        continue
    item = notices["archives"][Path(name).stem]
    require(sha(blob) == item["archive"] and item["archive"] in text and
            item["archive"] in notices["files"].values(), name)
    with tarfile.open(fileobj=io.BytesIO(blob), mode="r:*") as archive:
        members = {m.name.split("/", 1)[-1]: m for m in archive if m.isfile()}
        sizes.append(len(item["members"]))
        for filename, h in item["members"].items():
            require(sha(archive.extractfile(members[filename]).read()) == h, filename)
require(sorted(sizes) == [2, 3, 6], "embedded notices")
cleanup([notices["cleanup"]])
gate = data["catalog"]
require(not git("diff", "--name-only", rev, gate["head"], "--", ".", ":(exclude).beads/reports"), "catalog pin")
require(gate["catalog"]["verified"] == 27 and gate["prior"] != rev and
        gate["status"]["catalog"] == gate["status"]["release"] == 1, "stale installed results")
require(gate["workflow"]["passed"] == 48 and not any(gate["publication"].values()), "release boundary")
cleanup([gate["cleanup"]])

measure = data["memory"]
browser = measure["chromium"]
samples = browser["samples"][2:-1]
require([s["i"] for s in samples] == list(range(8, 129, 8)), "browser sample intervals")
require(all([s[k] for k in ("documents", "attached", "nodes", "jsEventListeners")] ==
            [4, 165, 640, 195] for s in samples), "browser samples")
require(not browser["workers"] and not browser["errors"], "browser errors")
jsdom = measure["jsdom"]
require(jsdom["standalone"][-1]["retained"] == {"parse": 0, "bytag": 0, "selector": 500}, "DOM control")
cleanup([browser["cleanup"], jsdom["cleanup"]] + [jsdom[n]["cleanup"] for n in ("plain", "onlyParser", "bothSelectors")])
print("Verified 8,143 source passes, 250 named results, both stages and the three bundled archives.")
print("The release gate correctly flags older installation records.")

sessions = data["sessions"]
require([item["targetSeconds"] for item in sessions] == [15750, 9600], "session intervals")
require(sessions[1]["revision"] == rev and sessions[0]["revision"] != rev, "session revisions")
for item in sessions:
    observed = item["result"]
    require(observed["done"] and observed["elapsed"] >= item["targetSeconds"] * 1000, "observation time")
    count = observed["cycles"]
    require(observed["realWorkers"] == 1 and count == observed["focusRestored"] == observed["dismissed"], "focus")
    require(observed["primary"] + observed["secondary"] == observed["duplicate"], "repeated controls")
    require(observed["tab"] == 2 * count and observed["stale"] == 3 * count, "tab and stale controls")
    require(observed["retained"] == sum(i % 5 in (1, 2, 4) for i in range(count)), "holds")
    paths = [k for k in item["inputs"] if k != "tests/active-session.mjs"]
    for name, blob in git_files(ROOT, item["revision"], paths):
        require(sha(blob) == item["inputs"][name], "session source")
    cleanup([item["cleanup"]])
    print(item["revision"][:8], count, "cycles with one worker and verified cleanup.")


probe = "scripts/session-toast-browser-probe.mjs"
dark = measure["extended"]
light = measure["alternate"]
require({k for k, v in dark["inputs"].items() if light["inputs"].get(k) != v} == {probe}, "paired inputs")
require(light["inputs"][probe] == "98a811d9b0cd30feae848d0f6b32a487fdc651b008247cde93694e666ca4043c",
        "alternate key driver")
require(light["keyOrder"] == {"primary": ["Space", "Enter"], "secondary": ["Enter", "Space"],
                              "dismiss": "reverse"}, "activation order")
require(light["geometry"] == [1512, 949, 2, "light", None, None], "light theme geometry")
for extended, theme, limit in [(dark, "dark", 1040), (light, "light", 352)]:
    require(extended["theme"] == theme and extended["diagnostics"] == browser["diagnostics"], "browser setup")
    require(extended["errors"] == [] and extended["workers"] == 0, "browser shutdown")
    require(extended["events"] == {"toastApplied": limit, "toastAction": limit, "toastDismiss": limit}, "callback counts")
    final = extended["summary"]
    require(final["i"] == final["left"] == limit and final["attempts"] == limit * 4 and final["worker"] == 1,
            "keyboard attempts")
    require(final["counts"] == {"toastPrimary": limit // 2, "toastSecondary": limit // 2, "toastRequests": limit},
            "action balance")
    require(sorted((c["primary"], c["tabOnAction"], c["tabOnDismiss"], c["destination"], c["cycles"])
                   for c in extended["combinations"]) ==
            sorted((p, a, not a, "Back to Search" if a else "Actions", limit // 4)
                   for p in (True, False) for a in (True, False)), "keyboard destinations")
    long_samples = extended["samples"]
    require([x["i"] for x in long_samples] == [0, 1, *range(8, limit + 1, 8), "disposed"], "sample coverage")
    require(all([x[k] for k in ("documents", "attached", "nodes", "jsEventListeners")] ==
                [4, 165, 640, 195] for x in long_samples[2:-1]), "sample stability")
    require(long_samples[-1]["attached"] < long_samples[-2]["attached"], "renderer removal")
    paths = [k for k in extended["inputs"] if k not in ("scripts/session-toast-browser-probe.mjs", "dist/launcher.css")]
    for name, blob in git_files(ROOT, rev, paths):
        require(sha(blob) == extended["inputs"][name], name)
    require(extended["inputs"]["scripts/fixtures/raycast-keyboard-session/session.js"] == extended["command"], "command")
    cleanup([extended["cleanup"]])
    print("Chromium verified", limit, "cycles and", final["attempts"], "activation attempts in", theme, "mode.")


# Check the original list and the subsequent receipts without counting simulated input as a human result.
scope = data["acceptance"]
history = scope["reports"]


def receipt(name):
    return json.loads(pinned(REPORTS / ("2026-12-21-raycast-" + name), history[name]))


baseline = receipt("acceptance-review/review.json")
automated = receipt("automatic-checks/results.json")["tracker"]
require(automated["baselineSha256"] == history["acceptance-review/review.json"], "baseline")
pending = {row["id"] for row in baseline["checks"]}
require(len(pending) == 72 and len(automated["passed"]) == 5, "original checks")
pending.difference_update(automated["passed"])
require(pending == set(automated["remaining"]), "automatic checks")
prior = "automatic-checks/results.json"
closed = set(automated["originalClosed"])
for report, image_count in [("launcher-search", 5), ("menu-keyboard", 16)]:
    key = report + "/proof.json"
    record = receipt(key)
    proofs = record["checks"]
    require(proofs["previousRecordSha256"] == history[prior], key)
    require(set(proofs["passed"]) <= pending, "duplicate check")
    pending.difference_update(proofs["passed"])
    require(pending == set(proofs["remaining"]), "remaining checks")
    closed.add(proofs["issue"])
    cleanup_status = record["cleanup"]
    require(cleanup_status["afterRunSignature"] and cleanup_status["links"]["handlersUnchanged"], "signed copy")
    require(all(cleanup_status["removal"][k] for k in ("rootRemoved", "appRemoved", "verifiedIdle")), "app removal")
    folder = REPORTS / ("2026-12-21-raycast-" + report)
    names = set()
    for image in record["images"]:
        path = folder / image.get("file", "images/" + image["name"])
        names.add(path.name)
        require(path.parent == folder / "images" and path.resolve() == path, "image path")
        blob = pinned(path, image["sha256"])
        require([int.from_bytes(blob[p:p+4], "big") for p in (16, 20)] == image["pixels"], image["name"])
    require(len(names) == image_count, "unique files in " + key)
    prior = key
statuses = scope["status"]
require(set(statuses) == {row["id"] for row in baseline["originalItems"]}, "tracked scope")
require({k for k, v in statuses.items() if v == "closed"} == closed, "completed issues")
require(Counter(statuses.values()) == Counter(in_progress=8, blocked=1, closed=4), "issue counts")
require(proofs["skipped"] == ["H08"] and proofs["paused"] == [f"H{i:02d}" for i in range(9, 18)], "paused")
require({x for x in pending if x.startswith("H")} == set(proofs["paused"] + proofs["skipped"]), "operator checks")
require(Counter(x[0] for x in pending) == Counter(H=10, X=2, R=6, C=15, I=27), "release scope")
print("Verified the earlier check records, 21 search and menu images and the original issue count.")


def inspect_logs(folder, through):
    """Validate the original, private run records without executing a recorded command."""
    receipts, observed_logs = [], set()
    total = 0
    for path in sorted(folder.glob("*/start.json")):
        run = path.parent
        require(run.resolve() == run and path.resolve() == path, "evidence directory")
        start = json.loads(path.read_bytes())
        if start["at"] > through:
            continue
        target = Path(start["path"])
        require(re.fullmatch(r"/private/tmp/tt-menu21-[a-z0-9_]+\.noindex", str(target)), "test root")
        require(not target.exists() and not target.is_symlink(), "temporary root still present")
        retired = run / "cleanup.json"
        status = json.loads(retired.read_bytes())
        require(status["idle"] and status["removed"] and start["at"] <= status["at"] <= through, "retirement")
        commands = []
        for command in sorted(run.glob("*.start.json")):
            prefix = command.name.removesuffix(".start.json")
            begin = json.loads(command.read_bytes())
            result = run / (prefix + ".end.json")
            end = json.loads(result.read_bytes())
            require(begin["pid"] == end["pid"] and end["retired"], "process exit")
            log = sha((run / (prefix + ".log")).read_bytes())
            require(log == end["log"], "command log")
            observed_logs.add(log)
            commands.append((sha(command.read_bytes()), sha(result.read_bytes()), log))
        require(len(commands) == len(list(run.glob("*.end.json"))), "unmatched process")
        receipts.append((sha(path.read_bytes()), sha(retired.read_bytes()), commands))
        total += len(commands)
    digest = sha(json.dumps(receipts, separators=(",", ":")).encode())
    return {"directories": len(receipts), "commands": total, "sha256": digest}, observed_logs


completion = data["cleanup"]
require((completion["directories"], completion["commands"]) == (117, 886), "checked run count")
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--logs", type=Path, help="Original private verification directory on the test Mac")
args = parser.parse_args()
if args.logs is not None:
    audit, seen = inspect_logs(args.logs.resolve(strict=True), data["checked"])
    require(audit == completion, "original evidence digest")
    require(all(r["log"] in seen for batch in groups.values() for r in batch.values()), "source logs")
    require(all(r["log"] in seen for r in [browser, dark, light, *sessions]), "notification logs")
    require(all(r[k] in seen for r in stage["builds"] for k in ("stage", "refresh", "selection")), "build logs")
    print("Verified", audit["commands"], "command logs and", audit["directories"], "retired directories.")
