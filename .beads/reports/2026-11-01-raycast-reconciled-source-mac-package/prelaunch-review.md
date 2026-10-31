# Compatibility Private Package Prelaunch Review (v3)

## Decision

**Confirmed code blockers: 0.** The v3 static design is ready for the remaining read-only preparation gates. This is not authorization or evidence that a pre-owner check, owner creation, package phase, or app inspection has run. Root still needs to independently verify preparation pins and the generated baseline against the current checkout before creating the owner and starting phases.

All three review references were applied: simplification, security/hardening, and performance.

## Scope reviewed

Read-only inspection covered the v3 driver, supervisor, pre-owner and owner-creation scripts; their source/preparation records; the unchanged process-custody helper; the copied package-projection functions; the existing private macOS package script, static inspection path, bundle fingerprint helper, `after-pack` hook, and imported process-supervision helper. I also read the saved preparation/test outputs. I did not execute any of those tools, tests, package/build commands, or process queries.

### Frozen scratch pins

| File | SHA-256 |
|---|---|
| v3 package driver | `6cf2fd09e4767996f5c75d67e8f62dd1087d1302ec314e4212fc2f7d0b031044` |
| v3 supervisor | `9f1ed90837d3d7e4419839f339c03b637e3c4ad0192d3151e1237f07477d69dd` |
| v3 pre-owner check | `6d4d0e3b5238fcfac1cbbb0cd75efb8bbcb3e3f7f444007d9d434803aeee0ace` |
| owner creator | `dcc84a294f122ae24994bd05058054124f87e262311dffb11b05fd3c06f8f93d` |
| v3 preparation record | `9f7378a9d8258c069c1af283816c71d9a70263023efc90bd4f77378052fb8c07` |
| independent v3 preparation check | `11035475937e23a856dbee5bdb460e9365dff8181135b3aaea1353c692a2f65e` |
| package projection | `9dc29117f37fd475f8aa93b9bb1fbec85e5e9a5abea72e4933c58468f2b44ac9` |
| process custody helper | `0bbfa58a44d160f305938784a7567827c095bb8da874db41ec3f9022dcb3da41` |
| baseline archive | `3863324968c0adf7105e59742b19c5a4e96e9499f52050e7d9406239a514acb7` |
| package environment fixture | `06ad1679cf16ecbf5ecad1ad224989f8590d48bac951a12cc99e3efc9880cb1d` |
| environment green output | `0f3b1f6ddab960d46f3ff35e8d4c55e816be88afc126e1f1df07162b507a4a28` |
| environment initial output | `984b2e8f8cdab6bda25aa0a92bcc9ad9a0c16bcbbc192c3f888cd76f34bd0b4c` |
| package projection source record | `f5408008dd18a5ea0e5aa07c25a147fb4fab384a52e007dcb568150b7dfffd5f` |
| package path inventory note | `fed8765426d6e12095356c01920a646a9dfa94e6cc0b85c2773f0b5f5a5cc3aa` |

The relevant current repository sources are pinned as follows:

| Source | SHA-256 |
|---|---|
| `scripts/raycast-private-mac-package.mjs` | `69462c25ea4ca4af3db48c0e710dec48b59d4a233a3081883aba3fc867e79752` |
| `scripts/launcher-packaged-smoke.mjs` | `8acef3d3a7886b8ecce0a9d24b31f923de64d53785dbf3548d76f8bd841fd080` |
| `scripts/raycast-private-bundle.mjs` | `49fac1aa4adf26b052da5223a720491e11366fdf9ca2c2ad0e03a3c2032208c9` |
| `scripts/after-pack.cjs` | `f5150a50030cc607dc0e37133f9afb99a00826ac4580265834e01580d1fb5585` |
| `scripts/tocktutor-main-display-proof.mjs` | `863f1c837308d64dd454dcb4135549f69299d38d9f307534eff832e9de1576c5` |

## Findings and evidence

1. **No remaining environment-boundary blocker in v3.** The v1/v2 package creator inherited Node preload/Electron mode variables and ambient registry/auth configuration. Before any package run, v3 adds entry checks for `NODE_OPTIONS`, `NODE_PATH`, and `ELECTRON_RUN_AS_NODE`, clears them from supervisor children, and constructs the creator environment by stripping inherited NPM/PNPM, CSC/Apple, token, preload, and test-mode variables. It restores fixed ad-hoc signing and hard-link settings, uses `https://registry.npmjs.org/`, private empty user/global npm config files, and private npm cache/PNPM store paths. The supervisor and creator preserve the caller’s `HOME`; the existing `pnpm deploy` helper gives its nested Node process a disposable `HOME`. No claim is made that those ambient variables were set on this host.

