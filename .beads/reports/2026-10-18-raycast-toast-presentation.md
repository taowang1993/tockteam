# Toast Application Receipt Progress

The Toast task `tockteam-qwzg.8.2.12`, its feedback parent and the full handoff goal remain **open**. API completion is saved in `16344aeb`, child/Host/launcher transport in `8c95a072`, and receipt-capacity/closed-session coverage in `9e923824`.

After the first ready screen, `showToast()`, `Toast.show()` and `Toast.hide()` now wait for the launcher to apply their own operation. The launcher reports after synchronous DOM insertion, update or removal. This proves applied DOM state, not painted pixels. Before first ready, calls deliberately complete at bounded queue admission so a module's top-level await can finish. Those startup frames still have internally tracked receipts, are flushed only after successful first ready, and remain unpublished after failed import/render.

The existing event IPC carries an exact session, captured screen revision, Toast ID/version, operation and `applied`/`discarded` result. It grants no action or native authority. A later screen cannot invalidate or retarget a captured receipt. Host buffers completed results and sends private acknowledgements in admission order, preserving callback projection reclamation. A later receipt clears its own deadline immediately even while its acknowledgement waits for an earlier one. The client cannot claim Host-only `suppressed` completion.

Child and Host each bound outstanding receipts to 32. Each visible operation gets a fixed 10-second TockTeam resource deadline; it is not an SDK-specified duration. Pending receipts retain otherwise completed no-view work. Discarded or timed-out application reports an error and revokes that session. The child provider observes completion failures once, including void property setters. Close clears receipt maps/timers; old replies and deliberately fired old cleared timers cannot affect a reopened session. Menu/background/headless policy suppression completes without a renderer receipt. The existing 30-second post-run and 60-second accepted-callback policies are unchanged, as are bundled one-way Toast/HUD callers.

## Verification

The clean public API RED had **6 passes and 3 failures**: showToast/show/hide completed while their configured provider was still held. API/startup/retained checks then passed **48/48**. An initial RED log also contained the deliberately rejecting provider's unhandled rejection; the fixture added a test-only observer before the clean RED. The contract RED failed before the new receipt event was admitted; contract/IPC/preload checks subsequently passed **14/14**. The DOM RED had **11 passes and 2 failures**; expanded DOM/runtime/retirement verification then passed **23/23**.

The first runtime fixture used an initial effect that executes before first ready. Its early completion was the intended startup admission exception, so it was a fixture scope error. The corrected public action-after-ready RED was reproduced against exact saved `16344aeb` child/Manager bytes. Owned WIP was buffered outside the repository, the temporary baseline was verified before restoration, and the exact WIP bytes were restored in `finally`; no user changes or Git restore/reset were involved. The corrected test holds showToast until its actual receipt.

The expanded runtime checks cover crossed update/hide receipts, ordered callback retention, a pending hide retaining a finished no-view run, captured receipt revision after a later screen, fixed timeout and late receipt refusal, rejected void-setter updates, and headless suppression. An initial headless call through CommandOwner was correctly cancelled before child launch by its existing authority check; that was setup evidence. The corrected direct-Manager headless RED reproduced missing completion before the suppression fix and stopped its owned child group.

The first focused selection had **137 passes and 1 failure** because an old fake clock reused one timer handle without resetting its cleared state when allocating the later action deadline. Correcting that fixture allocation state produced **139/139**, zero skips/failures. Saved-source TypeScript `--noEmit` exits 0, including the final limits file. Type-only fixture corrections preserve exact runtime input guards.

The root inspected and accepted the mechanical limits addendum, **2/2**: 32 unacknowledged operations still consume receipt capacity after their live rows are hidden; a 33rd operation is refused; reverse receipts drain in order and release the retained run; and closed-session receipts/timers cannot settle or close a reopened session. Every fake deadline is cleared, and no fake native effect was used.

Independent review applied all three required review references and executed **139/139**, zero skips/failures. It reports **zero remaining confirmed findings** within this implemented source slice and verified all **100** reported child groups stopped. It reviewed exact matching, ordered acknowledgements, capacity, timeout cleanup, void-setter failure observation and the pre-ready exception. It did not build/load the native module or launch Electron.

The broader saved-source snapshot passed **1,569**, with **27 explicit skips**, zero failures/cancellations and **1,596 total**, exit 0. The limits file was created after that invocation captured its manifest, so it is a separate **2/2** addendum. The manifest union was checked against the current user-Raycast test selection plus the five trusted contracts: no omissions or extras. Across these two disjoint invocations the current selection has **1,571 passes / 27 skips / 1,598 total**. Focused/review counts overlap this selection and must not be added again. No product source changed between these runs.

All root verification sessions reached terminal results. The cumulative cleanup receipt covers **130 logs** and **7,616 distinct diagnostic child groups**, including the five separately preserved preliminary diagnostics from prior evidence. It rechecked six recorded broader root groups and all three recorded broader wrappers. Every checked identity returned `ESRCH`; no unrelated process was stopped. The earlier five-worker audit stays separately labeled historical evidence. Current ledger pins are **107 unique paths**, all matching; its **37 requirement IDs** are unique and the pinned reference hash matches. Full goal active, completion false, requirement audit incomplete.

Exact final typecheck and disjoint limits command:

```sh
NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node node_modules/typescript/bin/tsc --noEmit
NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node \
  --test \
  tests/user-raycast-toast-presentation-limits.test.ts
```

Exact independent selection:

```sh
NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node --experimental-strip-types \
  --test --test-concurrency=4 --test-timeout=90000 \
  tests/user-raycast-ipc.test.ts tests/user-raycast-menu-api.test.ts \
  tests/user-raycast-startup-feedback-bounds.test.ts tests/user-raycast-startup-feedback.test.ts \
  tests/user-raycast-toast-api.test.ts tests/user-raycast-toast-completion.test.ts \
  tests/user-raycast-toast-concurrent-native.test.ts tests/user-raycast-toast-contract.test.ts \
  tests/user-raycast-toast-deadline.test.ts tests/user-raycast-toast-independent-limits.test.ts \
  tests/user-raycast-toast-independent.test.ts tests/user-raycast-toast-late-native.test.ts \
  tests/user-raycast-toast-limits.test.ts tests/user-raycast-toast-presentation-contract.test.ts \
  tests/user-raycast-toast-presentation-limits.test.ts tests/user-raycast-toast-presentation-runtime.test.ts \
  tests/user-raycast-toast-renderer.test.ts tests/user-raycast-toast-retirement-renderer.test.ts \
  tests/user-raycast-toast-running.test.ts tests/user-raycast-toast-runtime.test.ts
```

Broader snapshot selection (the late limits file is the separately verified addendum above):

```sh
NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node \
  --test --test-concurrency=4 --test-timeout=90000 \
  tests/user-raycast-*.test.ts tests/trusted-raycast-projection.test.ts \
  tests/trusted-raycast-view-contract.test.ts tests/trusted-raycast-kaomoji-view-contract.test.ts \
  tests/trusted-raycast-ipc-contract.test.ts tests/trusted-raycast-package-contract.test.ts
```

## Confirmed Development Findings

**Total: 2 confirmed development findings, fixed and covered.**

1. **P2 — Post-ready Toast promises completed before the UI applied their operation.** Impact: callers could continue after show/update/hide admission while the launcher still had the old message; void setter updates also needed an explicit asynchronous failure path once receipts were introduced. Affected paths: `src/user-raycast-toast.ts`, `src/trusted-raycast-compat-api.ts`, `src/user-raycast-child.ts`, `src/user-raycast-manager.ts`, `src/user-raycast-contract.ts`, `src/user-raycast-toast-contract.ts`, `src/user-raycast-renderer.ts` and `src/user-raycast-toast-renderer.ts`. Fix: own provider completion, exact bounded applied receipts, ordered private acknowledgement and failure reporting/revocation, with an explicit startup exception. Verification: clean API, actual post-ready action and DOM REDs changed to GREEN; final focused 139/139 and independent 139/139.
2. **P2 — The new receipt path waited for a nonexistent headless renderer.** Impact: a direct headless command's awaited Toast could not finish until timeout. Affected path: `src/user-raycast-manager.ts`. Fix: headless owners complete through the existing suppression policy. Verification: corrected public direct-Manager RED observed no outcome within its bounded wait; GREEN finishes successfully with no forwarded Toast or presentation timer. The earlier CommandOwner-denied attempt is not counted as a product failure.

## Required Remaining Work

User dismissal/visual expiry and Animated lifetime remain incomplete within the Toast task. Centered HUD/options/owned completion, session-preserving `confirmAlert`, the full 37-group audit and release acceptance remain required. This progress does not close the full handoff or replace its remaining menu, SDK, storage, rich-view, dispatch, provider and pinned-command requirements.

No browser/app launch, screenshot or fresh display inventory is claimed. Current tool metadata exposes no supported guarded display launcher. Actual 1512 × 949 CSS-pixel, 2× browser proof, focus/accessibility/layout evidence, native/Desktop loading, installed and human acceptance remain unverified. Restart Electron after a later verified build/install to see this UX change; the installed app has not changed.

Checks use offline first-party children, selected production bindings, fake native providers, injected Host clocks and DOM components. They do not establish OS clipboard, account, Keychain, AppKit or OS-input acceptance. No new third-party extension program, product root build/stage, installed update or push occurred. Existing broader tests use bounded test-only loopback workers and isolated native compilation/plain-Node refusal checks; these do not establish native GUI acceptance.

Evidence:

```text
/tmp/tockteam-raycast-toast-presentation-api-red-observed.log
/tmp/tockteam-raycast-toast-presentation-api-retained.log
/tmp/tockteam-raycast-toast-presentation-contract-red.log
/tmp/tockteam-raycast-toast-presentation-contract-first-green.log
/tmp/tockteam-raycast-toast-presentation-runtime-action-red.log
/tmp/tockteam-raycast-toast-presentation-runtime-action-green.log
/tmp/tockteam-raycast-toast-presentation-runtime-expanded.log
/tmp/tockteam-raycast-toast-presentation-renderer-red.log
/tmp/tockteam-raycast-toast-presentation-ui-first-green.log
/tmp/tockteam-raycast-toast-presentation-headless-direct-red.log
/tmp/tockteam-raycast-toast-presentation-focused-first.log
/tmp/tockteam-raycast-toast-presentation-focused-second.log
/tmp/tockteam-raycast-toast-presentation-limits-first.log
/tmp/tockteam-raycast-toast-presentation-typecheck-final.log
/tmp/tockteam-raycast-toast-presentation-review.log
/tmp/tockteam-raycast-toast-presentation-broader.log
/tmp/tockteam-raycast-toast-presentation-broader-root.json
/tmp/tockteam-raycast-toast-presentation-cleanup.json
```
