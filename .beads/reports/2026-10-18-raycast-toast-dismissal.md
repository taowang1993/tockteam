# Owned Toast Dismissal Progress

The Toast task `tockteam-qwzg.8.2.12`, feedback parent and full handoff remain **open**. Handle reconciliation is saved in `e5540462`, child/Host/launcher dismissal in `3a04fabe`, passive no-view ownership plus crossed-input/capacity coverage in `b6d02874`, updated deadline expectations in `3f861475`, and the broader-discovered startup failure fence in `13727ecb`.

Each notification now has a separate **Dismiss Notification** control. It sends exact session/screen/Toast-version identity through the existing event IPC and does not invoke a Toast callback or grant a native-effect slot. The row remains until its child confirms removal. Focus returns to the command when the removed row held focus. Detached, hidden and retired controls cannot send another request; a rejected or superseded request leaves the current row available.

Host admits at most 32 pending dismissals, one per Toast ID, each with a fixed 10-second TockTeam confirmation resource deadline. This is not an SDK-specified duration. New callbacks for that ID wait while dismissal is pending, while an already accepted callback keeps its original context and deadline. Host retains pending dismissals through otherwise completed no-view work, clears maps/timers on close, and reports/revokes a session whose confirmation times out.

The child compares the requested Toast version with its current published version. Only a match hides the original API handle. A setter on that hidden handle stays hidden; hide is inert, and a later explicit show publishes a fresh presentation. A private confirmation reports `dismissed` or `superseded`; Host matches it to its pending request before forwarding an inert result. An update already written in the opposite pipe wins over an older dismiss request, preserving the replacement and its callback. An already accepted callback survives projection cleanup and row removal.

All visible foreground no-view Toasts now retain their owner inside the same fixed, nonrenewable 30-second feedback window. Previously, a completed command retained only actionable rows, leaving a passive row's new dismiss control without a live Host. Updates and dismissal do not renew that window or accepted callbacks' separate 60-second bounds. Automatic visual expiry and Animated lifetime remain the next required source work.

## Verification

Public API RED had **10 passes and 1 failure** because the provider could not confirm dismissal to the original handle. GREEN is **11/11**, including hidden mutations, explicit re-show and an old confirmation that cannot hide a new presentation. The first actual-child dismissal RED failed with `Extension event is stale or busy`; GREEN confirms removal, mutates/hides/re-shows the same handle and runs no Toast callback or native effect.

The component RED had **13 passes and 1 failure**, missing the dismissal control. A second RED had **14 passes and 1 failure**: an update arriving before dispatch skipped the request but left its replacement waiting for a nonexistent confirmation. The corrected path releases that local pending state. Additional component checks cover waiting for confirmation, focus recovery, duplicate/detached controls, superseded/failed results and a stale result preserving a replacement.

The first retained source selection passed **145/145**, zero skips/failures. The parent read and accepted the mechanical no-view addendum, **2/2**: idle dismissal retires its completed command; an accepted callback survives dismissal and the fixed interaction-window expiry, then finishes and retires. All timers are either cleared or already fired; no pending fake deadline or native effect remains. An initial assertion incorrectly demanded that an already-fired timer also be marked cleared and was corrected as a fixture expectation, not a product finding.

A separate public passive no-view RED reproduced missing `feedbackPending` after a no-action Toast's run finished. The two retention predicates now include every visible owned Toast. Passive/completion/running verification passes **17/17**. Existing background suppression and child-forged retention refusal remain covered.

The final parent crossed-input/capacity/timeout/component selection passes **23/23**, zero skips/failures. Its executable first-party pipe wrapper runs the real child in the same owned process group, holds a dismiss request until the child publishes a later update, then verifies `superseded`, old-action refusal and the new callback. A withheld confirmation reaches the injected deadline, closes ownership and leaves old timer calls inert. Thirty-two held confirmations continue to consume their slots after one row is hidden and replaced; a 33rd distinct request is refused, and close clears all deadlines. Final saved-source TypeScript `--noEmit` exits 0. An intermediate test-only type narrowing after an empty-array assertion was corrected without weakening the behavior check.

Independent dismissal review first passed **150/152**: two old deadline expectations still assumed that actionless rows retire immediately. They were updated to verify the intended behavior rather than discarded: a passive row keeps its one fixed window until expiry, and removing its last callback keeps it dismissible until confirmed removal. The focused deadline file passes **8/8**. Independent current-dismissal review then passed **152/152**, zero skips/failures, applied all three required review references and verified **107** recorded child groups stopped. It confirmed the passive ownership gap before its fix and found zero remaining source issues in the dismissal slice at `3f861475`.

