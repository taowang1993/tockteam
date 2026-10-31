# Plan: Bounded Saved-Menu Snapshot Batches

## Problem and Decision Boundary

Restoring 64 saved menus still has a recorded 735.324 ms host pause. The current code performs a separate fresh final authentication pass and publishes the privately prepared buttons without an intervening await. That contract remains required.

The 128 MiB private hash probe showed a benefit for four joined hash threads. The separate near-1-GiB resident attempt stopped at its memory floor after reference parity and produced zero timed samples. Neither result establishes an end-to-end restoration improvement.

This plan evaluates a new private CPU/filesystem hypothesis: retain up to eight full bundle byte maps at a time and hash those checked maps together. The 64-install fixture stays on disk. Product code, package wiring, installed data, native menus, and the original resident experiment remain outside this investigation. The full 37 groups, 131 clauses, three exclusions, and approved extra controls remain mandatory and incomplete.

Before implementation, an independent architecture/pre-prototype review must reach a documented GO. Before a large fixture, real addon load, or performance run, a separate implementation/launch review must reach GO. A GO for this plan permits only the private experiment; it does not authorize shipping the V8 prototype.

## Existing Source and Reusable Evidence

- `src/user-raycast-install.ts`: `readFiles` preserves file/entry/depth/byte and executable-mode limits. `inspectSnapshot` removes the selection record from the in-memory map, computes the candidate, and compares its exact declared selection. `savedMenuSnapshot` freshly checks trust and saved command/launch state.
- `src/trusted-raycast-artifact-admission.ts`: the existing no-follow file snapshot reader checks descriptor and path identity around full reads. Its implementation and checks must be retained.
- `src/user-raycast-catalog.ts`: `installation` checks membership; `savedMenuSnapshot` checks the namespace after obtaining the installation snapshot. Both boundaries remain.
- `src/user-raycast-desktop-menus.ts`: discovery yields while keeping the batch private; final validation and publication remain one synchronous interval. Generation/close cancellation and accepted-live-menu dedupe remain.
- `scripts/user-raycast-roster-benchmark.mjs`, SHA-256 `0c7ebecc74938d83bd8f530bfb1b795fab3f11eed5b50439265272510a272bd9`: reuse the menu-profile source generator and the wall/event-loop observer, not its entire execution wrapper.
- `scripts/user-raycast-roster-saved-state.mjs`, SHA-256 `0a8a3c904d841ad5e42266d2984c520648fdf60ee4f1411bc8854ed32a702fa0`: reuse public-API state seeding, the counting native port, and the identity/full-content inventory and removal helpers after inspecting their actual code.
- Existing fixture: 64 keyed installations plus an inactive legacy installation, current/previous/source bundles near the existing file/byte caps, 64 saved buttons, and the existing subtitle/preference data. The saved receipt totals 3,292,041,188 disk bytes. Preserve that workload for a comparison with the existing fixture; do not silently omit unrelated state to shorten setup.
- Existing CPU module: 80,784 bytes, SHA-256 `394f999d3b7c0c3873712cfd60fa0288d326d517e5e7f0fc61f49f402635b599`; native source `63c98f6e78caaa290209dcd63dfc6fbdb695b602e10bd29aea271d56e5afa5ad`. Reuse only after verifying its original private owner, compile receipt, 89-check receipt, current Node/ABI/configuration, and module bytes. No recompilation or repeat of those unchanged 89 checks is planned.

Historical drivers, full-I/O preloaders, and GUI wrappers are evidence to read. Their presence grants no launch authority. Do not run the whole roster benchmark, old supervisors, raw/main-display wrapper, or previously completed profiles merely for a fresh receipt.

## Private Variant and Source of Truth

The current repository source and its selected pins remain the source of truth. Produce frozen, deterministic private copies of the install, catalog, and desktop-menu modules. Record the exact original bytes, derived bytes, transformation, and diff before importing a private copy. Repository source is not patched or replaced.

Keep all other imports bound to the same original first-party modules. In particular, the private install copy and framing helper must share the original `user-raycast-file-modes.ts` module instance and its executable-mode bookkeeping. A second bundled copy with a different WeakMap is not an acceptable substitute.

The private install copy separates capture from completion at the current snapshot boundary:

1. Capture uses the unchanged full checked reader and selection parsing. It creates an opaque, creator-bound, single-use capture holding the fresh byte map and declared selection. It grants no approval or publication authority.
2. A bounded batch frames valid captures in the same locale-`en` path order, with the same executable domain/markers and UTF-8 path/length headers. It passes only ordinary fixed, non-shared checked buffers to the already-reviewed CPU helper.
3. Completion binds each returned digest to the exact capture and job position, reuses the existing candidate/selection comparison, reads trust freshly, and reuses the current command, launch, state, icon, and namespace checks. An unchanged stat or prior digest cannot authorize a capture.
4. Release every capture and frame reference in `finally`, including hash, validation, cancellation, and output failures. Returned outcomes contain only existing snapshot metadata and bounded icon copies, never full file maps or capture tokens.

