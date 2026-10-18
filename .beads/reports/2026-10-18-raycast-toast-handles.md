# Toast Handle and View Progress

`tockteam-qwzg.8.2.12` remains **open**. This advances its public API, owned child/Host transport and launcher component; it does not establish complete Toast, feedback or handoff acceptance. API/transport is saved in `56e7eb48`; launcher presentation and additional limits/input-graph checks are saved in `90915ed1`.

The public API now exposes a real `Toast` class, the exact pinned uppercase `Toast.Style` values and the deprecated `ToastStyle` alias. Construction is inert. Both `showToast` call forms return a handle with validated mutable title, message, style and primary/secondary actions, plus show/hide methods. Hidden mutations wait for another show. Primitive text and action/shortcut snapshots do not follow later caller mutation. Each handle retains its original compatibility owner/provider and cannot borrow a replacement. Existing bundled one-way callers still receive normalized three-field lowercase messages; their unavailable hide/update/action lifecycle fails explicitly.

User-child callbacks stay private. Inert lifecycle frames carry a stable Toast ID, monotonic Toast version and opaque action IDs. The existing view/event channels carry typed Toast actions using the current screen identity and exact Toast version. Host admission rejects foreign owners, stale/hidden versions and unowned actions. An admitted callback retains its original closure and accepted native-effect slot when an update and screen render cross the input pipe. Ordered acknowledgements release obsolete callback versions. There are at most 32 live Toasts and 64 KiB of live payloads, with an additional finite unacknowledged-update bound. Existing menu/background silence and startup ordering remain in force.

The launcher component retains title, message, status and action controls in a separate stack. Updates preserve existing action-button focus; hide/retirement revoke detached controls. Buttons and shortcuts return through the existing action queue, remain disabled during accepted work and preserve native text-editing gestures. User-supplied text is inserted literally. Component tests are DOM evidence, not an actual browser capture or visual acceptance.

## Verification

Initial public RED: six API tests failed because `Toast` was an object rather than a class; three actual-child cases failed on absent lifecycle/action data or a handle-dependent operation. Four initial component cases failed on absent Toast presentation. The implemented paths then passed. Additional tests cover bounds, 48 acknowledged show/hide/read cycles, immutable action identity, invalid-update retention, shortcuts and native editing.

Final focused verification passes **93/93**, with zero failures, cancellations or skips. TypeScript `--noEmit` exits 0. An earlier retained runtime/preload/IPC selection passes **73/73**. Independent source/component review passes **20/20**, its separate crossed-render probe passes **1/1**, and the final renderer/limits addendum passes **12/12**, with zero remaining confirmed source findings. Counts overlap and are not additive.

```sh
NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node \
  --test --test-concurrency=4 --test-timeout=90000 \
  tests/user-raycast-toast-api.test.ts tests/user-raycast-toast-contract.test.ts \
  tests/user-raycast-toast-runtime.test.ts tests/user-raycast-toast-renderer.test.ts \
  tests/user-raycast-toast-limits.test.ts tests/user-raycast-menu-api.test.ts \
  tests/user-raycast-startup-feedback.test.ts tests/user-raycast-startup-feedback-bounds.test.ts \
  tests/user-raycast-renderer.test.ts tests/user-raycast-view-data.test.ts \
  tests/user-raycast-detail-link-renderer.test.ts tests/user-raycast-common-shortcuts.test.ts \
  tests/launcher-preload-bridge.test.ts tests/user-raycast-ipc.test.ts
NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node node_modules/typescript/bin/tsc --noEmit
```

The crossed-pipe and byte-boundary RED checks used:

```sh
NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node \
  --test --test-name-pattern='admitted Toast action' --test-timeout=30000 \
  tests/user-raycast-menu-api.test.ts
NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node \
  --test --test-name-pattern='same byte budget' --test-timeout=30000 \
  tests/user-raycast-toast-runtime.test.ts
```

The broader source selection is:

```sh
NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node \
  --test --test-concurrency=4 --test-timeout=90000 \
  tests/user-raycast-*.test.ts tests/trusted-raycast-projection.test.ts \
  tests/trusted-raycast-view-contract.test.ts tests/trusted-raycast-kaomoji-view-contract.test.ts \
  tests/trusted-raycast-ipc-contract.test.ts tests/trusted-raycast-package-contract.test.ts
```

The first broader run passed 1,490, with 17 failures from one outdated exact input-graph fixture and 27 explicit skips, 1,534 total. The approved React bytes, source tuples, compiled artifact hash and exact external-dependency checks remain intact. After auditing the three new first-party inputs, the exact list was extended from twelve to fifteen; all **17/17** affected cases pass. This corrects the fixture rather than allowing unknown imports.

