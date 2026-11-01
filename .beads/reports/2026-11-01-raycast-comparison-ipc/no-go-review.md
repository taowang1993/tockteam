# Saved-Menu Comparison IPC Launch Review

## Scope And Verdict

Applied the simplification, security-hardening, and performance review references. I reviewed the proposed contract, initial child, test, actor fixture, parent fixture, and freezer as source only. No module, test, freezer, child, IPC operation, or verifier was executed.

**NO-GO for the first actual IPC run on the current fixture source.** One pre-release fault path can still release the child and allow checkpoint writes after the parent has recorded a fault. Fix that guard and pin the revised source before the first run. This finding is private harness tooling only; product findings: **0**.

Reviewed source pins:

- Contract: `work/saved-menu-comparison-ipc-contract.md`, SHA-256 `53b6eeb86c7d228b8493ce6dbf4df143fdbdad040d077539880fa171d05df40a`.
- Child: `work/saved-menu-comparison-ipc-child.mjs`, SHA-256 `b8a5f1782bb11be44f6f4186edbf2d3557a15888743ee2c1ff1b1c44c67efa53`.
- Test: `work/saved-menu-comparison-ipc.test.mjs`, SHA-256 `88846eaef174f09251ca5f7f0a4dbfd9c09b263b3d56c6ba8eb3b267c12d92a0`.
- Actor fixture: `work/saved-menu-comparison-ipc-fixture.mjs`, SHA-256 `6368d6b5b9113086dbdfd6c3de03aedf8961d1e1e251398c4431f5d183c91f6b`.
- Parent fixture and freezer: `work/saved-menu-worker-progress-ipc-fixture.mjs` (`80d4b972…`) and `work/freeze-saved-menu-comparison-ipc-proof.mjs` (`053898c1…`).

## Confirmed Finding

### 1. [P2] Refuse the captured release after a pre-release actor fault

**Affected path:** `work/saved-menu-comparison-ipc-fixture.mjs:95-100,135-178`.

`noteFault` rejects `ready`, but that rejection has no effect after the first valid `listening` message has already resolved it. After awaiting `ready`, the actor creates the parent port and sends the `captured` release without checking `faulted`. A duplicate or malformed message, or a stdout/stderr fault received after `listening` but before release, is recorded while the parent port is not yet available to abort. The code can then release the child, permit checkpoint writes, and only throw the remembered fault after the child closes.

Add a `faulted` guard immediately after readiness and before parent-port creation/release. Until that guard is present, the harness does not fail closed on this pre-release path, so the first IPC launch is not approved.

## Bounded Scope Assessment

The intended first red is well scoped: the pinned generic child emits two valid checkpoints, while the assertion expects nineteen. The expected failure is the read-count assertion after the actor has returned; acceptance requires an actual child close with code 0, retired native callbacks and parent acknowledgements, removed owned listeners, an empty temporary directory, and cleanup of the checkpoint fixture against its latest known receipt. Any other failure or incomplete cleanup is a harness failure and must remain preserved, not be relabeled as the intended red.

The source keeps the child fixed to staged Node 24.20.0, uses a fresh owner-bound channel identity, clean child environment, captured child handle, bounded stdout/stderr, and only signals that owned handle on timeout. The parent writes checkpoints synchronously, captures each known mutation, reads the bytes and full original identity before returning the receipt, and only then can the parent port send its acknowledgement. The outer fixture restores its filesystem hooks and removes the fixture only after quiescence and complete-receipt checks.

The first run would prove only this small synthetic IPC baseline. It would not prove the adapted comparison worker, owner-change refusal, actual harness/parity, controller cleanup, native add-on, resource or clock collection, large fixture, or performance. The follow-up child adaptation requires its own fresh source review before launch. The freezer is a separate unexecuted source pinning step; it must bind the reviewed note and all exact source/runtime/ledger/helper pins before evaluating the selected test.

## Findings Count And Release Gate

Numbered confirmed findings: **1** private harness P2. Current product findings: **0**. No launch approval is granted on the current source. Re-review the changed actor fixture before authorizing only the single expected-red baseline run; keep broader `.3.7` integration and all performance, native, resource, and full-goal work out of scope.
