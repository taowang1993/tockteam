# Plan: Obsidian-First Attachments and Embeds

**Status:** Planning delivered; no implementation started or authorized. The user requested this plan after choosing an Obsidian-first workflow with an optional TockTutor inspector. Beads owns execution status; implementation children are deferred pending separate approval and fresh ownership.

**Tracking:** Epic `tockteam-31qp`; five sequential delivery slices below.

## Problem

People should be able to find an attachment, add it while writing, and view it inside a note without learning a separate attachment-management workspace.

TockTutor already has bounded attachment storage, inline rendering, file previews, and an optional **Attachments and Embeds** pane. Its current organization makes the extra pane more important than it needs to be:

- `TreeEntries()` filters the Files list to directories and documents, leaving attachment files out. An expanded Attachments folder can therefore appear empty even though the vault contains files.
- The pane combines embeds from the active note with attachment files from the bounded vault inventory.
- **Add Files** stores files and appends embeds to the active note; its wording does not explain that it edits the note.
- The general `attachFiles()` path appends to the note rather than inserting at the writing position. Live Preview has a separate image-upload path, so duplicate event handling must be avoided.

These are source-level observations, not fresh live-app verification or a claim that every attachment-related flow is broken. The retained Surface 13 screenshots illustrate the current layout; other agents are changing shared source and evidence, so implementation must recheck the settled source.

## Direction

**Design Read:** A Desktop note-writing workflow for people collecting images, recordings, documents, and references. Prioritize familiar file browsing, direct insertion, clear scope, and uninterrupted writing. Preserve TockTutor's safety, recovery, existing appearance system, and useful previews.

Use official Obsidian's everyday interaction model as the reference:

1. Browse attachments in **Files**, alongside notes and folders.
2. Paste, drop, or choose a supported file while writing.
3. Display embedded content inside the note; interact with images and players there.
4. Open the extra inspector only when it helps with inspection or vault-wide browsing.

WebObsidian is supporting research, not the design or behavior authority. Its similar layout does not establish complete Obsidian parity, and no WebObsidian code is required.

## Intended Experience

### Files and Read-Only Previews

Attachment rows appear in the existing folder hierarchy, with the filename and an understated type cue. Activating a row opens a read-only preview without opening the combined inspector.

Reuse the existing image viewer for admitted images and the current Host-resolved audio/video/PDF preview mechanisms in a shared preview surface. Closing the preview returns focus to the originating row. The current note, dirty draft, editor mode, and tabs remain intact. This is deliberately not a new editable binary-document model or a promise of identical Obsidian media tabs.

### Attach While Writing

Expose **Attach Files to Note…** in the note menu and Command Palette, backed by one picker/action owner. Paste and drop use the same guarded storage outcome, with editor-specific insertion.

- Source inserts authored embed syntax at the captured editor range.
- Live Preview inserts an actual editor-supported embed at its captured selection, not raw text or a guessed Markdown offset.
- A batch preserves selected order and creates one isolated insertion Undo/Redo step. Undo removes the note references, not the stored files.
- The action is unavailable without an editable Markdown note. Reading remains read-only; do not silently change mode or attach to another note.
- Existing inline images, audio/video controls, note embeds, heading/block targets, Canvas/Base embeds, image viewing, and resizing remain supported within their current documented limits.

**Important distinction:** the existing Live Preview slash command **File Attachment** intentionally inserts an ordinary source-relative Markdown link, not an embed. Preserve that behavior, including audio/video links without player blocks. This plan does not convert that command into the new embed action.

### Optional Inspector

Retain the existing **Attachments and Embeds** title, `attachments` identifier, Workspace-menu access, and Command Palette discoverability. No new sidebar tab, app rail item, default-open preference, or separate settings system is needed.

Use clearer sections and action copy:

- **Embeds in This Note** — identify the source note and display its current resolved embeds. Explain when no note is open, no embeds exist, or resolution is incomplete/unavailable.
- **All Vault Attachments** — a compact list from the existing bounded inventory, with an explicit incomplete state when needed. This label describes scope, not a guarantee that every file was scanned.
- **Attach Files to Note…** — reuse the same note-bound action and editing gates as the primary workflow.
- **Reveal in Files** — reveal the selected attachment through the existing bounded tree, without changing the active note or writing anything.

