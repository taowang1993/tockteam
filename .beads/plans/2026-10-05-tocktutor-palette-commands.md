# Plan: 30 Existing TockTutor Palette Commands

## Problem and Solution

Useful TockTutor actions already exist in menus, tabs, dialogs, and Desktop contributions but are absent from the command palette. Add the agreed 24 commands and 6 tab shortcuts as new entrances to those same actions. Keep the current palette and its design; do not build a command framework or new underlying features.

Source shortlist:

```text
/Users/taowang/projects/tockteam/.beads/reports/2026-10-05-tocktutor-palette-existing-actions.md
```

## Scope: All 30 Commands

### Existing Note Workflows — 8

1. Add Property
2. Rename Note…
3. Move Note…
4. Duplicate Current File
5. Move File to Trash
6. Merge Entire File With…
7. Find in Current File…
8. Bookmark Note… / Edit Bookmark… — one context-sensitive entry

### Tabs and Creation — 4

9. Close Current Tab
10. New Base
11. Open Today's Daily Note
12. Open Sandbox Vault

### Note-Bound Views — 4

13. Open Backlinks for Current Note
14. Open Outgoing Links for Current File
15. Open Outline for Current File
16. Open Local Graph

### Files, Paths, and Layout — 5

17. Show File Explorer
18. Reveal Current File in Navigation
19. Copy Relative Path
20. Toggle Left Sidebar
21. Toggle Right Sidebar

### Optional Desktop Note Actions — 3

22. Copy Absolute Path
23. Open in Default App
24. Reveal in Finder

### Tab Shortcuts — 6

25. Go to Next Tab
26. Go to Previous Tab
27. Go to Last Tab
28. Go to Tab #1
29. Go to Tab #2
30. Go to Tab #3

Last means the final tab in the focused pane's displayed order, not the most recently used tab. Next/previous preserve the tab strip's wrapping rule. Missing numbered slots are disabled; linked views are not blank note tabs.

## Implementation Decisions

- Add feature-local command data to the existing `WorkbenchCommandPalette`; reuse shared `@tockteam/ui` Command/Dialog and existing semantic styles. Preserve existing entries, filtering/relevance, Escape/outside dismissal, and alphabetical empty-query order.
- Keep all state and side effects with their existing owners. Factor only a small callback/selector when both an existing control and the palette need it; no global registry, new plugin, service, dependency, IPC or backend operation.
- Use existing note dialogs, merge review, bookmark create/edit dialog and current note-target/controller checks. Selecting Merge opens review, never applies it. Trash remains recoverable.
- The real workbench mounts separate child editors. Hand Find to the focused child's existing find strip through a small lifecycle-owned editor callback ref; do not open the root's unrendered editor. Preserve Live Preview editor commands through the same focused-editor seam if required.
- Close the palette before handing focus to a dialog, Find, or Files. Suppress the old palette's automatic opener restoration for handoffs; ordinary dismissal still restores the opener. Reset note dialogs when their document/pane/vault owner changes.
- Keep contextual guards: ready/current vault, supported/available document, source note pane, actual tab, pane limit, native path/vault generation and busy/availability state. Existing operations still perform their own authoritative validation.
- Keep Desktop actions optional and call only `TockTutorNativeNoteActions.run`. Do not expose absolute paths through browser helpers or bypass authorization.
- Preserve earlier visual edits in route/tests/skins/galleries. The SDK peer confirmed no conflicting source writer and identified earlier visual changes as this lane's baseline. Obtain a finite scoped artifact/display lease before shared builds. No Git/index/commit/push activity or SDK acceptance.

## Vertical Slices and Checks

### Slice 1 — Tabs, Files, and Layout (`tockteam-jbkq.1`)

Deliver 12 commands: close tab, six tab shortcuts, show/reveal Files, copy relative path and both sidebar toggles. Reuse active-pane tab callbacks and remembered sidebar state.

Acceptance: keyboard/pointer selection dispatches the intended existing action; next/previous wrap within the focused pane; nonexistent slots and linked/empty panes are disabled; Files/reveal and copy preserve exact Unicode paths; ordinary palette dismissal and existing search round trips retain focus.

