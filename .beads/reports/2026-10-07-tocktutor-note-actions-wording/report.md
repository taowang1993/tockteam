# Consistent Note Actions Wording

Task: `tockteam-tihz`. October 7, 2026. User approved “just use Note.” Human visual review is pending.

## Confirmed Findings

Total: **1**, fixed and verified.

1. **[P3] Note Actions Mixed Note and File Terminology.** The same open note was called both a note and a file. Affected paths: workbench `src/route.tsx` and `src/merge-review.tsx`. Changed only eleven visible `File` → `Note` occurrences in the menu, corresponding note-scoped Command Palette entries, and Merge dialog title. Action handlers, internal IDs, enablement, icons, styling and all other production bytes are unchanged. General Files/sidebar/context-menu and recovery wording remains unchanged. Status: existing rendered tests failed with the new expected labels, then passed after the copy change; actual isolated renderer checks passed.

## Verification

- `pnpm -C plugins/tocktutor/packages/tockteam-tocktutor-workbench exec vitest run tests/route-panel-controls.test.tsx tests/route-palette-actions.test.tsx --environment jsdom --maxWorkers 1 -t 'measured note-menu hierarchy|opens Merge review'`: **2 failed before, 2 passed after**. Copy-only work reuses existing tests instead of adding another suite.
- `pnpm -C plugins/tocktutor/packages/tockteam-tocktutor-workbench exec vitest run tests/route-palette-actions.test.tsx --environment jsdom --maxWorkers 1`: **58 passed**.
- `pnpm -C plugins/tocktutor/packages/tockteam-tocktutor-workbench exec vitest run tests/route-panel-controls.test.tsx --environment jsdom --maxWorkers 1 -t '(note actions|Note Actions|note Trash action|note-bound commands|measured note-menu)'`: **11 passed**.
- `pnpm -C plugins/tocktutor/packages/tockteam-tocktutor-workbench exec tsc --noEmit -p tsconfig.json`: passed.
- `node --test tests/tocktutor-capture.test.ts tests/tocktutor-latest-captures.test.ts tests/tocktutor-trash-color-gallery.test.ts`: **12 passed**.
- Combined component suites: **196 passed, 2 failed**, both before and after. The same pre-existing failures concern tab callback argument shape and Web Viewer empty-note copy. They were not changed or counted as new product bugs.
- Reused `scripts/capture-tocktutor.mjs` and extended `scripts/tocktutor-note-actions-checks.mjs` rather than adding another screenshot harness. All **19** visible menu labels use Note consistently; verified across all **8** appearances in normal, hover and keyboard-focus states. Escape/focus return, outside dismissal and narrow-window bounds passed. No destructive action was invoked.
- Fresh canonical PNG: built-in dark, no skin, `comparison.md` in Live Preview; **1512 × 949** CSS pixels, **2×** DPR, **3024 × 1898** actual pixels. Comparison content remains **1,324 bytes**. SHA-256: `51e668e30d5c6561dfd55bfebd76b95f4fde00691553c50b2ea2fc9cb5c23f6f`.
- Trash text/icon remain `rgb(251, 70, 76)`; minimum measured text contrast is 4.713:1. No color or layout source changed.
- Zero startup/capture/appearance runtime errors or failed requests. Five existing development CSP/Vue startup warnings are disclosed in the proof. The guard stopped the full 40-record app/runtime tree; all **43** recorded app/inspection/preparation/driver actors were independently absent.
- The current workbench bundle was rebuilt only in private resources; the frozen prior Desktop shell/bridge and skin bundle were reused. Exact full normalized executable/registration bytes matched observed owned-origin scripts. This is not raw source-map-comment identity or a full current Desktop rebuild.
- **527** scoped UI records matched before publication; previous screenshots/proofs, workbench generated outputs, and all **28** unrelated Gallery sections are preserved. Live Raycast Detail source/tests and the parent’s mutable report were explicitly excluded from snapshots, not described as unchanged.

## Review and Limitations

Self-review found no additional material correctness, security or performance concerns. The production delta is exactly eleven literal word replacements; there are no new dependencies, abstractions, Host/IPC or agent-loop changes.

React Doctor whole-workbench scan reported 110 existing diagnostics (2 errors, 108 warnings), with zero new semantic findings against the preserved co78 baseline. Two fingerprints changed without changed diagnostic content. Numerical score was not queried. The initial file-only invocation discovered no projects and is not counted as verification.

The previous nine legacy Gallery failures and pre-existing trailing-space line remain outside this copy change. Broader repository builds/emitting wrappers were not run because their shared outputs and concurrent work are outside this bounded custody. No B1, Git, native-shortcut, default-home, installed, SDK, full-flow or release acceptance is asserted. The Obsidian reference and previous Trash color capture remain immutable. Restart Electron after an authorized normal rebuild to use the source update.

## Result

The menu now reads **Merge Entire Note With…**, **Reveal Note in Navigation**, and **Move Note to Trash**. Matching note-scoped commands and the Merge title use Note too. Only the Note Actions comparison entry is refreshed.

```
/Users/taowang/projects/tockteam/.agents/uiux/tocktutor/tocktutor.html
```

```
/Users/taowang/projects/tockteam/.agents/uiux/tocktutor/latest-captures/2026-10-07-note-actions-note-wording/tocktutor-note-actions-menu.png
```

```
/Users/taowang/projects/tockteam/.beads/reports/2026-10-07-tocktutor-note-actions-wording/proof.json
```
