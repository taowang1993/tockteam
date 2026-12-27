# TockLauncher Coverage Reconciliation

December 27, 2026 · [Source catalog](../2026-12-18-raycast-overnight/compatibility.json) · [Test results](cases.json) · [Verification record](../2026-12-26-launcher-verification/report.md)

**All 250 named source tests passed at `dcbe23f5`.** The [catalog](../2026-12-18-raycast-overnight/ledger.json) defines 131 clauses in 37 groups. Passing a test supplies evidence for its stated behavior. Desktop use, installation, human acceptance and release each need their own evidence.

## Named Tests

I checked each exact title against the retained December 26 results. The main suite accounted for 237 titles. Nine focused files had 158 passing tests, including the other 13 named titles and nine already counted in the main suite. The two runs shared an identical 208-file build manifest. The main suite reported 7,926 passes and 48 skips. The [earlier review](../2026-12-26-launcher-verification/results.json) accounts for 45 skips in separate checks and leaves three optional service checks unrun.

The [extract](cases.json) records the originating log digest and one-based line number for each pass. Match the exact title to the catalog to find its test file. The main suite reports titles, so the file association uses title uniqueness across the catalog. Focused results also match the file passed to the test runner. Raw logs remain private.

## Confirmed Findings

**0 confirmed product defects** in this reconciliation.

## Verification

Run `python3 -IB .beads/reports/2026-12-27-launcher-coverage/verify.py` from the repository root with local history available. It checks the saved evidence and its relationships. It cannot recreate the private logs, rerun CI or grant release approval.
