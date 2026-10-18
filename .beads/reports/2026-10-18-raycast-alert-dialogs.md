# Confirmation Dialog Source Integration

The confirmation path is now connected from the public API through the existing user child and Host to an owned Desktop dialog. Saved answers and **Reset Confirmation Dialogs** are also connected. This is a source, DOM, fake-window and offline first-party-child checkpoint. **Task `tockteam-qwzg.8.2.15`, full feedback and the handoff goal remain incomplete.** Full ImageLike rendering and actual guarded Desktop/native/installed/human acceptance are still required.

Saved source commits:

- `8d7cc71b`: strict private display snapshots, inert themed document and browser-only keyboard controls.
- `30f1bea1`: private command/version/question choices and reset epochs.
- `442d35c4`: the bounded child/Host question lane and startup budget.
- `38ce17a8`: shared Desktop queue, window retention, isolated preload, Main binding and reset controls.

## Resulting Behavior

The API keeps callbacks in the child. Only complete, bounded display data crosses the existing private pipe. A question awaits its exact boolean answer and confirmed dialog destruction before the selected callback can run. The original accepted action and its native-effect allowance survive the wait; asking a question grants no extra effect. A refusal, owner loss, invalid answer, timeout or failed cleanup cannot masquerade as a dismiss choice. The pinned contract and explicit TockTeam defaults/async-callback policy remain described in [the preceding API report](2026-10-18-raycast-alert-api.md).

Each child has an eight-entry FIFO with a fixed 60-second deadline from admission, including queued time. Desktop owns a second, shared eight-window queue across command owners. Queued windows stay hidden and unloaded; only the head may load and show. A presentation returns cleanup custody before asynchronous loading. Cancellation interrupts loading and answering. Failed destruction retains the exact window, blocks new admission and prevents the queue advancing until an explicit cleanup retry succeeds. These durations and capacities are TockTeam policies, not SDK guarantees.

An importing module can ask a question before its first ready frame. Startup preserves the original 15-second active import budget and permits at most 60 seconds of total pause for owned questions, across concurrent or successive requests. Startup can therefore never exceed 75 seconds through this mechanism. Other accepted callback, native-effect and menu deadlines remain independent.

Main captures the exact launcher window, frame, URL, role and display. It holds that window against ordinary hiding through confirmed popup closure. Navigation, owner destruction and renderer failure invalidate the captured dialog owner. Menu questions use their own display and never borrow an unrelated launcher window. The Electron 42.3.0 declaration places `isMainFrame` on the first `did-start-navigation` event/details argument; the production watcher and selected binding test use that pinned shape. A review suggestion based on a different signature was withdrawn and is not a finding.

The dialog has literal escaped text, primary/dismiss styles, a remember checkbox when requested, initial focus, Escape and Tab handling. The document forbids page scripts, navigation, forms and non-data images; its sole stylesheet is hashed in CSP. The isolated sandboxed preload imports only the browser controller and choice contract, exposes no page API and sends one restricted answer message. Host acceptance requires the exact loaded frame and data URL, visible current window, exact answer shape and one selected answer. Duplicate delivery preserves the first answer. Native window close after display means an unremembered dismiss; Host cancellation rejects. These are tested source behaviors, not painted style, focus or accessibility proof.

Remembered true and false answers live in a separate Host metadata file, never SDK Cache or LocalStorage. The namespace binds installation, command, approved digest and a SHA-256 identity of all normalized display data. This identity policy is TockTeam's conservative choice; the declaration does not define Raycast's internal persistence key. Only hashes and booleans are stored, not question text. The file is bounded to 64 KiB, 128 command records and 256 answers. Captured directory ancestry, bounded no-follow reads, file identity checks and atomic publication protect the existing metadata pattern; this is not a filesystem sandbox for trusted extension code.

