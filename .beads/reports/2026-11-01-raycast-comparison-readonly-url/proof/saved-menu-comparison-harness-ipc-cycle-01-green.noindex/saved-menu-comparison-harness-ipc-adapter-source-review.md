# Public Harness IPC Adapter Source Review

## Scope And Verdict

Reviewed the child, parent IPC fixture, tiny public-harness fixture, and unchanged IPC test at the exact pins below. I also read the published public-import and package-inventory records as data. This review applies the simplification, security and hardening, and performance perspectives.

**Current confirmed source findings: 0. Product findings: 0.** This is a source review only. It is not permission to execute the child or test, and it is not a launch approval.

Reviewed source pins:

- `saved-menu-comparison-harness-ipc-child.mjs` — SHA-256 `847a9d2157e4c62d7ccd35c4a9c48fc4ea7ddc9adf1b7be9e9412581232daecc`.
- `saved-menu-comparison-harness-ipc-fixture.mjs` — SHA-256 `3f48a13e7926896a7b70044794b677990bcb5dbd79e5ee8e5c973b3486bc2593`.
- `saved-menu-comparison-tiny-harness.mjs` — SHA-256 `cbee6636bb9bd05d68c7c440f4c0e9acd778d2c3ca6b6ac38f6aa8c8adcc89d2`.
- `saved-menu-comparison-harness-ipc.test.mjs` — SHA-256 `b2844d0ee29930849fa380f691a848fd536b005fe3012496a14a98c336c5063a`.
- Source inventory `public-import-checked.json` — SHA-256 `b1da38fe61fe8a37143dd8762ad4b3b942213e490722215f99b770b06f392c47`.
- Package inventory `package-import-checked.json` — SHA-256 `f07c312ff29eaba619f329cbfb0b5a6bec830e2a517336be936c91f9697caf3a`.

## Lifecycle And Cleanup Review

The child checks its staged Node runtime and minimal environment before work, accepts only the captured identity-matched release packet, then awaits fixture setup and the existing comparison worker. The worker awaits real public-harness parity, nine `runCase(...).row` results, each checkpoint request/acknowledgement, and the final request. On the normal path, the child disposes the fixture, validates its harness contract, drains the progress client, sends `continued`, and disconnects in `finally` after its own listeners are removed. The child’s clock and native-hash inputs are explicit synthetic ports; its output is bounded.

The parent creates an empty mode-0700 temporary directory, spawns the exact staged Node executable with `shell: false`, captures the new child handle and identity handshake, and uses callback-style boolean-returning IPC sends. The checkpoint writer runs synchronously before the parent sends an acknowledgement. The test wrapper captures the known write, reads it back, and checks bytes, digest, and canonical JSON before returning the receipt. Parent cleanup waits for actual child `close`, native send callback retirement, parent drain, and removal of its exact listeners. It removes its temporary directory only after confirming the pinned directory is still empty; the parent no longer disconnects the IPC channel early.

The tiny fixture creates its root below the parent’s private `TMPDIR`, pins the creator-owned directory, installs the filesystem mutation witness before creating fixture contents or dynamically importing the application modules, and refreshes a complete known receipt after successful setup operations. It seals and restores the witness before parity and measured cases. Disposal closes the harness and menus, drains the witness, verifies descriptor and file-handle counts, restores the observed bindings, checks the complete previously issued receipt, and removes only that receipted root. If ownership, quiescence, or receipt checks fail, it preserves the fixture rather than adopting an unknown tree. This is a bounded setup observer in a private same-user child, not a general sandbox.

The child and parent use captured process handles and callbacks for lifecycle evidence. The inspected code does not query old PIDs, remove all listeners, or substitute an exit event for actual close. Failure cleanup is fail-closed: if fixture cleanup cannot be confirmed, the child reports failure and the parent will not remove a nonempty temporary directory. This review has not exercised those failure paths in the current adapter.

## Harness And Measurement Boundary

The current test checks 19 checkpoints and acknowledgements, nine canonical synthetic comparison rows, read-only collection, and fixture cleanup. The tiny harness calls the real public catalog and menu APIs and creates nine inert menu fixtures; its synthetic command body throws if invoked, while the supplied runtime ports reject open/send/tracking activity. It reports 12 public restores and 108 simulated controllers. The test’s expected `wallMs`, event-loop gap, and native hash results are injected constants; no host clock, native addon, or real performance measurement is used. All seven assessment controls remain false.

The actual IPC baseline `904c28` is an expected RED: it completed the generic child protocol and 19 acknowledgements, then produced 1/1 rows where the harness contract expects 7/9. That baseline is distinct from the controlled lifecycle RED/GREEN cycle (`3a4d56` / `c2c476`), which used injected in-memory ports and tested disposal while setup was pending. There is not yet an actual harness-to-IPC Green.

## Open Import And Execution Gate

The child’s `createTinySavedMenuHarness.setup()` dynamically imports the public catalog, menu factory, fixture icon, and emitted variant (tiny harness lines 105–163). The inventory records 130 source files and 397 literal edges, with 91 conservatively reachable entries. It explicitly lists runtime package imports `color` and `fast-xml-parser` as not yet pinned. Package preparation records 46 files, 12 roots, 14 aliases, and 51 resolutions, but states that no package modules were imported and that complete runtime closure was not established. The package agent also disclosed three nonrecursive `ls -la` listings during alias discovery; the independent record preserves that deviation and limits its verification claim to pinned files, alias targets, and entry/edge resolutions.

Consequently, a future execution still needs its own source and package closure review, exact preflight pins, and launch authorization. The current source reads do not establish package import behavior or prove that the application dependency graph has no additional side effects. The child’s native hash and observation clock are also still synthetic. The adapter, actual harness setup, and lifecycle behavior have not been run together.

## Historical Findings And Remaining Work

The preparation report records two historical private P2 issues as fixed: the reproduced setup/disposal race and a fixture basename mismatch caught before module execution. It records a fake directory callback P3 fixed before execution. A subsequent pre-run review identified one additional private P2 in the child adapter: if `client.drain()` rejected after an earlier owner-refusal failure, the `finally` handler unconditionally replaced the already selected exit code 7 with 9. The original child was preserved as inert data, and the current handler sets exit code 9 only when drain failure is the first failure. This was fixed before execution; no run was made with either adapter version. This source-review finding does not change the preparation report’s run totals and is not a product finding. The earlier IPC baseline RED remains an expected integration gap, not a defect in the application product. I found no current defect in the reviewed adapter source.

The full comparison task, parent driver, seven independent assessment controls, native measurement, resource sampling, real clock measurements, and broader comparison goal remain open. No application build, installation, profile, account, Keychain, native addon, host resource query, or benchmark was part of this source review.
