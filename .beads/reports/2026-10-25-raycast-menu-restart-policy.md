# Menu Restoration After Restart

The user chose **Only If I Enabled It in Settings** on October 25 for menus opened by an extension. The existing runtime already follows this choice: an SDK launch does not create or overwrite saved activation. A previously enabled menu may return with its saved inputs and button; a removed activation stays removed. Existing explicit manual Host activation remains supported. No production code change was needed.

Checkpoint: `34151da1d1e3451239e4ae488126fe72566fd4cf`, Beads `tockteam-qwzg.8.14.14`. This commit adds tests and records the policy in `.agents/references/tocklauncher.md`. Tinycast remains the behavior reference at revision `6fc6aa1b909ca24e3cd25e35c078a7c808ca34a9`, SDK 2.0.3, document SHA-256 `e7ffaf9168d5f3f4f0085ae94d3e58ae7385a03349ec1d42af7c91dffff44aab`.

## Findings and Review

**Total confirmed findings: 0. Remaining introduced findings: 0.** The command owner derives saved activation only for launches without an SDK source. SDK launches do not call the saved activation writer or saved button writer. Cold restoration reads approved, enabled saved records and creates inert buttons; opening uses the existing command owner and Manager. Parent review applied the code simplification, security and performance references. No new dependency, public API, native authority, renderer or storage schema was introduced.

## Verification

Six strengthened cases cover both `userInitiated` and `background` launches: a usable temporary menu stays absent after shutdown and cold restoration; a launch with different temporary inputs and title preserves an explicit activation file byte-for-byte and restores the original saved button; and a removed activation cannot be silently re-enabled. Tests use offline first-party child commands, selected production Main bindings and fake native handles. Explicit Host activation is seeded to represent the saved preference; this is not an actual Settings UI click or Electron restart.

- Final focused run: **6 passed, 0 failed**.
- Parent affected check across 16 files: **173 passed, 0 failed or skipped**. It includes those six cases, so counts are not additive.
- TypeScript noEmit and whitespace checks passed after the parent removed an unused helper argument and unnecessary async/await.
- An initial run had four wrong expected live-title assertions. Correcting the assertions produced six passes; another six-case run added shutdown assertions. Those assertion errors are not product findings or a product RED. Existing production behavior already matched the chosen policy.

Exact final affected command:

```sh
.stage/node-runtime/bin/node /tmp/raycast-recovery-run-20261023-a.mjs menu-policy-affected-20261025 /usr/bin/env TMPDIR=/private/var/tmp/tt-root-20261024.noindex-cbp4th TMP=/private/var/tmp/tt-root-20261024.noindex-cbp4th TEMP=/private/var/tmp/tt-root-20261024.noindex-cbp4th /Users/taowang/projects/tockteam/.stage/node-runtime/bin/node --test --test-concurrency=4 --test-timeout=90000 tests/user-raycast-desktop-menu-main.test.ts tests/user-raycast-desktop-menu.test.ts tests/user-raycast-desktop-menus.test.ts tests/user-raycast-menu-state.test.ts tests/user-raycast-menu-discovery.test.ts tests/user-raycast-menu-idle-main.test.ts tests/user-raycast-menu-open-queue-main.test.ts tests/user-raycast-menu-prepared-controller.test.ts tests/user-raycast-menu-prepared-main.test.ts tests/user-raycast-menu-refresh-main.test.ts tests/user-raycast-menu-refresh-owner.test.ts tests/user-raycast-menu-refresh-queue.test.ts tests/user-raycast-menu-refresh-scheduler.test.ts tests/user-raycast-menu-refresh-state.test.ts tests/user-raycast-command-owner-runtime.test.ts tests/user-raycast-command-launch-runtime.test.ts
```

Exact typecheck command:

```sh
.stage/node-runtime/bin/node /tmp/raycast-recovery-run-20261023-a.mjs menu-policy-typecheck-20261025 /usr/bin/env TMPDIR=/private/var/tmp/tt-root-20261024.noindex-cbp4th TMP=/private/var/tmp/tt-root-20261024.noindex-cbp4th TEMP=/private/var/tmp/tt-root-20261024.noindex-cbp4th /Users/taowang/projects/tockteam/.stage/node-runtime/bin/node node_modules/typescript/bin/tsc --noEmit --pretty false
```

## Custody and Remaining Acceptance

The baseline covers 4,437 tracked files. Only the assigned test file and reference changed before reporting; **4,435 unrelated tracked files, 205 existing output files, five selected staged files, the Tinycast reference and frozen runner remained unchanged**. All five owned runs reached terminal cleanup with no live observed descendants, timeout or SecurityAgent event. HOME was preserved. No user profile, installed application, real extension/provider/account/native effect, app/browser session or push was involved.

No build was needed because production code, dependencies, build configuration and packaging did not change. The earlier broad build census includes tests and documents and remains historical; this report makes no unchanged-input or new full-stage/build/package claim. No runtime or appearance change was made, so no new app restart is needed for this policy confirmation. React Doctor is not applicable to these test/documentation changes.

Both previously pending Form and menu product choices are now answered. The full goal remains incomplete: actual Mac menu sizing, keys, tracking, accessibility, Electron/signed/installed behavior, real command/provider checks and human acceptance remain open. The supported extended-display guard and returned owned CDP tool are unavailable, so no graphical launch or screenshot was attempted. Color Picker restrictions and other SDK lifecycle gaps retain their existing scope. Earlier root/native/package reports retain their own source checkpoints.

Machine-readable proof: [2026-10-25-raycast-menu-restart-policy.json](2026-10-25-raycast-menu-restart-policy.json), SHA-256 `61be443608e5801abb683272749dcac8c450f09f942889130e80c431b7602567`. It pins the current source/test/reference, custody snapshots and all five run receipts/logs.
