"""Verify saved evidence and exercise the recorded Translate build offline with Node 24."""
import hashlib
import io
import json
import os
from pathlib import Path, PurePosixPath
import shutil
import subprocess
import sys
import tarfile
import tempfile

if not __debug__:
    sys.exit("Run Python without optimization so the checks execute.")

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
SOURCE = "eb3ea16fc4a3649e12b2eb5e50dfb53d5ae8a1fc"
NETWORK = "src/trusted-raycast-translate-network.ts"
VENDOR = "plugins/trusted-raycast/vendor/google-translate.tar"
PIN = "5445d02e4a45c2e9d196445e7d3adadb6db499b9ea2182a64c1022d495e71c54"


def sha(data):
    return hashlib.sha256(data).hexdigest()


def git(*args, payload=None):
    return subprocess.check_output(
        ["git", "--no-replace-objects", "--no-lazy-fetch", *args], cwd=ROOT, input=payload, timeout=40
    )


def blob(path, rev=SOURCE):
    return git("show", f"{rev}:{path}")


def offline():
    archive, adapter = blob(VENDOR), blob(NETWORK)
    assert sha(archive) == PIN
    assert sha(adapter) == "7bc933a872ce4eb819c2a23988e6c3865663ec1f132a93d5e2c43f97169d8a55"
    entries = {}
    prefix = "tockteam-raycast-artifact/"
    with tarfile.open(fileobj=io.BytesIO(archive), mode="r:") as f:
        for entry in f:
            assert entry.isfile() or entry.isdir()
            if entry.isdir():
                continue
            name = entry.name.removeprefix(prefix)
            rel = PurePosixPath(name)
            assert entry.name == prefix + name and name not in entries
            assert not rel.is_absolute() and ".." not in rel.parts and "\\" not in name
            entries[name] = f.extractfile(entry).read()
    manifest = entries.pop("SHA256SUMS").decode().splitlines()
    assert len(entries) == len(manifest) == 696
    assert sorted(manifest) == sorted(f"{sha(v)}  {k}" for k, v in entries.items())

    node = shutil.which("node")
    assert node, "Put Node 24 on PATH."
    with tempfile.TemporaryDirectory(prefix="tock-translate-", suffix=".noindex") as temp:
        folder = Path(temp).resolve()
        for name, data in entries.items():
            if name.startswith("runtime/node_modules/"):
                target = folder / name.removeprefix("runtime/")
                target.parent.mkdir(parents=True, exist_ok=True)
                with target.open("xb") as out:
                    out.write(data)
        assert json.loads((folder / "node_modules/undici/package.json").read_bytes())["version"] == "5.29.0"
        (folder / "network.ts").write_bytes(adapter)
        shutil.copyfile(HERE / "offline.mjs", folder / "offline.mjs")
        env = {k: os.environ[k] for k in ("PATH", "SystemRoot", "HOME") if k in os.environ}
        env.update(TMP=temp, TEMP=temp, TMPDIR=temp)
        subprocess.run([node, "offline.mjs"], check=True, cwd=temp, timeout=30, env=env)
    assert not os.path.lexists(temp)

RECORDS = "c75b59c9841f56366f2a3b8e426539a7d9b7eca2"
DATA_SHA256 = "d7a537fa9dc1393b5346afc973d276b52589e67d795cee6c77173b027d415adb"

TESTED = "c4023db5039917174ed3da22e67e7ec4f1af5cb0"
EARLIER = "0dc6195ff4402c2752e1ed831d82c0f021b15d7c"
CATALOG = "scripts/ueli/installed-evidence-catalog.json"
OBSERVATIONS = ".beads/reports/2026-12-18-raycast-overnight"
REVIEW = ".beads/reports/2026-12-23-launcher-acceptance/review.json"
PROBE = ".beads/reports/2026-12-23-launcher-review/menu-probe.ts.txt"


def changes(revision, hashes):
    assert set(git("diff", "--name-only", revision + "^", revision).decode().splitlines()) == set(hashes)
    for path, value in hashes.items():
        assert sha(blob(path, revision)) == value, path