Final-source broader verification passes **1,507**, with **27 explicit skips**, zero failures/cancellations and **1,534 total**, exit 0. All root verification sessions reached terminal results. The cleanup audit across **32 logs** checked **1,882 distinct diagnostic child groups**; every group returned `ESRCH`. Fixtures had already awaited owned teardown; test-only temporary loopback endpoints ended with their workers. No unrelated process was stopped.

```text
/tmp/tockteam-raycast-toast-broader-verified.log
/tmp/tockteam-raycast-toast-typecheck-saved.log
/tmp/tockteam-menu-review-toast-source-renderer.log
/tmp/tockteam-menu-review-toast-crossed-final.log
/tmp/tockteam-menu-review-toast-final-addendum.log
/tmp/tockteam-raycast-toast-cleanup.json
```

## Confirmed Development Findings

**Total: 4 confirmed development findings, fixed and covered by focused verification. Independent source review reports zero remaining findings.**

1. **P2 — A previously admitted Toast action was lost across a newer screen render.** Impact: the child could exit rather than run the exact accepted callback. Affected path: `src/user-raycast-child.ts`. Fix: use the Host-admitted revision and retained callback version, matching existing menu admission semantics; later native effects still match the same accepted action. Verification: deterministic first-party pipe-wrapper RED (`Extension exited`) to GREEN; the original callback copies the original value through a fake native provider, then a new click runs the replacement callback.
2. **P2 — Child and Host counted different bytes against the same live Toast limit.** Impact: a group accepted locally could terminate the command at Host admission. Affected path: `src/user-raycast-manager.ts`. Fix: count the same inert payload, excluding the Host identity envelope. Verification: a 16-Toast group with 3,900-character bodies passed child admission but failed to deliver its last Toast before the fix, then passes with exact payloads. The earlier 3,850-character probe observed an incomplete stdout chunk and was a test-observation artifact; it is not behavioral RED.
3. **P3 — Lifecycle message validation accepted an empty session ID.** Impact: the shared browser-message guard was weaker than the new lifecycle contract, although Manager's exact owned-session comparison still refused foreign child identity. Affected path: `src/user-raycast-toast-contract.ts`. Fix: require a nonempty lifecycle session. Verification: a focused contract RED to GREEN with malformed, oversized, partial and executable action fields retained as rejections.
4. **P3 — The alias proof's explicit build-input list omitted the new Toast modules.** Impact: its setup refused all seventeen legacy-alias cases after the shared API gained three first-party imports. Affected path: `tests/user-raycast-action-aliases.test.ts`. Fix: audit and name the exact shortcut and two Toast source modules while preserving private React/source/artifact/external checks. Verification: broader setup RED to focused 17/17 GREEN; the exact graph has fifteen inputs and unchanged external dependency names.

Parent inspection corrected delegated API tests that had reversed public style keys/values and used a string shortcut instead of the pinned SDK object. Parent also strengthened the Unicode limit assertion and corrected a component fixture that expected a search field without opting into search. These are test corrections, not additional product findings.

## Required Remaining Work

Completed no-view commands currently retire through their existing completion path; retaining their Toast callbacks after completion remains required. Show/hide promises currently acknowledge bounded local transport admission, not actual UI presentation. User dismissal, expiry, long-lived Animated behavior and full presentation/completion acknowledgements remain incomplete. These requirements remain inside the open Toast task. HUD/options/owned completion and `confirmAlert`/cancel/session preservation remain inside the feedback parent.

The existing screenshot/proof scripts were inspected before component work. A fresh metadata search exposed no supported extended-display/guarded launcher capability. No browser/app/native launch was attempted or bypassed; no current display inventory or fresh launch refusal is claimed. A guarded 1512 × 949 CSS-pixel, 2× capture, actual keyboard/focus/layout/contrast/overflow evidence, complete process-tree cleanup and human acceptance remain required. The component may still need visual adjustment after that evidence.

This run uses first-party offline children, inert API 2.0.3 declarations, fake native providers, selected production bindings and DOM components. The broader source selection retains the existing isolated native bridge compilation/plain-Node refusal check. No actual AppKit interaction, Electron app, browser, application server, provider account, new third-party command, root product build/stage, installed update or push occurred. Restart Electron after a later appropriately verified build/install; the installed app has not changed.

Primary evidence:

```text
/tmp/tockteam-raycast-toast-api-red.log
/tmp/tockteam-raycast-toast-runtime-red.log
/tmp/tockteam-raycast-toast-renderer-red.log
/tmp/tockteam-raycast-toast-contract-focused.log
/tmp/tockteam-raycast-toast-crossed-red.log
/tmp/tockteam-raycast-toast-byte-boundary-red.log
/tmp/tockteam-raycast-toast-focused-verified.log
/tmp/tockteam-raycast-toast-typecheck-final.log
/tmp/tockteam-raycast-toast-broader.log
```