Verification: start with a failing mounted test in `tests/route-palette-actions.test.tsx`, implement the narrow change, then run:

```sh
pnpm -C plugins/tocktutor/packages/tockteam-tocktutor-workbench exec vitest run tests/route-palette-actions.test.tsx tests/route-panel-controls.test.tsx
```

### Slice 2 — Note Workflows, Creation, and Linked Views (`tockteam-jbkq.2`)

Deliver the 15 non-native commands remaining in the shortlist. Open existing dialogs and dispatch through existing controller/remote boundaries, with the focused-editor handoff for Find.

Acceptance: property/rename/move/bookmark dialogs retain validation and failed drafts; Find opens/focuses the real active editor; merge requires existing review; duplicate/trash/creation use guarded existing operations; linked views retain exact source binding and pane limits; stale document/vault/pane changes cannot repurpose an open command/dialog.

Verification: red-green tests per workflow, including real controller plus mounted multi-pane route against a fixture remote. Run focused palette/panel/linked-view/context-menu/property/merge/dispatch tests as relevant. No direct module mocks or new framework.

### Slice 3 — Desktop Contributions and Complete Proof (`tockteam-jbkq.3`)

Deliver the three native entries, then verify all 30 additions alongside the existing 30. New entries stay discoverable but disabled when the optional native contribution/context is unavailable.

Acceptance: no native action executes with missing/busy/stale owner; empty-query list is alphabetic and typing retains filtering; modal/Find focus and tab targets work in the actual Desktop; a new screenshot has exact geometry and dark/unskinned baseline; all owned processes stop.

Verification, with scoped artifact custody where commands write generated output:

```sh
pnpm -C plugins/tocktutor/packages/tockteam-tocktutor-workbench exec tsc --noEmit
pnpm run typecheck:tocktutor
pnpm run test:tocktutor
pnpm run build:tocktutor
node scripts/tocktutor-build-manifest.mjs --check
pnpm run typecheck
pnpm test
```

The wrappers can rewrite tracked artifacts. Inspect their scope and coordinate before running them. Root product builds incorporate unrelated pending SDK changes: do not build or stage those into this task's runtime. Use the existing accepted Desktop runtime with the freshly built TockTutor bundle copied into a private verification resource tree. Record any broad gate that cannot be run without taking another lane's work rather than implying acceptance.

Use React Doctor before/after for the touched React package; do not fix unrelated findings. For rendered verification, use `extended_display` with generic Electron and its owned CDP endpoint only, preserving `HOME` and mock-keychain isolation. Seed `skins.json` with `{"activeId":null,"fallbackTheme":"dark"}`. Verify 1512 × 949 CSS pixels, 2× scale, 3024 × 1898 PNG pixels, `/tocktutor` content/mode, no document/body skin marker, focus and runtime errors. Publish only a new report-owned palette screenshot; do not overwrite prior gallery entries. Native open-default/reveal effects may be verified at the contribution boundary rather than launching uncontrolled external apps; identify that limitation explicitly. Stop the owned runtime/process tree in `finally`.

## Out of Scope and Follow-Up Advice

Do not implement theme/settings/vault/zoom/window contributions or unfinished workflows in this change. After finishing, explain:

- Connect existing theme/settings/vault/window controls through their existing owners in a separate pass. Preserve skins readiness, vault save/switch behavior, native close/save and zoom authority; do not add duplicate settings/theme/vault UIs.
- Treat template insertion, bulk bookmarking, blank tabs, specialized creation placement and similar gaps as separate feature work with defined user flows and failing tests. Never publish a working-looking command that is only a related action or a no-op.

## Risks and Completion

Primary risks are wrong-pane execution, stale vault/document ownership, losing typed drafts, focus stolen by a closing modal, and accidentally taking unrelated SDK/visual work. Existing controller guards, explicit editor handoff, focused regression checks, captured baseline hashes and a finite artifact/display fence address these risks.

Tracking is in Beads, not this document: epic `tockteam-jbkq`; slices `tockteam-jbkq.1`, `tockteam-jbkq.2`, and `tockteam-jbkq.3`. Run them sequentially with one source writer. Completion requires verified implementation, screenshot/proof, process cleanup, and explicit advice for the two deferred categories; no push or unrelated task closure.
