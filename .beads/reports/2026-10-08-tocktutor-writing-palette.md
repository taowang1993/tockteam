# TockTutor Writing Palette Commands

## Result

Implemented the four approved commands. The isolated Desktop palette now has **93 unique entries**: 80 Workbench, 8 Desktop, and 5 appearance commands.

1. **Toggle Spellcheck** remembers the choice per vault and updates Source and Live Preview without replacing the editor. Source selection, scroll, undo, and drafts survive. If storage fails, the previous choice remains and a message explains that it could not be remembered.
2. **Toggle Readable Line Length** remembers the choice per vault and removes/restores the existing width limit for Source, Live Preview, Reading View, and note headers. Default appearance remains unchanged.
3. **New Note in Current Tab** safely saves the old draft before creating a real Markdown note in the exact tab, retaining its pin. It also fills a blank tab. Failed saves, newer edits, collisions, and stale creation/open responses cannot replace the original note; an already-created file remains recoverable through Files.
4. **Focus on Last Note** returns to the previously focused valid note/pane, not the final displayed tab. Its bounded history skips closed, replaced, unavailable, and wrong-vault targets, and leaves unsaved work intact.

No dependency, Host operation, filesystem permission, native bridge, theme catalog, or composition layer was added. Existing settings, document creation/save gates, sessions, editor adapters, and dialogs remain the owners.

## Verification

RED checks first demonstrated missing palette entries and editor recreation. Additional RED/GREEN checks protect storage failure and the cancellation classifier. Final checks:

```sh
pnpm -C plugins/tocktutor/packages/tockteam-tocktutor-workbench exec vitest run tests/route-writing-palette.test.tsx tests/editor-writing-preferences.test.tsx tests/route-creation-palette.test.tsx tests/route-graph-reliability.test.tsx tests/route-blank-tabs.test.tsx tests/route-next-palette.test.tsx tests/editor-adapters.test.tsx tests/route-split-panes.test.tsx tests/route-source-navigation.test.tsx tests/live-preview-source.test.tsx --environment jsdom --pool threads --maxWorkers 1 --no-file-parallelism --no-cache
```

**177/177 passed**, including 13 new writing preference/workflow cases. A separate partial-controller compatibility check passed 1/1 (139 intentionally skipped).

```sh
node --test plugins/tocktutor/packages/tockteam-tocktutor-workbench/tests/{settings,session}.test.ts
node --test tests/tocktutor-writing-palette-proof.test.ts tests/tocktutor-creation-palette-proof.test.ts tests/tocktutor-capture.test.ts tests/ui-ref-contract.test.ts
pnpm run typecheck:tocktutor
pnpm run build:tocktutor
pnpm run build
node scripts/tocktutor-build-manifest.mjs --check
```

Settings/session **20/20**, proof/ref guards **16/16**, nested types/build, root build, manifest, and final Workbench `tsc --noEmit` passed. No added whitespace errors against the frozen source baseline.

## Isolated Desktop Proof

Reused the unchanged creation/graph preparers and shared capture validators through the new connect-only `scripts/tocktutor-writing-palette-proof.mjs`. Every launch/stop used `extended_display` and an owned endpoint on display **51**; no user app or personal vault was attached.

The final run verified actual Source undo, widths (Source 1184px, Reading/Live Preview 1144px with the limits off), preference persistence after reload, prior-pane focus with its unsaved draft, exact saved vault bytes, new empty-note bytes, and reuse of the same tab ID without adding tabs/panes. The exact active global Current.md tab had no Unsaved marker after saving. Eight dialog theme/skin combinations passed focus, contrast, viewport, and overflow checks, with app/system appearance opposed.

All four screenshots verify built-in dark, no root/body skin, ready fonts and route/content/mode, **1512 × 949 CSS pixels at 2×**, and **3024 × 1898 PNG pixels**. Runtime errors and unexpected failed requests were empty. Six superseded tree reads and two Assistant panel-unmount reads are recorded separately. The classifier requires the exact owned origin, endpoint, ERR_ABORTED, and explicit navigation step; failed save/create requests and arbitrary failures remain fatal. Negative guard tests cover those distinctions.

Four earlier private attempts failed: keyboard undo grouping, cursor-end assumptions, and two strict Assistant read-cancellation gates. They were stopped and never published. The final harness uses a single browser-scoped fill and retains the documented narrow lifecycle-cancellation evidence rather than hiding arbitrary failures.

The successful owned root **48973** and all **31 recorded processes** stopped. Every recorded PID returned ESRCH, as did the recorded PIDs from all four failed runs, before transactional publication. No app/server remains from these runs.

```text
/Users/taowang/projects/tockteam/.beads/reports/2026-10-08-tocktutor-writing-palette-proof/proof.json
/Users/taowang/projects/tockteam/.beads/reports/2026-10-08-tocktutor-writing-palette-proof/writing-preferences.png
/Users/taowang/projects/tockteam/.beads/reports/2026-10-08-tocktutor-writing-palette-proof/wide-reading.png
/Users/taowang/projects/tockteam/.beads/reports/2026-10-08-tocktutor-writing-palette-proof/last-note-focus.png
/Users/taowang/projects/tockteam/.beads/reports/2026-10-08-tocktutor-writing-palette-proof/current-tab-note.png
```

## Preservation and Handback

All 14 peer-frozen Raycast inputs and 11 untouched frozen inputs match their hashes. Graph source and its historical helper/tests/report/proof, Gallery, existing drafts, and unrelated native work were preserved. Eight source owners were changed; `types.ts`, `utility-panel.tsx`, and Host APIs were untouched. Generated outputs were rebuilt, never hand-edited.

The phase census records 30 byte-changed tracked generated destinations and 810 rewritten generated paths, including ignored root outputs and UI lib. Source/compiler/generated/copy/display custody was explicitly returned to both peers; subsequent peer changes are not ours.

```text
/tmp/tocktutor-writing-palette.noindex-9dFXJu/return-census.json
/Users/taowang/research/tutor/commands.md
```

The original 83-command transcription is byte-preserved. The comparison now records **64 original-inventory matches / 19 gaps**, plus 4 separate supplementary gaps. No further batch is authorized by that comparison.

## Limits and Unverified Checks

**Unresolved confirmed findings in this implementation slice: 0.** The following are separate acceptance limits, not newly confirmed application bugs:

- Root `pnpm run typecheck` still fails at the separately owned `tests/tocktutor-gallery-palette-proof.test.ts(26,63)` TS2554 (`tockteam-uykr`); it was not repaired.
- The broader shadcn source-string check expects a New Note tooltip absent in the frozen baseline as well as current source. It remains unchanged. The inherited route-palette-actions inventory assertion still expects 65 rather than the baseline 76/current 80; its user-owned file was not edited. Other broad component fixture mismatches remain outside this slice. The initial all-files Vitest invocation also misrouted Node tests and is not a valid complete-suite result.
- React Doctor timed out without a score; no score or broad code-health acceptance is claimed.
- Full repository/installed/SDK/release acceptance, native spelling accuracy, new shortcut registration, and human visual acceptance are not claimed. No installed smoke, Gallery baseline refresh, staging, commit, or push was performed.

Restart Electron to load the new commands. Beads scope: `tockteam-v31q`.
