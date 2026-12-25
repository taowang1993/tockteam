"""Verify the recorded run offline. Requires the local source and records commits."""
from collections import Counter
from hashlib import sha256
import json
from pathlib import Path
import subprocess

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
SOURCE = "23c54cc0e9d65c2e554779207e937b2de108efda"
RECORDS = "b0b1eaab60ce53b5d0b779e0829f4a2959c6e7fd"
RESULTS_SHA256 = "360169c7350ab118dffc33073c9ab836e0d0ac4c76ef881e10ad2130a4b5127e"
CATALOG = "scripts/ueli/installed-evidence-catalog.json"
PLATFORMS = {"macOS": "darwin", "Windows": "win32", "Linux": "linux"}


def git(*args):
    return subprocess.check_output(
        ["git", "--no-replace-objects", "--no-lazy-fetch", *args], cwd=ROOT, timeout=30
    )


def blob(path, revision=RECORDS):
    return git("show", f"{revision}:{path}")


def check_installation(data):
    assert git("rev-parse", RECORDS + "^").decode().strip() == SOURCE
    reports = {platform: f"scripts/ueli/evidence/installed-{platform.lower()}.json"
               for platform in PLATFORMS}
    changed = set(git("diff", "--name-only", SOURCE, RECORDS).decode().splitlines())
    assert changed == {CATALOG, *reports.values(), ".agents/references/architecture.md",
                       ".agents/references/usage.md"}
    catalog = json.loads(blob(CATALOG))
    assert catalog["publication"] == dict.fromkeys(
        ["installedArtifact", "signed", "notarized", "publicDistribution"], False
    )
    rows = catalog["rows"]
    assert len({row["id"] for row in rows}) == len(rows) == 27
    assert Counter(row["platform"] for row in rows) == {"macOS": 12, "Windows": 7, "Linux": 8}
    for platform, path in reports.items():
        payload = blob(path)
        report = json.loads(payload)
        assert report["sourceCommit"] == SOURCE and report["result"] == "passed"
        assert report["platform"] == PLATFORMS[platform]
        assert report["appId"] == "ai.deepseek.tockteam-desktop"
        cleanup = report["cleanup"]
        assert cleanup["processTreesGone"] and cleanup["temporaryInstallRemoved"]
        assert cleanup["smokeRootRemoved"] == (platform == "macOS")
        for row in rows:
            if row["platform"] != platform:
                continue
            assert row["state"] == "hosted-verified" and row["required"]
            evidence = row["evidence"]
            assert evidence["kind"] == "checked-in-report" and evidence["reference"] == path
            assert evidence["reportSha256"] == sha256(payload).hexdigest() == data["reports"][platform]
            assert evidence["platform"] == report["platform"] and evidence["commit"] == SOURCE
            assert evidence["result"] == "passed" and evidence["version"] == report["version"]
        if platform == "Linux":
            rollback = report["installed"]["deb"]["rollback"]
            prior, restored = rollback["prior"], rollback["recovered"]
            assert prior["sourceRun"] == str(data["linuxPriorRun"])
            assert rollback["validationFailureRecovered"] and not rollback["atomic"]
            assert prior["asarSha256"] == restored["asarSha256"]
            assert prior["setting"] == restored["settings"]["restored"] == 0.6
        if platform == "macOS":
            launch = report["installed"]["secondInstance"]
            assert launch["persistentAppProcesses"] == 1 and launch["toggleDelivered"]


def main():
    if not __debug__:
        raise SystemExit("Run Python without optimization so all checks execute.")
    raw = (HERE / "results.json").read_bytes()
    assert sha256(raw).hexdigest() == RESULTS_SHA256
    data = json.loads(raw)
    assert data["source"] == SOURCE and data["records"] == RECORDS
    assert data["releaseApproved"] is False
    check_installation(data)
    assert data["root"]["pass"] + data["root"]["skipped"] == data["root"]["tests"] == 7973
    assert data["root"]["fail"] == data["root"]["cancelled"] == 0
    coverage = data["covered"]
    assert coverage["root"] + coverage["additional"] == coverage["target"] == 250
    physical = json.loads(blob(".beads/reports/2026-12-24-launcher-keyboard/checks.json", SOURCE))
    assert all(data["physical"][key] == physical[key] for key in ("passed", "pending", "skipped"))
    signed = data["signed"]
    assert not signed["humanInput"] and not signed["guardedAcceptance"]
    assert signed["helperBefore"]["x86_64"] != 0
    assert signed["helperAfter"] == {"arm64": 0, "x86_64": 0, "all": 0}
    events = signed["events"]
    assert events.index("RETURNED") < events.index("NOTICE_FAILED") < events.index("WARNING")
    assert events.count("WARNING") == signed["attempts"] == 1
    assert signed["focusMs"] >= 5000 and signed["searchReturned"]
    assert not signed["staleErrorVisible"] and not signed["dispatchError"]
    assert data["shutdown"]["green"] == {"attempts": 3, "denied": 0, "pollsPerAttempt": 1}
    assert data["shutdown"]["red"] == {"attempts": 3, "denied": 3, "pollsPerAttempt": 2}
    print("Verified 27 recorded installation rows and the saved Mac observations.")


if __name__ == "__main__":
    main()
