# Dynamic Action Submenus

Issue: tockteam-qwzg.8.9.32. Current source follow-up has 434 passing checks (see Return-Focus Follow-up); current app build/package and owned installed proof remain in progress. The whole goal remains open.

The modern and legacy submenu APIs now retain declared options, project stable opaque submenu IDs and inert image/shortcut data, and keep callbacks in the trusted child. Open/search share the existing bounded non-native field lane, current owner/session/revision checks, ten-second deadline and four explicit non-admission retries. Neither callback acquires an accepted Action or native mutation slot. Static title/children-only submenus retain their existing grouping projection.

Fresh backend command: pinned Node24.20.0 --test --test-reporter=tap --test-concurrency=1 tests/user-raycast-action-submenu.test.ts tests/user-raycast-submenu-events.test.ts tests/user-raycast-field-retry-manager.test.ts. **35 passed, 0 failed/skipped**, terminal exit0; full tsc --noEmit exit0. See backend-final-02.tap and backend-checkpoint.json. Tests prove modern/legacy lazy open, async Unicode search, reopening, defaults and malformed options, absent callback/replay/owner/stale rejection, clipboard denial, and a deterministic real Child-to-Manager non-admission/retry with exactly one callback and unchanged request identity. Busy/stale rejections leave the next sequence reusable.

The public pre-implementation run had four old static cases passing, one specific unsupported-filtering failure and one fixture syntax failure. The latter is not behavioral RED. The first green attempt exposed that same malformed embedded fixture plus a TypeScript exact-optional Map type error. Root corrected the fixture brace, latest-frame default and normalized icon assertion; new fixtures are syntax-compiled without execution before launching. Original outputs remain unmodified.

## Review

Two confirmed findings, both resolved; all three review references applied by Root and independent reviewer.

1. **P2 — Canonical Request IDs.** A final line terminator could pass the regular expression. The parser now requires equality with the canonical spelling; newline, CR and Unicode separators are rejected in public validator tests. No native-authority bypass was found.
2. **P2 — Retry Coverage.** The submenu-specific retry path lacked deterministic proof. A private real-pipe wrapper now holds the first admitted input until a newer child patch, then verifies one explicit retry, unchanged ID, one callback, replay rejection and sequence reuse. Its descendant remains in the owned process group; fixture close and group-retirement assertions pass.

No app, account, pasteboard, Keychain or OS-input effects were used. Per-test temporary roots and child groups retired. The shared run-temp directory is still owned for the ongoing source batch. Historical source and signed-package evidence do not become current installed proof from this checkpoint.

## Nested UI and Current Verification

Interactive submenu rows now open their own nested list with Back/Escape, retained query/selection and stable paths through patches. Local filtering/section ranking, async Unicode search, debounce/IME, loading, icons, container shortcuts and focus-only autoFocus are supported. Static grouping remains unchanged. Detail/Form/List/Grid collectors stop at interactive submenu boundaries, so hidden child actions cannot become footer or primary actions. Open/search callbacks share the existing queue32, latest-revision dispatch, deadline and explicit non-admission retry. Pop/close retires unadmitted work immediately; an already admitted Promise keeps ownership until its outcome or session close and cannot be undone. Late patches never reopen a retired panel.

At the e60cf187 source checkpoint, disjoint source gates: **35 backend + 58 UI + 340 wider = 433 checks across 46 files, zero failures/skips**. Full repository noEmit passed. Exact executable/argv, terminal exits and source pins are in verification.json and final-source-pins.json. Earlier green attempts, focused REDs and corrected fixture/type failures remain raw; their counts overlap and are not added. In particular, the first combined UI gate had two status-query regressions and one JSDOM non-BMP CSS-selector failure despite the correct public result being present. The UI reuses its existing status paragraph for Loading/No Results, and the Unicode assertion now compares the public label attribute directly. The browser fixture's union narrowing was corrected before final types.