Do not open the inspector automatically when a note loads, a file is attached, or an inline image is viewed. Preserve a user's deliberate open inspector; do not force-close it simply to make a cleaner screenshot.

## Implementation Decisions and Owners

Paths below are relative to the repository unless a package-relative path is explicitly identified.

- `plugins/tocktutor/packages/tockteam-tocktutor-workbench/src/route.tsx` owns Files composition, note/pane identity, pending actions, editor dispatch, storage orchestration, preview requests, and save/recovery state. Keep the existing controller/document records as the source of truth.
- Package `src/attachments.ts` owns admitted suffixes, configured destinations, collision-safe naming, and existing append helpers. Reuse validation; the interactive insertion path must not fall back to `appendAttachmentMarkdown()` when the captured owner becomes stale. Existing recording/legacy append callers remain separate unless explicitly touched and tested.
- Package `src/source-editor.tsx` owns CodeMirror selection/history. Use a native edit transaction for insertion; do not replace the whole editor document just to insert an attachment.
- Package `src/live-preview-editor.tsx`, `src/live-preview-editor-runtime.tsx`, and `src/editor-surface.tsx` own Milkdown selection, editor lifetime, upload callbacks, serialization, and widgets. A narrow embed-insertion callback may be added here; the current `insertTextRef` inserts plain text and is not proof of an embed insertion seam.
- Package `src/live-preview-slash-menu.tsx`, `src/slash-link-dialog.tsx`, and `src/markdown-links.ts` contain existing pending-action, validated upload, and ordinary-link behavior. Reuse the proven ownership rules without changing **File Attachment** semantics or creating a second uploader.
- Package `src/utility-panel.tsx` owns the optional inspector. Extract its existing media preview composition only if Files and the inspector actually need the same rendering; do not add a generic attachment framework.
- `plugins/shared/tocktutor-palette.ts` owns the shared action catalog. Reuse it for discoverability; preserve existing command IDs and aliases. Adding a note action must update the exact expected action inventory, not weaken menu tests.
- The existing Workbench Host gateway and `tockbot-note-runtime` remain the attachment-read/write authorities. No new Remote service, absolute-path input, IPC permission, external-app launch, network fetch, or filesystem writer is expected.

Use shared `@tockteam/ui` controls, Lucide icons, Tailwind, and DSH-derived semantic colors. Preserve titlebar boundaries, keyboard focus, Escape/outside dismissal, focus return, and reduced motion. Any changed expandable navigation must use the shared animated-disclosure contract; do not rewrite unrelated folder behavior in this feature.

### Pending Actions and Durable Writes

Capture the originating opaque vault generation, note/document revision, pane/editor lifetime, and editor selection before the file chooser or asynchronous byte conversion. Picker blur alone must not discard the insertion point; content edits, source replacement, navigation, vault replacement, read-only transitions, or editor destruction invalidate it.

Recheck ownership before storage and before insertion. Never use Live Preview positions as authored Markdown offsets or insert into whichever pane happens to be focused when storage finishes.

Preserve current accepted suffixes, the 25 MiB per-file ceiling, the 16-file selection ceiling, exclusive collision-safe writes, and existing cancellation/transport budgets. Communicate refusal and partial success rather than silently truncating a selection or presenting a batch as atomic.

If storage succeeds but insertion is cancelled or stale, retain the file and report its vault-relative location. Retry must not repeat a known successful write; uncertain transport outcomes require reconciliation rather than a blind second upload. Do not automatically delete a stored file as rollback or during editor Undo.

Do not promise a new lossless Live Preview serializer. Verify exact intended references and unaffected content; preserve the existing documented serialization limitations.

## Out of Scope

