# Saved Menu Comparison Integration Inventory

## Scope

Data-only source inventory prepared 2026-11-01 for the integration seam. Root supplied current main commit 129b25c653194e49764945a3d9bd04fe7e35a0b2. I read only the 15 named files in work/. I did not import, evaluate, or execute modules; launch tests, child, IPC, timers, fixture builders, or verifiers; read host resources or clocks; inspect native code; query processes; or access GUI, repository, proof-root, or preserved-directory state. Hashes and byte sizes below identify the exact files read. Line landmarks are one-based current source lines.

## Source Pins And Landmarks

| File | Bytes | SHA-256 | Export And Relevant Landmarks |
|---|---:|---|---|
| saved-menu-comparison-harness.mjs | 15,931 | 02e56fdf205f3895852e05ea5ccd95fad6e5b9d3f4a6cedc5e02ee05f54b2cda | createSavedMenuComparisonHarness: 35-47; per-comparison perform and menu close: 145-237; runParity/runCase/snapshot/portRejection/dispose: 239-268. |
| saved-menu-comparison-observer.mjs | 1,754 | 7d607fa60f572871829e54cec38e772864dde187e89cb122fa38078ff58bb65f | createSavedMenuComparisonObserver: 2-41; injected performance and immediate-loop observation: 9-38. |
| saved-menu-comparison-sampling.mjs | 6,681 | 6e4a9ed1280faaf8d175209d3fd0aeb9144aced3e11fdd116bdfb8bdc49a0392 | createSavedMenuComparisonSampler: 18-135; caller sample/now ports, kernel spans and trace: 57-135. |
| saved-menu-comparison-dispatch.mjs | 893 | af2fe5f0f9320bfdd65acc7a1a3ee38aadcd9bfa19dc5a4710e416802debbcbd | comparator order: 2; runSavedMenuComparisonCases and nine-case rotation: 4-18. |
| saved-menu-comparison-worker.mjs | 2,556 | 450fa5b54401cc7f04f8a3378213918f082b0eb812918595c21fc18bb658370a | runComparisonWorkerEvidence: 30-44; port capture/shape checks: 5-28. |
| saved-menu-comparison-checkpoints.mjs | 10,539 | 37265a5af14aa763675d17a79496ef7dff7bd3d2a2c65089776d19953b3b6ff5 | fields and stage schema: 8-17; canonical row encoder: 74-82; checkpoint assessor: 84-145. |
| saved-menu-comparison-collector.mjs | 7,899 | af945e835bb9d6d3d287e97806a6ec16f9d6899880896940c8fe9c9b119edf6f | validation/capture: 8-80; guarded saved-file reread and codec handoff: 81-123. |
| saved-menu-worker-progress.mjs | 15,105 | 0fcfe9e4254b71ae6924cf5921f48dbac286ff4e97696dd4bf1aaeaab3e28fd5 | server: 84-119; client: 142-240, including request/receive/abort/disconnect/drain. |
| saved-menu-worker-progress-parent-port.mjs | 5,752 | 3785b076596f4b1f7de495ed745eac6ffc5c8ac3ae4357cecb50897ad895fc74 | createSnapshotProgressParentPort: 23-122; server/write and callback-style acknowledgement delivery/drain. |
| saved-menu-worker-progress-ipc-child.mjs | 7,103 | b8a5f1782bb11be44f6f4186edbf2d3557a15888743ee2c1ff1b1c44c67efa53 | IPC listeners and stop/disconnect: 41-80; control send: 85-102; two sample progress requests/drain: 109-137. |
| saved-menu-worker-progress-ipc-fixture.mjs | 8,231 | 80d4b97284a45e1924ef0c4cd39c1e2eb70b16cf98a9a65e99f5172df3145223 | withIpcParentFixture: 40-120; quiescence gate, witness restore, and receipt-guarded removal; seedIpcOwner: 122-127. |
| saved-menu-snapshot-progress-writer.mjs | 4,018 | 438c1f4891775cf8111bf2b55620a8db4d051531436405fe585cfbcb945bba0d | owner read: 20-40; createSnapshotProgress and exclusive write/receipt: 42-84. |
| saved-menu-snapshot-lifecycle.mjs | 4,007 | ec28f8d21ef253bddddb423d4970c1bcab9574854eba4ccc5e6a5142668b47bb | runSnapshotLifecycle: 26-80; ordered caller ports and cleanup outside admission/checkpoint failure guards. |
| saved-menu-snapshot-deadlines.mjs | 3,392 | edda9a441f0c43df637431d6eb663fbde79e3496d753e8dbb3fe9d2ca1c12b21 | limits: 4; createSnapshotDeadlines: 8-60; injected clock and work admission checks. |
| saved-menu-comparison-fixture-variant.mjs | 10,246 | 607f7139ecd6ee02557a2a995f83b67e72000b06a3772dedc4116ece2ffb4e0b | emitFixtureVariant: 14-44; emitted createFullSavedMenuFixture source: 46-149. |