The private catalog offers a synchronous batch operation for one through eight unique already-owned IDs. It preserves the existing membership check before reads and namespace check before exposing a snapshot or saved-state error. Invalid/missing snapshots and per-installation errors retain the original caller-visible ordering when consumed; a later batch member must not replace an earlier failure with a different result. A native batch failure aborts privately with no partial digest array or fallback.

The private desktop-menu copy collects unique installation IDs in first-use order, authenticates them in groups of eight, and retains only the small final snapshot metadata needed by the original prepared-order validation. Multiple saved commands for one installation still share one authenticated snapshot within this phase. Discovery byte maps are never reused for final authentication.

Only after every required final check succeeds may the existing publication loop run. It keeps its current generation checks, close behavior, target/launch comparison, and live accepted-menu dedupe. There is no await, promise continuation, timer yield, or second runtime between the first final authentication and the last publication decision. Do not replace the original controller/native port with an approximation of its behavior.

This preserves the current single-turn authentication boundary; it does not claim an atomic filesystem transaction against another same-user writer. The current code also cannot prevent a file changing immediately after its checked read. The experiment must not introduce an asynchronous freshness gap, reader bypass, or positive stat/digest authority cache.

## Memory, Native, and Resource Bounds

- At most eight full bundle byte maps are retained concurrently. Track actual retained file bytes/counts separately from the small metadata and bounded icon copies that the current prepared/checked maps already retain.
- Native limits remain eight jobs, 512 spans/job, 17 MiB/job, 136 MiB aggregate span bytes and unique full backing-store bytes, and four joined threads. Keep the existing getter/proxy/shared/resizable/detached rejection and final backing-store checks unchanged.
- Workers perform hashing only: no file reads, V8/Node calls, callbacks, AppKit, Electron, or SDK work. Every start joins before return/error; no detached worker or partial digest result is accepted.
- Recompute all real final digests from fresh checked bytes. Unmeasured fixture/parity checks cannot authorize a later measured read.
- Keep the existing policy: available memory at least 4 GiB, unused free memory at least 512 MiB, total memory at least 8 GiB, RSS at most 2 GiB, and any known nonzero process limit at least 4 GiB. Zero process constraint remains unknown. Do not lower these bounds, force GC, purge caches, or retry on failure.
- Read resources before owner/fixture creation, through bounded setup progress, after inventory/warmup, before/after every measured case, and at each native batch boundary. Record every returned estimate and preserve a failed boundary. Fresh API calls are estimates, not reservations.
- Check filesystem free space before creating the multi-gigabyte fixture; require at least 12 GiB free. Keep the existing fixture ceiling of 5 GiB, 100,000 inventoried entries, depth 24, and 16 MiB/file. An unexpected shape is preserved.

The direct-V8 module remains limited to the exact staged Node 24.20.0/ABI 137/configuration. Product addons use Node-API and a separate custom menu ABI; no Electron compatibility is inferred from this prototype.

## Fixture, Actor, and Evidence Custody

Reuse the generator/seeding recipe through the actual public install/catalog persistence APIs. Generated command bodies retain the throw-if-executed sentinel. No command, extension, account, provider, clipboard, service, or native-menu code is executed.

Create one new private fixture below a canonical repository `.cache` directory, using the existing `tockteam-user-raycast-roster-<unique>.noindex` name shape and mode 0700. Pin its device/inode/uid before writes. Keep small proof/tool files in the chat's `work/` directory. Never adopt an older fixture or scan user/cache roots for cleanup.

The new launch chain must reuse the reviewed process-custody and cleanup-first supervision semantics: fixed staged Node, minimal child environment, preserved HOME, private TMPDIR, no preloads, captured actual child handle/close, fresh identity-bound observations, SecurityAgent monitoring through final cleanup, and no recovered PID/group signal authority. Any longer setup deadline must be explicit, bounded, and reviewed before launch; do not silently reuse a two-minute guard for the expensive public seeding loop.

Before launch review, demonstrate small-fixture interruption behavior during source creation, catalog approval, state seeding, and final cleanup. Partial setup must have an explicit creator-owned mutation/custody record. A new post-failure inventory alone may not adopt unexplained files. If the current identity/full-byte receipt cannot authorize removal, preserve the data and report the exact cleanup limitation.

On success, use the existing fresh matching inventory and per-leaf/ancestor identity checks to remove only this fixture, then prove its absence. Do not use recursive removal of an unknown tree. Complete actor and fixture cleanup before publishing a terminal success claim.

