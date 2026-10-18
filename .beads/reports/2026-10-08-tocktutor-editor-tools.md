# TockTutor Editor Tools

## Result

Implemented the four approved commands in the existing TockTutor Command Palette:

- **Toggle Line Numbers** shows or hides Source line numbers without replacing the editor, changing its draft, or losing selections, scroll position, and undo history.
- **Toggle Default Mode for New Tabs** switches between Reading and the existing preferred editing mode (Source or Live Preview). Existing tabs and their drafts retain their modes. A blank tab keeps the mode chosen when it was created.
- **Add Cursor Above** and **Add Cursor Below** use CodeMirror's native commands, only on the exact ready, editable Source pane. Changing the note, mode, editor, text, or selection invalidates a queued command.

Both preferences are remembered per vault. A failed settings write leaves the previous preference and note unchanged and displays feedback. View-only preference changes do not cancel an in-flight note opening.

Issue: `tockteam-b0u7`. This is source/private Desktop verification, not installed, full-SDK, release, or human visual acceptance.

## Owned Files

Under `plugins/tocktutor/packages/tockteam-tocktutor-workbench/`:

- `src/settings.ts`, `src/session.ts`, `src/route.tsx`
- `src/source-editor.tsx`, `src/source-editor-runtime.tsx`
- `tests/editor-tools.test.tsx`, `tests/route-editor-tools.test.tsx`

Additional owners: `scripts/tocktutor-writing-palette-proof.mjs` and `tests/tocktutor-editor-tools-proof.test.ts`. The existing reusable writing proof gained a bounded `editor-tools` batch; no alternative renderer, agent loop, theme loader, dependency, Host endpoint, IPC, or authority was introduced. Generated outputs came from the owning builds, not hand edits.

## Confirmed Findings and Fixes

Total confirmed development findings: **2**, both fixed. Unresolved material findings in the scoped final self-review: **0**.

1. **[P2] A view-only preference could cancel a pending note opening.** Impact: a line-number or new-tab-default change could invalidate an unrelated navigation. Affected path: `src/route.tsx`, `WorkbenchRouteController.updateSettings`. Fix: retain the existing graph preference protection and extend it only to the two new view-only preferences. Verification: both deferred-opening regression cases first returned `false` instead of `true`, then passed in the final focused run. Evidence: `/tmp/tocktutor-editor-tools.noindex-zkBbMw/red-view-pref-concurrency.log` and `final-focused.log`.
2. **[P2] A cursor command at the document boundary did not restore Source focus.** Impact: after dismissing the palette at the first/last line, typing could go nowhere even though the cursor command correctly added no duplicate cursor. Affected path: `src/source-editor-runtime.tsx`, native cursor bridge. Fix: focus the still-owned Source view after invoking the native command, including a boundary no-op; retain stale-view, read-only, and Live Preview guards. Verification: the boundary focus regression failed first and passed afterward, together with typing/undo and stale-owner checks. Evidence: `/tmp/tocktutor-editor-tools.noindex-zkBbMw/red-boundary-focus.log` and `final-focused.log`.

Self-review applied all three review references: simplification, security/hardening, and performance. It inspected the behavior tests, native bridge, settings persistence, new-tab ownership, delayed command guards, and proof/publication gates. No new trust boundary or supply-chain dependency was added. No performance improvement or full accessibility audit is claimed. The already-large route owner was not broadly refactored during concurrent work.

## Verification

Fail-first evidence includes `red-line-numbers.log`, `red-route-numbers.log`, `red-default-mode.log`, `red-cursors.log`, `red-boundary-focus.log`, `red-view-pref-concurrency.log`, and the proof allowlist/cancellation guard logs in the private evidence directory below.

Final focused browser/component regression command:

```sh
pnpm --dir plugins/tocktutor/packages/tockteam-tocktutor-workbench exec vitest run tests/editor-tools.test.tsx tests/route-editor-tools.test.tsx tests/editor-writing-preferences.test.tsx tests/route-writing-palette.test.tsx tests/route-blank-tabs.test.tsx tests/route-creation-palette.test.tsx tests/route-linked-panes.test.tsx tests/route-graph-filters.test.tsx tests/route-graph-reliability.test.tsx tests/route-palette-actions.test.tsx tests/route-palette-workflows.test.tsx --environment jsdom -t '^(?!.*keeps all 65 commands discoverable).*'
```

Result: **197 passed, 1 explicitly skipped**, 11 files. The new Source and route suites contain 19 behavior cases, including malformed settings, storage failure, pending navigation, focused-pane isolation, boundary behavior, and queued-owner changes. Separate settings/session checks passed **22 tests**.

Final owning checks passed:

```sh
pnpm run typecheck:tocktutor
pnpm run build:tocktutor
pnpm run build
node scripts/tocktutor-build-manifest.mjs --check
node --test tests/tocktutor-editor-tools-proof.test.ts tests/tocktutor-writing-palette-proof.test.ts tests/tocktutor-creation-palette-proof.test.ts tests/tocktutor-capture.test.ts tests/ui-ref-contract.test.ts
```

The last command passed **20 tests**, including publication refusal without passed checks/full-tree cleanup and cancellation refusal for writes, foreign origins, and non-abort errors.

React Doctor: the comparable own-file scans reported 0 errors and 57 warnings before/after; the existing route-complexity message changed, not its warning count. Qualification: the initial root scan found no changed files and was ineffective; the own-file baseline was taken after the first line-number slice, and the after-scan preceded the final navigation-protection predicate. This is a partial diagnostic comparison, not a final score or full-tree acceptance. It was not rerun after shared custody was returned.

