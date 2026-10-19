# Searchable Current Extension Actions

The source now offers a footer **Actions** button and the documented **Cmd+K** panel, with local fuzzy title search, section boundaries and **No Results**. It reuses the existing inert renderer and authenticated action path. The installed app is unchanged. Beads `tockteam-qwzg.8.9.31` remains **in progress** because guarded visual/native/installed/human acceptance is still open.

Implementation: `348905d75fbfef849f941318739438c75c949483`. Source checkpoint: `0ab6a4c0ad8f35a6a93a248a04dc7f7bb36ed43f`, which only trims the boundary test’s final blank line. Baseline: `614e0c40`. Ten source/test/build paths changed; no new package, runtime, IPC method, plugin system or renderer authority was added.

## Design Read

This is a frequent command-selection workflow inside the existing Desktop extension view. Preserve its tokens, native editing, supplied artwork and established action callbacks. The panel attaches above the footer’s right edge; its results scroll separately from the search field. Source classes cap its width and height. Named, untitled, loose and flattened submenu sections retain boundaries; empty sections disappear. Actual painting, geometry, contrast and exact motion remain unverified.

## Implemented Source Behavior

- Cmd+K on macOS, Ctrl+K on Windows, or the footer Actions button opens the current panel and focuses its own search. The host gesture is reserved; generic existing shortcut fixtures now use Cmd+J while preserving their original assertions, Ctrl+Option+K and physical Option+K coverage. Cocoa Ctrl+K editing on macOS remains native.
- The installed fuzzy matcher searches titles locally. Search does not call extension search callbacks. Arrow keys choose a result, Return invokes it, and Escape clears a nonempty query before closing the panel. Native text editing, composition, AltGraph, repeat safety, and focus/pointer dismissal remain owned by their controls.
- Current Form, standalone Detail, selected List/Grid row, visible selected Detail, empty-state and collection-global actions are available through the panel beyond the old16/4 direct-button display limits. Existing direct buttons remain. Unselected or hidden Detail actions are excluded. Closed-panel primary Return uses the same existing visible action.
- Each result captures session, revision, screen, selected item and panel generation. Retired/detached results cannot borrow newer callbacks, and field edits still drain before action admission. Pending work cannot duplicate an action or reopen its panel. Command retirement clears its choices while keeping the final content snapshot.
- Existing icon/tint/shortcut/destructive styling is reused. Appearance changes repaint panel images; detached images cannot publish stale errors. Date actions use the existing picker inside the panel, and result replacement retires the old picker and Apply control. Icon-feedback reconciliation clears only feedback still owned by retired artwork.
- Listbox options have named semantic groups; visual separators/headings are presentation content, and No Results is a separate status. DOM semantics are checked; real assistive-technology behavior is not established.

The pinned Tinycast documentation at `6fc6aa1b909ca24e3cd25e35c078a7c808ca34a9` is the behavior reference. Its ActionPanel passage describes Cmd+K, fuzzy title filtering, section boundaries, No Results and primary Return. No Tinycast implementation or artwork was copied.

## Verification

Final parent focused selection: **40/40**, no failures, cancellations or skips, exit0. Final related renderer selection: **233/233**, no failures, cancellations or skips, exit0. Independent final selection: **40/40**, exit0. Final `tsc --noEmit`: exit0. Counts overlap and must not be added.

```sh
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-action-panel-final2-focused-20261019 --test --test-concurrency=4 --test-timeout=30000 --test-reporter=spec tests/user-raycast-action-panel-renderer.test.ts tests/user-raycast-action-panel-boundaries.test.ts tests/user-raycast-action-panel-build.test.ts tests/user-raycast-action-panel-runtime.test.ts tests/user-raycast-action-shortcuts.test.ts tests/user-raycast-action-images.test.ts
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-action-panel-final2-types-20261019 node_modules/typescript/bin/tsc --noEmit --pretty false
```

The exact20-file broader command is pinned in the JSON under `raycast-action-panel-final2-related-20261019`. Independent final label: `raycast-action-panel-independent-final-20261019`. These checks preceded only an EOF blank-line trim; the parent then ran the exact final boundary file **5/5**, exit0, under `raycast-action-panel-whitespace-boundaries-20261019`. No behavior or product source changed after independent review.

The actual selected-command integration uses the first-party public React API, the installer/Manager and existing selected production Main owner bindings with a JSDOM renderer. A command publishes22 actions across Section/Submenu. Cmd+K and search reach an action beyond16, one callback produces one React state update and successful owner outcome, and a stale request is rejected. Native providers remain denied and unused. This is controlled source integration, not full Electron or installed-app proof.