Reset authenticates the selected installation, digest and command before retiring existing work, awaits full owned teardown, rechecks currentness and then clears only that command's current-digest answers. Other commands and old-digest recovery answers remain intact. A per-command epoch prevents an older pending answer from recreating a choice after reset. Disabled installed commands remain manageable. The visible **Reset Confirmation Dialogs** control targets the current secondary command when one is shown, otherwise the primary command; unrelated private subtitle failure still leaves the authenticated primary reset available.

## Verification

The initial actual first-party child RED completes its action before reaching a Host question provider. Its implemented counterpart waits for the provider, answer and cleanup, then runs only the original selected callback and effect. Separate child tests prove startup-before-ready answering, refused questions, saved false answers with fresh callbacks, reset during a pending question, owner shutdown, failed cleanup/retry and no second native effect. Fixtures prohibit network and real native effects and stop their recorded process groups.

The new remember-checkbox regression initially loses a checked dismiss/Escape choice; the fix retains either selected answer. The install-method RED fails at the missing Host method before implementation. The reset-control RED initially finds no button. Missing-module runs are setup evidence only. Draft test errors and an early scoped type-check that omitted the repository's exact-optional setting are not additional confirmed product bugs; the final repository check includes that setting and passes.

The root focused selection passes **112/112**, zero failures/cancellations/skips, exit 0. Independent review applies all three review references, passes the same **112/112**, and reports **zero remaining confirmed findings** in this source scope. Counts overlap and are not additive. `pnpm exec tsc --noEmit` exits 0; whitespace checks pass. The isolated preload bundle is built in memory with exactly three first-party inputs and only Electron required. The public API graph retains 17 first-party inputs and the same five externals, with approved React/source/artifact checks intact.

At the exact source content saved in `38ce17a8`, the broader selection passes **1,761 with 27 explicit skips, zero failures/cancellations, 1,788 total, exit 0**. Its recorded 199-file manifest matches every current user-Raycast test and the five selected bundled contracts. This is not the full repository test suite or an installed smoke.

The fresh cumulative cleanup audit rereads **349 available logs** and verifies **16,954 distinct recorded diagnostic groups**, **20 recorded root groups**, **14 recorded wrappers** and **three separately recorded worker PIDs**, all ESRCH. These are cumulative records, not new-process counts. Superseded exact preliminary/limits/expiry IDs remain retained. The unavailable historical 107-group audit stays historical and excluded; the older five-worker audit remains historical. The unowned outer review wrapper stays excluded. Root verification handles are terminal; the broader root and wrapper are separately confirmed absent. No Electron app, browser or application server was launched.

The current ledger has **165 unique matching source pins**, **37 unique requirement IDs** and the unchanged Tinycast reference hash. The inert SDK 2.0.3 declaration SHA-256 remains `1784c5f2adec5676e34d75950ebe25c12c4615df0d91a4ed596903a18bf4a2b3`.

## Confirmed Development Findings

**Total: 6 confirmed development findings, all fixed and verified in source.** These occurred while building this new path; no installed-app defect or actual native presentation is inferred.

1. **P2 — Native teardown ordering discarded a valid answer.** Impact: when simulated `webContents.destroyed` precedes the window's closed receipt, an unconditional abort rejects both a selected answer and a user window dismissal. Affected path: `src/user-raycast-desktop-alert.ts`. Fix status: distinguish renderer loss from physical window closure and ignore normal stopping; the original four failing cases and explicit ordering regression pass. Actual Electron event ordering remains a native acceptance gate.
2. **P2 — Synchronous startup expiry left an orphan deadline.** Impact: the begin hook could release a question before its 60-second timer was assigned, leaving that timer alive. Affected path: `src/user-raycast-alert-session.ts`. Fix status: arm the owned deadline before the reentrant hook; RED 16 pass/1 fail becomes GREEN 17/17 and independent review verifies it.
3. **P2 — Failed owner observation could still show a question.** Impact: a watcher setup error rejected the answer but allowed the queued document to load/show before Host cleanup. Affected path: `src/user-raycast-desktop-alert.ts`. Fix status: reject the original error and immediately stop/cancel loading; the focused RED's one unexpected show becomes zero in GREEN.
4. **P2 — Unrelated subtitle failure hid confirmation management.** Impact: an installed disabled command with unreadable private subtitle metadata had no launch info, so its reset button disappeared. Affected path: `src/user-raycast-renderer.ts`. Fix status: fall back to the authenticated selected installation's primary command; the missing-button RED and disabled reset case pass.
5. **P3 — Duplicate answer delivery canceled the first selection.** Impact: a second message during the close microtask rejected the result before the first accepted answer settled. Affected path: `src/user-raycast-desktop-alert.ts`. Fix status: ignore delivery after selection/stopping; the measured duplicate-message RED becomes GREEN with the first answer retained.
6. **P3 — Unsupported image fallback was silently ignored.** Impact: data-image objects with fallback data were accepted without rendering that fallback. Affected path: `src/user-raycast-desktop-alert.ts`. Fix status: explicitly refuse non-null fallback semantics before creating a window until they are implemented; the missing-refusal RED passes. This is an honest refusal, not completed fallback support.

