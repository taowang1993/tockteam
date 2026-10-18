# HUD API and Presentation Ownership Progress

The HUD task `tockteam-qwzg.8.2.14`, feedback parent and full handoff remain **open**. API validation/owned provider completion is saved in `9249278e`; private child/Host presentation and cleanup custody is saved in `6ba53ec1`. Error and retry corrections are saved in `e6aab774`, explicit source-fixture presenters in `9def9181`, and shared concurrent cleanup in `1203aae4`.

**This checkpoint does not implement the Desktop HUD window.** Production Main still needs the centered pill presenter, owner-window hiding and root-search/close-option application before HUD acceptance or a product build/install. A visible user HUD with no presenter now rejects explicitly rather than falsely reporting that it was shown. The shared source-only command fixture supplies an explicit fake presenter; that is not Desktop evidence.

The public API exposes the exact `PopToRootType` values `default`, `immediate` and `suspended`. It validates a literal well-formed title up to 512 UTF-16 units, rejects NUL/coercion/oversized text and preserves spaces/Unicode. Exact own enumerable option fields accept `clearRootSearch` and `popToRootType`, defaulting only absent/undefined values to false/default. Accessors, inherited/non-enumerable fields, symbols, unknown keys and malformed values are rejected. The provider and its compatibility owner are captured; calls await that provider and cannot finish successfully for a replacement owner.

Ready user children now use the existing private read/result/cancel pipe with a HUD codec. Host captures exact extension/session/screen/request identity, validates the inert request and passes only Host-owned origin to the presenter. An inert admission frame preserves existing feedback ordering but is not the display receipt. Only the presentation provider returning an owned handle can resolve a post-ready SDK call. A refused or missing presenter rejects the original await. This grants no native-action slot; an action keeps its original single effect allowance and a second effect still revokes the session.

The adapter owns at most eight pending/live/failed-cleanup presentations and fixed 10-second presentation deadlines. These are TockTeam resource policies, not SDK literal limits. A shown handle remains owned until its `closed` promise or a confirmed close. A completed no-view command keeps its original result and fixed 30-second feedback window while presentation or cleanup is pending. Expiry cancels HUD work without renewing deadlines. Late provider results are closed rather than adopted by another request.

Module-startup `await showHUD()` deliberately resolves bounded queue admission so import can finish. Flushed HUD work then has real presentation/cleanup ownership and reports later failure. Failed startup keeps the existing no-ready/no-feedback fence. Background no-view, unopened automatic menu and headless suppression return without invoking a presenter, forwarding visible feedback or acquiring menu activity. Interactive menu ownership stays separate from renderer ownership.

Closing a command revokes its input and attempts child-process and HUD cleanup independently. It waits for in-flight presenter work, including a late returned handle. Failed HUD cleanup still stops the child, retains custody and blocks a replacement; a later retry must confirm cleanup before release. Overlapping expiry/cancellation and teardown share the same in-flight presentation close. The promise clears after failure so a later explicit retry can proceed. Cleared timers, cancellation replies and old handle completion cannot affect another request.

## Verification

The initial public API RED had **four failures**: missing enum/options, premature completion, unchecked inputs and a completion surviving provider-owner replacement. A second parser RED had **three passes/one failure** because null option values were accidentally treated like absent values; defaults now apply only to undefined. API/retained Toast/metadata checks passed **18/18**.

The real-child RED failed because `await showHUD()` published its later metadata before any Host presenter could confirm display. The source fix passes that test and adds actual first-party child checks for a retained no-view presentation, awaited startup admission plus internal receipt, provider refusal, failed HUD cleanup with child stop/replacement refusal/retry, and preservation of the original native-effect boundary. Native effects are fake and bounded.

The initial parent focused selection passed **61/61**, zero skips/failures/cancellations. Later correction checks pass **26/26**, with TypeScript `--noEmit` exit 0. The private API graph remains exact: its only new first-party input is `src/user-raycast-hud-contract.ts` (16 total), with the same reviewed React bytes, source tuples, compiled output checks and five exact external dependency names. Its initial 17 setup-hook failures were the obsolete 15-input expectation, not 17 product bugs; the audited 16-input selection passes.

The parent read and accepted the delegated nine-case adapter test. Its initial eight-pass/one-failure timeout observation was a fixture error: a boolean false satisfied a wait helper that rejected only undefined. The parent made boolean waits wait for success and removed the async Promise executor; the unchanged timeout implementation then passed **9/9**. Two later real-child test setup expectations were also corrected: Owner reports `Command teardown could not be completed`, and a second native effect intentionally revokes the session rather than yielding a catchable success path. None is counted as a product RED.

