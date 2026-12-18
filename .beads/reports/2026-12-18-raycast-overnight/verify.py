"""Recheck the December 18 launcher records with local Git and Python 3.10+.

Run this file with python3 -I -B, optionally adding --gallery DIRECTORY for
the offline export. Both the original and the relocated gallery are supported.
This reads the recorded revision, even on a newer checkout.
It does not launch the app, rerun any tests, fetch history or certify a release.
"""
import argparse
import hashlib
import io
import json
import os
from pathlib import Path
import subprocess
from urllib.parse import quote


REPORT = "b93c30a1e2ad13848df942f5b9f1901d5a049f98"
GALLERY_MOVE = "119f12c258201b73442a2604c351b2a924c288bf"
GALLERY_PATH = ".agents/uiux/tocklauncher/tocklauncher.html"
FOLDER = ".beads/reports/2026-12-18-raycast-overnight"
FILES = ("report.md", "checks.json", "compatibility.json", "follow-up.json",
         "ledger.json", "linux.tap", "result.json", "screenshots.json",
         "timeline.json", "verification.json")


def require(condition, message):
    if not condition:
        raise ValueError(message)


def digest(data):
    return hashlib.sha256(data).hexdigest()


def verified(path, expected):
    require(path.is_file() and not path.is_symlink(), f"Missing or linked file {path}")
    data = path.read_bytes()
    require(digest(data) == expected, f"Content mismatch in {path}")
    return data


def git_files(repo, revision, names):
    # Ask for the blobs together to avoid launching over a thousand Git processes.
    queries = "".join(f"{revision}:{name}\n" for name in names)
    cmd = ["git", "--no-replace-objects", "--no-lazy-fetch", "cat-file", "--batch"]
    data = subprocess.check_output(cmd, cwd=repo, input=queries.encode(), timeout=90)
    stream = io.BytesIO(data)
    for name in names:
        header = stream.readline().split()
        require(len(header) == 3 and header[1] == b"blob", f"Need local {revision} and {name}")
        contents = stream.read(int(header[2]))
        require(stream.read(1) == b"\n", f"Incomplete Git reply for {name}")
        yield name, contents
    require(not stream.read(1), "Unexpected Git output")


def check_source(repo, docs):
    index = docs["compatibility"]
    checks = docs["checks"]
    follow = docs["follow-up"]
    revision = docs["result"]["revision"]
    require(index["source"] == checks["source"] == follow["source"] == revision, "Source mismatch")
    expected = dict(checks["testFiles"])
    expected.update(follow["currentAdditionalFiles"]["testFiles"])
    expected.update(follow["archivedTests"]["currentImports"])
    for run in checks["separate"]["runs"].values():
        expected[run["command"][-1]] = run["fileSHA256"]
    refs = {}
    for ref in index["references"]:
        refs.setdefault(ref["path"], []).append(ref)
    for name, info in index["files"].items():
        require(expected.setdefault(name, info["sha256"]) == info["sha256"], f"Inconsistent {name}")
    require(set(refs) <= expected.keys(), "Missing source references")
    for name, data in git_files(repo, revision, expected):
        require(digest(data) == expected[name], f"Source mismatch in {name}")
        if name in refs:
            lines = data.splitlines()
            for ref in refs[name]:
                n = ref["line"]
                require(0 < n <= len(lines) and digest(lines[n - 1]) == ref["sha256"],
                        f"Reference mismatch in {name} at line {n}")


def check_counts(docs):
    checks, follow, report = docs["checks"], docs["follow-up"], docs["result"]
    runs = checks["runs"]
    require(all(r["exitCode"] == 0 and r["processStopped"] for r in runs), "Unfinished suite")
    initial = [r["results"] for r in runs if r["name"] in {"js", "modes"} or r["name"].startswith("ts")]
    for key, count in checks["counts"]["initial"].items():
        require(sum(row[key] for row in initial) == count, f"Initial {key} mismatch")
    # Optional runs repeat some passing cases. Only count the original skips once.
    mac, linux = set(checks["additionalMatches"]), set(checks["linux"]["selection"])
    require(mac.isdisjoint(linux) and (mac | linux) == set(checks["skippedInitially"]), "Unresolved skips")
    require(len(mac) == 39 and len(linux) == checks["linux"]["passed"] == 8, "Wrong skip counts")
    base = sum(row["pass"] for row in initial) + len(mac | linux)
    separate = sum(len(r["passedTitles"]) for r in checks["separate"]["runs"].values())
    extra = sum(r["counts"]["pass"] for r in follow["currentAdditionalFiles"]["results"].values())
    older = {r["kind"]: r["counts"]["pass"] for r in follow["archivedTests"]["runs"]}
    require(older == {"shortcuts": 1, "recovery": 4, "historical": 26}, "Archive count mismatch")
    total = base + separate + extra + older["shortcuts"] + older["recovery"]
    require((base, separate, extra) == (7220, 19, 86), "Unexpected group totals")
    require(total == report["verified"]["allCurrent"] == 7330, "Wrong current test count")

    ledger = docs["ledger"]
    rows = ledger["rows"]
    require(len(rows) == 131 and len({r["group"] for r in rows}) == 37, "Scope changed")
    named = {title for row in rows for title in row["namedCases"]}
    require(len(named) == 250 and named == {t["title"] for t in docs["compatibility"]["tests"]},
            "Named cases disagree")
    receipts = ledger["receipts"].values()
    matched = all(r["status"] == "Matched" and r["observedSha256"] == r["sha256"] for r in receipts)
    require(len(receipts) == 104 and matched, "Recorded receipt mismatch")

    idle = docs["verification"]["preferences"]
    start, end = idle["begin"], idle["end"]
    require(end["elapsed"] >= start["idleMs"] >= 18_000_000 and start["before"] == end["after"]
            and all(end["after"].values()) and end["closedWithEscape"] and end["searchFocused"],
            "Idle preferences check incomplete")
    require(not report["publicationReady"] and report["gates"]["freshness"]["failures"],
            "The recorded release must remain blocked")


