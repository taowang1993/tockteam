# Authorized Main-Display Command Verification

The first-party command ownership flow passes in a real macOS Electron window at `dfcd9b71`: eight theme variants, 24 command children, eight completed background commands and 16 screenshots. The main display approval is the user's direct October 26 instruction, **“You can use the main display.”** No extended-display receipt is claimed. Beads: `tockteam-qwzg.7.22`.

Tinycast remains the behavioral reference at revision `6fc6aa1b909ca24e3cd25e35c078a7c808ca34a9`, SDK 2.0.3, document SHA-256 `e7ffaf9168d5f3f4f0085ae94d3e58ae7385a03349ec1d42af7c91dffff44aab`.

## Findings and Fixes

**Total confirmed findings: 2; fixed: 2; unresolved: 0. Both findings affect verification fixtures, not production application code.** Parent review applied the code simplification, security and performance references.

1. **P2 — Stale state-reader fixture wiring prevented the extension screen from loading.** `scripts/user-raycast-argument-proof.mjs` and `scripts/user-raycast-command-owner-proof.mjs` omitted the current owner generation and passed the ownership predicate as a status snapshot. The first visible attempt failed before starting a command. Both fixtures now declare their isolated ownership generation and use the production `getState` calling convention. Two behavioral regression cases reproduced the missing generation, then passed with current and retired owners. **Fixed and verified.**
2. **P2 — Missing search-refresh dependencies stopped command metadata delivery.** The selected production command-owner callback referenced `launcherRescan`; its fixture provided neither that dependency nor the mutation `rescan` function. The second visible attempt stopped at its first background action. Both fixture scopes now record isolated refreshes without introducing real launcher search activity. A regression case reproduced the missing dependency; the final visible run records 48 refreshes with no Host errors. **Fixed and verified.**

The reusable `scripts/user-raycast-main-display-proof.mjs` supervisor reuses the existing command scene, Playwright binding, process collector and monitored capture helper. It records fresh authorization, uses an isolated data/temp root with preserved HOME and mock Keychain, binds its own CDP endpoint to loopback, places the window on the primary display, monitors SecurityAgent and stops the observed process tree. Preparation monitoring also covers esbuild services and handles inspection failures through the existing abort/cleanup helper.

## Verification

- **29/29 checks across five existing files**, no skips or failures; TypeScript noEmit and whitespace checks passed. The earlier 19-pass invocation contained nonexistent selectors and is not final selection evidence. The corrected filenames were checked before rerunning.
- The live proof uses the selected unchanged production Main owner/state/open/mutate/close bindings, production preload/IPC guard, actual Manager/Node children and existing renderer. It verifies background start and successful terminal completion, sibling handoff, exact launch inputs, saved primary identity, draft isolation, password clearing, retained focus, narrow-layout containment and all eight theme variants.
- Every capture verifies **1512 × 949 CSS pixels, DPR 2 and 3024 × 1898 PNG pixels**, route, fixture mode, theme/skin and absent renderer Node access. The actual native window is recorded at `{x:0,y:33,width:1512,height:949}` on primary display 1; renderer geometry is additionally emulated and is not a native sizing/accessibility proof.
- All **39 observed actors** stopped, including preparation services, Electron helpers, capture worker, observed unpackers and command children. No SecurityAgent appeared. Both earlier failed visible attempts also stopped cleanly with unchanged protected files. No retired process IDs were probed afterward.
- All **4,646 protected files**, including **205 existing build outputs**, stayed byte-identical during the final run. No product build, staging, dependency install, user profile, real extension/provider account, clipboard/native effect, installed application or push changed. Test-fixture changes require no application restart.

Exact final checks:

```sh
.stage/node-runtime/bin/node /tmp/raycast-recovery-run-20261023-a.mjs main-display-fixtures-existing-final-20261026 /Users/taowang/projects/tockteam/.stage/node-runtime/bin/node --test --test-concurrency=4 --test-timeout=90000 tests/user-raycast-main-display-proof.test.ts tests/tocktutor-main-display-proof.test.ts tests/user-raycast-command-owner-proof.test.ts tests/user-raycast-installation-proof.test.ts tests/raycast-proof-waits.test.ts
.stage/node-runtime/bin/node /tmp/raycast-recovery-run-20261023-a.mjs main-display-typecheck-final-20261026 /Users/taowang/projects/tockteam/.stage/node-runtime/bin/node node_modules/typescript/bin/tsc --noEmit --pretty false
```

Exact visible run:

```sh
.stage/node-runtime/bin/node scripts/user-raycast-main-display-proof.mjs --main-display-authorized --authorization-text 'You can use the main display.' --authorization-date 2026-10-26 --playwright-module /Users/taowang/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/package.json
```

## Published Evidence and Remaining Acceptance

Two built-in dark screenshots were allowlisted, hash/geometry/theme checked and published exclusively after cleanup, with `proof.json` linked last. The other 14 capture records remain in the proof; their pixels remain private. The published [command handoff](2026-10-26-raycast-main-display/command-handoff-builtin-dark.png) and [background command](2026-10-26-raycast-main-display/command-background-builtin-dark.png) show the isolated scene, not a full product window.

[Machine-readable proof](2026-10-26-raycast-main-display/proof.json), SHA-256 `08f23ff1d4081a4d5e285b82bed58031d085ee120ddf2a2941bb2dbff23e2638`, includes both failed-attempt receipts, raw capture provenance, source inputs, final test receipts and publication scope. [Supervision receipt](2026-10-26-raycast-main-display/supervision.json) records the protected files and stopped process identities.

This removes the former display blocker for this authorized scope. It does not establish full Desktop composition, native menus/dialogs/clipboard, signed/private installed packages, real third-party commands/providers or human visual acceptance. The full Tinycast compatibility goal remains incomplete; earlier product-build/root/package evidence retains its original checkpoint. React Doctor is not applicable because production React code did not change.
