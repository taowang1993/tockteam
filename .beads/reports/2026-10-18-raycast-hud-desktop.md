# Desktop HUD and Root Close Behavior Progress

Source checkpoint: `2ebedcc9`, with the extracted-callback fixture correction in `aaccbe13`, following the API/transport checkpoint documented in `2026-10-18-raycast-hud-ownership.md`. Task `tockteam-qwzg.8.2.14`, the feedback parent and the full handoff remain **open**. This report establishes source, DOM, fake-window and actual offline first-party child behavior. It does not establish native window presentation, painted pixels, installed behavior or human acceptance.

Production Main now supplies the HUD presenter. It captures the exact launcher window, renderer frame and display before waiting, rechecks ownership before showing/hiding, uses `showInactive()` and hides through the existing launcher controller. Interactive menus use their own cursor display and cannot borrow an unrelated launcher or clear its search. Background/headless suppression and the original native-effect allowance stay intact.

The passive centered pill follows the pinned Tinycast behavior reference. Its literal title is escaped, preserves whitespace/Unicode and wraps within a bounded three-line surface. Colors come from the current launcher theme/skin. Built-in and named themes explicitly set color scheme; the document has an exact hashed-style CSP, no scripts, controls, external resources or motion. The isolated nonpersistent window disables Node, JavaScript, webviews, navigation, new windows and permissions, ignores pointer input and does not request focus. The 640 × 160 window is clamped and centered in its captured work area; these are native window defaults, not screenshot proof.

The Host owns a two-second reading window after the shown receipt. This is TockTeam policy, not an SDK duration. It receives cleanup custody before document loading, so cancellation can close a window even if loading or the shown promise never finishes. The presenter has one live window; replacement awaits confirmed cleanup, and failed cleanup blocks replacement until an explicit retry. Timers and native closure share the existing session's cleanup ownership.

The exact existing event IPC now carries a Host-only `hud-close` request and a renderer application receipt. Default and Immediate return the current command screen to search without invoking ordinary command close; Suspended retains the view and draft for reopening. Default follows the current TockLauncher return-to-search policy; no new preference is invented. `clearRootSearch` clears the outer search field and scroll position. This acknowledges the DOM update, not completion of asynchronous search results or pixel paint. Foreign sessions and future revisions cannot change the screen; an older captured revision can complete only within the same current command ownership.

Already accepted actions, fields and Toast callbacks retain their original child and native-effect context after returning to search. Passive Toast records are retired; later hidden Toasts settle as suppressed and release their bounded child slots. One strict Host retirement frame precedes their acknowledgements. It calls only the first-party Toast handle's internal visibility closure, retains pending projection receipts and leaves captured accepted callback actors intact. The real-child test performs 40 sequential hidden Toast calls after a root pop and still completes and retires.

Cancellation retains an already-dispatched renderer receipt until the exact reply or the original presentation deadline. A late applied receipt can therefore retire the popped screen correctly. It cannot renew the deadline or borrow another request. A missing receipt fails and tears down through the existing manager. Successful native cleanup is cached; failed attempts remain explicitly retryable. Early native closure writes the SDK failure before releasing the last session activity, avoiding retirement before the reply.

## Verification

The production-Main RED passed two/failed one because the presenter binding was absent. A private in-memory bundle of the previous launcher (`69500dd2`) failed all six new HUD screen behavior tests; the corrected current launcher passes all six. The private baseline does not write root build output. The old workflow fixture separately failed the same three cases against that previous launcher because it lacked the existing `onUserRaycastView` bridge callback. Adding that inert callback fixes only fixture setup; no assertion was weakened, and those failures are not product findings.

New HUD session/native correction checks pass **32/32**. The final parent focused selection passes **141/141**, zero skips/failures/cancellations, exit 0. It includes every HUD test, selected actual Main bindings, affected launcher contracts/security/controller/invocation tests, the existing runtime, and Toast independent/presentation/dismissal limits. The exact 21-file manifest and detached root are saved in `/tmp/tockteam-raycast-hud-desktop-final-focused-root.json`. `pnpm exec tsc --noEmit` exits 0 after the final source and fixture fixes; `git diff --check` exits 0.

The first frozen broader run passed 1,668, failed one and skipped 27 of 1,696. Its sole failure was a VM fixture missing the real `isUserRaycastViewMessage` binding and the callback's HUD ownership variable. The one-line fixture context correction in `aaccbe13` changes no production source or assertion; its file then passes **9/9**. This is a test setup failure, not an additional product finding. At frozen `aaccbe13`, the final broader selection passes **1,669 with 27 explicit skips, zero failures/cancellations, 1,696 total, exit 0**. Its saved manifest exactly matches all current user-Raycast tests plus the five selected bundled contracts. The production source remains `2ebedcc9`; only the VM fixture changed before this rerun.

