"""Offline negative checks. Only change in-memory copies of the receipts."""
from pathlib import Path
import json
import runpy
import unittest

HERE = Path(__file__).resolve().parent
api = runpy.run_path(str(HERE / "verify.py"))


def read(name):
    return json.loads((HERE / (name + ".json")).read_bytes())


class EvidenceChecks(unittest.TestCase):
    def test_aggregate_success_cannot_replace_a_case(self):
        record = read("current")
        record["cases"][0] = record["cases"][1]
        with self.assertRaises(AssertionError):
            api["check_runs"](record, None)

    def test_old_installations_cannot_authorize_release(self):
        record = read("current")
        record["released"] = True
        with self.assertRaises(AssertionError):
            api["check_package"](record)

    def test_changed_command_text(self):
        data = read("mac")
        data["commands"]["captures"][0]["textSha256"] = "0" * 64
        with self.assertRaises(AssertionError):
            api["check_mac"](data, read("current"))

    def test_unreviewed_pixel_change(self):
        data = read("mac")
        differences = data["commands"]["pixelDifferences"]
        differences[next(iter(differences))] = [1, 2]
        with self.assertRaises(AssertionError):
            api["check_mac"](data, read("current"))

    def test_runtime_proof_requires_the_signed_worker(self):
        data = read("worker")
        record = read("current")
        signed = api["check_package"](record)
        data["entries"]["child.mjs"] = "0" * 64
        with self.assertRaises(AssertionError):
            api["check_worker"](data, record, signed)

    def test_recovery_requires_a_real_restart_and_sibling_custody(self):
        for key in ("otherUnchanged", "legacyUnchanged", "disk", "readback", "executionMarker"):
            with self.subTest(key=key):
                data = read("recovery")
                cold = data["steps"][4]
                cold[key] = not cold[key]
                with self.assertRaises(AssertionError):
                    api["check_recovery"](data, read("current"))

    def test_timeout_does_not_count_as_a_pass(self):
        data = read("recovery")
        data["first"]["code"] = 0
        with self.assertRaises(AssertionError):
            api["check_recovery"](data, read("current"))

    def test_extra_route_adapter_is_rejected(self):
        data = read("route")
        data["desktop"][-1]["adapter"] = True
        with self.assertRaises(AssertionError):
            api["check_routes"](data, read("current"))

    def test_offline_form_must_hide_the_paths(self):
        data = read("route")
        data["desktop"][-1]["phases"]["privatePath"] = False
        with self.assertRaises(AssertionError):
            api["check_routes"](data, read("current"))

    def test_original_reports_cannot_pass_for_a_later_build(self):
        gate = read("gate")
        gate["release"] = 0
        with self.assertRaises(AssertionError):
            api["check_freshness"](gate)

    def test_a_timer_callback_is_not_a_command_start(self):
        trace = read("refresh")
        trace["runs"]["elapsed"]["counts"]["retry"] += 1
        with self.assertRaises(AssertionError):
            api["check_refresh"](trace)

    def test_a_command_does_not_run_early_after_a_failure(self):
        trace = read("refresh")
        retry = trace["runs"]["timing"]["starts"]["retry"]
        retry[1] = retry[0] + 120_000
        with self.assertRaises(AssertionError):
            api["check_refresh"](trace)

    def test_an_eight_hour_command_cannot_run_in_the_first_seven_hours(self):
        trace = read("refresh")
        trace["runs"]["elapsed"]["starts"]["slow-menu"] = [7 * 60 * 60_000]
        with self.assertRaises(AssertionError):
            api["check_refresh"](trace)

    def test_the_short_run_requires_a_wake_during_the_hold(self):
        trace = read("refresh")
        trace["runs"]["timingElapsed"]["mid"] = 0
        with self.assertRaises(AssertionError):
            api["check_refresh"](trace)

    def test_replay_with_a_missing_test(self):
        data = read("rerun")
        data["runs"]["ci"]["totals"]["pass"] -= 1
        with self.assertRaises(AssertionError):
            api["check_again"](data, read("current"))

    def test_replay_with_a_surviving_process(self):
        data = read("rerun")
        data["retired"] = False
        with self.assertRaises(AssertionError):
            api["check_again"](data, read("current"))


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("Run these checks with assertions enabled.")
    unittest.main()
