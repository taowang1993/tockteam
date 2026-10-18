# Confirmation API and Command Window Ownership Progress

The full `confirmAlert` task `tockteam-qwzg.8.2.15`, feedback parent and handoff remain **open**. The public API foundation is saved in `4f802471`; the exact-window visibility hold is saved in `c96b52d4`. **Production Main and the user child are not yet connected to a dialog presenter. Remembered choices, reset controls and actual dialog presentation are not implemented by this checkpoint.** A missing provider rejects rather than inventing a user answer.

The API now exports `confirmAlert`, `Alert.ActionStyle` and the deprecated `AlertActionStyle` alias with exact frozen values `default`, `cancel` and `destructive`. It also supplies `Alert.Options`, `Alert.ActionOptions`, `Alert.ActionStyle` and the deprecated options type aliases. It captures the current provider/owner, validates and freezes a literal display request, awaits a boolean answer, invokes only the captured selected callback, awaits a returned callback promise, and rechecks ownership before presentation and after each await. Callbacks remain local and never enter the display request.

The pinned SDK 2.0.3 declaration defines title, optional message/icon/actions/remember flag, primary true/dismiss false and callback selection. The [official alert reference](https://developers.raycast.com/api-reference/feedback/alert) supplies supplementary current documentation; it does not establish a different pinned runtime. Neither source specifies literal fallback button labels, so **OK/Cancel are explicit TockTeam defaults**, not Raycast runtime constants. The callback declaration returns void and does not specify async ordering; awaiting a returned promise is TockTeam's ownership-preserving behavior.

Inputs must be exact own enumerable data records with ordinary or null prototypes. Accessors, inherited members, symbols, non-enumerable members, unknown keys, coercions, malformed Unicode and NUL are rejected. TockTeam limits titles to 512 UTF-16 units, messages to 4,096, action titles to 128 and encoded requests to 512 KiB. These are resource policies, not SDK literal limits. Undefined optional members default; invalid nulls do not. Documented nullable image fallback/mask/tint/contrast members are preserved.

The inert ImageLike snapshot retains strings, file icons, light/dark sources and fallbacks, masks, tint and dynamic contrast data. Nested records are copied and frozen. Data images reuse the existing bounded raster/SVG admission helpers; this introduces no image fetch or filesystem resolution. **Snapshot support does not prove image resolution, rendering, contrast adjustment or native file icons.** Those remain part of the dialog integration and broader ImageLike acceptance work.

The launcher controller now exposes a Host-only visibility hold for its exact current window. While any owned dialog holds it, blur, toggle, after-invocation and ordinary hide leave it visible. Releasing a hold is idempotent and does not hide the command. Window destruction remains available, clears holds, and stale releases cannot affect a replacement window. This helper is not exposed to extension code or renderer IPC and is not wired to a dialog yet.

The design read is an occasional confirmation inside the current command: keep the view and input behind it, make primary/dismiss choices clear, preserve the existing question style and release focus/visibility ownership only after confirmed closure. No modal UI or new visual design is shipped in this checkpoint. The pinned Tinycast reference at lines 407–411 specifically requires keeping the command screen while awaiting confirmation; ordinary tool close must not be used.

## Verification

The first public behavioral RED fails because `confirmAlert` is undefined; its implemented primary/callback wait then passes. The next RED passes one/fails one because ImageLike is not yet admitted; copied immutable ImageLike support changes it to GREEN. The visibility RED passes the existing 18/fails the two new ownership cases because the hold is absent; the implementation passes **20/20**. These are feature-admission REDs, not three additional confirmed bugs.

The final focused selection passes **54/54**, zero failures/cancellations/skips, exit 0. It includes seven public alert cases, six delegated option cases accepted after full parent review, the existing exact API graph/alias checks, retained HUD API cases and all launcher controller checks. `pnpm exec tsc --noEmit` exits 0 after all source changes; whitespace checks pass. The root graph audit confirms exactly **17 first-party API inputs**, adding only `src/user-raycast-alert-contract.ts`; the same five external names, reviewed React bytes, source identity/hash checks and compiled-output checks remain intact. The native/Host integration is not in this API bundle.

Independent review applies all three review references and reports **zero remaining confirmed findings in this API/controller source** after the owner-race correction. Its separate run passes **54/54**, exit 0, at the same source content now saved in the two commits. Worker PID 25733 returns ESRCH and its exact API fixture directory is removed. Counts overlap and are not additive. These tests exercise fake presentation providers and first-party source; they do not show a dialog.

At frozen `c96b52d4`, the broader selection passes **1,682 with 27 explicit skips, zero failures/cancellations, 1,709 total, exit 0**. Its recorded manifest matches every current user-Raycast test plus the five selected bundled contracts. This retains the existing first-party offline child/fake-native checks; it is not a real user-child confirmation-dialog test because that connection is still missing.

The cumulative cleanup audit freshly rereads **291 available logs** and checks **16,068 distinct recorded diagnostic process groups**, **19 recorded root groups**, **13 recorded wrappers** and **two separately recorded worker PIDs**; all return ESRCH. These are cumulative records, not a count of new processes in this turn. Exact superseded preliminary/limits/expiry IDs remain retained. The overwritten historical 107-group audit remains unavailable, historical and excluded; the older five-worker audit remains historical. Unowned outer review wrapper 71184/71135 is excluded. All root verification handles are terminal. The reviewer's exact API fixture directory is freshly confirmed removed. No Electron app, browser or application server was launched, and the previous cleanup receipts remain unchanged.

The updated ledger verifies **146 unique matching source pins**, **37 unique requirement IDs** and the unchanged Tinycast reference hash. The pinned SDK declaration SHA-256 remains `1784c5f2adec5676e34d75950ebe25c12c4615df0d91a4ed596903a18bf4a2b3`. Earlier API fixture evidence keeps its historical snapshot and points to this new API integration record; no native or full feedback acceptance is inferred.

## Confirmed Development Findings

**Total: 1 confirmed development finding, fixed and verified.**

1. **P2 — Caller Proxy traps could invoke a retired dialog provider.** Impact: option snapshotting can execute Proxy traps; a trap could replace the compatibility owner after the old provider was captured, then open that old provider before the existing post-await guard rejected. Affected path: `src/trusted-raycast-compat-api.ts`. Fix status: recheck the captured owner immediately after snapshotting and before invoking any provider. Verification: independent review identified the path; the public regression initially passes six/fails one with one retired-provider invocation instead of zero. The guard changes it to GREEN, and the independent 54-case selection includes the regression. No real dialog was opened.

## Required Remaining Work

Wire the exact child/Host request and result lifecycle, a bounded serialized presentation lane, captured installation/command/digest/session/request ownership, and complete cancellation/cleanup custody. Use a distinct human-answer deadline rather than silently reusing the existing 10-second data-read timeout. A module-startup await must be answered without waiting for first-ready and must not collide with the existing 15-second readiness deadline. Refused/background presentation must not fabricate a dismiss choice or invoke a callback. Keep accepted run/action/field/Toast callback actors and their original native-effect allowance; asking a question must not spend or grant an extra effect.

Bind the current command's window hold to actual modal presentation through confirmed closure. Handle renderer navigation/window destruction, late results, queued questions, cleanup failure and explicit retry without releasing another owner. Choose and verify the existing app's dialog surface with faithful action styles, keyboard/cancel behavior and ImageLike handling; this checkpoint makes no native-versus-rendered presentation decision. Electron's local MessageBoxOptions has no dedicated destructive-button styling property, so preserving the public enum alone is not proof of that visual behavior. Do not introduce a second runtime or weaken renderer isolation.

Implement remembered answers and Reset Confirmation Dialogs through Host-owned per-install/per-command metadata and the existing command/settings paths, separate from public Cache/LocalStorage. Preserve other commands, old approvals/data and uninstall/recovery custody. An obsolete async answer must not recreate a choice after reset or update. The currently missing command-settings control is part of the full task, not an optional follow-up.

Actual guarded browser/Desktop/native focus, accessibility, painted styles/icons, screenshots, signed/installed and human acceptance remain unverified. This chat exposes no supported extended-display launch; no raw fallback, fresh display inventory or launch-refusal claim is made. No screenshot was produced. The installed app is unchanged; restart Electron after the later complete, verified build/install. No product root build/stage/install, new third-party extension execution, account/clipboard/Keychain/OS-input effect or push occurred.

HUD acceptance and all other incomplete handoff requirements remain required; see `2026-10-18-raycast-hud-desktop.md` for its separate source checkpoint and open visual/native gates. The goal remains active and incomplete.

Exact focused command:

```sh
NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node \
  --test --test-concurrency=4 --test-timeout=90000 \
  tests/user-raycast-alert-api.test.ts tests/user-raycast-alert-options.test.ts \
  tests/user-raycast-action-aliases.test.ts tests/user-raycast-hud-api.test.ts \
  tests/launcher-window-controller.test.ts
pnpm exec tsc --noEmit
NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node \
  /tmp/tockteam-raycast-toast-independent-broader-run.mjs \
  tockteam-raycast-alert-api-broader
```

Evidence:

```text
/tmp/tockteam-raycast-alert-api-first-red.log
/tmp/tockteam-raycast-alert-api-first-green.log
/tmp/tockteam-raycast-alert-icon-api-red.log
/tmp/tockteam-raycast-alert-icon-api-green.log
/tmp/tockteam-raycast-alert-api-focused.log
/tmp/tockteam-raycast-alert-options-options.log
/tmp/tockteam-raycast-alert-api-graph-focused.log
/tmp/tockteam-raycast-alert-owner-trap-red.log
/tmp/tockteam-raycast-alert-visibility-red.log
/tmp/tockteam-raycast-alert-visibility-green.log
/tmp/tockteam-raycast-alert-api-visibility-focused.log
/tmp/tockteam-raycast-alert-api-visibility-typecheck.log
/tmp/tockteam-raycast-alert-review-focused-20261018.log
/tmp/tockteam-raycast-alert-api-broader.log
/tmp/tockteam-raycast-alert-api-broader-root.json
/tmp/tockteam-raycast-alert-review-cleanup-20261018.json
/tmp/tockteam-raycast-alert-api-cleanup.json
```
