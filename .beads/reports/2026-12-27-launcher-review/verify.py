"""Replay the December 27 review from Git. No apps, network or system permissions."""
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
    return dict(limitsSha256=limits, creditsSha256=credits, documentationAccepted=True,
                releaseApproved=False, nativeGaps=[81, 110, 111],
                source=SOURCE, evidence=EVIDENCE, clauses=len(clauses),
                groups=len({entry["group"] for entry in clauses.values()}),
                files=len(owners), citations=citations, changes=changes, installs=reports())


def main():
    saved = json.loads((HERE / "coverage.json").read_bytes())
    require(coverage() == saved, "The recorded review differs from the pinned evidence")
    print("Verified 798 files, 510 citations, 27 installation records and seven package checks.")
    print("The recorded decision covers the feature limits and credits only.")


if __name__ == "__main__":
    main()
