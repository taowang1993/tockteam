# Full-Size Parallel Hash Attempt

The 64-job CPU run stopped at its preset memory guard after creating and checking the fixture. **It produced no timed samples and no full-size throughput result.** The native hashing method was not called in this attempt. The earlier 128 MiB result remains separate, and the saved-menu pause remains **735.324 ms**.

The full objective remains incomplete: 37 requirement groups, 131 clauses, exactly three exclusions, and the approved extra launcher controls. This report adds a failed-attempt record; it does not close the performance spike or any product acceptance gate.

## Actual Outcome

The fresh owner was created at execution commit `01a3564e3194475c54ac5abb683c8837db602184`; product source remains `e78fb59dd37f3c8fab007af59a57cff6dcfd633f`. The creator reused the exact 80,784-byte CPU module `394f999d3b7c0c3873712cfd60fa0288d326d517e5e7f0fc61f49f402635b599` and its existing 89-check receipt. Those native checks were not rerun or recompiled.

The worker allocated 64 distinct synthetic jobs with 128 files each: **8,192 files, 1,069,661,386 file bytes, and 1,069,854,570 framed bytes**. All 64 product-reference digests matched the independently framed Node digests. There were 32 ordinary and 32 executable jobs. This was preparation and parity checking, excluded from benchmark timing.

The after-parity check returned **85,245,952 free bytes**, below the **536,870,912-byte floor**. The worker stopped before starting a sample. Its experimental CPU addon was initialized, but no native `digestJobs` call occurred. The raw result keeps `checksPassed`, `complete`, `materialGain`, and `oneGiBWorkingSetMeasured` false. The summary records the speedup gate as unevaluated. No retry, lowered floor, forced memory clearing, or replacement benchmark followed.

## Resource Readings

| Boundary | Available Bytes | Free Bytes | RSS Bytes |
| --- | ---: | ---: | ---: |
| Before Owner Creation | 24,552,374,272 | 965,705,728 | 399,540,224 |
| Before Allocation | 24,844,746,752 | 1,335,672,832 | 451,608,576 |
| After Fixture | 24,844,746,752 | 1,335,672,832 | 1,523,548,160 |
| After Parity | 24,634,556,416 | 85,245,952 | 1,523,679,232 |

Total memory was 68,719,476,736 bytes. The process constraint API returned zero, recorded as unknown. RSS stayed below the 2 GiB cap and available memory stayed above 4 GiB; the free-page floor caused the refusal. These are dynamic API readings, not memory reservations. The receipts do not establish why the free-page count fell or why the first two worker readings were identical.

The separately reviewed policy uses both counters. In the exact Node 24.20.0 Darwin implementation, available memory includes free, inactive, and purgeable pages; free memory counts free pages. See [Node process API](https://nodejs.org/download/release/v24.20.0/docs/api/process.html#processavailablememory) and [bundled Darwin libuv source](https://github.com/nodejs/node/blob/v24.20.0/deps/uv/src/unix/darwin.c#L92-L129). The earlier attempt's 2 GiB free-memory guard and decline remain unchanged.

## Cleanup and Preserved Evidence

The supervised phase exited **1** because the driver rejected the incomplete measurement. The saved phase error and both guard-error records remain intact. One new measurement actor was captured and closed; cleanup, final inspection, HOME preservation, and removal of the exact temporary root passed. No unresolved, remaining-owned, unowned-marker, or unowned-group rows remained, and no new SecurityAgent was observed. These are bounds on observed process custody, not an exhaustive global-process or same-user security guarantee.

Five exclusive mode-0600 progress files were written: before native load, before allocation, after fixture, after parity, and terminal. The largest is 20,114 bytes. The exact terminal checkpoint and partial measurement preserve the failed reading. A hard exit could still lose an active batch or leave its newest file incomplete; only earlier completed checkpoints are claimed as the recovery boundary. This run did not exercise an abrupt exit.

The saved-FS analysis passed after the run and checked all 1,057 selected source pins, 225 build-output entries, 3,428 Node-header entries, 1,774 C++-header entries, SDK links, module/reuse pins, and the five checkpoints. It did not rerun a benchmark, query retired process identifiers, or establish complete system-SDK or full staged-dependency provenance.

## Confirmed Findings and Review

Confirmed product findings: **0**. Confirmed tooling findings: **2**, both fixed before their affected step.

1. **P2 — An abrupt worker exit could lose completed timings held only in memory.** The new measurement function and driver now synchronously checkpoint outside timed calls before allocation and after each completed or failed batch. Writes are exclusive, bounded to 100 files of at most 512 KiB each, and fsynced and closed before another batch. Eight tiny control-flow scenarios passed, including checkpoint and terminal-checkpoint failures; the actual run wrote five valid setup/terminal checkpoints. The control checks used 65 actual payload bytes and stubbed workload, native, digest, resource, and clock dependencies. They are not native, full-size, throughput, or crash-durability tests.

2. **P2 — Mutable report inputs lacked equality checks against the packed evidence.** The assembler now validates the pinned gzip, its raw checksum and full file index, binds owner bytes to both locator and archive, and compares each copied packed source byte-for-byte before creating the report directory. No actual data discrepancy was observed. The guards were added before the first assembly; the portable verifier independently checks the finished artifacts and inherited ledger.

Independent prelaunch and post-run reviews applied all three references: simplification, security/hardening, and performance. The final reviews found zero remaining launch blockers and zero evidence-integrity findings. The resource refusal is an unverified performance gate, not a product bug.

## Evidence and Verification

[Partial Measurement](measurement.json), [Driver Receipt](driver-receipt.json), [Supervisor Receipt](supervisor-receipt.json), [Saved-FS Summary](summary.json), [Decision](decision.json), [Pre-Owner Resources](pre-owner-resources.json), [Control-Flow Receipt](control-checks-result.json), [Post-Review](post-review.md), and [Artifact Checks](checks.json).

The gzip contains **92 exact raw files**, including both this run and the reused native-check owner, frozen sources, logs, phase errors, checkpoints, and execution receipts. It is 1,249,204 bytes, SHA-256 `0d89e2b5ffd6b690b28d45357ec279c11a6101ff7bff7b9af342e3d1c939f088`; decompression yields 7,745,577 bytes. The older failed attempts and limited benchmark remain in the [previous report](../2026-11-01-raycast-parallel-hash/report.md).

The portable verifier reads saved artifacts and source files only. Use the staged Node with `verify-full-parallel-hash-attempt.mjs <repository-root>`; do not execute the packed workload to verify this archive. The execution receipts preserve the exact commands and exits for the control check, owner creation, supervised attempt, saved-FS analysis, and packer. The full-size speedup gate remains unchanged: median at most 0.60 of Node, every paired sample faster, and maximum native-four batch at most 50 ms. It was not evaluated.

The new compatibility ledger preserves every inherited field and all 276 previous verification values, adding only this attempt and its current-attempt pointer for 277 values. Source, requirement, exclusion, invariant, audit, and completion dispositions remain unchanged. No product integration, app launch, GUI/native-menu, installed-app, provider, human, or whole-goal acceptance is claimed. The full-size throughput question and the 735.324 ms saved-menu pause remain open.