The first broader run had 1,547 passes, 71 failures and 27 skips of 1,645 total. Seventy failures required source-only fixtures to explicitly supply an inert HUD presenter; no production fallback was added. The remaining failure exposed an actual regression that wrapped a single original child-stop error; source now preserves that error, and the existing assertion is unchanged. A later stable selection passed 1,621 with 27 skips of 1,648 before the final concurrent-close regression was added.

The late-cleanup RED passed nine/failed one because teardown silently retried a late failed close; cleanup now retains the failure until an explicit retry. A rejection with undefined produced two failures of 18 (raw Host reply and actual child continuation); success is now explicit. The last RED passed eleven/failed one because expiry and teardown invoked close twice before either completed; both now share one attempt. The final 26-case correction selection passes.

At frozen source `1203aae4`, the final broader selection passes **1,622 with 27 explicit skips, zero failures/cancellations, 1,649 total, exit 0**. Its saved manifest matches every current user-Raycast test plus the five selected bundled contracts. Independent review applied all three review references, first passed 91/91, then 16/16 and 29/29 at their earlier snapshots, and finally **30/30 with zero remaining confirmed findings within this implemented API/transport slice**. It found the undefined-rejection and concurrent-close defects described below; both are fixed and rechecked. Counts overlap and are not additive. No production Desktop HUD acceptance follows.

The cumulative cleanup audit freshly reread **222 available logs** and checked **13,445 distinct recorded diagnostic process groups**, **15 recorded root groups**, **nine broader wrappers** and **one separately recorded worker PID**; all returned ESRCH. The broader parser accepts both Stopped and Owned diagnostics, so this cumulative count is not a count of new processes in this turn. Exact superseded preliminary/limits/expiry group IDs remain retained. The missing overwritten historical 107-group review audit remains historical and excluded; the older five-worker audit also remains historical. Unowned outer review wrapper 71184/71135 was excluded. Every root verification handle is terminal. Review roots that were recorded are empty; the later focused review has fixture-managed cleanup without a separately recorded root directory. No app, browser or application server was launched.

The current ledger has **131 unique matching source pins**, **37 unique requirement IDs** and a matching Tinycast reference hash. It keeps the full goal active/incomplete and explicitly records the missing production Desktop presenter/options as unfinished. Task14 and all full feedback/release gates stay open.

Exact focused command:

```sh
NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node \
  --test --test-concurrency=4 --test-timeout=90000 \
  tests/user-raycast-hud-api.test.ts tests/user-raycast-hud-runtime.test.ts \
  tests/user-raycast-hud-session.test.ts tests/user-raycast-startup-feedback.test.ts \
  tests/user-raycast-toast-completion.test.ts tests/user-raycast-action-aliases.test.ts
NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node node_modules/typescript/bin/tsc --noEmit

# Final correction selection:
NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node --experimental-strip-types \
  --test --test-concurrency=4 --test-timeout=90000 \
  tests/user-raycast-hud-session.test.ts tests/user-raycast-hud-runtime.test.ts \
  tests/user-raycast-runtime.test.ts
pnpm exec tsc --noEmit

# Final broader selection (private wrapper records the exact file manifest/root group):
NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node \
  /tmp/tockteam-raycast-toast-independent-broader-run.mjs \
  tockteam-raycast-hud-transport-broader-coalesced
```

## Confirmed Development Findings

**Total: 7 confirmed development findings addressed at the API/transport boundary. Desktop integration remains open.**

