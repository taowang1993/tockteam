# Saved Menu Custody Small-Launch Review

Review date: 2026-11-01

## Decision

**Conditional GO** for only the setup-only preparer followed by the three sequential inert Node controls (`success`, `failure`, `hold`). Before each new CLI evaluation, the operator must complete the plan’s exact external Node/source/plan hash checks, preserve the caller’s `HOME`, and require the unchanged resource floors to pass. A refusal or any source, identity, environment, protocol, cleanup, or receipt mismatch stops the sequence with no retry or lowered floor.

This does not approve a large fixture, native addon, timing run, GUI/app execution, product integration, or completion of the broader work.

## Review scope and findings

I reviewed the plan, preparer, collector, assessment, parent supervisor, child protocol, process custody helper, resource/deadline/lifecycle/progress/sampler helpers, and supervision wrapper. **Confirmed current findings: 0.** The parent/child/control behavior was not executed as part of this review.

The final collector now keeps both invocation envelopes’ raw execution chunks and their unchanged terminal tool result. It accepts at most 16 chunks, requires pending chunks to share the current session and lack an exit code, requires a terminal final result, checks that result equals the last raw chunk, and parses only the concatenated output strings. This closes the earlier partial-output evidence gap without rewriting the terminal receipt. The fixed preparation and parent commands are checked against the pinned templates.

The 14 program/source inputs are pinned as the 11 frozen modules plus the preparer, assessment, and collector. The preparer samples resources before creating its fresh mode-0700 root, writes exclusive mode-0600 source copies and a bounded owner record, and rechecks identities and pins. Its guarded CLI does not run when imported by the collector. The parent and child use the fixed Node 24.20.0 runtime and minimal environment, preserve `HOME`, reject preload/coverage/cache overrides, and do not load the product or native addon.

The parent starts only the pinned detached Node child, captures its current PID, UID, parent, group, birth identity, and census row before releasing IPC, and validates the child’s fresh ready message against that capture. It signals the root through the retained child handle and signals descendants only from fresh eligible ancestry observations. The 16-second actor-stop budget, 2-second lifecycle drain, and 10-second child fallback are bounded in the pinned source. SecurityAgent monitoring remains active through cleanup. The temporary directory is removed only after confirmed actor retirement, with its captured identity and empty contents verified; uncertain or unexpected contents are preserved. Six owner-bound checkpoints are written exclusively and synchronously, and terminal metadata does not claim to certify its own write.

The collector rechecks the fixed runtime and source bytes, owner/root/frozen identities and modes, repository HEAD and clean state, resource-record consistency, the six ordered checkpoints, child log, terminal result, and temporary-path absence. It performs no process census, signal, or additional resource sample. It explicitly requires trusted tool-receipt origin and pre-evaluation source checks from its caller; its file hashes and joins are not proof of OS execution by themselves.

## Limits and required gates

- The external pre-evaluation checks have not been run here. They must bind the exact Node binary, all 14 program files, the plan, and each freshly prepared owner before evaluating the corresponding CLI.
- The actual resource floor has not been sampled here. The planned one-read preparation gate and parent admission gate must pass unchanged limits: 4 GiB available, 512 MiB free, 8 GiB total, 4 GiB for a nonzero process constraint, RSS at most 2 GiB, and 12 GiB disk free. Zero constrained-memory remains unknown rather than a refusal.
- No actual preparer, parent, child, collector, or OS process action ran in this review. Prior contained control coverage is recorded in the plan, but this review does not treat it as actual lifecycle evidence.
- Exact command/result attribution remains an operator/API-receipt responsibility. The collector requires trusted tool-origin evidence and verifies the recorded command template, but it is not an independent authentication service.
- The 16-second and 2-second figures are source-level bounds; they are not measured timing claims. The approval is limited to the three inert controls and their bounded custody evidence.

## Reference application

All three review references were applied: Code Simplification, Security and Hardening, and Performance Optimization. The flow uses the existing bounded lifecycle, process-custody, resource, and progress helpers; fixed paths and data shapes, no-follow identity-checked reads, bounded receipts, and exclusive writes keep the temporary proof boundary narrow. This is a one-time diagnostic sequence, not a hot path or performance claim.

## Pins reviewed

| Input | SHA-256 |
| --- | --- |
| `work/saved-menu-custody-small-launch-plan.json` | `58f2ed45cad88a3277de4c7241b0d0e6c393904aafdadf36237d5c35787a2e18` |
| `work/saved-menu-snapshot-custody-prepare.mjs` | `ad7f9a096e7fef4aa9c1aed86ddfbf6794ad9e846bb6c5ff86f077592d784e3b` |
| `work/saved-menu-snapshot-custody-collect.mjs` | `6faafe2cc3854727b23eb90ee31c6357b02e87282deb3238b1cbb0c726c13201` |
| `work/saved-menu-snapshot-custody-assessment.mjs` | `c8149831f58e681ec2d4c9b5a1eb67902ae9bc15e7c949ac5a308c0de706d7b0a75` |
| `work/saved-menu-snapshot-custody-supervisor.mjs` | `a86d086d3915305f03a7cdcb5464a09f294e951a3dfee6ba6ae2452c25679701` |
| `work/saved-menu-snapshot-custody-child.mjs` | `f1ee9a97215862be5ef335f1f4520090294618ef6c7adb7ab03e227fb417f5ec` |
| `work/current-compatibility-build-process-custody.mjs` | `0bbfa58a44d160f305938784a7567827c095bb8da874db41ec3f9022dcb3da41` |
| `work/saved-menu-snapshot-resources.mjs` | `c759518647650f56ae9c4b13ce83b891f4b638848a6d9391e481eda0ed244f28` |
| `work/saved-menu-snapshot-deadlines.mjs` | `edda9a441f0c43df637431d6eb663fbde79e3496d753e8dbb3fe9d2ca1c12b21` |
| `work/saved-menu-snapshot-lifecycle.mjs` | `ec28f8d21ef253bddddb423d4970c1bcab9574854eba4ccc5e6a5142668b47bb` |
| `work/saved-menu-snapshot-port-promises.mjs` | `c46de9f7f3c8c72fc5bf7999fa32d2b000ec97aa133ffaa37304a8903f8c255d` |
| `work/saved-menu-snapshot-progress-writer.mjs` | `438c1f4891775cf8111bf2b55620a8db4d051531436405fe585cfbcb945bba0d` |
| `work/saved-menu-snapshot-progress.mjs` | `8e3e4a9bfcbd63e15bedec1e25c36da9c398d51824c54ff1a69b89591f3a8d2e` |
| `work/saved-menu-snapshot-system-sampler.mjs` | `57bdccd26cb6b3ec37e1dbaaffd32b1b29c728f3d26686a3e21005587478e4ed` |
| `work/saved-menu-snapshot-supervision.mjs` | `0349fd200751b2724ba476d63a3016becf1ca4723293ece098448224e0e994bf` |

Runtime pin: Node 24.20.0, SHA-256 `9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a`.