def verify_index(saved):
    index = json.loads(blob(f"{OBSERVATIONS}/compatibility.json", TESTED))
    ledger = json.loads(blob(f"{OBSERVATIONS}/ledger.json", TESTED))
    assert len(ledger["rows"]) == saved["clauses"] == 131
    assert len({row["group"] for row in ledger["rows"]}) == saved["groups"] == 37
    assert [r["index"] for r in ledger["rows"] if r["exclusion"]] == [123, 124, 125]
    assert len(index["files"]) == 217
    data = "".join(f"{TESTED}:{k}\n" for k in index["files"])
    stream = io.BytesIO(git("cat-file", "--batch", payload=data.encode()))
    lines, changed = {}, {}
    for name, record in index["files"].items():
        _, kind, size = stream.readline().split()
        body = stream.read(int(size))
        assert kind == b"blob" and len(body) == int(size) and stream.read(1) == b"\n"
        if sha(body) != record["sha256"]:
            changed[name] = sha(body)
        lines[name] = body.splitlines()
    assert not stream.read() and saved["changed"] == changed and len(changed) == 19
    assert len(index["references"]) == saved["references"] == 510
    moved, links = {}, 0
    for ref in index["references"]:
        src = lines[ref["path"]]
        n = saved["moves"].get(ref["id"], ref["line"])
        assert n > 0 and sha(src[n - 1]) == ref["sha256"], ref["id"]
        if n != ref["line"]:
            moved[ref["id"]] = n
        links += len(ref["clauses"])
    assert links == saved["links"] == 629 and len(moved) == 79 and moved == saved["moves"]
    for clause in ledger["rows"]:
        evidence = {ref["id"] for ref in index["references"] if clause["index"] in ref["clauses"]}
        assert evidence == set(clause["source"] + clause["tests"])
    names = {case["title"]: case["file"] for case in index["tests"]}
    assert len(names) == len(index["tests"]) == saved["named"] == 250
    assert set(names) == {title for row in ledger["rows"] for title in row["namedCases"]}
    extra = saved["extra"]
    assert len(extra) == 9 and sum(item["passed"] for item in extra.values()) == 158
    cases = [(n, path) for path, item in extra.items() for n in item["titleMatches"]]
    assert len(cases) == len(set(cases)) == 13 and all(names[n] == path for n, path in cases)
    assert saved["main"] + len(cases) == len(names)


def verify_runs(summary):
    for name, count, expected in (("source", 6, TESTED), ("install", 3, TESTED), ("records", 6, RECORDS)):
        run = summary["runs"][name]
        assert run["commit"] == expected and run["attempt"] >= 1
        assert len(run["jobs"]) == len({j["id"] for j in run["jobs"]}) == count
        assert all(j["result"] == "success" and j["checkout"] for j in run["jobs"])
    jobs = {j["id"] for j in summary["runs"]["source"]["jobs"] if j["name"].startswith("Core checks")}
    assert {j["id"] for j in summary["hostedTests"]} == jobs and len(jobs) == 4
    for job in summary["hostedTests"]:
        counts = job["counts"]
        assert job["pins"] and not job["coverageProblem"]
        assert job["relayExits"] == (0 if "Windows" in job["name"] else 10)
        assert counts["tests"] == counts["pass"] + counts["skipped"]
        assert counts["fail"] == counts["cancelled"] == 0
    coverage = summary["coverage"]
    assert coverage["run"] == summary["runs"]["source"]["id"] == 51394093193
    assert coverage["tip"] == TESTED and coverage["records"] == 565 and coverage["sources"] == 553
    assert summary["runs"]["install"]["id"] == 51403837824


def verify_records(summary):
    assert git("rev-parse", RECORDS + "^").decode().strip() == TESTED
    changes(RECORDS, summary["checksums"])
    catalog = json.loads(blob(CATALOG, RECORDS))
    assert not any(catalog["publication"].values()) and catalog["publication"] == summary["publication"]
    reviewed = json.loads(blob(REVIEW, TESTED))
    required = {r["catalogId"] for r in reviewed["checks"] if r["id"].startswith("I")}
    rows = catalog["rows"]
    assert len(rows) == len(required) == 27 and {r["id"] for r in rows} == required
    counts = {"macOS": 12, "Windows": 7, "Linux": 8}
    assert {p: sum(v["platform"] == p for v in rows) for p in counts} == counts
    assert len({r["evidence"]["reference"] for r in rows}) == 3
    for item in rows:
        ev = item["evidence"]
        assert item["state"] == "hosted-verified" and item["required"]
        assert ev["commit"] == TESTED and ev["result"] == "passed"
        assert summary["checksums"][ev["reference"]] == ev["reportSha256"]
    for platform in counts:
        evidence = [row["evidence"] for row in rows if row["platform"] == platform]
        path, = {ref["reference"] for ref in evidence}
        report = json.loads(blob(path, RECORDS))
        assert report["sourceCommit"] == TESTED and report["result"] == "passed"
        assert report["cleanup"]["processTreesGone"] and report["cleanup"]["temporaryInstallRemoved"]
        if platform == "Linux":
            recovery = report["installed"]["deb"]["rollback"]
            assert recovery["validationFailureRecovered"] and not recovery["atomic"]
            assert str(recovery["prior"]["sourceRun"]) == "51361058251"
            for key in ("asarSha256", "version", "architecture"):
                assert recovery["prior"][key] == recovery["recovered"][key]
    assert len(summary["gates"]["invalid"]) == 10
    assert summary["gates"]["tests"]["fail"] == 0


