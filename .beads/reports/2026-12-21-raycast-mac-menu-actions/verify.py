"""Check the saved Mac Menu Actions measurements offline with Python 3."""

import hashlib
import json
import re
import subprocess
from datetime import datetime
from pathlib import Path

here = Path(__file__).resolve().parent
repo = here.parents[2]
data = json.loads((here / "results.json").read_text())
source, tests = data["source"], data["tests"]
assert data["issue"] == "tockteam-qwzg.8.14.2"
assert not data["physicalKeyboard"] and not data["spokenVoiceOver"]
assert source == "c4e40f583d7e3de7c5438c563a29f63cd86a7a73"
assert tests == "bdbc36206ba05c4bf264f11a45533277ebec32e5"
earlier = "6b6eeaf6ea9ef1e2b9cc8002ba0e1c832455d209"


def git(*args):
    return subprocess.check_output(["git", *args], cwd=repo)


def check_inputs(run):
    for path, digest in run["inputs"].items():
        if path.startswith(("src/", "tests/", "scripts/")):
            content = git("show", run["revision"] + ":" + path)
            assert hashlib.sha256(content).hexdigest() == digest, path


assert git("diff", "--name-only", source, tests) == b"tests/user-raycast-menu-prepared-controller.test.ts\n"
assert git("diff", "--name-only", earlier, source, "--", "src") == b"src/user-raycast-menu-action-keys.ts\n"
assert data["build"]["matchingOutputs"] == 208
assert data["focused"]["pass"] == data["focused"]["tests"] == 225
assert [fix["case"] for fix in data["fixes"]] == ["button", "popup", "selection"]
for fix in data["fixes"]:
    assert fix["red"]["fail"] and fix["green"]["fail"] == 0
    assert fix["red"]["tests"] == fix["green"]["pass"]

package = data["signed"]
assert package["adHoc"] and not package["appLaunched"] and package["revision"] == source
assert all(re.fullmatch(r"[a-f0-9]{64}", value) for value in package["hashes"].values())
assert set(package["fixtures"]) == {"titles", "symbols"}
for name, fixture in package["fixtures"].items():
    assert fixture["workersRetired"] == 4 and fixture["removed"]
    rows = fixture["checks"]
    assert [row["label"] for row in rows] == ["Standard Action", "Option Action", "Another Action", "Nested Action"]
    for row in rows:
        assert row["button"] == row["popup"] == ("Menu Check" if name == "titles" else "Mac Menu Actions")
        assert row["submenu"] == "More Actions"
        assert row["optionTitle"] == ("Option Action" if name == "titles" else "")
        assert row["after"] == row["label"].split()[0] + " Recorded"
        assert row["sends"] == row["outcomes"] == row["metadata"] == row["writes"] == 1
        assert row["staleSends"] == 0

keys = data["shortcuts"]
check_inputs(keys)
assert keys["localOnly"] and keys["revision"] == source
assert keys["callbacks"] == [17, 17, 0, 17] and keys["forwards"] == 17
assert len({(key["code"], key["flags"]) for key in keys["keys"]}) == 17
for label, revision, modes, rounds, menus, matches, sends, hints in [
    ("longRun", earlier, 8, 1350, 20, 65, 43, 1),
    ("expandedRun", source, 12, 3, 35, 113, 44, 4),
]:
    run = data[label]
    check_inputs(run)
    assert run["revision"] == revision and len(set(run["modes"])) == modes
    for row in [*run["samples"], run]:
        n, remainder = divmod(row["cycles"], modes)
        assert not remainder and row["closed"] == row["cycles"]
        assert row["menus"] == menus * n and row["matches"] == matches * n
        assert row["dispatched"] == sends * n and row["expectedHints"] == hints * n
        assert row["cancelled"] == n
    assert run["cycles"] == run["created"] == rounds * modes
    assert run["detachedKeys"] == run["menus"] * 4
    # Cleanup receipts are recorded to whole seconds.
    finished = datetime.fromisoformat(run["time"].replace("Z", "+00:00"))
    assert datetime.fromisoformat(run["removed"]) >= finished.replace(microsecond=0)
assert data["longRun"]["elapsedMs"] >= 26_997_000

suite = data["regression"]
assert suite["firstRevision"] == earlier and suite["followupRevision"] == tests
assert suite["files"] == 951 and suite["passes"] == 7209
assert suite["conditional"] == suite["enabled"] + len(suite["unrun"]) == 47
assert suite["enabled"] == 38 and suite["nested"] == 8
assert sum(batch["passed"] for batch in suite["batches"].values()) == 7209 + 38 + 8
assert sum(batch["skipped"] for batch in suite["batches"].values()) == 47
assert suite["namedCases"] == {"normal": 237, "configured": 13}
assert data["cleanup"]["idle"] and data["cleanup"]["removed"]
print("Verified recorded menu checks, pinned source files, counts and cleanup receipts.")
