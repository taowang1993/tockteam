"""Check the recorded launcher evidence and the local comparison viewer offline."""
from collections import Counter
from hashlib import sha256
import json
from pathlib import Path
import struct
import subprocess

if not __debug__:
    raise SystemExit("Run without -O so all checks are enabled.")

here = Path(__file__).resolve().parent
root = here.parents[2]
reports = here.parent
audit = reports / "2027-01-01-launcher-ui-audit"
release = reports / "2026-12-31-launcher-release-verification"
coverage = reports / "2026-12-27-launcher-coverage"


def data(path):
    return json.loads(path.read_bytes())


def digest(path):
    return sha256(path.read_bytes()).hexdigest()


def git(*args):
    return subprocess.check_output(["git", *args], cwd=root, text=True).strip()


assert digest(here / "evidence.json") == "ba70ec21f32ae0cf09f3c441b419e3084445fe59d9cbebfa503e10c4df4584b3"
proof = data(here / "evidence.json")
source = proof["source"]
assert source == "5ab381da6b6d5abcd24ad5d860f070b2d5776f42"
assert git("rev-parse", source) == source
assert git("diff", "--name-only", proof["fixes"][0] + "^", source).splitlines() == proof["changes"]
assert not proof["releaseApproved"] and not proof["hostedForThisRevision"]

assert digest(here / "keyboard.json") == "f8b7456bc47b0d38c34b8341e996bd7197dad0bdd131441ea8d35d4d17e4df25"
keyboard = data(here / "keyboard.json")
assert keyboard["host"] == "simulated"
dark, light = keyboard["sessions"]
assert (dark["mode"], dark["source"]) == ("dark", proof["fixes"][1])
assert (light["mode"], light["source"]) == ("light", source)
assert dark["started"] < dark["finished"] <= light["started"] < light["finished"]
for session in keyboard["sessions"]:
    assert session["elapsedMs"] >= 4 * 60 * 60 * 1000
    assert session["trials"] == session["invalidated"] == 481
    assert session["pendingKeys"] == {"Enter": 161, "Meta+k": 160, "Meta+1": 160}
    assert session["queries"] == session["trials"] * 2 and session["injectedFailures"] == 120
    assert session["executed"] == 0 and session["checkpoints"] == 17

# Intentional refusals count only as their recorded outcomes.
matrix = data(coverage / "observations.json")["checks"]
commands = data(release / "checks.json")["installed"]["checks"]
earlier = data(reports / "2026-12-30-launcher-final-review/checks.json")["installed"]["checks"]
assert len(commands) == 15 and earlier == commands
for number, command in enumerate(commands, start=1):
    key = f"C{number:02d}"
    assert key == command["id"] and command["status"] == "matched"
    assert command["archiveSha256"] == matrix[key]["digest"]
    assert command["command"] == matrix[key]["command"]
    assert set(matrix[key]["phases"]) == {"boot", "render", "action", "effect"}
assert matrix["H08"]["disposition"] == "skipped"
assert matrix["H16"]["disposition"] == "visual-check-waived"
assert matrix["R06"]["disposition"] == "approval-withheld"
assert data(release / "checks.json")["gates"]["130"] == "withheld"
bulk = data(release / "linear-reminder-result.json")
assert bulk["source"] == proof["prior"]["bulkActionSource"]
assert bulk["result"] == "passed" and bulk["signOut"]["accessDeniedAfterSignOut"]
assert bulk["inbox"]["completeUnreadCounts"] == [2, 2, 2, 1, 1, 0]
assert bulk["inbox"]["confirmedReadIndividually"] == 2 and not bulk["inbox"]["remindersCreated"]
live = data(release / "installed-linear-live.json")
sample = data(release / "installed-linear-samples.json")
assert live["package"] == sample["package"] and len(sample["commands"]) == 5
assert all(c["passed"] and c["repeatReadDenied"] for c in sample["commands"])
assert sum(c["outcome"] == "write confirmed" for c in live["commands"]) == 4
assert sum(not c["automaticSignOutVerified"] for c in live["commands"]) == 2

# Verify prior hosted records at their own revision, even after a refresh.
earlier_build = data(release / "sign-out-checks.json")
assert proof["builtFrom"] == earlier_build["source"]
assert not earlier_build["published"] and not earlier_build["releaseApproved"]
assert proof["prior"]["installationRecords"] == earlier_build["installed"]["records"]
assert sum(proof["prior"]["installationRecords"].values()) == 27
for record in earlier_build["installed"]["reports"]:
    path = "scripts/ueli/evidence/" + record["report"]
    raw = subprocess.check_output(["git", "show", source + ":" + path], cwd=root)
    assert sha256(raw).hexdigest() == record["sha256"]