Persist bounded exclusive checkpoints outside individual hash-call timing. At most 128 files of at most 512 KiB each are permitted; large fixture inventories are stored separately with size/hash limits and compression. Progress records contain metadata only, never buffer/span arguments. Completed checkpoints are the recovery boundary; abrupt exit may lose an active operation or leave the newest record incomplete.

Checkpoint/resource instrumentation within the final synchronous interval must be equivalent across comparators and included in reported end-to-end timing. If equivalent instrumentation cannot be established, keep only case-boundary durability and explicitly narrow the partial-progress claim. Do not subtract guessed checkpoint overhead or compare an instrumented result directly to the historical uninstrumented 735.324 ms observation.

## Correctness and Measurement

First use the highest existing seam: `createUserRaycastDesktopMenus(...).restore()` with real private install/catalog files and the existing counting native port. Runtime/open/send/tracking callbacks throw if invoked. Each successful case must restore and close exactly 64 simulated controllers, produce the same titles/launch targets, leave fixture bytes unchanged, and make zero command/runtime calls.

Small regression checks precede large work and actual addon use. They cover ordinary/executable/Unicode framing; same-module mode bookkeeping; unique-ID dedupe and 1..8 bounds; exact digest/capture/index binding; malformed, short, reordered, and failed hash results; missing/changed selection, bytes, trust, member/namespace, commands, saved button and launch; per-item failure ordering; release after every failure; stale generation/close; accepted-live-menu dedupe; and a queued-microtask observation proving that the final authentication/publication interval does not yield. Existing reader checks are reused, not replaced by weaker fixture mocks.

An unmeasured parity pass must establish identical results before timing. Timed captures still perform their own fresh authentication. The three comparators are the current Node path, the private batched path using the same framed Node digest, and the private batched path using four native threads. Three samples rotate comparator order evenly in one owned process. The existing wall/event-loop observer remains active through a tick after the operation and every sample is retained.

Predeclared research gate, to be frozen before any measurement:

- Native-batch median maximum event-loop gap is at most 0.80 of the current-Node median, median restoration wall time is at most 0.90, and all three paired native cases improve both values.
- Every native-four hash call is at most 50 ms and every returned job digest/worker statistic reconciles with the exact submitted inputs and joined-thread bounds.
- All correctness, source/fixture integrity, memory, actor, and cleanup checks pass. Missing/aborted samples leave the gate unevaluated, never favorable.

These are new end-to-end private-research criteria, not a changed gate for the original resident hash experiment. A favorable result still does not prove a pause-free product or authorize product integration. If it is unfavorable, stop this hypothesis and preserve the result.

## Phases and Verification

1. **Review the Plan.** Compare this design with the actual reader/catalog/restore source and reusable fixture. Apply simplification, security/hardening, and performance review. Record GO or NO-GO with numbered findings. No implementation or execution occurs in this phase.
2. **Prove Private Contracts.** Author a deterministic private-copy emitter and focused small checks. First run a genuine failing check, then the smallest private change. Use the staged Node with `--test-concurrency=4` and only the exact new private test selector; never a broad root glob or either prohibited launch selector. Syntax and focused checks must pass; review generated diffs and actual buffer lifetimes before acceptance.
3. **Review the Launch.** Prepare the fresh owner, fixed driver, resource/disk checks, setup deadline, progress records, and partial-failure cleanup. Test only small inert custody paths before independent launch review. No full fixture or real module load occurs before GO.
4. **Run One New Comparison.** If fresh checks permit, execute only this reviewed new hypothesis with the fixed matrix. Await the actual terminal close and cleanup, preserve every failure, and perform no automatic retry or resource-floor relaxation.
5. **Archive the Assessment.** Recompute metrics from saved rows, inspect partial/complete flags, review all three perspectives, archive exact source/receipts, and run a portable saved-files verifier before a local commit/export. Keep the existing ledger's 277 values and all inherited fields unchanged; add only finite new evidence if warranted. Never close the product performance parent or full goal by inference.

The existing CPU build/package, native/manual actions, and completed profiles are not replayed for freshness. Any product implementation, stable Host ABI decision, rebuild/package, actual UI/installed run, or further human action is a later separately scoped step.

## Beads and Current State

Parent performance issue: `tockteam-qwzg.8.13.8.1.9`. This investigation: `tockteam-qwzg.8.13.8.1.9.2`. The original resident hash question remains open under `.9.1`.

At this draft, only source/receipt inspection and planning have occurred for `.9.2`. No private variant, new fixture, addon load, or benchmark exists. Execution remains gated by the two reviews above. The current product source is `e78fb59dd37f3c8fab007af59a57cff6dcfd633f`; the last reviewed evidence commit is `c7f7d49ab3f086cbc09a7379b5ceb39b681e8b20`.