Independent review of frozen `2ebedcc9` applies all three review references and reports **zero unresolved findings**, with **64/64** independent checks and no failures/cancellations/skips. Its nine recorded command-owner groups are stopped. The reviewer separately accepts the one-line `aaccbe13` fixture correction and independently passes its **9/9** cases, exit 0. That file starts no child process groups; its runner is terminal.

Counts overlap and are not additive. All native effects in these tests are fake; real children execute only first-party offline fixture programs. The SDK API dependency graph remains restricted to its existing 16 first-party inputs and five external names; the Main-only native presenter/document are not imported into that bundle.

The cumulative cleanup audit freshly rereads **275 available logs** and checks **15,229 distinct recorded diagnostic process groups**, **18 recorded root groups**, **12 recorded wrappers** and **one separately recorded worker PID**; all return ESRCH. These are cumulative records, not a count of new processes in this slice. Exact superseded preliminary/limits/expiry IDs remain retained. The unavailable overwritten historical 107-group audit remains historical and excluded; the older five-worker audit also remains historical. Unowned outer review wrapper 71184/71135 is excluded. All root verification handles are terminal. The independent nine-case fixture addendum starts no child groups. No Electron app, browser or application server was launched. The separate cleanup receipt preserves the previous HUD receipt unchanged.

The current ledger verifies **141 unique matching source pins**, **37 unique requirement IDs** and the unchanged Tinycast reference hash. Earlier verification entries retain their historical revision and point to this current integration. Full-goal active/incomplete flags, HUD/Toast/feedback tasks and all native/release gates remain open.

## Confirmed Development Findings

**Total: 7 confirmed development findings fixed in this source slice.** They are separate from the seven earlier API/transport findings in the historical ownership report. Missing native/visual acceptance is an open verification gate, not a confirmed product bug.

1. **P2 — Loading completion could precede the shown receipt.** Impact: an awaited HUD could report success while its new early-custody handle was still loading. Affected path: `src/user-raycast-hud-session.ts`. Fix status: the optional shown receipt is awaited before success and the reading timer. Verification: early-custody behavioral RED changed to GREEN; final focused checks pass.
2. **P2 — An uncooperative shown promise blocked teardown.** Impact: cancellation could wait forever before reaching the owned native close method. Affected path: `src/user-raycast-hud-session.ts`. Fix status: the wait races the owned abort signal, with listeners released after settlement. Verification: ignored-abort RED changed to GREEN; a hung document/receipt remains closable in fake-native tests.
3. **P2 — Early closure could retire the session before replying to the SDK.** Impact: the extension's awaited HUD could remain unsettled after its window closed before display. Affected path: `src/user-raycast-hud-session.ts`. Fix status: closed fulfillment sends the explicit failure before releasing session activity. Verification: the initial closed-before-display RED and the stronger end-revokes-owner ordering RED changed to GREEN, including the actual native-factory/session seam.
4. **P2 — Cancellation discarded an already-dispatched screen change.** Impact: a late renderer pop could remove the view without retiring its passive feedback, while its original receipt deadline became ineffective. Affected path: `src/user-raycast-hud-session.ts`. Fix status: retain the exact bounded receipt through cancellation, reconcile late replies, fail through the original deadline, and check timer identity. Verification: two late-receipt/deadline REDs changed to GREEN; a stale presentation timer cannot cancel the reading timer. The timer assertion did not execute after the first failing RED assertion, so no separate measured timer RED is claimed.
5. **P2 — Reconciliation could repeat successful native cleanup.** Impact: retaining a late screen receipt caused a second close call on an already successfully closed presentation. Affected path: `src/user-raycast-hud-session.ts`. Fix status: cache confirmed cleanup while preserving failed-close retry. Verification: the intermediate two-calls-versus-one failure changed to GREEN, and failure/retry cases remain green.
6. **P2 — A popped view retained passive Toast feedback.** Impact: hidden Toasts could hold the original view child indefinitely or target a disposed renderer. Affected path: `src/user-raycast-manager.ts`. Fix status: root pop clears passive rows, suppresses later presentations and retires only after accepted work settles. Verification: real-child passive-Toast RED changed to GREEN; the independently accepted Toast callback finishes through its original fake-native actor.
7. **P2 — Hidden Toast records exhausted the child capacity after root pop.** Impact: an action making sequential suppressed Toast calls failed with `Toast is stale or busy`. Affected paths: `src/user-raycast-child.ts` and `src/user-raycast-manager.ts`. Fix status: exact Host-owned retirement and matching suppressed acknowledgements release passive live/projection records without dropping accepted callbacks. Verification: the exact 40-Toast real-child RED changed to GREEN; all nine close/runtime cases pass. An earlier pattern selected only the passive-Toast case and is not used as evidence for the 40-call case.