## Imports And Trusted Ports

## Literal Imports In The Listed Sources

- harness: node:assert/strict, node:crypto, node:util; local comparison-sampling, comparison-native, snapshot-port-promises.
- observer: none.
- sampling: node:util; local snapshot-port-promises.
- dispatch: none.
- worker: node:util; local comparison-dispatch and comparison-checkpoints.
- checkpoints: node:crypto, node:path, node:util; local comparison-assessment, worker-progress, snapshot-progress.
- collector: node:path, node:util; local snapshot-custody-collect, snapshot-custody-prepare, snapshot-progress, comparison-checkpoints.
- worker-progress: node:crypto, node:path, node:util; local snapshot-progress.
- parent-port: node:util; local worker-progress.
- IPC child: node:assert/strict, node:util; local worker-progress.
- IPC fixture: node:assert/strict, node:crypto (createHash/randomUUID), node:fs default and namespace, node:fs/promises default and namespace, node:path, node:url; local fixture-mutation-witness; absolute /Users/taowang/projects/tockteam/scripts/user-raycast-roster-saved-state.mjs.
- snapshot writer: node:assert/strict, node:crypto, node:fs, node:path; local snapshot-progress.
- lifecycle: node:util.
- deadlines: node:util; local snapshot-port-promises.
- fixture-variant: node:assert/strict, node:crypto, node:fs, node:path; absolute work/saved-menu-snapshot-custody-prepare.mjs. Its generated source string imports local snapshot-port-promises and the helper path held in a template variable; neither generated import target was followed.

- The harness imports the comparison sampler, native hash backend, and promise observer. Its constructor receives original/derived catalog and menu constructors, expected IDs/discovery, sample, now, measure, ensureCurrent, and digestJobs. The native backend source was outside scope and was not opened.
- Observer and sampler use injected performance, setImmediate/clearImmediate, sample, and now values. Observer measures wall time and event-loop gaps through those ports; sampler groups IDs by eight and records kernel timing/trace. These files do not select or acquire those clock ports. The observer comment says it reads no host clock/resources; the harness comment says it reads no host resources/clocks.
- Dispatcher runs three comparators in fixed order by round rotation: current-node, batched-node, batched-native-four; for round r, order index j selects comparator (r+j) mod 3. Worker first awaits runParity, then asks the dispatcher for nine measured cases. It validates each harness row through encodeComparisonWorkerRow and sends before-case, after-case (including rowJson), and finished progress requests. Its returned workerFinished only denotes the completed worker transcript.
- Worker identity fields in the codec/progress layer are phase, childPid, parentPid, ownerSha256, rootDev, rootIno, rootUid, channelId. The worker request port config is expectedButtons, runParity, runCase, request. Exact persisted stage metadata is worker-before-case: round/comparator; worker-after-case: round/comparator/rowJson; worker-finished: completedCases. The progress layer adds workerRequestSequence, workerRequestSha256, workerChannelId, workerChildPid. The canonical row fields are round, comparator, wallMs, maxEventLoopGapMs, restoredButtons, closedControllers, runtimeCalls, nativeCallMs.
- Codec controls are matrixFinished, sourceIntegrity, fixtureIntegrity, resourcesPassed, actorsStopped, fixtureRemoved, resultSaved. The assessor evaluates only at 64 buttons, after nine rows plus finished, and when every control is true. With the intended tiny nine-button/false-controls scope it remains unevaluated; workerFinished does not establish controls or cleanup.
- The checkpoint writer accepts directory, rootIdentity, and ownerSha256. It guards a current-user mode-0700 root and reads owner.json with no-follow checks, then writes each checkpoint via exclusive mode-0600 creation, fsyncs and rechecks the owner/root, and returns path/sequence/bytes/sha256. It does not itself read the just-written checkpoint back before returning.
- Progress server accepts identity/directory/writeCheckpoint, validates a contiguous request and a canonical receipt, then returns an acknowledgement. It does not establish a pre-ACK full-seven file identity. Parent port accepts identity/directory/writeCheckpoint/send; it delegates to the server, invokes the callback send, and drain waits until sealed, no receive is active, and pending callback records retire. Client accepts identity/send, validates acknowledgements, and drains only after request/send settlement. Abort/disconnect signal failure; they do not prove a native callback retired.
- Collector accepts identity, directory, directoryIdentity, expectedButtons, reads, controls. A read is receipt {path,sequence,bytes,sha256} plus full-seven decimal-string identity {dev,ino,uid,mode,size,mtimeNs,ctimeNs}. The five-field directory pin is {path,dev,ino,uid,mode}. It validates input before FS reads, verifies the directory pin around reads, compares each current full identity to its original pin, checks receipt bytes/SHA and canonical JSON, then passes parsed checkpoints to the pure codec. It returns rows/completion/assessment/files. Directory/root identity and each original pre-ACK file pin must remain the captured values; a later inventory cannot replace them.