## Real Desktop Proof

Fresh final command:

```sh
node scripts/tocktutor-writing-palette-proof.mjs --plan /tmp/tocktutor-editor-tools-proof.noindex-3GcbPC/plan.json
```

Result: exit 0, `checksPassed: true`. The generic Electron 42 runtime was launched only through `extended_display`, on display 51, with an isolated profile/vault and owned CDP. It did not attach to a user app or change the user's Keychain.

Verified in the actual composed Desktop UI:

- 97 combined Desktop palette commands; the four new entries are searchable.
- Line-number toggle retains the Source draft and real undo/redo history.
- Three native cursors at nonzero column 3 type into all three lines; undo/redo restores the complete operation.
- The original vault file is unchanged while editing. The existing **New Note in Current Tab** save gate subsequently persists exactly `CheXckpoint one\nCheXckpoint two\nCheXckpoint six\n`, opens the exact global `Saved.md` tab without its Unsaved marker, and creates that note with empty bytes. No Command-S shortcut support is claimed.
- New blank and created tabs honor Reading; the existing Source draft and Reading tab do not change when the default changes. Settings and per-tab modes survive reload.
- Eight appearance checks cover built-in light/dark plus Navy, Jade, and Ember in both modes, including measured control/gutter contrast. The 780 × 949 narrow check verifies containment and a visible gutter.
- All three published screenshots are exactly 1512 × 949 CSS pixels at 2×, producing 3024 × 1898 PNGs. They use the canonical built-in dark theme with no document/body skin attribute. Geometry is explicitly CDP-emulated, not a claim about native window dimensions.
- Final runtime errors and unclassified failed requests: **0**. Only exact owned-origin tree-read aborts in narrowly labeled explicit navigation phases can be classified; save/create failures remain fatal.

Three earlier attempts were not accepted or published: the first two caught a late unclassified tree-read cancellation while exercising the appearance matrix; the harness gained a fail-first, endpoint/error/origin-bounded appearance-navigation classification. The third exploratory Command-S save check did not prove vault persistence; the final run instead uses the existing visible note-creation/save workflow and strict path/byte/tab assertions. These are not counted as additional confirmed product bugs.

Final owned run: `4920244a-a4fc-41ad-afc5-eb6c165185f3`, root PID 89127. `extended_display.stop` recorded **30 PIDs**, all stopped; an independent PID existence check found none remaining. The earlier 25-, 22-, and 39-PID trees were also stopped and verified absent. Publication occurred transactionally only after final full-tree cleanup.

## Evidence

Approved screenshots and publication proof:

```text
/Users/taowang/projects/tockteam/.beads/reports/2026-10-08-tocktutor-editor-tools-evidence/editor-tools.png
/Users/taowang/projects/tockteam/.beads/reports/2026-10-08-tocktutor-editor-tools-evidence/multiple-cursors.png
/Users/taowang/projects/tockteam/.beads/reports/2026-10-08-tocktutor-editor-tools-evidence/reading-default.png
/Users/taowang/projects/tockteam/.beads/reports/2026-10-08-tocktutor-editor-tools-evidence/proof.json
```

Private verification logs, baseline, and returned census:

```text
/tmp/tocktutor-editor-tools.noindex-zkBbMw
/tmp/tocktutor-editor-tools.noindex-zkBbMw/final-return-census.json
/tmp/tocktutor-editor-tools-proof.noindex-3GcbPC/cleanup.json
```

The final publication proof records exact composed-client byte witnesses, source/runtime pins, route/content/mode, CSS/device geometry, theme state, errors, and cleanup.

## Preservation and Acceptance Limits

The source/build/copy/display fence was explicitly returned at 02:55 UTC. The returned census contains 2712 pins: 667 baseline deltas are 6 owned source/helper contents plus 661 shared-generated content/metadata changes, including `lib/` and generated `host.d.ts`; unexpected non-generated source deltas are zero. HEAD remains `41bee1024197498ee72003fc43717959c2c72b22`; the index remains empty. The Raycast peer independently matched all 2712 SHA/mode/size/mtime/ctime pins and its seven Detail inputs before resuming its own narrow scope.

Earlier graph and Detail returns were independently pin-checked before this work. Non-overlapping graph/Detail sources, frozen helpers, historical writing/graph screenshots and proof, Gallery, and AGENTS were preserved. The graph peer's new plan-only file is a known externally owned addition, not an unexplained mutation. No staging, commit, push, installer, installed smoke, native account operation, or full-SDK acceptance was performed.

Separate unresolved gates, not counted as new confirmed bugs:

- Root `pnpm run typecheck` still fails at `tests/tocktutor-gallery-palette-proof.test.ts(26,63)` with TS2554. It was not repaired.
- The inherited palette inventory test still hard-codes 65 commands; its preserved raw failure reports 84 route commands. The focused rerun explicitly excludes that single test; neither its expectations nor historical proof were changed.
- `git diff --check` still reports the inherited trailing space on the `Go to Tab` entry in `src/route.tsx` (now line 6705). It was preserved, not silently cleaned after the fence return.
- Full `pnpm test`, the full nested wrapper suite, installed/release checks, and an Obsidian comparison run were not accepted or run for this slice. User visual acceptance remains pending.

Start or restart Electron to load the new commands.