1. **P2 — A presenter rejection with undefined was serialized as success.** Impact: the child could continue after failed presentation. Affected path: `src/user-raycast-hud-session.ts`. Fix status: the Host reply takes an explicit success flag. Verification: independent reproduction plus raw-helper and actual-child REDs changed to GREEN.
2. **P2 — A late failed close was silently retried.** Impact: the first teardown could conceal a cleanup failure instead of retaining it for an explicit retry. Affected path: `src/user-raycast-hud-session.ts`. Fix status: teardown owns the one close attempt after pending presenter work settles. Verification: late-handle RED changed to GREEN; busy custody persists until explicit retry succeeds.
3. **P2 — Expiry and teardown could close one presentation concurrently.** Impact: a presenter without idempotent cleanup could receive duplicate side effects or falsely fail. Affected path: `src/user-raycast-hud-session.ts`. Fix status: each entry shares its in-flight close promise and clears it after settlement for later retries. Verification: independent reproduction and public two-calls-before-release RED changed to GREEN; failed-close retry coverage remains green.
4. **P2 — HUD calls could report completion before presentation.** Impact: an extension continued as though a HUD was shown after only sending a message. Affected paths: `src/trusted-raycast-compat-api.ts`, `src/user-raycast-child.ts`, `src/user-raycast-read.ts`, `src/user-raycast-manager.ts` and `src/user-raycast-hud-session.ts`. Fix status: the public API awaits its captured provider, and the user-child pipe awaits an exact owned Host presenter; a missing presenter fails explicitly. Verification: public API and real-child REDs changed to GREEN. Remaining: actual Desktop presenter and rendered completion proof.
5. **P2 — HUD input and provider shapes were unchecked.** Impact: malformed values or provider accessors could reach feedback code, while close options were ignored. Affected paths: `src/trusted-raycast-compat-api.ts` and `src/user-raycast-hud-contract.ts`. Fix status: exact options, title, provider registration and frozen normalized snapshots; the null-default defect is also fixed. Verification: public initial and null parser REDs changed to GREEN. Remaining: production application of close/root options, not merely their validated forwarding.
6. **P2 — A pending HUD call could complete for a replacement compatibility owner.** Impact: old presentation work could falsely succeed after another provider was configured. Affected path: `src/trusted-raycast-compat-api.ts`. Fix status: capture and recheck the original owner after provider completion; private Host requests also retain exact identity and cleanup. Verification: public owner-replacement RED changed to GREEN and late/foreign/cancel/retry adapter cases pass.
7. **P2 — Manager teardown wrapped a single original child-stop error.** Impact: existing callers lost the original cleanup-error contract. Affected path: `src/user-raycast-manager.ts`. Fix status: a lone failure is rethrown unchanged; multiple independent failures remain aggregated. Verification: the unchanged existing runtime test failed in the first broader run and passes after the source correction.

## Required Remaining Work

Implement and wire the owned passive Desktop HUD window, centered pill, current launcher colors, owner-window hide, root-search clearing and immediate/suspended/default behavior. Keep the command alive through the presentation and accepted action outcome; an immediate root change must not call ordinary tool-close and kill the awaited child. The existing unsupported `closeMainWindow` API is not adopted merely because HUD has close options; broad Raycast window services remain excluded by the plan.

Actual browser/native/Desktop/signed-package loading, screenshots, installed and human acceptance remain unverified. No supported guarded display launch was used; no fresh inventory or launch-refusal result is claimed. No UI image accompanies this source-only checkpoint. The installed app is unchanged. Restart Electron after the later complete, verified build/install; this checkpoint alone is not a build/install recommendation.

Session-preserving `confirmAlert`, all other handoff requirements and the full 37-group audit remain required. No account, clipboard, Keychain, OS-input or AppKit acceptance follows from fake providers. No new third-party extension program, root product build/stage, installed update or push occurred.

Evidence:

```text
/tmp/tockteam-raycast-hud-api-red.log
/tmp/tockteam-raycast-hud-api-null-red.log
/tmp/tockteam-raycast-hud-api-green.log
/tmp/tockteam-raycast-hud-runtime-red.log
/tmp/tockteam-raycast-hud-runtime-first-green.log
/tmp/tockteam-raycast-hud-session-parent.log
/tmp/tockteam-raycast-hud-api-graph-red.log
/tmp/tockteam-raycast-hud-transport-expanded.log
/tmp/tockteam-raycast-hud-transport-focused.log
/tmp/tockteam-raycast-hud-transport-focused-final.log
/tmp/tockteam-raycast-hud-transport-typecheck-saved.log
/tmp/tockteam-raycast-hud-transport-broader.log
/tmp/tockteam-raycast-hud-late-cleanup-red.log
/tmp/tockteam-raycast-hud-late-cleanup-green.log
/tmp/tockteam-raycast-hud-undefined-rejection-red.log
/tmp/tockteam-raycast-hud-final-regressions.log
/tmp/tockteam-raycast-hud-transport-broader-final.log
/tmp/tockteam-raycast-hud-review.XXXXXX.log
/tmp/tockteam-raycast-hud-review-cleanup.json
/tmp/tockteam-raycast-hud-addendum-log.2lK4ca
/tmp/tockteam-raycast-hud-addendum-cleanup.json
/tmp/tockteam-raycast-hud-final-review-20261018.log
/tmp/tockteam-raycast-hud-final-review-cleanup-20261018.json
/tmp/tockteam-raycast-hud-concurrent-close-review.log
/tmp/tockteam-raycast-hud-concurrent-close-red.log
/tmp/tockteam-raycast-hud-coalesced-green.log
/tmp/tockteam-raycast-hud-coalesced-typecheck.log
/tmp/tockteam-raycast-hud-coalesced-review-20261018.log
/tmp/tockteam-raycast-hud-coalesced-review-cleanup-20261018.json
/tmp/tockteam-raycast-hud-transport-broader-coalesced.log
/tmp/tockteam-raycast-hud-transport-broader-coalesced-root.json
/tmp/tockteam-raycast-hud-cleanup.json
```