The production CSS source-list check failed before adding the new module, then passed with its actual emitted positioning/size/scroll utilities. A write:false browser bundle comparison adds only `src/user-raycast-action-panel.ts`:1,724→1,725 inputs, no removed inputs and no external imports. Unminified entry output changes542,911→559,578 bytes. This is an entry bundle measurement, not a whole-product build or performance guarantee.

Runtime stays Node24.20.0/SQLite3.53.4, binary SHA-256 `9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a`. No product build/stage/install, installed smoke, third-party extension execution or push occurred.

## TDD and Draft Corrections

The first behavioral RED showed Cmd+K did nothing. Subsequent public RED checks caught absent closed-Detail primary Return, hidden Detail actions entering scope, omitted production CSS scanning, session-retirement/outside-focus behavior, stale date pickers, listbox grouping and panel-owned image feedback. Corresponding GREEN checks and exact receipts are retained in the JSON. The extra receipt named visibility-red passed already; it is not a demonstrated CSS display bug.

Historical runtime drafts had fixture setup errors: ESM/CommonJS export mismatch, missing await of ready, incorrect expected submenu title, and module mutation instead of React state. Earlier boundary drafts incorrectly treated closed native-hidden DOM as absent and simulated session replacement with an inadmissible foreign patch. These were corrected without weakening the intended visibility/ownership behavior. An initial graph check misidentified the synthetic stdin entry as a removed dependency; normalized entry comparison passes. Early type diagnostics were corrected. None of these setup failures is counted as a product compatibility regression.

## Review

Total confirmed review findings: **3**, all P2 and fixed before the final40/233 checks. Remaining confirmed findings: **0**. Parent and independent reviewer applied all three review references: simplification, security/hardening and performance. The additional accessibility grouping recommendation was implemented and tested.

1. **P2 — Remove Retired Command Choices.** Impact: a command’s final panel could still look usable after its session retired, although the currentness guard prevented execution. Affected path: `src/user-raycast-renderer.ts`, retired/setActionPending transitions. Fixed by clearing the action root and menu before unblocking; public RED→GREEN verifies closure and stale-row refusal while retaining final Detail content.
2. **P2 — Retire Date Pickers With Their Result Generation.** Impact: editing the action search invalidated a picker’s captured result while leaving its date controls mounted. Apply then failed, or a no-longer-matching action kept a visible picker. Affected paths: `src/user-raycast-action-panel.ts` repaint and `src/user-raycast-renderer.ts` picker owner. Fixed by retiring the picker whenever its result generation changes; old Apply detaches and a fresh result can open a fresh picker. Public RED→GREEN and final suites pass.
3. **P2 — Reconcile Panel-Owned Image Feedback.** Impact: an icon error could outlive a filtered/closed panel result, or a renderer-only predicate could clear feedback while panel artwork still failed. Affected paths: `src/user-raycast-renderer.ts` clearActionIconFeedback and `src/user-raycast-action-panel.ts` result retirement. Fixed by checking both surfaces and reconciling after row replacement/closure. Public RED→GREEN verifies filtering, dismissal, and preservation of a newer unrelated failure.

An initial reviewer concern about Cmd+K stealing Cocoa Ctrl+K was withdrawn after checking the exact modifier masks; it is not a confirmed finding. Detached-image callbacks already have the existing connected-frame guard; no unsupported stale-image bug is claimed.

## Cleanup and Remaining Gates

The JSON pins **41 named receipts**, **97 recorded process identities** and **194 positive/negative zero-signal checks**, all ESRCH. Four final known private fixture roots have captured device/inode identity and are absent. No earlier saved-turn PIDs were re-signaled. Seven historical runtime drafts lacked per-root identity/removal journals; their existing helper removes its root in finally and logs group stops, but those missing per-root observations are not invented. A complete per-launch descendant journal is unavailable.

The current tool inventory exposes no supported extended-display launch control. Existing capture scripts and the Playwright workflow were inspected; no raw browser/Electron launch, main-display fallback, external runner workaround or user-app attachment was attempted. This is not a fresh display inventory or a conclusion that no eligible display exists. **No screenshot is available for this source checkpoint.** Guarded1512×949 at2× visual/keyboard/contrast/overflow proof, actual image painting, assistive technology, exact panel animation, signed/installed behavior, maximum-roster responsiveness and human acceptance remain open.

Full remote/Finder ImageLike, other source gaps, the real pinned command matrix, native effects, licensing/notices and final full-product verification remain part of the37-group objective. The ledger retains goal/audit complete=false and460 current matching pins (450 unchanged,4 updated,6 added). No requirement was removed or replaced by these focused checks. The feature and overall goal remain in progress. A later approved build/install and Electron restart are required before these source changes appear in the installed app.