## Remaining Acceptance

Full dialog ImageLike support remains implementation work: named SDK icons, approved assets/files and file icons, remote sources, fallbacks, masks, tint and dynamic contrast. Current Desktop accepts bounded admitted data images and selected light/dark data sources without those unsupported semantics. Unsupported requests reject before acquiring a native window; no path or URL is handed to the page. This prevents silent degradation but does not satisfy the full pinned image contract.

Actual guarded dialog presentation, painted styles and artwork, keyboard/focus return, native dismissal, accessibility, display geometry, screenshot publication, Electron/signed loading, final build/stage, one permitted installed smoke and human acceptance remain unverified. This chat exposes no supported extended-display guard; no raw launch, user-app attachment, fresh display inventory or fresh launch-refusal claim is made. No screenshot was produced. The installed app is unchanged. After a later complete verified build/install, restart Electron to see the changes.

No new third-party extension program, account flow, clipboard/Keychain/OS-input effect, root product build/stage/install, worktree or push was used. HUD acceptance and every other incomplete handoff group remain required. The goal remains active; neither this report nor passing fake/source checks closes task 15 or the feedback parent.

Exact verification commands:

```sh
NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node \
  --test --test-concurrency=4 --test-timeout=90000 \
  tests/user-raycast-alert-{api,options,choice,choices-install,document,desktop,main,runtime,session,owner,reset}.test.ts \
  tests/user-raycast-readiness-deadline.test.ts tests/launcher-window-controller.test.ts
pnpm exec tsc --noEmit
NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node \
  /tmp/tockteam-raycast-toast-independent-broader-run.mjs \
  tockteam-raycast-alert-dialog-broader
```

Evidence:

```text
/tmp/tockteam-raycast-alert-runtime-red.log
/tmp/tockteam-raycast-alert-remember-green.log
/tmp/tockteam-raycast-alert-choices-method-red.log
/tmp/tockteam-raycast-alert-reset-red.log
/tmp/tockteam-raycast-alert-begin-expiry-red.log
/tmp/tockteam-raycast-alert-begin-expiry-green.log
/tmp/tockteam-raycast-alert-desktop-focused3.log
/tmp/tockteam-raycast-alert-desktop-duplicate-red.log
/tmp/tockteam-raycast-alert-fallback-red.log
/tmp/tockteam-raycast-alert-watch-red.log
/tmp/tockteam-raycast-alert-reset-metadata-red.log
/tmp/tockteam-raycast-alert-dialog-focused1.log
/tmp/tockteam-raycast-alert-dialog-typecheck2.log
/tmp/tockteam-raycast-alert-dialog-independent-review-20261018.log
/tmp/tockteam-raycast-alert-dialog-broader.log
/tmp/tockteam-raycast-alert-dialog-broader-root.json
/tmp/tockteam-raycast-alert-dialog-broader-manifest.json
/tmp/tockteam-raycast-alert-dialog-review-cleanup.json
/tmp/tockteam-raycast-alert-dialog-cleanup.json
```
