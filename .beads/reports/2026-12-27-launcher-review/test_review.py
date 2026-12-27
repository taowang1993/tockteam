"""Run offline with python3 -IB path/to/test_review.py."""
import json
from pathlib import Path
import runpy
import unittest
from unittest.mock import patch

HERE = Path(__file__).resolve().parent
review = runpy.run_path(str(HERE / "verify.py"))
coverage = review["coverage"]
content = review["content"]


class Review(unittest.TestCase):
    def test_centered_modal_pixels(self):
        check = review["compare_centered"]
        dark, mint = bytes([20, 20, 20, 255]), bytes([192, 255, 238, 255])
        native = mint + dark + dark + mint
        # A 2 × 2 dialog inside a 4 × 4 review at the same device scale.
        larger = dark * 5 + native[:8] + dark * 2 + native[8:] + dark * 5
        self.assertEqual(check(native, (2, 2), larger, (4, 4)), 4)
        for actual, size in [(larger[4:] + dark, (4, 4)), (larger[:-1], (4, 4)),
                             (larger + dark * 4, (5, 4)), (dark * 16, (4, 4)),
                             (dark, (1, 1)), (larger[:27] + b"\x00" + larger[28:], (4, 4))]:
            with self.subTest(size=size), self.assertRaises(ValueError):
                check(native, (2, 2), actual, size)

    def test_separate_icon_observations(self):
        data = json.loads((HERE / "icons.json").read_bytes())
        check = review["check_icons"]
        check(data)
        proof = data["inspection"]
        for target, key, bad in [
            (data["attempts"][0], "removed", False), (data["attempts"][2], "exit", 0),
            (data, "clipboardUsed", True), (proof["menu"], "during", False),
            (proof["menu"], "after", True), (proof["menu"], "attached", False),
            (proof, "jsTransitions", True), (proof["modal"], "modal", False),
            (proof["modal"], "parentFocused", True), (proof["modal"], "frame", [520, 420]),
            (proof["modal"], "sourceMatched", False), (data["dismissed"], "closed", False),
            (proof["samples"][0], "rgba", [0, 0, 0, 255]), (proof, "errors", ["Error"]),
            (data["pictures"]["menu.png"], "tinted", 0),
        ]:
            with self.subTest(key=key), patch.dict(target, {key: bad}):
                with self.assertRaises(ValueError):
                    check(data)

    def test_mac_observations(self):
        check = review["check_mac"]
        data = json.loads((HERE / "checks.json").read_bytes())
        check(data)
        edits = [
            (data["layouts"]["root"]["cleanups"][1], "refresh", "", "Stage mismatch"),
            (data["layouts"]["mac"]["notices"], "c206941f", [], "Staged notice"),
            (data["desktop"], "focus", 1, "Desktop checks"),
            (data["commands"], "liveTranslation", True, "Observed command limits"),
            (data["commands"]["reports"]["color"], "removed", False, "Install cleanup"),
            (data["commands"]["captures"][0], "scene", "actions", "Screenshot text"),
            (data["commands"]["captures"][2], "textSha256", "", "Screenshot text"),
        ]
        for row, field, invalid, message in edits:
            with self.subTest(field=field), patch.dict(row, {field: invalid}):
                with self.assertRaisesRegex(ValueError, message):
                    check(data)

    def test_native_copy_refusal(self):
        data = json.loads((HERE / "copy.json").read_bytes())
        check = review["check_copy"]
        check(data)
        receipt = data["receipt"]
        proof = receipt["evidence"]
        for target, key, bad in [
            (data, "source", "stale"), (data, "operation", "clear"), (data, "scope", "simulated"),
            (data, "productionFiles", {}), (data, "testFiles", {}), (data, "deletedAt", data["recorded"]),
            (data["jobs"]["clipboard-refusal"], "conclusion", "failure"),
            (data["jobs"]["cleanup"], "conclusion", "skipped"), (receipt, "revision", "different"),
            (receipt, "retired", False), (receipt, "removed", False), (proof, "unchanged", False),
            (proof["control"], "result", "refused"), (proof["denied"], "lookup", 1102),
            (proof["denied"], "result", "accepted"), (proof["recovery"], "result", "refused"),
        ]:
            with self.subTest(key=key), patch.dict(target, {key: bad}):
                with self.assertRaises(ValueError):
                    check(data)

    def test_record(self):
        saved = json.loads((HERE / "coverage.json").read_bytes())
        self.assertEqual(coverage(), saved)
        self.assertEqual((saved["clauses"], saved["groups"]), (131, 37))
        self.assertEqual((saved["files"], saved["citations"], len(saved["changes"])), (798, 510, 5))
        self.assertEqual(sum(r["records"] for r in saved["installs"].values()), 27)
        self.assertEqual(sum(r["packages"] for r in saved["installs"].values()), 7)
        self.assertIs(saved["documentationAccepted"], True)
        self.assertIs(saved["releaseApproved"], False)
        self.assertEqual(saved["nativeGaps"], [])
        self.assertEqual(saved["copyEvidenceSha256"], review["digest"]((HERE / "copy.json").read_bytes()))

    def reject(self, overrides, message):
        def patched(name, *args):
            if not args and name in overrides:
                return overrides[name]
            return content(name, *args)

        with patch.dict(coverage.__globals__, content=patched):
            with self.assertRaisesRegex(ValueError, message):
                coverage()

    def test_documentation_bound_to_reviewed_bytes(self):
        for path in (review["LIMITS"], review["CREDITS"]):
            with self.subTest(path=path):
                self.reject({path: content(path) + b" changed"}, "documentation decision")

    def test_inconsistent_installation_evidence(self):
        path = "scripts/ueli/evidence/installed-linux.json"
        catalog = review["CATALOG"]
        for case in ("revision", "notice", "missing", "digest", "cleanup"):
            with self.subTest(case=case):
                report = json.loads(content(path))
                deb = report["installed"]["deb"]
                if case == "revision":
                    report["sourceCommit"] = review["EVIDENCE"]
                elif case == "notice":
                    deb["package"]["noticesVerified"] = False
                elif case == "missing":
                    del deb["reinstall"]["package"]["noticesVerified"]
                elif case == "cleanup":
                    report["cleanup"]["temporaryInstallRemoved"] = False

                rows = json.loads(content(catalog))
                data = json.dumps(report).encode() + b"\n"
                # Keep every other digest consistent so the intended check must fail.
                for row in rows["rows"]:
                    if row["platform"] == "Linux" and case != "digest":
                        row["evidence"]["reportSha256"] = review["digest"](data)
                msg = {"revision": "^Linux$", "notice": "Linux notices", "missing": "Linux notices",
                       "digest": "Linux report digest", "cleanup": "Linux cleanup"}[case]
                self.reject({path: data, catalog: json.dumps(rows).encode()}, msg)


if __name__ == "__main__":
    unittest.main(verbosity=2)
