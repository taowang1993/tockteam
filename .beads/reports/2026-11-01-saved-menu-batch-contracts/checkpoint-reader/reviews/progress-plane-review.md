# Saved-Menu Fixture Progress Plane Review

## Scope and Current Findings

I traced the current custody supervisor, child, setup, collector, progress encoder/writer, lifecycle, deadlines, and supervision code against the saved-menu fixture's filesystem-hook constraint. I applied the Code Simplification, Security and Hardening, and Performance Optimization review references. This was source inspection only: no imports, tests, runtime processes, PID queries, or source edits.

**Confirmed current findings: 1 private-tooling consistency issue; product findings: 0.** The fixture worker is not implemented, so the worker/progress integration recommendations below are prerequisites, not current product defects.

1. **[P2] The progress writer can persist checkpoints that the collector refuses to read.** The encoder and writer accept checkpoint JSON up to 512 KiB (`saved-menu-snapshot-progress.mjs:18–34`; `saved-menu-snapshot-progress-writer.mjs:66–80`), while the collector caps each progress file at 65,536 bytes (`saved-menu-snapshot-custody-collect.mjs:147–151`). This is reachable within the accepted scalar metadata limits: a record with multiple 4 KiB strings can encode above 65,536 bytes while remaining below 512 KiB. Impact: the parent can successfully fsync an allowed checkpoint that the post-run collector later rejects. Current lifecycle metadata is small, so the present six-stage path does not demonstrate this failure. Fix the private tooling by aligning the collector's bounded read/file limit with the existing 512 KiB writer contract, or by explicitly narrowing the encoder/writer contract in a coordinated versioned change. Add a focused regression that writes a valid checkpoint larger than 65,536 bytes and exercises the same collector checkpoint reader without launching a child or querying processes.

## Current Process and Persistence Ownership

- There is no standalone `saved-menu-snapshot-custody-parent.mjs`. The current parent role is `saved-menu-snapshot-custody-supervisor.mjs`; `saved-menu-snapshot-custody-parent.test.mjs` uses a test-only adapter fixture.
- The supervisor imports `createSnapshotProgress` and constructs the writer in the parent process (`saved-menu-snapshot-custody-supervisor.mjs:16,139–146`). Its lifecycle checkpoint callback calls `progress.write()` there. That writer opens an exclusive progress file, writes and fsyncs it, then rechecks the owner/root; it has no cleanup authority (`saved-menu-snapshot-progress-writer.mjs:3–4,41–80`). `runSnapshotLifecycle` invokes its checkpoint port at lifecycle boundaries and keeps cleanup outside the checkpoint-failure guard (`saved-menu-snapshot-lifecycle.mjs:26–79`).
- The supervisor launches the current custody control child with a dedicated Node IPC channel (`supervisor.mjs:288–323`, especially the `stdio` setup and `child.send`). It sends a `captured` release packet and validates one `ready` response. The child waits for the release over `process.on('message')`, sends `ready`, and disconnects at exit (`saved-menu-snapshot-custody-child.mjs:99–122`). The current supervisor treats extra or out-of-order messages as protocol faults; it has no progress-request message type yet.
- Child stdout and stderr are directed to the supervisor's log file descriptor, not parsed by the parent as an event stream (`supervisor.mjs:288–295`). The existing IPC channel is therefore the simpler parent-owned progress route; a stdout protocol would require changing the stdio wiring and adding a parser.
- The custody child is currently an inert control child. It verifies pinned owner/root state and participates in the release/ready handshake, but it does not run the fixture builder or install filesystem hooks (`custody-child.mjs:78–127`). The setup process writes the owner and frozen inputs before launch (`saved-menu-snapshot-custody-prepare.mjs:139–178`). The post-run collector is read-only: it validates the phase result, six progress checkpoints, and exact leaf set, then emits a summary (`saved-menu-snapshot-custody-collect.mjs:137–175`).

## Smallest Safe Progress Route

Keep the progress writer and lifecycle owner in the supervisor process, outside the future worker's hook domain. The worker should never import or call `createSnapshotProgress` while global mutator hooks are installed. The writer imports live named `node:fs` mutators (`openSync`, `writeFileSync`, `fsyncSync`, and `closeSync`); a worker that calls `syncBuiltinESMExports()` to install hooks would update those bindings too. The checkpoint writer's exclusive `openSync(..., 'wx')`, `writeFileSync`, and `fsyncSync` operations target the parent-owned evidence root, outside the fixture. The worker must not receive a raw-fs escape, and hooks must not be disabled around checkpoint writes.

