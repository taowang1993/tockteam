"""Recheck the three pinned archives in memory. Default mode is offline."""
import argparse
import base64
import gzip
import hashlib
import io
import json
import re
import subprocess
import tarfile
from pathlib import Path, PurePosixPath

REVISION = "647dd3af88a5b05fb228f92de2c290d888465e03"
HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
SOURCE = HERE.parent / "2026-12-22-launcher-source" / "checks.json"
ARCHIVES = {
    "google-translate": ("Google Translate", "trusted-raycast", 35),
    "kaomoji-search": ("Kaomoji Search", "trusted-raycast-kaomoji", 25),
    "can-i-use": ("Can I Use", "trusted-raycast-can-i-use", 14),
}


def at_revision(path):
    return subprocess.check_output(
        ["git", "--no-lazy-fetch", "show", REVISION + ":" + path], cwd=ROOT
    )


def digest(data):
    return hashlib.sha256(data).hexdigest()


def unpack(blob, prefix):
    """Read regular members without extracting files or following links."""
    files = {}
    aliases = []
    total = 0
    with tarfile.open(fileobj=io.BytesIO(blob), mode="r:*") as archive:
        for member in archive:
            if member.isdir():
                continue
            assert member.isfile() and member.name.startswith(prefix + "/")
            key = PurePosixPath(member.name[len(prefix) + 1:])
            assert key.parts and not key.is_absolute() and ".." not in key.parts
            name = str(key)
            total += member.size
            assert member.size < 15_000_000 and total < 40_000_000 and len(files) < 8000
            value = archive.extractfile(member).read()
            if name in files:
                assert prefix == "package" and files[name] == value, name
                aliases.append(name)
            files[name] = value
    return files, aliases


def parse_checksums(value):
    lines = value.decode().splitlines()
    result = {}
    for line in lines:
        if line.startswith(("source-archive-sha256 ", "source-revision ",
                            "translate-archive-sha256 ", "reviewed-packages ")):
            continue
        match = re.fullmatch(r"([a-f0-9]{64})  (.+)", line)
        assert match, line
        checksum, name = match.groups()
        name = name.removeprefix("./")
        assert name not in result, name
        result[name] = checksum
    return result


def published_files(name, version, lock):
    """Only for --registry. Use the pinned URL and SHA-512, without installing."""
    url = f"https://registry.npmjs.org/{name}/-/{name.split('/')[-1]}-{version}.tgz"
    assert url == lock["resolved"]
    archive = subprocess.check_output([
        "curl", "--disable", "--silent", "--show-error", "--fail", "--proto", "=https",
        "--max-time", "25", "--max-filesize", "5000000", "--retry", "2", url
    ], stdin=subprocess.DEVNULL, timeout=85)
    assert len(archive) <= 5_000_000
    checksum = base64.b64encode(hashlib.sha512(archive).digest()).decode()
    assert lock["integrity"] == "sha512-" + checksum, name
    return unpack(archive, "package")


def translate_packages(files, inventory, notices, registry):
    lock = json.loads(files["runtime/DEPENDENCY-LOCK.json"])["packages"]
    assert json.loads(files["runtime/package.json"])["dependencies"] == lock.pop("")["dependencies"]
    assert len(lock) == len(inventory) == 33
    result = {}
    for item in inventory:
        name, version = item["name"], item["version"]
        package = "node_modules/" + name
        pin = lock[package]
        prefix = "runtime/" + package + "/"
        local = {k[len(prefix):]: v for k, v in files.items() if k.startswith(prefix)}
        manifest = json.loads(local["package.json"])
        assert manifest["name"] == name and manifest["version"] == version == pin["version"]
        assert manifest["license"] == item["license"] == pin["license"]
        assert any(path.startswith(prefix) for path in notices)
        if registry:
            upstream, aliases = published_files(name, version, pin)
            doubled = name in ("agent-base", "https-proxy-agent")
            assert aliases == (["dist/index.js"] if doubled else []), name
            assert local == upstream, name
        index = {k: digest(v) for k, v in local.items()}
        result[name] = dict(version=version, files=len(index), license=item["license"],
                            inventory=digest(json.dumps(index, sort_keys=True).encode()))
    assert sum(r["files"] for r in result.values()) == 651
    assert sum(k.startswith("runtime/node_modules/") for k in files) == 651
    return result


