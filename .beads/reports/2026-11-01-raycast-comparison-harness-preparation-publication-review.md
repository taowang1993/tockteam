# Comparison Harness Preparation Publication Review

## Scope and Verdict

Reviewed the published report, evidence manifest, operations record, package and public-import inventories, preserved proof files, sibling checks record, and the publisher source. The review applies the simplification, security and hardening, and performance perspectives.

**Current confirmed findings: 0.** The 75-file publication matches its saved evidence and checksum records. This accepts the bounded publication only; it does not approve the unfinished harness-to-IPC integration or the broader comparison run.

## Evidence Reviewed

- Published report: `report.md`, SHA-256 `7caae45e3b1cea63d6e5230ec5f23eb93827ffa24020937c90d6730998dc2951`.
- Published evidence: `evidence.json`, SHA-256 `00a94e827096e8a1e4ec80bbd9c82453a347817161139b97c916baedaa1cfbd2`.
- Published operations record: SHA-256 `4016f902bedd01eb4dd6690ab5795d6a4af05d0be7318a7382e0c65015d748de`.
- Sibling publication checks: 209,502 bytes, SHA-256 `c4caad307c4134c887eaec68bfe3ad013c6b329b43b5c8db404b14f1c812cc11`.
- Publisher: 113,221 bytes, SHA-256 `9ffb49e6fb2161e03f383b90a961ed1dda1541a2b4906a33f44042a5f1005f08`.

The saved publisher result `2b9d35` exited 0 and reports 75 files, 59 proof files, and 73 artifacts. Its evidence size and digest match the published file. The saved external checksum result `27c8fe` exited 0 with all 74 checksum entries marked `OK`. The sibling checks record preserves these original results and records `producerCodeEvaluated: false` and `fullGoalComplete: false`.

## Claim and Boundary Review

The report separates the actual IPC baseline RED (`904c28`) from the controlled lifecycle RED/GREEN pair (`3a4d56` / `c2c476`). It does not describe the baseline as an actual-harness Green: the child completed and its 19 checkpoint acknowledgements retired, but the collected baseline produced 1/1 observations against the future harness contract’s 7/9 expectation. The controlled pair exercised only the extracted lifecycle body with injected in-memory ports; it did not import the app or create a real fixture, comparison child, or IPC session.

The report also keeps the three runs’ totals separate from the source and dependency inventories. The public import inventory records 130 files and 397 literal edges, with 91 conservatively reachable entries. Package preparation records 46 files, 12 roots, 14 aliases, and 51 resolutions. It discloses the three agent-reported nonrecursive `ls -la` listings during alias discovery and says the independent review verified only pinned files, alias targets, and entry/edge resolutions. It appropriately disclaims complete runtime closure and package-origin authentication.

The publisher stores archived producer and audit programs as data, validates and copies pinned records, and does not evaluate those programs. The package and source records do not establish live origin, current custody, or cleanup authority; the sibling checks explicitly leave those claims false. This is an appropriate limit for this evidence bundle.

## Historical Findings and Open Work

The report records two historical private P2 issues as fixed: the reproduced setup/disposal race and a fixture-basename mismatch found before module execution. It records one P3 fake-directory callback issue fixed before execution. Earlier test-draft expectation/title corrections are also identified as preparation issues, separate from the behavioral REDs. I found no evidence in this publication that promotes those draft issues to product findings.

Product findings in this review: 0. The actual harness-to-IPC integration remains unfinished; the source inventory does not claim complete package runtime closure; the seven assessment controls remain false; and the full comparison objective remains open. The published hashes establish byte consistency for the saved package, not operation-origin authentication or live custody.

## Review Limits

This was a read-only review of saved files and metadata. I did not execute or import archived producers, tests, publisher, or audit programs, and did not inspect old actors. The conclusion is limited to the published package and its claims.