For any worker-only progress that must be persisted, extend the existing IPC protocol with a separate, bounded checkpoint request and acknowledgement:

1. After the parent has validated the worker's identity/release and the worker has entered its hook phase, the worker sends one own-data `checkpoint-request` at a time with a monotonic request id, stage, and bounded metadata. The parent rejects proxies/accessors, unknown fields/stages, duplicate or out-of-order ids, and payloads above the agreed encoded-byte cap.
2. The parent routes accepted requests through its existing checkpoint latch and `createSnapshotProgress.write()`. It sends a positive acknowledgement containing the parent-assigned sequence and returned byte count/digest only after the exclusive write and fsync have succeeded. The IPC send callback alone is not a durability acknowledgement. If the writer has failed or the write fails, the parent must not acknowledge success; it should reject the pending worker-work request or send a bounded negative acknowledgement so the error enters the lifecycle failure path and actor-stop cleanup. The message listener must catch the error rather than throw it as an uncaught event-handler exception.
3. Keep a single writer and serialize requests. Bound outstanding requests to one, total checkpoints to the encoder's sequence limit, metadata to its field/string limits, and each encoded file to the collector's agreed maximum. Preserve the existing owner hash and parent-side root/owner identity guards.

The current collector expects exactly six checkpoint stages—`admission-clock`, `admission-resources`, `begin-work`, `actors-stopped`, `fixture-removed`, and `terminal-evidence`—and rejects unexpected root entries (`collect.mjs:146–164`). Do not make each worker event a new checkpoint file under the current collector contract. If those six records suffice, the parent can retain the latest bounded worker status in memory and include it at the next existing lifecycle checkpoint. If durable per-step history is required, version the checkpoint stage/sequence contract and collector leaf allowlist together before any worker run.

## Remaining Integration Requirements

The parent/worker progress protocol, actual fixture worker, filesystem-witness implementation, bounded request/ack timeout behavior, and collector changes are not present in the reviewed files. They require a concrete worker implementation and separate review before any launch. This note does not approve a fixture run or establish filesystem ownership, resource, native, timing, large-fixture, or full-goal acceptance.

## Reviewed Source Pins and Anchors

- `saved-menu-snapshot-custody-supervisor.mjs`: `a86d086d3915305f03a7cdcb5464a09f294e951a3dfee6ba6ae2452c25679701`; parent progress setup/port at lines 139–146, child IPC launch/handshake at 288–323.
- `saved-menu-snapshot-custody-child.mjs`: `f1ee9a97215862be5ef335f1f4520090294618ef6c7adb7ab03e227fb417f5ec`; IPC release/ready/disconnect at lines 99–122.
- `saved-menu-snapshot-custody-prepare.mjs`: `ad7f9a096e7fef4aa9c1aed86ddfbf6794ad9e846bb6c5ff86f077592d784e3b`; setup writes at lines 139–178.
- `saved-menu-snapshot-custody-collect.mjs`: `6faafe2cc3854727b23eb90ee31c6357b02e87282deb3238b1cbb0c726c13201`; fixed checkpoint reads/leaf-set check at lines 146–164.
- `saved-menu-snapshot-progress-writer.mjs`: `438c1f4891775cf8111bf2b55620a8db4d051531436405fe585cfbcb945bba0d`; filesystem imports and durable write at lines 3–4, 41–80.
- `saved-menu-snapshot-progress.mjs`: `8e3e4a9bfcbd63e15bedec1e25c36da9c398d51824c54ff1a69b89591f3a8d2e`; scalar and 512 KiB encoding bounds at lines 18–34.
- `saved-menu-snapshot-lifecycle.mjs`: `ec28f8d21ef253bddddb423d4970c1bcab9574854eba4ccc5e6a5142668b47bb`; checkpoint and cleanup ordering at lines 26–79.
- `saved-menu-snapshot-deadlines.mjs`: `edda9a441f0c43df637431d6eb663fbde79e3496d753e8dbb3fe9d2ca1c12b21`.
- `saved-menu-snapshot-supervision.mjs`: `0349fd200751b2724ba476d63a3016becf1ca4723293ece098448224e0e994bf`.
- `saved-menu-custody-parent-fixture.mjs` (test-only adapter): `b850a8765314a2e68fa780683c1d4395316828b7fa754195ca44b4f252aa5609`.