- Full Obsidian cloning or exhaustive attachment/embed parity.
- Removing the optional inspector or any existing media, note, Canvas, Base, or recovery capability.
- Changing the Markdown-native **File Attachment** slash command into an embed.
- New editable attachment tabs, a second document store, attachment search/indexing, OCR, orphan cleanup, automatic deletion, or a bulk asset-management product.
- Expanding admitted file types, quotas, network loading, Electron authority, Web/TUI availability, or the pinned runtime.
- New dependencies, editor replacement, broad theme/sidebar redesign, or copying WebObsidian implementation.
- Changes to `AGENTS.md`, user vaults/settings, unrelated Gallery entries, or global pnpm/Playwright installations.
- Installing/updating the user's application, publishing, pushing, or treating planning approval as implementation approval.

## Delivery Slices

The sequence reflects shared `route.tsx`/editor ownership as well as functional dependencies. Keep writers sequential; a future independent reviewer may work read-only. Each slice includes its own RED/GREEN behavior check and demo, not a separate test-only phase.

### 1. Browse Attachments from Files — `tockteam-31qp.1`

**Depends on:** separate implementation approval and fresh ownership.

Include bounded attachment entries in `TreeEntries`, then dispatch attachment activation to a read-only preview rather than `select()`, which currently accepts Markdown/Canvas/Base documents only. Reuse existing safe previews and keep note-only context menus off binary rows.

**Acceptance:**

1. Nested image/audio/video/PDF attachment rows are visible and activate supported read-only previews without opening the inspector, editing/saving a note, or changing its tabs/mode.
2. Missing, unavailable, unsupported, and incomplete inventories show honest states; a delayed request cannot revive a closed preview or cross vault ownership.
3. Keyboard/pointer activation, close/Escape, and focus return work; note and folder actions remain intact.

**Likely changes:** package `src/route.tsx`, a small shared attachment-preview composition if needed, and new `tests/route-attachment-files.test.tsx`. Reuse existing image-viewer tests. Keep the slice within roughly five source/test files.

**Verification:** V1 with the Files test and `tests/image-viewer.test.tsx`; guarded fixture interaction after source checks. The fixture includes a nested folder, duplicate basenames, a missing target, and a delayed read during vault replacement.

### 2. Attach at the Source Writing Position — `tockteam-31qp.2`

**Depends on:** slice 1 for sequential shared-route ownership.

Deliver the explicit note-menu/palette action end to end in Source, using one picker/pending-action owner and existing storage. Route Source paste/drop through the same outcome while preserving the captured range and editor history. Introduce only the narrow insertion/result boundary consumed by slice 3.

**Acceptance:**

1. Picker, paste, and drop store supported files once and insert their embeds in order at the captured Source range, without opening the inspector; the action explains its note-editing effect and respects Reading/no-note gates.
2. Cancellation, limits/type rejection, late completion, changed content/pane/note/vault, and duplicate submission preserve unrelated edits. Stored-but-uninserted files are retained/reported, and retry does not duplicate known or uncertain writes.
3. One isolated Undo/Redo step changes only note references; save/reopen proves intended Source bytes, exact attachment bytes, and clearance of the active global Unsaved marker.

**Likely changes:** package `src/route.tsx`, `src/attachments.ts`, `src/source-editor.tsx` only if required, root `plugins/shared/tocktutor-palette.ts`, and new package `tests/route-attachment-source.test.tsx`.

**Verification:** V1 with the Source test and `tests/route-palette-actions.test.tsx`; V2 after an owner-controlled current-source build. Guarded file inputs use Playwright `setInputFiles`, not OS dialogs. Include Unicode/spaces, filename collision, the 25 MiB boundary, and source invalidation after a successful write.

### 3. Attach at the Live Preview Writing Position — `tockteam-31qp.3`

**Depends on:** slice 2's storage/pending-action outcome.

Connect the same action to a Milkdown-native embed insertion at the originating selection. The Live Preview transaction owns serialization and history; never reinterpret its positions as Source offsets. Ensure the existing image-upload callback and outer paste/drop handlers have one event owner.

**Acceptance:**

1. Picker/paste/drop produce supported rendered embeds at the intended Live Preview position, with an isolated Undo/Redo step and save/reopen, rather than literal pasted syntax or silent append-to-end.
2. Image handling does not create duplicate files/embeds; stale, changed, read-only, or destroyed editor owners cannot dispatch elsewhere, and successful retained writes remain discoverable.
3. Source/Reading switching retains references. Existing inline viewing/resizing and note/heading/block/Canvas/Base embeds remain functional; **File Attachment** still produces ordinary links.

