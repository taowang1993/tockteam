"""Check the recorded comparison. Pass --tree to fingerprint an existing unpackaged build."""
import argparse
from collections import Counter
from hashlib import sha256
import json
import os
from pathlib import Path
import stat
import subprocess

HERE = Path(__file__).resolve().parent
REPO = HERE.parents[2]
SOURCE = "0499511a71f68a1083191cf1f3af009e92d17d7d"


def require(condition, label):
    if not condition:
        raise SystemExit(f"Check failed for {label}")


def digest(path):
    h = sha256()
    with path.open("rb") as stream:
        for block in iter(lambda: stream.read(1024 * 1024), b""):
            h.update(block)
    return h.hexdigest()


def canonical_hash(rows):
    return sha256(json.dumps(rows, sort_keys=True, separators=(",", ":")).encode()).hexdigest()


def fingerprint(root):
    require(root.is_dir() and root.resolve() == root, root.name)
    rows, counts, size = {}, Counter(), 0
    for folder, dirs, files in os.walk(root, followlinks=False):
        for name in dirs + files:
            path = Path(folder) / name
            info = path.lstat()
            mode = info.st_mode
            if stat.S_ISLNK(mode):
                target = os.readlink(path)
                require(not os.path.isabs(target) and path.resolve(strict=True).is_relative_to(root), name)
                entry = ["link", target]
            elif stat.S_ISDIR(mode):
                entry = ["dir"]
            else:
                require(stat.S_ISREG(mode), name)
                entry = ["file", info.st_size, digest(path)]
                size += info.st_size
            counts[entry[0]] += 1
            rows[path.relative_to(root).as_posix()] = [oct(stat.S_IMODE(mode)), *entry]
    return dict(paths=len(rows), bytes=size, sha256=canonical_hash(rows), **counts)


def verify(tree):
    record = json.loads((HERE / "results.json").read_bytes())
    require(record["source"] == SOURCE, "build revision")
    require(len(record["inputs"]) == 11, "input count")
    for path, pin in record["inputs"].items():
        blob = subprocess.check_output(["git", "--no-replace-objects", "cat-file", "blob",
                                        SOURCE + ":" + path], cwd=REPO)
        require(sha256(blob).hexdigest() == pin, path)
    require(record["packages"]["lock"] == record["inputs"]["scripts/dsh-runtime-0.1.2-rc.1-lock.yaml"],
            "deployment lock")
    runs = record["stamps"]
    require(len({r["evidence"] for r in runs}) == len(runs) == 4, "independent runs")
    for i, run in enumerate(runs):
        require(run["source"] == (record["original"] if i < 2 else SOURCE), "revision")
        require(run["started"] < run["removed"] and run["commands"] > 0, "teardown")
        require(run["original"] == run["refresh"], "quick refresh")
    groups = record["manifest"]
    require(set(groups) == {"dist", ".stage/node-runtime", ".stage/dsh-runtime"}, "output roots")
    for key, group in groups.items():
        require(group["paths"] == sum(group.get(k, 0) for k in ("file", "dir", "link")), key)
        require((runs[0]["full"][key] != runs[1]["full"][key]) == (key == ".stage/dsh-runtime"),
                "baseline comparison")
        require(runs[2]["full"][key] == runs[3]["full"][key] == group["sha256"], key)
    require(sum(row["paths"] for row in groups.values()) == 260296, "entry count")
    require(runs[2]["original"] == runs[3]["original"], "full output comparison")
    before = record["originalDifferences"][".stage/dsh-runtime"]
    require(before["diff"] == 253 and before["split"] == {
        "command": 251, "node_modules/.modules.yaml": 1, "node_modules/.package-map.json": 1
    }, "original differences")
    require(record["oldFilter"]["pickedStagePath"] == 251, "original resource filter")
    after = record["afterFilter"]
    require(after["pickedShims"] == 251 and not any(after[k] for k in
            ("pickedStagePath", "scriptsWithStagePath", "pickedMetadata", "dangling")), "resource filter")
    require(record["moved"] == dict(shims=251, references=1506, syntax=True, rootAbsent=True,
                                    yaml="4.3.2", dsh="0.1.2-rc.1", metadataAbsent=True), "relocation")
    require(record["notices"]["copied"] == 46 and record["notices"]["supplemental"] == 1, "notices")
    require(all(s["tests"] == s["pass"] == n for s, n in
                [(record["tests"]["notice"], 1), (record["tests"]["packages"], 7)]), "tests")
    print("Source pins and recorded build comparisons agree.")
    if tree:
        tree = tree.resolve(strict=True)
        for key, expected in groups.items():
            require(fingerprint(tree / key) == expected, key)
        print("All 260,296 entries in the supplied tree match.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--tree", type=Path, help="Directory containing dist and .stage")
    verify(parser.parse_args().tree)
