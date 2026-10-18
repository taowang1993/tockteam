# Explicit Menu Activation State

Source commit **`c8dde996`** addresses the persistence/production-write boundary in `tockteam-qwzg.8.14.5`: six exact owned source/test paths, 418 insertions and six deletions. It does not complete saved native-button restoration, idle runtime release, fresh handlers on open, refresh scheduling, the menu parent or the overall handoff goal.

## Implemented Behavior

The existing Desktop CommandOwner now records an explicit Host menu activation before creating its runtime. Installation, review, enablement, discovery and SDK-launched menus do not create that activation. Each record binds the command, approved digest and deeply immutable normalized launch arguments/context/type/fallback. Changing explicit inputs clears the prior button; repeating identical inputs preserves the last settled button.

Accepted settled projections save only title, tooltip and icon data, after the existing Main/native presentation path accepts the frame and while its exact owner/session still retains custody. No row, callback, action handle or session ID is persisted. Loading preserves the previous settled button; null removes the button without removing activation. Foreign, stale or synchronously retired callbacks cannot publish data.

The Host stores this derived data in the existing per-extension `state/<extension>.json.menu-commands.v1.json` namespace. It is separate from manifests, selection, trust, subtitles, LocalStorage, Cache, support and DSH Profiles. Reads execute no extension JavaScript and create no directories/files. Disabled or unapproved/mismatched installations expose no active records. Records for the current and verified previous digests survive activation writes, so recovery can recover its own inputs; deactivation removes only the exact command/digest record. The existing uninstall cleanup removes the namespace with the extension's other owned state.

The file admits at most 256 records and 1 MiB. Launch data uses the existing strict JSON/argument validators and button data uses the existing bounded menu-tree contract. Reads reject malformed, foreign, linked, oversized, duplicate and invalid-UTF-8 state. Publication uses a private exclusive temporary file, fsync and atomic rename. Root ancestry and source-file identity/time/size are checked before publication; changed or newly created external files are preserved. Errors omit private paths. This is a one-Host-writer derived-state contract, not filesystem confinement of trusted account-level extension code.

Unchanged-button and loading patches perform no installed-bundle scan. A changed settled button authenticates one current snapshot; launch metadata now comes from that same immutable admitted snapshot. The actual runtime still reauthenticates before execution. No latency or maximum-roster responsiveness claim follows from the scan count.

## Verification

The first public behavior check was RED because `menuRecords` did not exist. Two later public checks also produced behavioral RED: a presentation callback could retire its session before persistence yet still overwrite the button, and row/loading updates performed four full bundle traversals instead of zero. All were corrected before save.

Exact RED selections:

```sh
NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node --test --test-timeout=30000 tests/user-raycast-menu-state.test.ts
NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node --test --test-name-pattern='retirement during presentation' tests/user-raycast-menu-state.test.ts
NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node --test --test-timeout=30000 --test-name-pattern='row and loading patches' tests/user-raycast-desktop-menu-main.test.ts
```

Focused selection: **79 passed / zero failed, skipped or cancelled**, exit 0. Root typecheck exits 0.

```sh
NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node \
  --test --test-concurrency=4 --test-timeout=90000 \
  tests/user-raycast-menu-state.test.ts \
  tests/user-raycast-desktop-menu-main.test.ts \
  tests/user-raycast-command-metadata-install.test.ts \
  tests/user-raycast-menu-api.test.ts \
  tests/user-raycast-command-owner-runtime.test.ts \
  tests/user-raycast-install.test.ts
pnpm run typecheck
```

The actual first-party child and selected production Main proof covers explicit activation, loading/null persistence, SDK non-activation, preserved Color Picker behavior, and real filesystem traversal counts. The public Install/CommandOwner checks cover cold reads, nested immutable inputs, exact launch/command/digest ownership, disabled/update/recovery/uninstall behavior, corrupt/linked/foreign/oversized/invalid-UTF-8 files, quotas, accessors, replaced ancestry, failed publication, another writer's file changes, and refusal before runtime creation. Existing owned-child fixture cleanup checks require recorded process groups to be stopped with `ESRCH`.

Final broader verification passed **1,370 / 27 explicit skips / zero failures or cancellations**, **1,397 total**, exit 0. Independent final re-review passed its assigned state/Main selection **24/24** and typecheck exited 0. Counts overlap and must not be added. This is not the full root suite.

```sh
NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node \
  --test --test-concurrency=4 --test-timeout=90000 \
  tests/user-raycast-*.test.ts \
  tests/trusted-raycast-projection.test.ts \
  tests/trusted-raycast-view-contract.test.ts \
  tests/trusted-raycast-kaomoji-view-contract.test.ts \
  tests/trusted-raycast-ipc-contract.test.ts \
  tests/trusted-raycast-package-contract.test.ts
```

Logs:

```text
/tmp/tockteam-raycast-menu-state-red.log
/tmp/tockteam-raycast-menu-state-retirement-red.log
/tmp/tockteam-raycast-menu-state-scans-red.log
/tmp/tockteam-raycast-menu-state-scans-green.log
/tmp/tockteam-raycast-menu-state-focused.log
/tmp/tockteam-raycast-menu-state-typecheck.log
/tmp/tockteam-raycast-menu-state-regression.log
```

## Review

All three mandatory references apply: simplification, security/hardening and performance. The assets are saved command inputs and derived button state. The trust boundary is the approved exact command/session publishing Host-private data. A stale session, foreign owner, changed installation or replaced file must not overwrite another activation; persisted data grants no execution permission.

Total confirmed introduced development findings: **2, fixed before save**.

1. **[P2] Avoid Whole-Bundle Scans for Inert Menu Updates.** Impact: every row/loading patch initially synchronously reread and hashed the installed bundle twice on Main, up to the admitted 16 MiB bundle cap per traversal. Affected paths: `src/user-raycast-command-owner.ts`, `src/user-raycast-install.ts`. Status: fixed after independent review; the actual public Main/child filesystem probe was RED at four traversals, then GREEN at zero for row/loading updates and one for a changed settled button. The fix skips unchanged/loading writes and derives launch metadata from the already admitted snapshot.
2. **[P2] Recheck Custody After Presentation.** Impact: a presentation callback could synchronously retire a session, after which its frame still saved a button. Affected path: `src/user-raycast-command-owner.ts`. Status: fixed with a post-forward owned-slot/retirement check; the public reproduction was RED, then GREEN. Ordinary foreign/stale/retired callbacks are separately covered.

Independent reviewer `/root/menu_deadline_review` applied all three mandatory references, confirmed the scan correction with the public probe, and reported **zero remaining confirmed findings** on final re-review. Its assigned state/Main checks passed 24/24 and `pnpm typecheck` exited 0. Parent's broader source selection remains separate. No native or installed acceptance follows from this source checkpoint.

## Remaining Work

Native cold-button restoration is not wired. No startup reader creates native status items, no idle child is released/reopened, and no fresh-row callback mapping, cross-menu runtime queue or refresh scheduler is claimed. Complex icons, native UI/keyboard/tracking/accessibility, actual Electron/signed-package loading, final full-root/build/stage/installed/real-command/provider/human gates remain open under the original plan and ledger.

No actual native interaction, screenshot, account, credential, Keychain, clipboard or OS-input operation occurred. No user profile, installed app, shared product build/stage, full root suite or remote branch was changed. Restart Electron after a later appropriately approved build/install; restarting the unchanged installed app alone will not load this source.
