# Tiny Actual Harness IPC Positive Launch Review

## Scope And Verdict

**Bounded GO:** one fresh actual public-harness IPC positive attempt using the exact test selector and launch envelope in the Green contract. This review does not approve a retry, another mode, or a broader launch.

**Current launch blockers: 0. Product findings: 0.** I applied the simplification, security and hardening, and performance review references. I read the exact child, parent helper, tiny harness, test, freezer, Green contract, checked source/package inventories, relevant imported source modules, and selected package entry code. I did not execute or import any module or run a test.

Reviewed pins:

- Child: `saved-menu-comparison-harness-ipc-child.mjs`, `847a9d2157e4c62d7ccd35c4a9c48fc4ea7ddc9adf1b7be9e9412581232daecc`.
- Parent IPC helper: `saved-menu-comparison-harness-ipc-fixture.mjs`, `3f48a13e7926896a7b70044794b677990bcb5dbd79e5ee8e5c973b3486bc2593`.
- Public harness fixture: `saved-menu-comparison-tiny-harness.mjs`, `cbee6636bb9bd05d68c7c440f4c0e9acd778d2c3ca6b6ac38f6aa8c8adcc89d2`.
- Primary test: `saved-menu-comparison-harness-ipc.test.mjs`, `b2844d0ee29930849fa380f691a848fd536b005fe3012496a14a98c336c5063a`.
- Green contract: `saved-menu-comparison-harness-ipc-green-contract.md`, `ffe88e22e9b29eb3e6a44fa6ac22a60ac771e6cb761f2fcece4dffefe7be5b5f`.
- Freezer: `freeze-saved-menu-comparison-harness-ipc-green-proof.mjs`, `42731962b0a34748c0b4047c0aeff52f07f671a75cd4360ce9471e6f4ea3ab29`.

## Source And Package Admission

The freezer checks the clean repository head, Node v24.20.0 binary, ledger, and external custody helper; it copies 34 pinned work inputs and rechecks them. It reads the checked import records and verifies the current 130 source-file pins, 91 runtime-or-mixed reachable paths, 46 installed-package files, 12 package roots, 14 aliases, 51 package resolutions, and 176 unique dependency paths. It checks file identities and hashes, alias symlink identities and real targets, and package-root identities before and after freezing. The import inventory reports no unresolved local targets. The audit source head is `c7498be`; the intervening change to launch head `7e2c1e3` adds evidence/report files only, with no executable source changes.

The public-source inventory still labels `color` and `fast-xml-parser` as packages not yet pinned. The separate package audit supplies those pins and their transitive files: `color@4.2.3` resolves through its CommonJS `index.js`; `fast-xml-parser@5.7.0` selects its ESM `src/fxp.js` entry and the audited XML parser/builder dependencies. I inspected those selected entries and reachable package files. Their top-level work initializes parsing/color tables and helpers; I found no filesystem, network, child-process, timer, native-addon, or application-launch side effects. The first-party `user-raycast-image-color.ts` and `user-raycast-svg.ts` import these packages; the SVG module creates a parser object at module load. Those imports and package trees are pinned for this attempt. The package audit explicitly preserves the reported three nonrecursive directory listings and does not claim package-origin authentication.

The actual child imports the repository source paths, not copies of those source files in the frozen proof root. The planned immediate external checksum preflight and the freezer’s pre/post identity/hash checks are therefore point-in-time admission checks, not a same-user sandbox or lock. The run performs no package install or network access. I accept that bounded model for this single local attempt; do not describe it as general runtime-closure or dependency-origin proof.

The exercised application path is narrow. `UserRaycastInstallCatalog` receives catalog and legacy roots beneath the private fixture directory. Its `prepare` and `approve` operations admit and copy metadata/files; they do not import or run the staged command. The test command file deliberately throws if executed. Desktop-menu creation uses the harness’s supplied native/open/send/tracking ports. No Electron, Raycast SDK, child-process, app-profile, user-home, or Keychain entry is part of the reviewed runtime import path. The fixture uses nine small generated menu bundles and three deterministic private variants; its captured bytes are capped at one MiB. The mutation witness is installed before fixture writes and public dynamic imports and is sealed/restored before parity or cases.

## Run Contract

The one primary test checks the actual child lifecycle, 19 synchronous parent checkpoint writes and ACKs, 9 canonical synthetic comparison rows, and read-only checkpoint collection. The parent captures and reads each written checkpoint before its ACK. It waits for actual child close, send callback retirement, parent drain and its exact listeners before removing its empty private TMP directory. The child disposes its harness fixture against an already-issued complete receipt, drains/restores the witness, checks for zero descriptors, handles and pending operations, and removes only that receipted fixture. Unknown or unquiesced state is preserved.

The clean environment retains `HOME`, supplies only the reviewed `PATH`, locale and compile-cache setting, and clears preload/path/coverage variables. Node version, ABI, V8, `execArgv`, and sensitive environment variables are checked by the freezer and child. The proposed 12-second child fallback, 15-second parent close bound and 30-second test timeout are finite for this single 19-write, nine-case fixture. A forced stop, missing callback retirement, unremoved listener, nonempty TMP or unconfirmed fixture cleanup must fail the attempt and remain visible in the saved diagnostics.

The expected 7/9 aggregate is not a real elapsed-time or native result. The harness injects `wallMs: 7`, `maxEventLoopGapMs: 9`, manual-clock readings, and a fake four-thread digest port; native calls are simulated. The run can establish that this small public harness path produced the expected observations and retired its owned actor/fixtures. It cannot establish a material gain or host-resource behavior. The test keeps all seven assessment controls false and assessment unevaluated.

## History And Remaining Limits

One historical private adapter P2 was found before this launch review: a drain rejection in `finally` could replace an already-recorded owner-refusal exit code 7 with 9. The preserved draft was not executed; current child `847a9d` keeps the earlier failure and assigns 9 only when drain failure is the first failure. This was fixed before the positive harness attempt and is not a product finding.

The earlier generic-child baseline `904c28` remains a separate expected RED: it closed normally after 19 ACKs but returned 1/1 rows instead of 7/9. The controlled disposal RED/GREEN used injected in-memory ports; neither is evidence for this real public-harness integration. The current positive attempt is the first actual integration test, and its result remains pending.

This GO is only for one fresh run of the unchanged `b2844d0` test after the exact-source freezer and external checks pass. It does not approve a retry or an owner-refusal launch. Actual native-addon work, host-resource sampling, real performance measurement, the full fixture, the seven independent custody controls, and broader comparison remain unverified and out of scope. `.3.7` and the full comparison goal remain open.
