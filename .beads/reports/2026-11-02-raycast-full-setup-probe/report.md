# Full-Recipe Setup Probe

The one approved setup-and-disposal attempt at source head e70fc8741164f568fdafa8623f3b9046bbbcf77c was unsuccessful. Its 84th resource check observed 465,174,528 bytes of free memory (443.625 MiB), below the unchanged 512 MiB floor. The worker stopped, removed its known partial fixture through its creator-owned receipt, and closed without a signal or forced stop. No retry was made.

This checkpoint verifies resource refusal, saved evidence, and partial-fixture cleanup. Successful full setup, comparison, and the existing 735.324 ms performance issue remain open.

## Observed Result

| Observation | Result |
| --- | --- |
| Resource checks | 83 passed; the 84th refused at setup-current |
| Available memory / process RSS at refusal | 25,270,894,592 / 427,507,712 bytes |
| Last emitted installation strides | 8, 16, 24, 32 |
| Full 64-install / 8,125-record recipe | Incomplete |
| Generated variant stage | Not reached |
| Setup ready / comparison instantiated | False / false |
| Partial receipt | 15,335 files, 163 directories, 2,012,805,321 bytes, zero symlinks |
| Creator-reported removal | Same 2,012,805,321 bytes |
| Actual child close / parent quiescence | Observed |
| Digest / measurement / addon attempts | Zero |
| Benchmark result | None |

The setup deadline still passed at 68,874.116625 ms under its 45-minute budget. That is an admission-clock observation, not a benchmark. The fixed 60-minute overall budget and all memory/disk floors were preserved. These readings do not establish why free memory declined.

The frozen source and recorded dependency pins matched before and after the attempt: 26 work modules, 131 public-source files, 46 package files, 14 aliases, 12 package roots, 51 retained resolution records, module-format boundaries, Node runtime, and ledger. This is not a complete runtime-closure or package-origin-authentication claim. Product head e78fb59dd37f3c8fab007af59a57cff6dcfd633f and ledger SHA-256 09957d93a0020a88510b35d7518394b6290d77fea6c99e8d938bfa92aa3e1257 were unchanged.

## Cleanup and Transport

The child settled setup before disposal. Its witness remained healthy, reported no open descriptors, file handles, or pending operations, restored its hooks, and issued a complete receipt for the observed partial tree. That partial receipt was sealed and removed; it does not establish full fixture readiness.

Eight checkpoint requests, acknowledgements, and send callbacks retired. Child coalescer/client drains completed. The parent drain remained rejected with “Setup worker reported an interrupted attempt”; this is retained separately from callback retirement and process close. The parent removed only its own empty temporary directory, closed its log descriptors, and removed its listeners. It never acquired fixture cleanup authority.

Analysis and later verification read saved records only. They did not inspect the retired cache fixture or query retired PIDs or tool handles.

## Source Corrections Before the Attempt

Four private tooling issues were fixed before the affected runtime:

- Failure evidence now retains and hashes only a bounded own-data message prefix. It does not evaluate an Error stack or buffer/hash the complete message.
- A narrow console bridge converts the recipe’s exact seed-progress messages into correlated frames and restores the original console binding before cleanup. Four frames were exercised before this refusal; all eight were not reached.
- The full owner now uses an emitter restricted to its exact pinned cache fixture and private-src child. The previous work-only emitter is preserved. The new scope has pure/source evidence; this run stopped before actual variant emission.
- Missing child observations remain null in launcher02. They are not reported as observed negative lifecycle facts.

The scope correction changed only the owner’s emitter import/call and the new emitter’s destination checks; its original source transformations were preserved. Parent03 and child05 are the selected actor sources. Earlier drafts remain as history and were not launched.

## Validation and Provenance

The failure-summary component passed its latest four pure cases. Its genuine red/green primary is unchanged; the RED stopped at its first assertion. The scope component passed its unchanged one-case primary after a controlled RED projecting the old work-only restriction. It did not reproduce a physical emitter or product failure.

The five pure profiles retain 31 proof leaves and 20 original native API returns: eight historical test executions, six passes, and two controlled REDs. The current component checks total five passing cases. The prior 13-case progress-coalescer checkpoint at e70fc874 remains a separate companion; it was not replayed.

The actual attempt retains its original invocation, two intermediate polls, and terminal return, ten raw frames, eight request-bound checkpoint receipts, and 84 saved resource rows. The finite analyzer replayed those saved values through the pinned pure policy, reproducing one expected refusal without sampling the host.

All three review perspectives were applied to source, launch scope, cleanup, and the finite result. No current source or product finding remains. Superseded metadata is retained: imprecise closure02 timestamps/head were corrected in closure03; an ambiguous launch-review label was clarified in review02; a malformed post-review write and a later note with unrelated provenance annotations were preserved, with the selected Root03 correcting only those annotations. Historical source-capture false flags and the old failure-history wiring flag describe their capture time.

The portable checker draft was corrected before its first execution: nested guard-state fields, scope-profile return handling, historical RED stub expectations, and historical metadata joins were aligned with the saved schemas. File and directory identity checks were strengthened. The original draft remains unexecuted; these were verifier-source findings, not workload or product failures.

## Retained Artifacts

- [Finite analysis](analysis.json), [evidence summary](evidence.json), and [original attempt records](probe/terminal.json).
- [Raw worker frames](probe/child-stdout.ndjson), [parent result](probe/parent-result.json), and frozen sources under probe/sources/.
- Pure histories under pure/failure/ and pure/scope/, with their original snapshots and native returns.
- Source and launch reviews under reviews/, source drafts under source-history/, and pinned dependency records under dependencies/.

The bundled verify.mjs checks retained bytes and metadata joins using Node core only. It does not import captured work modules, rerun tests, sample resources, launch a child, or repeat fixture cleanup. The manifest and SHA256SUMS describe the exact bundle.

The finite failed-attempt checkpoint does not complete the parent comparison, full successful setup, native/performance work, installed acceptance, or the full 37-group / 131-clause goal with exactly three exclusions and approved extras.