The first broader run passed **1,583**, with **1 failure**, **27 explicit skips** and **1,611 total**. It exposed a real startup ordering defect: raw child frames were `error` revision 0, then `ready` revision 1 and queued `Must Be Discarded` feedback. The two deadline tests changed while that run was live, before their worker loaded; this run is interim evidence. It is not the final stable-source verification.

The existing failed-render fixture now delays only delivery of its error frame to the Host by 100 ms. The real child therefore has time to publish any incorrectly queued commit, independently of a fast parent kill. This amplified public test reproduced twice before the fix, with Toast feedback reaching the selected Host fixture. The child now records a pre-ready failure, clears queued feedback/bytes, stops later ready/patch emission and rejects new feedback after that failure. Post-ready error behavior is unchanged. Startup module/render/layout/effect success and failure checks plus retained real-child dismissal pass **31/31**, and saved-source typecheck exits 0. The regression additionally rejects any raw ready frame after failed startup. This is tracked by `tockteam-qwzg.8.2.13`.

Independent review of the frozen startup fix then passed **71/71**, zero skips/failures, and rechecked **43** reported child groups as stopped. All three review references were applied; there are zero remaining confirmed source findings in this final addendum. Its exact selection was:

```sh
NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node --experimental-strip-types \
  --test --test-concurrency=4 --test-timeout=90000 \
  tests/user-raycast-startup-feedback-bounds.test.ts tests/user-raycast-startup-feedback.test.ts \
  tests/user-raycast-toast-api.test.ts tests/user-raycast-toast-runtime.test.ts \
  tests/user-raycast-toast-presentation-runtime.test.ts tests/user-raycast-toast-renderer.test.ts \
  tests/user-raycast-toast-dismiss-runtime.test.ts tests/user-raycast-toast-dismiss-limits.test.ts
```

The final parent affected-source selection passes **44/44**, zero skips/failures (before the small startup fence); the startup selection above covers its later change. Counts overlap and are not additive.

Final stable-source broader verification against `13727ecb` passes **1,584**, with **27 explicit skips**, zero failures/cancellations and **1,611 total**, exit 0. Its captured file manifest exactly matches the current user-Raycast tests plus the five trusted contracts. All root verification handles are terminal. The finite startup bug `tockteam-qwzg.8.2.13` is closed; the Toast task and full goal remain open.

The cumulative available-log cleanup audit covers **161 logs** and freshly rechecks **9,606 distinct diagnostic groups**, including the prior five carried-forward preliminary IDs and two IDs preserved from the delegated timer-fixture correction. It also rechecks eight recorded broader root groups and all five recorded broader wrappers. Every checked identity returned `ESRCH`; no unrelated process was stopped. The preliminary 150/152 review log was overwritten: the reviewer reported 107 groups stopped at its original audit but did not retain their IDs. That audit is separately historical, cannot be freshly rechecked and is not added to the distinct-group count. The earlier five-worker audit also stays historical. Current ledger pins are **110 unique paths**, all matching; its **37 requirement IDs** are unique and the reference hash matches. Requirement audit and full completion remain false.

Exact affected-source command:

```sh
NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node \
  --test --test-concurrency=4 --test-timeout=90000 \
  tests/user-raycast-toast-dismiss-contract.test.ts \
  tests/user-raycast-toast-dismiss-runtime.test.ts \
  tests/user-raycast-toast-dismiss-limits.test.ts \
  tests/user-raycast-toast-api.test.ts tests/user-raycast-toast-renderer.test.ts \
  tests/user-raycast-toast-deadline.test.ts
NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node node_modules/typescript/bin/tsc --noEmit
```

Final broader selection:

```sh
NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node \
  --test --test-concurrency=4 --test-timeout=90000 \
  tests/user-raycast-*.test.ts tests/trusted-raycast-projection.test.ts \
  tests/trusted-raycast-view-contract.test.ts tests/trusted-raycast-kaomoji-view-contract.test.ts \
  tests/trusted-raycast-ipc-contract.test.ts tests/trusted-raycast-package-contract.test.ts
```

## Confirmed Development Findings

**Total: 4 confirmed development findings, fixed and covered.**

