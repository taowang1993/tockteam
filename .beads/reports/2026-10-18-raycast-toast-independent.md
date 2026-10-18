# Independent Toast Callback Progress

The Toast task `tockteam-qwzg.8.2.12`, its feedback parent and the full handoff goal remain **open**. Source changes are saved in `126872ab` and `6100dccf`; callback capacity and retirement coverage is saved in `cd2a8297`.

A Toast reply can now unblock a waiting view action, field callback or another Toast callback. The existing child and Host keep the primary action/default/field lane and admit at most 32 independent Toast callbacks, one per Toast ID. Each callback keeps its original closure, render identity and one-native-effect allowance. It does not borrow another action's permission or enter the ordinary menu queue. Menu and background feedback suppression remain in place.

The launcher keeps pending state per Toast. Replies use the current screen identity and exact visible Toast version, without waiting for the field queue. Updating or hiding a row does not release its accepted callback slot. A Toast outcome releases only its own row, leaving an unrelated view action pending. Hidden, detached, retired and foreign controls remain revoked; native text editing shortcuts are preserved.

Every accepted Toast callback has its own fixed 60-second TockTeam resource deadline. The existing fixed 30-second post-run interaction window remains unchanged. These durations are resource policies, not SDK-specified timings. Expiry revokes new Toast actions while all already accepted callbacks finish within their own bounds. Closing the owner clears every callback timer and stops the child. Deliberately firing an old cleared timer cannot close replacement work.

An already-issued native request now keeps its actor alive through the reply or the existing native-request timeout. This covers callbacks and no-view defaults that return without awaiting their request. Completion still preserves the original callback/run result. New-effect admission closes after callback/navigation-return work settles and before draining existing requests (`bc656482`), so an async descendant cannot insert a request in the completion gap. A validated late reply for an already-issued, locally finished request is discarded; it cannot settle another request or grant another effect. Pending request storage is bounded to the primary context plus 32 Toast contexts. Original SDK Promise rejection/catch behavior is unchanged: extensions must handle errors from calls they do not await. Owner teardown still revokes delivery rather than waiting for a held fake provider.

## Verification

The initial public actual-child tests failed **0/3** with `Extension event is stale or busy`: a view action awaiting its Toast, a field callback awaiting its Toast and a Toast callback awaiting a second Toast. They pass **3/3** after the ownership split. The component RED had **7 passes and 3 failures**, covering the global action block, independent rows and the field queue. Parent-expanded renderer and retirement checks pass **20/20**, including 32 hidden pending callbacks, recovery of one slot and rejection of a foreign outcome.

Two additional native regressions were reproduced before the native fix. A callback returning without awaiting fake copy emitted its outcome while that request was still held, losing delivery ownership. A fake native reply released after the real 10-second child timeout terminated the child even though the callback had caught the timeout and was still working. Both now pass. Expanded native checks also cover successful and failed no-view defaults with an already-issued request. The first native focus passes **15/15**; the final retained native/menu/run selection passes **41/41**. The earlier core selection passes **49/49**. Counts overlap and are not additive.

The parent-inspected capacity tests pass **2/2** after adding explicit final timer-cleanup assertions. They prove 32 simultaneously accepted callbacks, refusal and later admission of a replacement, an ordinary view action releasing a callback slot, stale-timer immunity, and a no-view expiry waiting for both hidden callbacks. Seven preliminary delegated attempts failed because of malformed generated fixture source or an unsupported caller-supplied Toast action ID. Their cleanup diagnostics are retained; these were fixture errors, not product RED. Parent also corrected a component capacity fixture to use valid positive Toast/action IDs and one native fixture callback to match the asynchronous lookup type. No actual native effect was used.

Independent review then found a completion race: a triple-microtask descendant could issue its first native request after the empty drain returned but before outcome publication. The initial probe observed the outcome while the fake provider never started. The parent added a public repository regression, observed RED because the late request remained unresolved, then sealed new-effect admission before the drain. The final affected native/navigation/capacity focus passes **24/24**, and saved-source TypeScript `--noEmit` exits 0. A settled descendant now receives the normal current-action rejection without another effect; existing requests still receive their replies.

Independent review first executed **35/35** focused checks, then reproduced the native-admission gap separately. After the fix, its affected source/navigation/native selection passes **32/32**, and the reviewer verified all **39** reported child groups stopped. The review applied all three required references and reports **zero remaining confirmed source findings** within this slice. It did not build or load the native module. The first broader run passed **1,553** with **27 explicit skips**, zero failures/cancellations and **1,580 total** before the admission fix. Final saved-source broader verification passes **1,554**, with **27 explicit skips**, zero failures/cancellations and **1,581 total**, exit 0.

Every root verification session reached a terminal result. The cumulative cleanup audit covers **101 logs** and **6,442 distinct diagnostic child groups**, including the five separately recorded preliminary diagnostics carried forward from the prior receipt. It also checked five recorded broader root groups and both current broader-run wrappers. Every checked identity returned `ESRCH`; no unrelated process was stopped. The earlier receipt's five-worker audit remains separately labeled historical evidence. Current source pins are **104 unique paths**, all matching; the ledger still has **37 unique requirement groups**, its reference hash matches, and the full goal remains active with the requirement audit incomplete.

Exact final affected-source command:

```sh
NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node \
  --test --test-concurrency=4 --test-timeout=90000 \
  tests/user-raycast-toast-independent.test.ts \
  tests/user-raycast-toast-independent-limits.test.ts \
  tests/user-raycast-toast-late-native.test.ts \
  tests/user-raycast-native-action-lifetime.test.ts \
  tests/user-raycast-toast-concurrent-native.test.ts \
  tests/user-raycast-native-context.test.ts
NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node node_modules/typescript/bin/tsc --noEmit
```

Broader source selection:

```sh
NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node \
  --test --test-concurrency=4 --test-timeout=90000 \
  tests/user-raycast-*.test.ts tests/trusted-raycast-projection.test.ts \
  tests/trusted-raycast-view-contract.test.ts tests/trusted-raycast-kaomoji-view-contract.test.ts \
  tests/trusted-raycast-ipc-contract.test.ts tests/trusted-raycast-package-contract.test.ts
```

## Confirmed Development Findings

**Total: 4 confirmed development findings, fixed and covered by focused verification.**

1. **P2 — A pending action or callback blocked the Toast reply it was awaiting.** Impact: view actions, field callbacks and nested Toast choices could not proceed. Affected paths: `src/user-raycast-manager.ts`, `src/user-raycast-child.ts`, `src/user-raycast-renderer.ts` and `src/user-raycast-toast-renderer.ts`. Fix: bounded independent callback ownership, direct Toast reply dispatch and per-Toast pending state. Verification: public actual-child RED 0/3 changed to GREEN 3/3; component RED 7/10 changed to GREEN, with expanded renderer/retirement checks 20/20 and capacity/expiry checks 2/2.
2. **P2 — A late native reply terminated a callback that had handled its timeout.** Impact: the extension exited while the accepted callback was still doing valid work. Affected path: `src/user-raycast-child.ts`. Fix: validate reply shape and issued request identity, then ignore replies for already finished requests while retaining exact matching for pending requests. Verification: a real 10-second child timeout followed by a held fake-provider reply reproduced `Extension exited`; the corrected test reaches `Callback Finished` and its successful outcome.
3. **P2 — Returning from a callback discarded an already-issued native reply.** Impact: an SDK call could remain unresolved after the callback returned without awaiting it, because Host had retired its actor. Affected path: `src/user-raycast-child.ts`. Fix: drain only that actor's pending native requests before its outcome, using a separate non-rejecting completion promise while preserving the SDK result. Verification: the public RED observed an early outcome before the held fake provider replied; GREEN retains ownership and delivers the reply. Successful and failed no-view defaults preserve their original results through the same drain.
4. **P2 — The completion drain left new-effect admission open.** Impact: a descendant microtask could submit a first native request between the empty drain and outcome publication; Host retired the actor before dispatch, leaving the request unresolved. Affected path: `src/user-raycast-child.ts`. Fix: close new-effect admission before draining, retaining the actor only for existing replies, and clear that admission record with the actor. Verification: the independent actual-child probe and parent repository test reproduced the gap; GREEN reports immediate current-action rejection with no fake native effect and a successful original callback outcome.

## Required Remaining Work

Toast presentation acknowledgements and show/hide promise completion, user dismissal/visual expiry and Animated lifetime remain incomplete. Startup top-level `await showToast()` must keep working without weakening bounded startup queuing, failed-import no-feedback ordering or background suppression. HUD/options/owned completion, session-preserving `confirmAlert`, the full 37-group audit and release acceptance remain required.

No browser or app launch, screenshot or fresh display inventory is claimed. Current tool metadata exposes no supported guarded display launcher. Actual 1512 × 949 CSS-pixel, 2× browser proof, focus/accessibility/layout evidence, actual native/Desktop loading, installed and human acceptance remain unverified. Restart Electron after a later verified build/install to see the UX change; the installed app has not changed.

Checks use offline first-party children, selected production bindings, fake native providers, injected Host clocks and DOM components. They do not establish OS clipboard, account, Keychain, AppKit or OS-input acceptance. No new third-party program execution, product root build/stage, installed update or push occurred. Test-only temporary loopback endpoints in the broader selection belong to bounded test workers.

Evidence:

```text
/tmp/tockteam-raycast-toast-independent-red.log
/tmp/tockteam-raycast-toast-independent-renderer-red.log
/tmp/tockteam-raycast-toast-issued-native-red.log
/tmp/tockteam-raycast-toast-late-native-red.log
/tmp/tockteam-raycast-toast-late-native-debug3.log
/tmp/tockteam-raycast-toast-independent-core-retained.log
/tmp/tockteam-raycast-toast-independent-native-retained.log
/tmp/tockteam-raycast-toast-independent-renderer-valid.log
/tmp/tockteam-raycast-toast-independent-limits-final.log
/tmp/tockteam-raycast-toast-independent-typecheck-complete.log
/tmp/tockteam-raycast-toast-independent-typecheck-admission.log
/tmp/tockteam-raycast-toast-independent-review.log
/tmp/tockteam-raycast-toast-independent-review-admission.log
/tmp/tockteam-raycast-toast-native-microtask-review.log
/tmp/tockteam-raycast-toast-native-admission-red.log
/tmp/tockteam-raycast-toast-independent-admission-green.log
/tmp/tockteam-raycast-toast-independent-broader.log
/tmp/tockteam-raycast-toast-independent-broader-final.log
/tmp/tockteam-raycast-toast-independent-cleanup.json
```