## Current Lifecycle Handoffs

The source boundary for a future real IPC composition is the parent-port writeCheckpoint callback. Existing writer returns a receipt; the server accepts that receipt and can send an ACK immediately afterward. Therefore the integrating caller must capture the writer receipt and the full-seven identity from a readback before that callback returns if the collector is to receive original pre-ACK pins. This readback adapter is a missing handoff in these modules, not behavior supplied by the writer or server.

The harness already owns per-case controller closure: perform calls menus.close() in finally and records close counts. The worker only sequences trusted ports and checkpoints. Parent/client callback retirement is owned by their drain methods; an orchestrator must await it before fixture sealing. The lifecycle module itself calls supplied admit/work/stopActors/removeFixture/checkpoint ports in order. It checkpoints begin-work, actors-stopped, fixture-removed, and terminal-evidence with successClaim false; it cannot stop actors or remove a fixture except by invoking those caller ports. Deadlines govern admission/work checks using an injected monotonic now port, with 45-minute setup and 60-minute overall limits; their docstring says cleanup must still run outside the guard.

The IPC child file is a closed small protocol proof, not a comparison worker adapter: it installs process message/disconnect/error listeners, announces listening, performs only two sample requests (before-case and after-case for current-node round 0), drains, sends continued, clears its fallback timeout, removes listeners, and disconnects in finally. It does not run the harness, nine-case rotation, rowJson production, or finished request. The IPC fixture helper expects the caller body to own actor handles and bounded cleanup; the caller registers quiescence checks before launch. It drains/restores the fixture witness and removes only after callback/actor quiescence and a complete receipt check.

The fixture-variant source emitter is a separate full-size builder adaptation. It pins benchmark/helper sources and writes a generated module into a caller-supplied empty creator-owned directory. The generated builder expects 64 keyed installations and large private metadata. It is not the tiny nine-button fixture and does not itself run the emitted builder. The external helper and custody implementation were not followed.

## Missing Composition And Evidence Limits

These sources do not compose the comparison harness into the IPC child, provide the parent callback that writes and pre-ACK reads the comparison checkpoints, map lifecycle actor/resource cleanup ports, or produce independent parent-owned control values. Existing ensureCurrent, sample, now, measure, writer, send, stopActors, removeFixture, and checkpoint methods are caller-supplied handoffs. Resource acquisition/assessment is not implemented in the listed comparison modules; resourcesPassed is an independent codec control. Root owns the architecture and security decisions for this missing composition.

This is preparation only for a later tiny-nine-button/false-controls first-party Node IPC proof. It is not a launch approval or GO. The portable interfaces and saved-data checks do not establish original producer authentication, actual native performance, actor cleanup authority, fixture-removal authority, or full-goal completion.