**Likely changes:** package `src/route.tsx`, `src/live-preview-editor.tsx`, `src/live-preview-editor-runtime.tsx`, `src/editor-surface.tsx` only if needed, and new `tests/route-attachment-live.test.tsx`.

**Verification:** V1 with the Live test, `tests/editor-adapters.test.tsx`, and `tests/live-preview-slash-menu.test.tsx`; V2 for existing embed/storage regressions. Use actual editor transactions, not a mocked callback as the sole proof. Demo insertion, view, Undo/Redo, save/reopen, and a pane change during upload.

### 4. Clarify the Optional Inspector — `tockteam-31qp.4`

**Depends on:** slice 3; reuse the completed primary action and Files preview/reveal path.

Apply the section/action labels above, identify the source note, expose **Reveal in Files**, and show truthful empty/loading/incomplete/error states. Keep the existing `attachments` identifier and access points. Preserve previews without opening the inspector automatically for everyday use.

**Acceptance:**

1. The pane distinguishes this note's embeds from bounded vault-wide attachments, with source identity and explicit unavailable/incomplete states; no global-completeness claim is inferred from an empty or truncated list.
2. **Attach Files to Note…** invokes the same primary action and gates. Preview/reveal actions are read-only and do not attach files or replace a different note.
3. The inspector remains optional and searchable, retains current supported previews, and has usable keyboard focus, scroll, long-path, and narrow-pane behavior in every catalog appearance.

**Likely changes:** package `src/utility-panel.tsx`, `src/route.tsx`, new `tests/attachment-inspector.test.tsx`, `tests/route-panel-controls.test.tsx`, and shared palette metadata only if needed.

**Verification:** V1 with the inspector test and `tests/route-panel-controls.test.tsx`. Exercise no note, no embeds, an incomplete inventory, error/retry, and switching notes while a preview is pending. If a required loading/incomplete projection is missing, add it narrowly to the existing route snapshot, not a second catalog store.

### 5. Verify and Publish the Complete Experience — `tockteam-31qp.5`

**Depends on:** all four behavior slices.

Complete required integration/build gates under explicit artifact custody, then prove the actual settled current build in bounded Desktop sessions. Reuse the existing checks-only Playwright harness style from `scripts/tocktutor-sidebar-menu-checks.js`; a new `scripts/tocktutor-attachments-checks.js` may contain attachment checks but must not launch Electron or a browser.

**Acceptance:**

1. Focused checks and required nested/root gates exercise the intended current source and generated payloads; the regenerated manifest agrees. Environment-blocked checks remain separate from product findings and installed acceptance.
2. Guarded Desktop evidence covers Files previews, Source/Live insertion, exact intended note and attachment bytes, Undo/Redo, save/reopen, stale ownership, and the optional inspector. It records exact geometry/theme/route/mode/state/errors and verifies full owned-process cleanup.
3. The user receives the normal-workflow and optional-inspector screenshots with restart guidance. Only approved Surface 13 TockTutor evidence/text changes; unrelated and Obsidian screenshots remain untouched. Human visual acceptance stays pending until explicitly confirmed.

**Likely changes:** the checks-only script, `.agents/references/tocktutor.md`, approved Surface 13 Gallery text/image/proof, and a new proof report under `.beads/reports`. Source-output rebuilds belong to their existing package owners, never hand edits.

**Verification:** V1, V2, V3, and the Desktop evidence contract below. Documentation describes an optional TockTutor addition, not a missing native Obsidian pane or a claim of full parity.

## Verification Commands

Commands below are implementation instructions, not checks run during planning. Use Node 24 and the repository-pinned pnpm. Proposed new test names correspond exactly to the slices above; run only the selected slice's files until they exist.

### V1: Source-Level RED/GREEN and Non-Emitting Typecheck