1. **P2 — Visible Toasts had no owned dismissal path.** Impact: users could not close a notification independently of its extension actions, and its API handle could not learn that it was hidden. Affected paths: `src/user-raycast-toast.ts`, `src/user-raycast-child.ts`, `src/user-raycast-manager.ts`, `src/user-raycast-contract.ts`, `src/user-raycast-renderer.ts` and `src/user-raycast-toast-renderer.ts`. Fix: exact bounded child-confirmed dismissal, private handle reconciliation and accessible UI control. Verification: public API, actual-child and component REDs changed to GREEN; crossed-update, callback, timeout and capacity checks pass.
2. **P2 — A passive completed-command Toast lost the owner needed by its dismiss control.** Impact: the new control could remain visible after Host retirement but could not complete. Affected path: `src/user-raycast-manager.ts`. Fix: retain any visible foreground no-view Toast inside the existing fixed feedback window. Verification: public RED missing `feedbackPending` changed to GREEN; passive/completion/running selection 17/17.
3. **P2 — A skipped dismiss dispatch left a replacement row disabled.** Impact: an intervening update could skip the old request while leaving the new row waiting for a confirmation that would never arrive. Affected path: `src/user-raycast-toast-renderer.ts`. Fix: release the exact local pending request when its pre-dispatch currentness check fails. Verification: component RED 14 passes/1 failure changed to GREEN; current replacement remains dismissible, and later stale confirmations cannot remove it.
4. **P2 — Failed startup could publish a later ready frame and queued feedback.** Impact: the first-party child violated the failed-render no-feedback boundary; sufficiently delayed error delivery also let the Host fixture see the Toast. Affected path: `src/user-raycast-child.ts`. Fix: fence the pre-ready failed state, clear queued feedback and refuse later publication. Verification: broader raw-frame failure plus two amplified public REDs; startup and retained-dismissal selection 31/31 GREEN and independent final addendum 71/71. This was discovered during broader verification after the earlier dismissal-only review.

## Required Remaining Work

Automatic visual expiry and Animated lifetime, centered HUD/options/owned completion and session-preserving `confirmAlert` remain required. The full 37-group audit, other handoff requirements and release acceptance remain open.

No browser/app launch, screenshot or fresh display inventory is claimed. Current tool metadata exposes no supported guarded display launcher. Exact 1512 × 949 CSS-pixel/2× browser proof, layout/focus/accessibility, actual native/Desktop loading, installed and human acceptance remain unverified. Restart Electron after a later verified build/install to see this UX change; the installed app has not changed.

Checks use offline first-party children, selected production bindings, fake native providers, injected Host clocks and DOM components. No OS clipboard, account, Keychain, AppKit or OS-input acceptance follows. No new third-party extension program, product root build/stage, installed update or push occurred. Bounded test-only loopback workers and isolated native compilation/plain-Node refusal checks in the broader source suite do not establish native GUI acceptance.

Evidence:

```text
/tmp/tockteam-raycast-toast-dismiss-api-red.log
/tmp/tockteam-raycast-toast-dismiss-api-green.log
/tmp/tockteam-raycast-toast-dismiss-runtime-red.log
/tmp/tockteam-raycast-toast-dismiss-runtime-first-green.log
/tmp/tockteam-raycast-toast-dismiss-renderer-red.log
/tmp/tockteam-raycast-toast-dismiss-renderer-crossed-red.log
/tmp/tockteam-raycast-toast-dismiss-ui-crossed-green.log
/tmp/tockteam-raycast-toast-dismiss-core.log
/tmp/tockteam-raycast-toast-dismiss-limits-first.log
/tmp/tockteam-raycast-toast-dismiss-passive-red.log
/tmp/tockteam-raycast-toast-dismiss-passive-green.log
/tmp/tockteam-raycast-toast-dismiss-crossed-final.log
/tmp/tockteam-raycast-toast-dismiss-typecheck-final.log
/tmp/tockteam-raycast-toast-dismiss-deadline-final.log
/tmp/tockteam-raycast-toast-dismiss-final-focus.log
/tmp/tockteam-raycast-toast-dismiss-review.log
/tmp/tockteam-raycast-toast-dismiss-broader.log
/tmp/tockteam-raycast-toast-dismiss-startup-red-1.log
/tmp/tockteam-raycast-toast-dismiss-startup-red-2.log
/tmp/tockteam-raycast-toast-dismiss-startup-green.log
/tmp/tockteam-raycast-toast-dismiss-typecheck-startup.log
/tmp/tockteam-raycast-toast-dismiss-startup-review.log
/tmp/tockteam-raycast-toast-dismiss-broader-final.log
/tmp/tockteam-raycast-toast-dismiss-broader-final-root.json
/tmp/tockteam-raycast-toast-dismiss-cleanup.json
```
