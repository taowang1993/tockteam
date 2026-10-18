# Owned Toast Reading Windows and Loading Lifetime

Source progress is saved in `23ad7a2f`. The Toast task `tockteam-qwzg.8.2.12`, feedback parent and full handoff remain **open**. This extends the child-confirmed dismissal and original-handle reconciliation recorded in `.beads/reports/2026-10-18-raycast-toast-dismissal.md`.

Success and failure notifications now receive five seconds of active reading time before requesting exact owned dismissal. This is a TockTeam interaction policy, not a literal SDK duration. Hover, keyboard focus inside the notification, an accepted pending callback, an inactive owner and a hidden document pause the remaining time. A new content/version snapshot receives a fresh window. None of these renews the Host's existing nonrenewable 30-second post-run interaction window or an accepted callback's separate 60-second bound.

Animated feedback has no reading timer while the command is active. Its **Working** text remains present and its decorative ring uses `motion-safe:animate-spin`; the actual production Tailwind scan now includes the Toast helper. A terminal style update starts a fresh reading window. Explicit hide, confirmed dismissal, close and the Host's resource bounds still apply.

Expiry uses the existing exact session/screen/Toast-version dismissal path and waits for the child confirmation before removing the row. No callback or native-effect allowance is granted. Failed automatic dismissal reports once and waits for new content before retrying. Hide, removal, clear and disposal cancel owned timers; disposal removes the document listener. Old callbacks and rejected deliveries cannot affect a replacement session.

When the fixed Host feedback window ends, a strict Host-only `feedback-expired` frame immediately removes notification controls even if an already accepted callback is still finishing. The renderer retains that callback's pending outcome tracking and original run result. Child-forged, foreign, stale and extra-field cutoff messages are refused or ignored.

## Verification

The initial public DOM RED failed because no exact dismissal was requested after five seconds. A separate late-delivery RED had nine passes and one failure: an old rejected confirmation reported an error into a replacement session. The corrected catch checks exact row ownership. The Host-cutoff RED failed both selected checks: the Host emitted no cutoff frame and the renderer retained the row. A production stylesheet RED failed because the loading animation utility was absent; adding the Toast helper to the real scan makes that check pass.

The root's focused lifecycle selection passes **50/50**, zero skips/failures. The real first-party child/Host/production renderer expiry selection, compiled stylesheet and retained stylesheet-observer checks pass **5/5**. This includes passive success through exact applied receipt, five-second dismissal, child confirmation and full owner retirement; and an Animated command held on a fake read, followed by title/style updates, applied receipts and final-version dismissal. Saved-source TypeScript `--noEmit` exits 0. Counts overlap and are not additive.

The delegated runtime test was read and accepted by the parent. Its first two attempts had fixture setup/observation mistakes, not product REDs; one preliminary log was overwritten. The agent retained the two preliminary group IDs separately, and the debug and final logs remain available. A later parent typecheck exposed test-only union narrowing errors; explicit event/revision guards preserve the same runtime assertions and pass typecheck.

Final stable-source broader verification against `23ad7a2f` passes **1,599**, with **27 explicit skips**, zero failures/cancellations and **1,626 total**, exit 0. Its recorded file manifest exactly matches the current user-Raycast tests plus the five trusted contracts. The owned root group is 2961 and its recorded wrapper is 2960; the wrapper's terminal receipt records code 0. This broader selection includes bounded loopback workers and isolated universal native compilation/plain-Node constructor refusal, without launching a GUI.

Independent reviewer `/root/menu_deadline_review` found **zero remaining confirmed source findings** in `23ad7a2f`, applying all three mandatory references: code simplification, security and hardening, and performance optimization. Its focused run passes **77/77**, zero skips/failures/cancellations, covering completion, deadlines, dismissal, expiry renderer/runtime/styles, presentation, renderer, retirement, running and runtime. It verified all **43** recorded groups, including pipe-wrapper groups, stopped with `ESRCH`; its isolated temporary fixture root is empty. The parent also reviewed the final source and accepted the released mechanical runtime tests. These checks do not establish actual GUI behavior.

All root verification handles are terminal. The cumulative cleanup audit checks **180 available logs**, freshly rechecks **10,509 distinct recorded diagnostic groups**, and rechecks **nine recorded root groups** and **six recorded broader wrappers**; every checked identity returns `ESRCH`. It preserves exact superseded preliminary IDs, including this turn's fixture-only groups 2523 and 2529. The previous overwritten 107-group review audit remains separately historical because its exact IDs are unavailable; it is not added to the fresh distinct count. The older five-worker audit also remains historical. No unrelated process was stopped. Current ledger pins are **115 unique paths**, all matching; **37 requirement IDs** are unique and the pinned reference hash matches. Requirement audit and full completion remain false.

