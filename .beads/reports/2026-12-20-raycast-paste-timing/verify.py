"""Recount the Paste regression against local Git history. No app or network access."""
import argparse
from collections import Counter
import json
from pathlib import Path
import re
import runpy


HERE = Path(__file__).resolve().parent
BASE = HERE.parent / "2026-12-18-raycast-overnight"
REVIEW = HERE.parent / "2026-12-19-raycast-reconciliation"
COMMON = runpy.run_path(str(REVIEW / "verify.py"))
check, pinned, sha = (COMMON[key] for key in ("check", "pinned", "sha"))
OLD = COMMON["REV"]


def digest(value):
    return sha(json.dumps(value, separators=(",", ":"), sort_keys=True).encode())


def inspect(data):
    first = set(data["initial"])
    runs = data["runs"]
    later = set(runs) - first
    check(len(first) == 28 and len(later) == 8, "Run inventory")
    check(all(re.fullmatch("[0-9a-f]{64}", r["tap"]) for r in runs.values()), "Log pins")
    check(sum(runs[k]["pass"] for k in first) == 7221, "First-pass count")
    replaced = data["replacements"]
    check(len(replaced) == 47, "Conditional title count")
    expected = Counter(a for a, b in replaced.values())
    actual = Counter(b for a, b in replaced.values())
    check(expected == Counter({k: runs[k]["skip"] for k in first}), "Unmatched conditions")
    check(actual.keys() == later and not any(runs[k]["skip"] for k in later), "Partial rerun")
    for k in later:
        check(runs[k]["pass"] == actual[k] + (8 if k == "appinfo" else 0), k)
    check(sum(v["pass"] for v in runs.values()) == 7276, "Total")
    check([data["steps"][s]["exit"] for s in ["baseline", "red", "green", "boundary"]]
          == [0, 1, 0, 0], "Test-first sequence")
    check(all(data["linux"][k] == 0 for k in ("storage", "sharedFolders", "network")),
          "Guest configuration")
    check(data["release"]["records"]["verified"] == 27 and data["release"]["changed"] > 0,
          "Release record")


def source(data):
    helper = BASE / "verify.py"
    pinned(helper, "88a20abadacbaf5e6e0eb411f99f41266cd3ba77b6e3eed37a51d3d56fe1a7c6")
    git = runpy.run_path(str(helper))["git_files"]
    checks = json.loads(pinned(BASE / "checks.json",
                               "fe31dace52e9b465324716b550e7a7ab5f3064314887855f6cbb6eef9a9257f3"))
    files = {**checks["testFiles"], **data["fileChanges"]}
    check(len(files) == 951 and digest(files) == data["fileSet"], "File inventory")
    check(all(files[k] == v for k, v in data["linuxFiles"].items()), "Linux inputs")
    rev = data["revision"]
    check(rev == "6cf24d1829e6656a9111f35741fdc9680350d584", "Revision")
    for path, blob in git(HERE.parents[2], rev, files):
        check(files[path] == sha(blob), path)
    policy = "src/user-raycast-paste.ts"
    test = "tests/user-raycast-paste-policy.test.ts"
    for name, revision in [("baseline", OLD), ("boundary", rev)]:
        expected = data["steps"][name]["inputs"]
        for path, blob in git(HERE.parents[2], revision, [policy, test]):
            check(sha(blob) == expected[path], path)
    phases = data["steps"]
    check(phases["red"]["inputs"][policy] == phases["baseline"]["inputs"][policy]
          and phases["red"]["inputs"][test] == phases["green"]["inputs"][test]
          and phases["green"]["inputs"][policy] == phases["boundary"]["inputs"][policy],
          "Input changes out of order")


def logs(data, root):
    run = root / "fixed-regression-y6r14m7m"
    linux = root / "fixed-linux-47tr7o75"
    before = root / "individual-mujklryh"
    trace = root / "fixed-tracer-1h77vkx5"
    gates = root / "fixed-gates-ogmkf9xz"
    phases = dict(baseline="focus-before-29brbvoc", red="focus-delayed-lx5abu5l",
                  green="focus-green-kcighxbh", boundary="focus-boundary-bacjb580")
    for step, path in phases.items():
        text = pinned(root / path / "policy.log", data["steps"][step]["log"]).decode()
        if step == "red":
            check("Missing expected rejection" in text and "a delayed poll" in text, step)
        else:
            target = {"baseline": 28, "green": 29, "boundary": 31}[step]
            check(f"# pass {target}\n" in text and "# fail 0\n" in text, step)
    check("# pass 133\n" in pinned(root / "paste-suite-_87kuiq2" / "cases.log",
                                     data["suite"]["log"]).decode(), "Focused run")
    for key, folder in [("hashes", run), ("original", before)]:
        outputs = json.loads((folder / "outputs.json").read_bytes())
        check(len(outputs) == 208 and digest(outputs) == data["build"][key], "Build outputs")
    check("# pass 48\n" in pinned(gates / "tests.log", data["release"]["tests"]).decode(), "Release")
    details = json.loads(pinned(gates / "details.json", data["release"]["details"]))
    check(len(details["freshness"]["failures"]) == 1, "Freshness")
    spec = json.loads((run / "spec.json").read_bytes())
    files = {k: label for label, paths in spec["groups"].items() for k in paths}
    check(files.keys() == spec["files"].keys() and digest(spec["files"]) == data["fileSet"],
          "Executed files")
    passes = {}
    for label, row in data["runs"].items():
        path = run / (label + ".log")
        if label == "linux":
            path = linux / "serial-1.log"
        if label == "translation":
            path = trace / "translation.log"
        tap = pinned(path, row["tap"]).decode().replace("\r\n", "\n")
        if label == "linux":
            check("reboot: Power down" in tap and "RESULT_CODE=0" in tap, label)
        for key, count in [("pass", row["pass"]), ("skipped", row["skip"]), ("fail", 0),
                           ("cancelled", 0), ("todo", 0)]:
            check(re.findall(rf"^# {key} (\d+)$", tap, re.M) == [str(count)], label)
        skipped = re.findall(r"^ok \d+ - (.*?) # SKIP.*$", tap, re.M)
        check(sorted(skipped) == sorted(t for t, v in data["replacements"].items() if v[0] == label),
              f"Conditional titles in {label}")
        passes[label] = Counter(re.findall(r"^ok \d+ - (.*)$", tap, re.M))
    for title, (_, label) in data["replacements"].items():
        check(passes[label][title] == 1, title)
    index = json.loads(pinned(BASE / "compatibility.json",
                              "2eff3faf9fe1314b684eb69f16c49e5df3c314569b6ac528252e8b02ce706bee"))
    for t in index["tests"]:
        name, title = t["file"], t["title"]
        label = files[name]
        if title in data["replacements"]:
            a, b = data["replacements"][title]
            check(a == label and name in data["runs"][b]["args"], title)
            label = b
        check(passes[label][title] == 1, title)


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--logs", type=Path, help="Also check the retained local test output")
    args = cli.parse_args()
    proof = json.loads(pinned(HERE / "results.json",
                              "4567adab2c749856b78c0ca17af203d012208adb275fe2afc70700bb8eee42da"))
    inspect(proof)
    source(proof)
    print("Verified 951 source files and the tally of 7,276 passing cases.")
    if args.logs:
        logs(proof, args.logs)
        print("Matched original logs, all 47 conditional titles and all 250 catalog titles.")
