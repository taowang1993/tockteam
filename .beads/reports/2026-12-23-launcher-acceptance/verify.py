"""Audit the recorded decision offline using the local Git history. No app or login."""
from collections import Counter
from hashlib import sha256
import json
from pathlib import Path
import runpy

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
SOURCE = "19cd44d79ae9cd00b3b911bf81558f6c75dd7135"
INSTALLED = "c993cc9acff8714b2d820c6512c7aae87fe05b9d"


def digest(data):
    return sha256(data).hexdigest()


def verify(data, root=ROOT):
    reports = root / ".beads/reports"
    old = reports / "2026-12-18-raycast-overnight"
    blobs = runpy.run_path(str(old / "verify.py"))["git_files"]
    packages = runpy.run_path(str(reports / "2026-12-22-launcher-package/verify.py"))
    assert data["reviewedCommit"] == SOURCE and data["installedSource"] == INSTALLED
    assert data["releaseApproved"] is False and not any(data["publication"].values())
    inventory = data["originalInventory"]
    raw = (root / inventory["file"]).read_bytes()
    assert digest(raw) == inventory["sha256"] == "5c7366ce4b118f83025502cc2f855b1a39a0612f645d8cfab9808e5b0cf90f74"
    plan = json.loads(raw)
    assert data["issueCounts"] == {"original": 13, "originalClosed": 4, "originalOpen": 9,
                                    "openBefore": 17, "closedThisReview": 3, "openAfter": 14}
    decisions = data["decisions"]
    assert len(decisions) == len({i["id"] for i in decisions}) == 21
    assert {i["id"] for i in decisions if i["original"]} == {i["id"] for i in plan["originalItems"]}
    assert sum(i["original"] and i["after"] != "closed" for i in decisions) == 9
    assert {i["id"] for i in decisions if i["before"] != i["after"]} == {
        "tockteam-qwzg.8.3", "tockteam-qwzg.8.13", "tockteam-qwzg.8.14"}
    assert all(i["after"] == "closed" for i in decisions if i["before"] != i["after"])
    assert Counter(i["after"] for i in decisions) == {"in_progress": 13, "blocked": 1, "closed": 7}
    rows = {v["id"]: v for v in data["checks"]}
    assert len(data["checks"]) == len(rows) == len(plan["checks"]) == 72
    expected = {"X01": "blocked", "X02": "restriction-retained", "R06": "approval-withheld", "H08": "skipped"}
    expected.update({f"H{i:02}": "paused" for i in range(9, 18)})
    for entry in plan["checks"]:
        key = entry["id"]
        assert rows[key]["owner"] == entry["item"]
        assert rows[key]["result"] == expected.get(key, "scoped-evidence"), key
        if key.startswith("C"):
            assert rows[key]["measuredDigest"] == entry["digest"]
        if key.startswith("I"):
            assert rows[key]["catalogId"] == entry["catalogId"]
    assert Counter(v["result"] for v in rows.values()) == data["entryCounts"]

    evidence = data["sourceEvidence"]
    index = json.loads((old / "compatibility.json").read_bytes())
    ledger = json.loads((old / "ledger.json").read_bytes())
    assert len({r["group"] for r in ledger["rows"]}) == 37 and len(ledger["rows"]) == 131
    assert [r["index"] for r in ledger["rows"] if r["exclusion"]] == [123, 124, 125]
    assert index["source"] == evidence["base"] and len(index["files"]) == 217
    current = dict(blobs(root, SOURCE, index["files"]))
    changed = {k for k, v in current.items() if digest(v) != index["files"][k]["sha256"]}
    assert len(changed) == 17 and changed == set(evidence["changedFiles"])
    for k in changed:
        item = evidence["changedFiles"][k]
        assert item["before"] == index["files"][k]["sha256"] and item["after"] == digest(current[k])
    by_file = {k: v.splitlines() for k, v in current.items()}
    moves = evidence["movedLines"]
    assert len(moves) == 57 and len(index["references"]) == 510
    for ref in index["references"]:
        n = moves.get(ref["id"], ref["line"])
        assert digest(by_file[ref["path"]][n - 1]) == ref["sha256"], ref["id"]
    names = {v["title"]: v["file"] for v in index["tests"]}
    followup = evidence["supplement"]
    other = [(n, k) for k, v in followup.items() for n in v["titleMatches"]]
    assert len(names) == 250 and len(set(names.values())) == 135
    assert evidence["mainNamed"] + evidence["separatelyVerifiedNamed"] == evidence["allNamed"] == 250
    assert evidence["separatelyVerifiedNamed"] == len(other)
    assert len(other) == len(set(other)) == 13 and all(names[n] == k for n, k in other)
    assert sum(v["passed"] for v in followup.values()) == 158

    catalog_path = "scripts/ueli/installed-evidence-catalog.json"
    stored = dict(blobs(root, SOURCE, [catalog_path, *data["installationReports"]]))
    catalog = json.loads(stored[catalog_path])
    assert len(catalog["rows"]) == 27 and catalog["publication"] == data["publication"]
    assert {v["id"] for v in catalog["rows"]} == {v["catalogId"] for v in rows.values() if "catalogId" in v}
    for item in catalog["rows"]:
        ev = item["evidence"]
        path = ev["reference"]
        assert item["state"] == "hosted-verified" and ev["commit"] == INSTALLED
        assert digest(stored[path]) == ev["reportSha256"] == data["installationReports"][path]["sha256"]
        report = json.loads(stored[path])
        assert report["sourceCommit"] == INSTALLED and report["result"] == "passed"
        assert report["cleanup"] == data["installationReports"][path]["cleanup"]
        assert report["cleanup"]["processTreesGone"] and report["cleanup"]["temporaryInstallRemoved"]

    desc = "src/trusted-raycast-descriptors.ts"
    descriptor = dict(blobs(root, SOURCE, [desc]))[desc].decode()
    for key, name in (("C01", "can-i-use"), ("C02", "google-translate"), ("C03", "kaomoji-search")):
        path = f"plugins/trusted-raycast/vendor/{name}.tar"
        blob = dict(blobs(root, SOURCE, [path]))[path]
        info = data["packages"][name]
        assert digest(blob) == rows[key]["currentDigest"] == info["sha256"]
        assert info["prior"] == rows[key]["measuredDigest"]
        assert (info["prior"] != info["sha256"]) == (key == "C02")
        section = descriptor.split(f"'{name}': Object.freeze({{", 1)[1]
        assert section.split("artifactSha256: '", 1)[1].split("'", 1)[0] == info["sha256"]
        prefix = section.split("artifactRoot: '", 1)[1].split("'", 1)[0]
        members, aliases = packages["unpack"](blob, prefix)
        checks = packages["parse_checksums"](members.pop("SHA256SUMS"))
        assert not aliases and len(checks) == info["filesChecked"]
        assert checks == {k: digest(v) for k, v in members.items()}
    assert all(c["idle"] and c["removed"] for c in data["cleanup"].values())


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("Run with assertions enabled.")
    verify(json.loads((HERE / "review.json").read_bytes()))
    print("Checked the recorded decisions, 72 outcomes, 510 references, 27 installation rows and three archives.")
    print("Release approval remains withheld.")