Exact focused commands:

```sh
NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node \
  --test --test-concurrency=4 --test-timeout=90000 \
  tests/user-raycast-toast-expiry-renderer.test.ts \
  tests/user-raycast-toast-renderer.test.ts \
  tests/user-raycast-toast-retirement-renderer.test.ts \
  tests/user-raycast-toast-deadline.test.ts tests/user-raycast-toast-completion.test.ts
NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node --test \
  tests/user-raycast-toast-expiry-runtime.test.ts tests/user-raycast-toast-expiry-styles.test.ts \
  tests/tailwind-observer.test.ts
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

1. **P2 — Finished notifications had no automatic reading-window expiry.** Impact: passive terminal feedback remained until manual removal or a Host resource cutoff. Affected paths: `src/user-raycast-toast-contract.ts` and `src/user-raycast-toast-renderer.ts`. Fix: owned, pausable five-second reading windows with exact child-confirmed dismissal and no Animated reading timer. Verification: public expiry RED changed to GREEN; real child/Host/renderer success and Animated-to-success lifecycle checks pass.
2. **P2 — The Host feedback cutoff left visible controls while accepted work drained.** Impact: a row could remain after its authority was revoked while a callback retained the owner. Affected paths: `src/user-raycast-manager.ts`, `src/user-raycast-contract.ts`, `src/user-raycast-renderer.ts` and `src/user-raycast-toast-renderer.ts`. Fix: strict Host-only cutoff removes rows/timers while preserving accepted callback tracking. Verification: both public cutoff REDs changed to GREEN; foreign/future/forged shapes and original-result retirement remain covered.
3. **P2 — A late rejected expiry delivery could report into another session.** Impact: an error from an old removed row could replace feedback in the new owner. Affected path: `src/user-raycast-toast-renderer.ts`. Fix: check exact current row identity before reporting or changing pending state. Verification: nine-pass/one-failure RED changed to GREEN; the replacement keeps its own timer and content.
4. **P2 — The production stylesheet did not scan the Toast helper.** Impact: the new loading ring's animation class had no generated rule. Affected path: `plugins/skins/src/client/tailwind.css`. Fix: register the existing helper as a Tailwind source. Verification: the actual in-memory production CSS build now contains the helper, open-ring class and reduced-motion-gated animation. This establishes compiled rules, not painted or motion-preference browser behavior.

## Remaining Acceptance

The Toast source behavior has expanded; guarded browser layout, actual focus/accessibility/motion behavior, native/Desktop/signed-package loading, installed and human acceptance remain unverified. Centered HUD/options/owned completion, session-preserving `confirmAlert`, the other handoff requirements and the full 37-group audit remain required.

No screenshot was produced. Current tool metadata exposes no supported guarded extended-display launcher; no fresh display inventory, launch refusal or browser result is claimed. Existing scripts do not grant a bypass. Restart Electron after a later verified build/install to see this UX change; the installed app has not changed.

Checks use offline first-party children, selected production bindings, fake native providers, injected clocks and DOM components. The stylesheet check compiles to memory and writes no product output. No real account, clipboard, Keychain, OS-input or AppKit acceptance follows. No new third-party extension program, root product build/stage, installed update or push occurred.

Evidence:

```text
/tmp/tockteam-raycast-toast-expiry-renderer-red.log
/tmp/tockteam-raycast-toast-expiry-late-error-red.log
/tmp/tockteam-raycast-toast-expiry-host-cutoff-red.log
/tmp/tockteam-raycast-toast-expiry-host-cutoff-green.log
/tmp/tockteam-raycast-toast-expiry-styles-red.log
/tmp/tockteam-raycast-toast-expiry-styles-first-green.log
/tmp/tockteam-raycast-toast-expiry-core.log
/tmp/tockteam-raycast-toast-expiry-runtime-debug.log
/tmp/tockteam-raycast-toast-expiry-runtime-first.log
/tmp/tockteam-raycast-toast-expiry-integration.log
/tmp/tockteam-raycast-toast-expiry-typecheck-final.log
/tmp/tockteam-raycast-toast-expiry-broader.log
/tmp/tockteam-raycast-toast-expiry-broader-root.json
/tmp/tockteam-raycast-toast-expiry-broader-wrapper.log
/tmp/tockteam-raycast-toast-expiry-review.4oI6OG
/tmp/tockteam-raycast-toast-expiry-review-cleanup.wypLMF
/tmp/tockteam-raycast-toast-expiry-cleanup.json
```