for run in earlier_build["hosted"].values():
    assert run["source"] != source and run["result"] == "success"
assert proof["prior"]["releaseGate"] == proof["prior"]["localInstallationGate"] == "stale"
checks = proof["checks"]
assert checks["root"]["tests"] == checks["root"]["pass"] + checks["root"]["skipped"] == 8093
assert checks["root"]["fail"] == checks["root"]["cancelled"] == 0 and checks["root"]["pass"] == 8040
assert checks["additionalRuns"] == {"launcher": 135, "contract": 77, "linear": 77}
assert checks["focused"] == 359
cases = data(coverage / "cases.json")["passed"]
assert len(set(c["title"] for c in cases)) == len(cases) == proof["coverage"]["total"] == 250
assert sum(c["run"] == "ci" for c in cases) == proof["coverage"]["fullRun"] == 237
assert proof["coverage"]["supplemental"] == 13

package = proof["mac"]
assert package["static"] and not package["signedBuildLaunched"]
assert package["signature"] == "adhoc" and package["noticesVerified"]
assert package["assets"] == 66 and package["distFiles"] == 150
assert package["changedRuntime"] == ["dist/launcher.css", "dist/launcher.js", "dist/splash.html"]
assert package["matching"] + len(package["webOnly"]) == package["compared"] == 208
assert len(package["webOnly"]) == 12 and all(k.endswith(("client.js", "client.js.map")) for k in package["webOnly"])
gallery = proof["gallery"]
assert package["packagedOutputs"]["launcher.css"] == gallery["css"]
assert gallery["views"] == {"checks": 206, "settings": 88, "alert": 8, "hud": 4}
assert gallery["positionChanges"] == 0 and gallery["viewerChecks"] == 42
assert gallery["viewport"] == [1512, 949] and gallery["scale"] == 2 and gallery["skin"] is None
assert sum(s["views"] for s in gallery["skins"].values()) == 918
assert sum(s["sampledElements"] for s in gallery["skins"].values()) == 11082
original = data(audit / "evidence.json")
samples = {(row["case"], row["label"]): row["ratio"] for row in original["contrast"]["samples"]}
assert len(samples) == len(gallery["contrast"]) == 30 and sum(v < 4.5 for v in samples.values()) == 9
for case, label, before, after in gallery["contrast"]:
    assert samples.pop((case, label)) == before and after >= 4.5
assert not samples
compared = gallery["packagedComparison"]
assert compared["identicalMetadata"] == 206 and compared["identicalPNG"] == 202
assert len(compared["values"]) == 4
for change in compared["values"]:
    assert change["id"].startswith("tool-uuid-")
    left, top, right, bottom = change["fieldBounds"]
    x1, y1, x2, y2 = change["changedBounds"]
    assert left <= x1 < x2 <= right and top <= y1 < y2 <= bottom

page = here / "index.html"
assert digest(page) == gallery["viewerSHA256"]
records = gallery["records"]
assert Counter(r["id"] for r in records) == dict.fromkeys(["home", "entry", "race-key", "providers", "extension-actions"], 2)
assert len({(r["id"], r["mode"]) for r in records if r["mode"] in ("light", "dark")}) == 10
item_keys = ("id", "mode", "before", "after")
items = [{k: r[k] for k in item_keys} for r in records]
assert "const records = " + json.dumps(items, separators=(",", ":")) in page.read_text()
added = set()
for row in records:
    for key in ("before", "after", "typed"):
        if key == "typed" and row["id"] != "race-key":
            continue
        path = row["before"].replace("race-key", "race-typed") if key == "typed" else row[key]
        f = (here / path).resolve(strict=True)
        assert f.is_relative_to(root) and digest(f) == row[key + "SHA256"]
        assert struct.unpack(">II", f.read_bytes()[16:24]) == (3024, 1898)
        if f.is_relative_to(here):
            added.add(f)
assert len(added) == 9 and set((here / "captures").iterdir()) == added
print("Verified two four-hour keyboard records covering 962 rounds and 1,924 simulated searches.")
print("Verified 306 gallery frames, 918 skin comparisons, 30 contrast samples and 206 packaged comparisons in the record.")
print("Verified the viewer, launcher captures and 15 historical commands. Release approval remains withheld.")