def verify_menus(probes):
    intervals = [[1, 4, 10, 15, 30, 60, 120, 120, 180], [120, 60, 30, 25, 15, 10, 5, 4, 1]]
    assert len(probes) == 2 and probes[0]["inputs"] == probes[1]["inputs"]
    for run, commit, minutes in zip(probes, (EARLIER, TESTED), intervals):
        assert run["source"] == commit and run["mode"] == "overnight"
        for k, digest in run["inputs"].items():
            assert sha(blob(k, commit)) == digest
        test = blob(PROBE, commit).decode().replace(str(intervals[0][:-1]), str(minutes))
        assert run["test"] == sha(test.encode())
        assert run["groups"] == run["result"]["sessions"] == 10
        assert run["result"]["nativeCalls"] == 0 and run["result"]["events"] == [True, False, True, False]
        assert len(run["closed"]) == len(run["cycles"]) == 9
        for i, (stop, start, period) in enumerate(zip(run["closed"], run["cycles"], minutes)):
            assert stop["cycle"] == start["cycle"] == i + 1
            assert stop["idleMs"] == period * 60000 and start["observedMs"] >= stop["idleMs"] - 10
            assert stop["retiredMs"] == start["retiredMs"] >= 0 and start["reopenedMs"] >= 0
        assert sum(r["observedMs"] for r in run["cycles"]) >= sum(minutes) * 60000
        assert run["result"]["elapsedMs"] >= sum(minutes) * 60000
        assert run["cleanup"]["idle"] and run["cleanup"]["removed"]


def verify(summary):
    assert summary["releaseApproved"] is False
    assert (summary["previous"], summary["source"], summary["installedSource"]) == (EARLIER, SOURCE, TESTED)
    assert git("rev-parse", TESTED + "^").decode().strip() == SOURCE
    changes(EARLIER, summary["workflow"])
    changes(SOURCE, summary["adapter"])
    changes(TESTED, summary["testChanges"])
    assert all(k.startswith("tests/") for k in summary["testChanges"])
    assert summary["offline"] == sha((HERE / "offline.mjs").read_bytes())
    assert summary["translate"]["artifactSha256"] == PIN and summary["inventory"]["entries"] == 696
    assert git("rev-parse", TESTED + ":upstream/dsh-TUI").decode().strip() == summary["pins"][0]["sha"]
    assert [p["files"] for p in summary["pins"]] == [761, 18]
    assert all(p["nixHashVerified"] for p in summary["pins"])
    assert len(summary["commands"]) == 19
    assert {k for k, v in summary["commands"].items() if v["providerRequired"]} == {
        "readiness-C12", "readiness-C13", "readiness-C14"
    }
    for name, expected in (("root", 260296), ("tutor", 256499)):
        stage = summary["staging"][name]
        assert stage["paths"] == sum(item["paths"] for item in stage["artifacts"].values()) == expected
        assert stage["fixed"]["passed"] and not stage["old"]["passed"]
        assert stage["fixed"]["ms"] < 16000 <= stage["old"]["ms"]
        assert stage["relocated"]["shims"] == 251 and stage["relocated"]["references"] == 1506
    for run in summary["tests"].values():
        assert run["pass"] + run["skipped"] == run["tests"] and run["fail"] == run["cancelled"] == 0
    assert summary["tests"]["updated"]["pass"] == 7908 and summary["tests"]["relays"]["pass"] == 40
    waves = summary["relays"]["series"]
    assert len(waves) == 6 and sum(w["passed"] for w in waves) == 366
    assert all(w["verified"] == 10 for w in waves)
    sizes = [size for w in waves for size in w.get("innerBytes", [])]
    assert len(sizes) == 30 and min(sizes) > 0
    verify_index(summary["index"])
    verify_runs(summary)
    verify_records(summary)
    verify_menus(summary["menu"])


if __name__ == "__main__":
    data = (HERE / "checks.json").read_bytes()
    assert sha(data) == DATA_SHA256, "The retained evidence changed."
    verify(json.loads(data))
    offline()
    print("Checked 250 named cases, two menu runs, three workflows and 27 installation records.")
    print("Release approval remains withheld.")
