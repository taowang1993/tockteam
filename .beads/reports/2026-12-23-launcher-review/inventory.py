"""Audit the Google Translate file list in memory from the repository root."""
from __future__ import annotations

import hashlib
import io
import json
import subprocess
import tarfile
from pathlib import PurePosixPath

SOURCE = "6c4b3886c1561f30fccaf8710dec4402df609f20"
VENDOR = "plugins/trusted-raycast/vendor/google-translate.tar"
ORIGINAL = "7a27b1a75d4ee978fab04281dd93e187a6c32fd1de5de1f01eb66ce7682ea3ac"
REFERENCE = ".beads/reports/2026-12-22-launcher-package/google-translate.sha256"
ROOT = "tockteam-raycast-artifact"
INDEX = "SHA256SUMS"


def pinned(path):
    return subprocess.check_output(["git", "--no-lazy-fetch", "show", f"{SOURCE}:{path}"])


def digest(data):
    return hashlib.sha256(data).hexdigest()


def inspect(blob):
    files = {}
    directories = set()
    header = None
    with tarfile.open(fileobj=io.BytesIO(blob), mode="r:") as archive:
        for row in archive:
            path = PurePosixPath(row.name)
            if (row.name != str(path) or path.parts[:1] != (ROOT,) or ".." in path.parts
                    or not row.isreg() and not row.isdir()):
                raise ValueError("Unexpected archive member")
            rel = str(path.relative_to(ROOT))
            if rel in directories or rel in files or "\n" in rel or "\r" in rel:
                raise ValueError("Ambiguous archive member")
            if row.isdir():
                directories.add(rel)
            else:
                files[rel] = archive.extractfile(row).read()
                if rel == INDEX:
                    header = row
    if len(files) != 697 or len(directories) != 127 or header is None:
        raise ValueError("Archive inventory changed")
    return files, header


def inventory(files):
    return b"".join(f"{digest(files[name])}  {name}\n".encode() for name in sorted(files))


def verify_list(files):
    wanted = {name: digest(value) for name, value in files.items() if name != INDEX}
    actual = {}
    for line in files[INDEX].decode("utf-8").splitlines():
        checksum, sep, name = line.partition("  ")
        if not sep or name in actual or name == INDEX:
            raise ValueError("Unexpected checksum entry")
        actual[name] = checksum
    if actual != wanted:
        absent = len(actual.keys() - wanted.keys())
        unlisted = len(wanted.keys() - actual.keys())
        different = sum(actual[k] != wanted[k] for k in actual.keys() & wanted.keys())
        raise ValueError(f"Inaccurate file list ({absent} absent, {unlisted} unlisted, {different} changed)")
    return len(wanted)


def align(size):
    return (size + 511) // 512 * 512


def rewrite(original):
    """Replace one regular ustar member, retaining all other records byte for byte."""
    if digest(original) != ORIGINAL:
        raise ValueError("Expected the reviewed source archive")
    files, row = inspect(original)
    if inventory(files) != pinned(REFERENCE):
        raise ValueError("The independent file inventory differs")
    content = inventory({name: data for name, data in files.items() if name != INDEX})
    start = row.offset
    header = bytearray(original[start:start + 512])
    if (header[257:265] != b"ustar\x0000" or start + 512 != row.offset_data
            or header[156:157] != b"0" or row.pax_headers):
        raise ValueError("Expected an ordinary ustar file")
    header[124:136] = f"{len(content):011o}\0".encode("ascii")
    header[148:156] = b"        "
    header[148:156] = f"{sum(header):06o}\0 ".encode("ascii")
    after = row.offset_data + align(row.size)
    return (original[:start] + header + content.ljust(align(len(content)), b"\0")
            + original[after:])


def verify_preview(old, new):
    if digest(old) != ORIGINAL:
        raise ValueError("Unexpected baseline")
    before, first = inspect(old)
    after, last = inspect(new)
    count = verify_list(after)
    if inventory({k: v for k, v in after.items() if k != INDEX}) != after[INDEX]:
        raise ValueError("Noncanonical file list")
    if first.offset != last.offset or first.offset_data != last.offset_data:
        raise ValueError("Moved file list")
    header = first.offset
    tail = first.offset_data + align(first.size)
    new_tail = last.offset_data + align(last.size)
    if (old[:header + 124] != new[:header + 124]
            or old[header + 136:header + 148] != new[header + 136:header + 148]
            or old[header + 156:first.offset_data] != new[header + 156:last.offset_data]
            or new[last.offset_data + last.size:new_tail].strip(b"\0")
            or old[tail:] != new[new_tail:]):
        raise ValueError("Changes extend outside the file list, size and tar checksum")
    del before[INDEX], after[INDEX]
    if before != after or count != 696:
        raise ValueError("Other file content changed")
    return {"original": ORIGINAL, "preview": digest(new), "bytes": len(new),
            "indexBytes": last.size, "matchingFiles": count,
            "unchangedInventory": digest(inventory(after))}


PREVIEW = "5445d02e4a45c2e9d196445e7d3adadb6db499b9ea2182a64c1022d495e71c54"


def must_refuse(operation, *args):
    try:
        operation(*args)
    except ValueError as exc:
        return str(exc)
    raise RuntimeError("Invalid data was accepted")


def main():
    original = pinned(VENDOR)
    candidate = rewrite(original)
    if rewrite(original) != candidate:
        raise ValueError("Preview is not reproducible")
    output = verify_preview(original, candidate)
    if output["preview"] != PREVIEW or output["bytes"] != 8902656:
        raise ValueError("Unexpected preview")
    baseline, _ = inspect(original)
    issue = must_refuse(verify_list, baseline)
    if issue != "Inaccurate file list (1408 absent, 334 unlisted, 46 changed)":
        raise ValueError(issue)

    # Reject a different input, a duplicate path, a stale entry and a modified file.
    must_refuse(rewrite, original[:-1] + b"x")
    verified, row = inspect(candidate)
    index = verified[INDEX]
    must_refuse(verify_list, {**verified, INDEX: index + index.splitlines(True)[0]})
    stale = bytes([index[0] ^ 1]) + index[1:]
    must_refuse(verify_list, {**verified, INDEX: stale})
    with tarfile.open(fileobj=io.BytesIO(candidate), mode="r:") as archive:
        member = next(item for item in archive if item.isreg() and item.size > 0
                      and item.offset != row.offset)
    altered = bytearray(candidate)
    altered[member.offset_data] ^= 1
    must_refuse(verify_preview, original, bytes(altered))
    # An edit outside the member cannot pass just because the index is valid.
    must_refuse(verify_preview, original, candidate + b"\0" * 512)
    print(json.dumps({"baselineIssue": issue, "previewOnly": True, "negatives": 5,
                      **output}, indent=2))


if __name__ == "__main__":
    main()