def check_archive(folder, repo):
    paths = [f"{FOLDER}/{f}" for f in FILES]
    docs = {}
    for name, blob in git_files(repo, REPORT, paths):
        local = folder / Path(name).name
        data = verified(local, digest(blob))
        if local.suffix == ".json":
            docs[local.stem] = json.loads(data)
    require(docs["checks"]["linux"]["tapSha256"] == digest((folder / "linux.tap").read_bytes()),
            "Linux log mismatch")
    check_counts(docs)
    check_source(repo, docs)
    return docs["result"]


def gallery_images(folder, repo, visual):
    page = folder / "tocklauncher.html"
    if (folder / "preview.png").exists():
        verified(page, visual["htmlSha256"])
        verified(folder / "preview.png", visual["previewSha256"])
        return folder / "screenshots"

    # Authenticate the archived page independently of subsequent gallery UI changes.
    (_, original), = git_files(repo, GALLERY_MOVE, [GALLERY_PATH])
    require(digest(original) == visual["htmlSha256"], "Original gallery mismatch")
    destination = repo / GALLERY_PATH
    (_, current), = git_files(repo, "HEAD", [GALLERY_PATH])
    verified(destination, digest(current))
    link = quote(os.path.relpath(destination, folder.resolve()))
    redirect = f"""<!doctype html>
<meta charset="utf-8">
<title>TockLauncher · Visual Review</title>
<a href="{link}">Open the Gallery</a>
<script>location.replace(document.links[0].href + location.search + location.hash)</script>
"""
    verified(page, digest(redirect.encode()))
    images = destination.parent / "screenshots"
    verified(images / "preview.png", visual["previewSha256"])
    return images


def check_gallery(folder, archive):
    for name in FILES:
        if name != "report.md":
            verified(folder / name, digest((archive / name).read_bytes()))
    # The exported Markdown has gallery links in place of repository-relative links.
    companions = {
        "report.md": "c09681082e1dc8d98ad8487358499d0690c3136b2087d125f31a6d98d8ea91aa",
        "menu-paired.txt": "aa526e1bdae4b3728424357cd7688e82fefc680cb3f49ad85abc2d293319a0d7",
        "menu-result.json": "c4eb9a81bfdbd3735d52d9ea3d787dfbafb8b3aa6d6199ef1e7f929865caf0b7",
        "menu-timing.md": "fee697ccd01ae34b6bf1ba742b75d25071ef7e249e33f9d7a24c79fb07111b73",
    }
    for name, sha in companions.items():
        verified(folder / name, sha)
    visual = json.loads((folder / "screenshots.json").read_bytes())
    receipt = json.loads((folder / "verification.json").read_bytes())
    verified(folder / "compatibility.html", receipt["compatibilityPage"]["sha256"])
    screenshot_dir = gallery_images(folder, archive.parents[2], visual)
    gallery = json.loads(verified(folder / "gallery.json", visual["galleryIndexSha256"]))
    images = {}
    for rows, hashes in [(gallery["rows"], visual["currentHashes"]),
                         (gallery["before"]["rows"], visual["baselineHashes"])]:
        require({r["file"]: r["hash"] for r in rows} == hashes, "Incorrect screenshot index")
        for row in rows:
            name = row.get("asset", row["file"])
            require(Path(name).name == name and images.setdefault(name, row["hash"]) == row["hash"],
                    f"Invalid or conflicting image {name}")
    require(len(images) == 594 and len(gallery["rows"]) == 306, "Wrong number of screenshots")
    for name, sha in images.items():
        verified(screenshot_dir / name, sha)
    return len(images)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--gallery", type=Path, help="Directory containing tocklauncher.html")
    args = parser.parse_args()
    archive = Path(__file__).resolve().parent
    try:
        summary = check_archive(archive, archive.parents[2])
        print(f"Saved results match {summary['revision'][:8]}. The release check remains blocked.")
        if args.gallery is not None:
            count = check_gallery(args.gallery, archive)
            print(f"Verified the offline pages and {count} screenshot files.")
    except (OSError, KeyError, ValueError, subprocess.SubprocessError) as error:
        raise SystemExit(f"Verification failed. {error}") from error
