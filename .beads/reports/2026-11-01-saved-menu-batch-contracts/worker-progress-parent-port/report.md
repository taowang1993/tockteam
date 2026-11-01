# Worker Progress Parent Port and IPC Evidence

The parent progress port now persists a checkpoint before sending its acknowledgement and waits for the native send callback before completing delivery or drain. It retains the original failure, seals a draining channel, bounds pending requests, and prevents reentrant writes from producing an outer acknowledgement. Its ports accept a trusted synchronous writer and a callback API that returns a boolean.

The final composed check passed **61/61 tests**, with no skipped, cancelled, TODO, or failed tests. The exact selectors cover the progress server (15), client (20), real small checkpoint writer (2), parent port (22), and actual first-party Node IPC (2). The saved terminal result is chunk `321a08`; its source postflight is `63b004`. Neither result is a benchmark.

In the successful IPC case, the parent wrote and reread two checkpoints before the child received their acknowledgements and continued. In the changed-owner case, the writer refused before creating a checkpoint or sending an ACK. A correlated stop message made the child abort its request, drain the native send callback, and disconnect its own endpoint. The parent observed the real child `close` event, retired its release/stop/ACK callbacks, and removed only its owned listeners before deleting its private TMP and fixture roots. The final gate removed four known-receipt fixture roots (2,564 bytes) and two TMP roots without a forced signal.

## Historical Results

| Stage | Tests | Passed | Failed |
| --- | ---: | ---: | ---: |
| Five pure parent-port cycles | 67 | 25 | 42 |
| Initial unwired IPC RED | 2 | 0 | 2 |
| First IPC GREEN attempt | 2 | 1 | 1 |
| Corrected IPC GREEN | 2 | 2 | 0 |
| Final composed gate | 61 | 61 | 0 |
| Total | 134 | 89 | 45 |

The initial IPC GREEN attempt exposed a private harness shutdown failure. Parent-initiated disconnect in the pinned Node runtime left its child-close accounting at three of four, after exit and both stdio streams had closed. A separate one-child diagnostic reproduced that mismatch without progress ports, a writer, or a filesystem fixture. It correctly recorded `actorCloseClaim: false`; its exit zero records reproduction of the bug. The corrected child-initiated shutdown passed both the narrow IPC check and the composed gate.

The earlier failed attempt retains two directories under `saved-menu-worker-progress-ipc-01-green.noindex`: the owner-replacement fixture ending `877c27ca-7609-4a96-8107-be57b54ab179.noindex` and the TMP directory ending `d5ae8bbb-9e52-4956-8594-b3ae76e79a6f.noindex`. Their original complete cleanup receipt was not retained outside the ended test worker. They have no cleanup authority and are excluded from the archived proof leaves. Later checks compared only their shallow directory identities; they did not enter or adopt them.

Two harness issues were corrected before IPC execution: exact owned-listener retirement and a 30-second outer timeout exceeding the bounded cleanup path. A stale release variable in an unexecuted shutdown draft was also corrected before execution. The first read-only archive inspector then misclassified ACKs from the successful half of the failed GREEN run; its failed return and exact source are retained, and the corrected inspector verifies those two ACKs. Independent archive review then identified a missing exact join between the unconfirmed actor, the fixture-preserved event, and the two pinned preserved directories. The corrected inspector now requires those associations and rejects any claim that either directory was removed. Its read-only check passed before packing. These are tooling history, not additional producer REDs or product findings.

## Evidence and Verification

The frozen source HEAD is `6f6da5e43097700b265d598ea8bd14a61a01ecb5`; the product checkpoint remains `e78fb59dd37f3c8fab007af59a57cff6dcfd633f`. Node v24.20.0 (arm64, ABI 137) and the existing compatibility ledger were pinned before execution. The ledger remains unchanged.

The source inspector verifies 171 immutable proof leaves across ten roots, nine bounded historical-inventory documents, ten original-API documents, and the proof specification: 191 base files totaling 1,797,046 bytes. It checks all seven file-identity fields, frozen-copy digests, current final-source identities, 35 byte-exact original API-return joins, test totals, sixteen known path absences, and the two preserved directory identities. It confirms seven historical IPC child closures and preserves one unconfirmed historical close. The independent source/evidence review found zero current and zero product findings.

[proof.json.gz](proof.json.gz) contains the source/test copies, actual returns, reviews, bounded inventories, original API documents, and tooling drafts. [proof-index.json](proof-index.json) records its checksums. Run `node verify-evidence.mjs` in this report directory to check the saved archive and its recorded relationships. That portable check opens only the report's declared files; archived origin paths are inert metadata. It does not execute archived code, authenticate execution origin, or confer current filesystem custody or cleanup authority. The actual terminal packer return is retained separately; an earlier `checksPassed` metadata flag alone is insufficient.

## Remaining Work

The finite parent-port and first-party IPC contract is verified. The comparison worker and collector still need their concrete schema, progress binding, deadlines, resource checks, and a separate launch review. This checkpoint does not invoke the saved-menu comparison workload, the full fixture builder, a native addon, a GUI or installed app, or a performance measurement. The full 37-group, 131-clause goal, its three exclusions and approved extras remain incomplete.