2. **The planned artifact path remains static with respect to the app.** The existing creator runs a production dependency deployment and `electron-builder` for a `dir` target, with scripts/rebuild/source-build disabled and ad-hoc signing/no notarization. It copies the stage into its private package root, checks copied runtime links and hard-link separation, and does not invoke `launchPackaged`. `inspectPackage(..., { staticOnly: true })` parses the bundle and skips the optional packaged-Node `--version` execution. The outer driver checks the `.asar` header and contents, unpacked files, extra resources, ad-hoc signature, and a file-level app-bundle fingerprint. The generated `.app` is an uninstalled package artifact; it is not launched and its native addons are not loaded. Build tooling, pnpm, electron-builder, and the ad-hoc `codesign` checks will execute as part of packaging; “static-only” describes inspection of the resulting app, not an assertion that no build-tool code runs.

3. **The v3 owner/preflight chain binds the relevant inputs.** The pre-owner script pins the v3 driver/supervisor, custody/projection tools, itself and review/preparation records, current CPU ledger, builder policy files, PNPM/Electron resolver files, and baseline archive. It compares current dist and full stage inventories with the pinned CPU baseline and records a digest of the local Electron distribution tree. The v3 driver rechecks the owner-bound preflight receipt, every listed proof pin, the CPU baseline, and the Electron tree at phase entry and after packaging. The owner creator takes the preflight SHA as its only argument, verifies the pin set and clean HEAD, creates one new private direct-cache root, and writes an owner receipt bound to that preflight and the four phase tools. These scripts have not run; their output and exact owner binding still require root’s independent verification.

4. **Process cleanup remains bounded and ownership-based.** The v3 supervisor differs from the reviewed package supervisor by the v3 driver path and the three Node-environment checks/clears; its package phase retains the 20-minute deadline, the other phases 10 minutes, bounded metadata census, observed SecurityAgent monitoring through terminal cleanup, and the previously reviewed actual-child-handle/birth/ancestry custody logic. Root and descendants are stopped through that custody logic; unknown or unresolved actors fence cleanup rather than trigger broad group signaling. The supervisor removes its temporary root only after child close and terminal ownership checks. The separate package directory is retained as the requested private review artifact.

5. **The projection and checks are scoped.** The four pure projection functions (`compare`, `matcher`, `project`, `selfTest`) are copied from the pinned October 30 reconciler source. Saved evidence reports 11 projection self-checks and seven package-event parser checks; I did not rerun either. The file named `current-compatibility-package-parsing-red.tap` contains 7 passes and 0 failures despite its filename. The environment’s initial saved failure is only an `ENOENT` because that test attempted to read the not-yet-created v3 driver; the final saved environment output reports 6 passes and 0 failures. It is not a package failure or a product RED.

## Required gates and limits

- Root’s saved independent preparation check now reports all 18 replacements matched exactly, all three v3 outputs reconstructed byte-for-byte, the seven parser checks matched, and all four projection bodies equal the historical reconciler. It records no pre-owner/package invocation, process queries, or git mutation. The remaining gate is to run and inspect the read-only v3 pre-owner check. Its receipt must show that the reconstructed 82,924,187-byte raw baseline (`31ff7d3dc38a4b2bd98d58fae2ce882e77bcbd1afcbe5ce618698dae6c8d6035`) matches the current 225-entry dist and 292,383-entry stage before the owner is created. I verified the compressed archive SHA only; I did not decompress or independently reconstruct it.
- The new owner must bind the exact successful preflight receipt. Actual before/package/after phases have not been launched. The prescribed outer invocation must clear all three Node/Electron variables before Node starts, since entry assertions run after process bootstrap.
- Public npm registry reads are authorized by this scope. Private registry/config credentials are removed from the package creator environment; this does not claim a network-free operation. The package’s installed dependency tree is not sealed, and the locally present Electron distribution is pinned for this run rather than re-proven from its upstream archive.
- No package, app launch, install, renderer, extension bundle, native-addon load, installed-app, visual, account, or human acceptance is established. A packaged Electron `.app` may be created under the private cache for static inspection. Full dependency provenance and full-goal acceptance remain false.
- The CPU package baseline includes a large whole-stage snapshot and the driver performs repeated byte/tree comparisons. No package duration or latency has been measured; the 20-minute package deadline is a bound, not a performance result.

No pre-owner check, owner creation, phase, package, process/PID query, app/native operation, or test was run by this reviewer. No actual package success is inferred from static source or saved pure-check logs.