```sh
# Run the selected slice's new test first; then its adjacent existing regressions.
pnpm -C plugins/tocktutor/packages/tockteam-tocktutor-workbench exec vitest run tests/route-attachment-files.test.tsx tests/image-viewer.test.tsx --environment jsdom
pnpm -C plugins/tocktutor/packages/tockteam-tocktutor-workbench exec vitest run tests/route-attachment-source.test.tsx tests/route-palette-actions.test.tsx --environment jsdom
pnpm -C plugins/tocktutor/packages/tockteam-tocktutor-workbench exec vitest run tests/route-attachment-live.test.tsx tests/editor-adapters.test.tsx tests/live-preview-slash-menu.test.tsx --environment jsdom
pnpm -C plugins/tocktutor/packages/tockteam-tocktutor-workbench exec vitest run tests/attachment-inspector.test.tsx tests/route-panel-controls.test.tsx --environment jsdom
pnpm -C plugins/tocktutor/packages/tockteam-tocktutor-workbench exec tsc --noEmit
```

Add one failing public-behavior check, implement the smallest change, rerun it, then refactor. Protect changed failure paths as well as the happy path. Component checks alone do not prove Host bytes, native history, packaged composition, or real Desktop flows.

### V2: Existing Attachment and Embed Boundaries

These existing Node tests import generated `dist` and package payloads. Run them only after the owning source is built with fresh artifact custody; a stale build is not RED/GREEN evidence.

```sh
node --test --test-concurrency=1 plugins/tocktutor/packages/tockteam-tocktutor-workbench/tests/attachments.test.ts plugins/tocktutor/packages/tockteam-tocktutor-workbench/tests/attachment-transport.test.ts plugins/tocktutor/packages/tockteam-tocktutor-workbench/tests/embed-inventory.test.ts plugins/tocktutor/packages/tockteam-tocktutor-workbench/tests/embeds-resolver.test.ts
```

### V3: Coordinated Integration and Generated Payloads

Acquire exclusive installer/generator/build custody first. `typecheck:tocktutor` generates Typert outputs; package tests build outputs; the aggregate build also touches shared UI payloads. Some root tests run the nested installer and can affect launcher-bin metadata. Do not treat these commands as read-only or run them alongside another agent's build/installed smoke.

```sh
pnpm run install:tocktutor
pnpm run typecheck:tocktutor
pnpm run test:tocktutor
pnpm run build:tocktutor
node scripts/tocktutor-build-manifest.mjs --check
pnpm -C plugins/tocktutor run validate:parity
pnpm run typecheck
pnpm test
pnpm run build
node --test tests/tocktutor-gallery.test.ts tests/tocktutor-content-alignment.test.ts
```

Review React changes with the React Doctor skill before an authorized commit. Never fix unrelated installation/global-tooling drift as a shortcut. Stage the runtime through the owning coordinated build flow only when needed for the current-build Desktop proof.

Do not run `pnpm test:launcher:electron` merely for attachment UI styling; use the guarded focused checks. Installed/package release acceptance is separate. Run an installed smoke only if separately required, once per final authorized commit, serially, with its temporary root inside a `.noindex` cache.

### Desktop Evidence Contract

- Load the design and playwright-cli guidance. Launch a supported generic Electron instance only through `extended_display` on a non-main display. Attach app-scoped Playwright/CDP only to the returned owned endpoint; never launch raw apps, attach to a user app, or use a main-screen fallback.
- Preserve HOME, isolate profile/application data and fixture vaults, use `--use-mock-keychain`, and never interact with the user's Keychain. Use app-scoped `setInputFiles` rather than opening a native picker.
- Record the launched root/process inventory and stop the full owned app/browser/server tree in `finally`, then verify every recorded descendant stopped. A missing extended display, unavailable helper, or denied process proof is a blocker to record, not permission to bypass guards or repair global tools.
- Capture at **1512 × 949 CSS pixels**, **DPR 2**, producing **3024 × 1898 PNGs**. Verify geometry, route, fixture/note path, editor mode, visible state, runtime errors, and relevant failed requests.
- Canonical comparison uses the built-in dark theme and no skin. Seed `skins.json` with `{"activeId":null,"fallbackTheme":"dark"}` and verify the explicit document color scheme and no skin marker on HTML/body. Separately verify built-in light/dark and each current skin-catalog appearance, opposite application/system appearance, keyboard, reduced motion, long filenames, and a narrower pane.
- Check actual saved note/attachment bytes or hashes, not just an inline image. Verify clearance of the exact active global tab's Unsaved marker using the existing button-title metadata policy. Do not confuse loaded, rendered, or transient status messages with successful saving.
- Record normal inline workflow, Files preview, and optional inspector states under `.beads/reports/2026-10-06-tocktutor-attachments-embeds/`. Before publishing, obtain an explicit filename allowlist and validate the complete set transactionally. The only candidate existing Gallery image for this scope is `.agents/uiux/tocktutor/screenshots/tocktutor-attachments-embeds.png`, with corresponding Surface 13 text/proof. No unrelated image may change.
- Preserve the installed-Obsidian reference image and its honest **Closest Reference** label. Launch a new isolated installed-Obsidian comparison only if separately requested; WebObsidian is not a substitute for native reference evidence.
- Show the approved screenshots and tell the user to restart Electron after implementation. Do not close visual acceptance merely because a capture passed technical checks.