Actual browser proof drives the real renderer in command presentation through lazy open, Unicode search/patch retention, nested navigation, child action and empty non-searchable loading/Back/Escape. Four inspected dark screenshots are 1512×949 CSS at2×, 3024×1898 PNG, route/, no active skin, zero page/console/fixture errors and zero external page requests. It uses a headless owned Edge profile, mock keychain, private daemon/socket/TMP roots and unchanged HOME. Final eight observed browser/daemon actors stopped; server closed, socket removed, then owned browser roots/run-temp were retired after archiving. Only allowlisted screenshots/receipts were transactionally published under browser/. First management-presentation and second command-presentation captures remain in private history, with their original successful outcomes preserved. These are component pixels, not Desktop/installed/native/physical/human acceptance.

## Nested UI Review

Eight confirmed UI findings, all fixed; zero remaining material findings after Root and strong read-only review. All three review references applied.

1. **P2 — Empty Submenu Focus.** An empty submenu with filtering/search callbacks disabled removed the focused row and had no next control. Back is now the focus fallback; public RED/GREEN and actual browser focus/Escape prove recovery.
2. **P2 — Full-Queue Escape.** Back/Escape could be blocked at queue32. Local clear/pop/close remains available without admitting another callback; queued retired work is dropped before the next action, while the admitted callback is drained.
3. **P2 — Late Shortcut Continuation.** Awaited parent opening could continue after route retirement. A captured route token is checked after each awaited open; closure/retirement has a focused regression.
4. **P2 — Composition Retirement.** Closing during composition could suppress ordinary input after reopen. Close/open/pop reset composition state; the actual public failure and corrected case are preserved.
5. **P2 — Duplicate Action Decoration.** The candidate decorated ordinary actions a second time, duplicating icons/shortcut hints. Ordinary actions retain their renderer-owned decoration; the new decorator handles submenu rows.
6. **P2 — Arrow-Key Focus.** Selection moved while focus stayed on the previous row. Arrow navigation now moves row focus, preserving subsequent keyboard activation.
7. **P2 — Initial Active Descendant.** Selection was announced only if the search already had focus. The selected option ID is now maintained before focus handoff as well.
8. **P2 — Exact Optional Frame Types.** The private candidate omitted queryGeneration on close and explicitly assigned undefined optional form IDs. Typed frame construction now passes the real repository noEmit gate.

One additional pre-execution harness finding was fixed: macOS Unix-socket length needed a short, separately created private socket root. Named-session retirement plus dev/ino/uid/canonical-path checks precede its removal. No browser launch failed for that issue. A later publication cleanup used rmSync on an empty directory; publication had already committed and all browser roots had been archived/removed. Verified rmdir recovery completed and is recorded in postpublish-cleanup-correction.json; this was not a product/browser failure.

The implementation reuses the custom reconciler and plain DOM renderer; no React DOM app component/hook was changed. No new product dependency, capability, generic RPC, real provider or native-mutation authority was added. The approved extension process remains trusted local code, not an OS filesystem/network sandbox.

## Remaining Acceptance

Build a reviewed private current candidate with the changed Main, launcher/CSS and user API/child outputs, preserving protected dist, unchanged native/TockTutor payloads and the signed baseline. Then run the owned inactive installed submenu and Form-choice/focus scenes using one candidate. The retained f25 package contains neither this submenu work nor the Form focus fix. Do not close .8.9.32, its parent, or the whole37/131/exact3-exclusion/6-control goal from source/component proof. External Linear/macOS/native/physical/human gates remain with their existing owners and pending inputs.

## Return-Focus Follow-up

One additional confirmed P2 finding was reproduced and fixed after e60cf187: closing could try to focus an INPUT/TEXTAREA/SELECT that became disabled, because the candidate predicate tested only BUTTON. Close now uses the browser's effective :disabled selector for both the remembered control and chosen target, including a disabled fieldset. The obsolete helper was removed. The public RED and regression cover input, textarea, select, button and fieldset. Root and strong read-only re-review applied all three references and found zero remaining material findings in this fix.

A fresh **single 46-file run passed all434 checks, zero failures/skips**, and full noEmit passed. The current browser bundle also passed the same flow; all four PNGs are byte-identical to the previously inspected captures. Current inputs, terminal exits and cleanup are in return-focus-input.json and return-focus-verification.json; current browser receipts/screenshots are in browser-return-focus/. The prior433/e60 source and browser pins remain historical and unchanged. The additional owned browser actors, socket and newly created run-temp root retired, with private raw history04 retained. Current app build/installed proof is still required; the feature and whole goal remain open.