The initial DOM fixture had incomplete settings and cross-realm objects that failed strict validation; the private baseline initially omitted the TypeScript loader; the first runtime fixtures contained malformed source strings and incorrect retirement expectations. Those setup failures are preserved in the logs and excluded from the product-finding count. The Electron typecheck initially required an explicit structural adapter cast because of event overload types; the final no-emit check passes. Theme color-scheme and responsive CSS corrections are source review changes, not claims of measured native defects.

## Remaining Acceptance and Scope

Actual guarded browser/Desktop presentation, focus and stacking, display placement, accessibility, visual/theme checks, screenshots, signed-package loading, installed and human acceptance remain unverified. This chat exposes no supported extended-display launch. No raw launch or foreground fallback was used, and no fresh display inventory or launch refusal is claimed. There is no UI screenshot for this source-only checkpoint.

The installed app is unchanged. Restart Electron after the later complete, verified build/install. This checkpoint alone is not a recommendation to restart an older installed build.

Session-preserving `confirmAlert` and remembered-choice/reset behavior are tracked in the new open task `tockteam-qwzg.8.2.15`; only a read-only contract/seam inventory is prepared. They, the other incomplete handoff requirements and the full 37-group audit remain required. The unsupported general `closeMainWindow`/window-service API is not adopted merely because HUD has close options. No account, clipboard, Keychain, OS-input, AppKit, new third-party extension execution, root product build/stage, installed update or push occurred.

Exact final commands:

```sh
NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node \
  /tmp/tockteam-raycast-hud-desktop-focused-run.mjs
pnpm exec tsc --noEmit
NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node \
  /tmp/tockteam-raycast-toast-independent-broader-run.mjs \
  tockteam-raycast-hud-desktop-broader-final
```

Key evidence:

```text
/tmp/tockteam-raycast-hud-desktop-main-red.log
/tmp/tockteam-raycast-hud-early-custody-red.log
/tmp/tockteam-raycast-hud-early-custody-green.log
/tmp/tockteam-raycast-hud-launcher-corrected-baseline-second.log
/tmp/tockteam-raycast-hud-workflow-baseline-second.log
/tmp/tockteam-raycast-hud-launcher-workflow-green.log
/tmp/tockteam-raycast-hud-loading-abort-red.log
/tmp/tockteam-raycast-hud-loading-abort-green.log
/tmp/tockteam-raycast-hud-toast-root-pop-red.log
/tmp/tockteam-raycast-hud-toast-root-pop-green.log
/tmp/tockteam-raycast-hud-late-root-receipt-red.log
/tmp/tockteam-raycast-hud-late-root-receipt-green.log
/tmp/tockteam-raycast-hud-late-root-receipt-second-green.log
/tmp/tockteam-raycast-hud-close-40toast-red.log
/tmp/tockteam-raycast-hud-close-40toast-exact-green.log
/tmp/tockteam-raycast-hud-close-runtime-final-second.log
/tmp/tockteam-raycast-hud-early-close-order-red.log
/tmp/tockteam-raycast-hud-early-close-order-green.log
/tmp/tockteam-raycast-hud-desktop-final-focused.log
/tmp/tockteam-raycast-hud-desktop-final-focused-root.json
/tmp/tockteam-raycast-hud-desktop-typecheck-eighth.log
/tmp/tockteam-raycast-hud-desktop-broader.log
/tmp/tockteam-raycast-hud-desktop-broader-root.json
/tmp/tockteam-raycast-hud-desktop-owner-renderer-fixture-green.log
/tmp/tockteam-raycast-hud-desktop-broader-final.log
/tmp/tockteam-raycast-hud-desktop-broader-final-root.json
/tmp/tockteam-raycast-hud-independent-review-2ebedcc9.log
/tmp/tockteam-raycast-hud-independent-review-2ebedcc9.cleanup.json
/tmp/tockteam-raycast-hud-renderer-fixture-review-aaccbe13.log
/tmp/tockteam-raycast-hud-desktop-cleanup.json
```