## Risks and Mitigations

- **Files currently excludes attachments:** changing only the inspector labels would leave the primary workflow unavailable. Deliver Files visibility and safe activation first.
- **Previewing a binary through note selection:** keep read-only preview state separate from the Markdown/Canvas/Base document record, preserving dirty drafts and note tabs.
- **Uploads finish after navigation or editing:** retain explicit owner identity through awaited work; refuse stale insertion and preserve/report already stored bytes.
- **Source and Live positions differ:** use native editor transactions and editor-owned insertion points; never use ProseMirror offsets as Markdown offsets.
- **Plain text is mistaken for an embed:** Live Preview needs an explicit supported embed transaction, not reuse of `insertTextRef` without a real-editor test.
- **Image events are handled twice:** choose one owner per picker/paste/drop path and regression-test both native image handling and the outer route handler.
- **Existing link-only attachment workflows regress:** preserve **File Attachment**, source-relative path handling, and existing ordinary-link tests from completed `tockteam-e5sd.4`.
- **A bounded inventory is presented as exhaustive:** reuse existing warnings/pagination and show incomplete/unavailable state rather than guessing from basenames or displaying false emptiness.
- **Shared source/output/Gallery ownership changes:** re-list sessions before implementation, identify the current owner, and obtain explicit custody. Never overwrite/revert/stage another agent's or the user's work.

## Sources and Handoff

Planning drew on `.agents/references/tocktutor.md`, the retained Surface 13 pair in `.agents/uiux/tocktutor/tocktutor.html`, the supplied screenshot, current Workbench source, the completed Markdown-native slash plan, and the read-only WebObsidian checkout. Official reference behavior: <https://help.obsidian.md/attachments> and <https://help.obsidian.md/embeds>.

The source inspection was on a dirty shared checkout at `41bee102`; CodeGraph flagged stale source ranges, so the relevant Files, upload, preview, and editor owners were read directly. This is not an implementation baseline to restore or a frozen artifact assertion.

Coordinator `01a109d9` and parent `01a0f5f3` confirmed no known conflict for this exact new plan/issue scope. Their replies grant no source/build/GUI/Gallery/Git authority. Existing palette, Workbench, generated-output, and verification holds remain in effect.

- Epic: `tockteam-31qp` — Obsidian-first attachments/embeds UX.
- `tockteam-31qp.1` — Files browsing and read-only preview.
- `tockteam-31qp.2` — Source-position attachment insertion; depends on `.1`.
- `tockteam-31qp.3` — Live Preview-position attachment insertion; depends on `.2`.
- `tockteam-31qp.4` — Optional inspector scope/copy; depends on `.3`.
- `tockteam-31qp.5` — Complete current-build proof and approved evidence; depends on `.4`.

All implementation children are deferred. No application changes, new runtime proof, screenshot publication, commit, or push occurred while writing this plan. Future implementation requires separate approval, fresh custody, small authorized commits, and the verification gates above. Beads is the execution tracker; this file is the design and acceptance contract, not a parallel task-status ledger.