def inspect(registry=False):
    source = json.loads(SOURCE.read_text())
    assert source["source"] == REVISION
    packed = source["notices"]["files"]
    assert len(packed) == 54
    for key in ("LICENSE", "THIRD_PARTY_NOTICES.md"):
        assert digest(at_revision(key)) == packed[key]
    notices = at_revision("THIRD_PARTY_NOTICES.md").decode()
    reference = at_revision(".agents/references/tocklauncher.md").decode()
    descriptors = at_revision("src/trusted-raycast-descriptors.ts").decode()
    package = json.loads(at_revision("package.json"))
    assert package["version"] == "0.1.14"
    result = {"revision": REVISION, "archives": {}}
    for key, (title, folder, count) in ARCHIVES.items():
        fields = descriptors.split(f"'{key}': Object.freeze({{", 1)[1].split("}),", 1)[0]
        meta = dict(re.findall(r"(\w+): '([^']+)'", fields))
        data = at_revision("plugins/trusted-raycast/vendor/" + key + ".tar")
        archive = source["notices"]["archives"][key]
        dist = f"dist/{folder}/artifact.tar"
        assert f"dist/{folder}/**" in package["build"]["files"]
        assert digest(data) == meta["artifactSha256"] == packed[dist] == archive["archive"]
        section = notices.split("## " + title + "\n", 1)[1].split("\n## ", 1)[0]
        assert all(s in section for s in (meta["sourceRevision"], digest(data), dist))
        assert chr(96) + meta["command"] + chr(96) in section
        assert f"| {title} | " + chr(96) + meta["command"] + chr(96) + " |" in reference
        files, aliases = unpack(data, meta["artifactRoot"])
        assert not aliases and files["source/" + meta["sourceEntry"]]
        assert meta["sourceRevision"] in files["PROVENANCE.txt"].decode()
        assert all(digest(files[k]) == h for k, h in archive["members"].items())
        manifest = json.loads(files["source/package.json"])
        assert manifest["license"] == "MIT"
        assert any(c["name"] == meta["command"] and c["mode"] == "view" for c in manifest["commands"])
        listed = {line.partition(" (")[0] for line in files["LICENSE-FILES"].decode().splitlines()}
        assert all(files[n].strip() for n in listed)
        inventory = json.loads(files["LICENSE-INVENTORY.json"])
        checks = parse_checksums(files["SOURCE-CHECKS.sha256"])
        assert len(checks) == count
        for path, expected in checks.items():
            full = path if key == "can-i-use" else "source/" + path
            assert digest(files[full]) == expected, full
        issued = parse_checksums(files["SHA256SUMS"])
        actual = {path: digest(data) for path, data in files.items()}
        other = actual.keys() - issued.keys() - {"SHA256SUMS"}
        absent = issued.keys() - actual.keys()
        changed = sorted(k for k in actual.keys() & issued.keys() if issued[k] != actual[k])
        report = dict(archive=digest(data), files=len(files), listedNotices=len(listed),
                      sourceChecks=count, inventoryRows=len(inventory), listRows=len(issued),
                      matching=len(issued) - len(absent) - len(changed), absent=len(absent),
                      omitted=len(other), changed=changed)
        result["archives"][key] = report
        if key == "google-translate":
            assert (len(issued), len(absent), len(changed), len(other)) == (1770, 1408, 46, 334)
            assert files["source/package-lock.source.json"] == files["source/package-lock.json"]
            result["packages"] = translate_packages(files, inventory, listed, registry)
            receipt = "".join(f"{actual[k]}  {k}\n" for k in sorted(actual))
            assert parse_checksums(receipt.encode()) == actual
            result["supplementSHA256"] = digest(receipt.encode())
            continue
        assert not (changed or absent or other)
        runtime = parse_checksums(files["RUNTIME-CHECKS.sha256"])
        for path, expected in runtime.items():
            full = path if key == "can-i-use" else "runtime/" + path
            assert digest(files[full]) == expected, full
        assert len(runtime) == sum(p.startswith("runtime/") for p in files)
        report["runtimeChecks"] = len(runtime)
        if key == "kaomoji-search":
            assert len(json.loads(files["runtime/node_modules/asciilib/lib.json"])) == 1822
            assert {v["source"].partition(" (")[0] for v in inventory} == listed
            assert "supplemental" in section
        else:
            assert {v["file"] for v in inventory} == listed
            assert "CC BY 4.0" in section
            entries = json.loads(gzip.decompress(files["can-i-use-data.json.gz"]))["entries"]
            for item in entries:
                content = base64.b64decode(item["base64"], validate=True)
                assert digest(content) == item["sha256"] and len(content) == item["bytes"]
            catalog = next(i for i in entries if i["path"] == "catalog.json")
            assert len(json.loads(base64.b64decode(catalog["base64"]))) == 581
    limits = {
        "contract": ["MAX_MESSAGE = 1024 * 1024", "INPUT_FRAME_BYTES = 128 * 1024"],
        "compat-api": ["'kaomoji-search' ? 64 : 256"],
        "can-i-use-actions": ["MAX_ROOT_ROWS = 64"],
        "can-i-use-catalog": ["MAX_SEARCH_SCALARS = 256", "MAX_SEARCH_BYTES = 1_024",
                              "MAX_SEARCH_TOKENS = 32"],
        "manager": ["if (process.platform !== 'darwin') return false"],
    }
    for module, fragments in limits.items():
        text = at_revision(f"src/trusted-raycast-{module}.ts").decode()
        assert all(s in text for s in fragments), module
    for phrase in ("1,822-record", "581-feature", "64 root rows", "64 projected items",
                   "128 KiB per frame", "1 MiB per frame", "256 Unicode scalars",
                   "1,024 UTF-8 bytes", "32 space-separated words", "macOS-only",
                   "TOCKTEAM_RAYCAST_OAUTH_REGISTRATIONS"):
        assert phrase in reference, phrase
    selected = {name: data for name, data in source["commands"].items()
                if name.startswith("readiness-")}
    assert len(selected) == 12
    blocked = [v["command"] for v in selected.values() if v["registrationRequired"]]
    assert len(blocked) == 3 and sum(v["ready"] for v in selected.values()) == 9
    result["registrationRequired"] = sorted(blocked)
    return result, receipt


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("Run with assertions enabled.")
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--registry", action="store_true",
                        help="Also compare 33 package tarballs from registry.npmjs.org.")
    data, contents = inspect(parser.parse_args().registry)
    assert data == json.loads((HERE / "verified.json").read_text())
    assert contents.encode() == (HERE / "google-translate.sha256").read_bytes()
    print("Three archive pins and 74 source checks matched.")
    print("Known Translate SHA256SUMS discrepancy confirmed. Separate 697-file index matched.")
