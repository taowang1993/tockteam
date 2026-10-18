# TockTutor File Recovery Dialog

## Result

File Recovery now opens in a centered shared Dialog instead of replacing the right utility pane. Restore points stay on the left, with the selected saved content on the right. Capture, clear, restore-as-new, original restore and Trash still use the existing controller and Host guards.

Workspace, Command Palette and sidebar recovery openers retain focus ownership. Dismissal restores the connected opener or the editor fallback, while an inactive or unmounted route cannot steal focus. Pane-only views do not mount a second global dialog. Recovery also remains available when a selected vault has no active note.

## Verification

- Failing-first check: the original UI had no `dialog` named `File Recovery`.
- A second failing regression exposed the new close callback retaining an old active-route value. A live layout-effect/ref cleanup fixes inactive unmount focus stealing.
- Eleven focused recovery checks pass, including the real controller's sidebar B target while A keeps its unsaved draft, target-preserving refresh, stale snapshot filtering, bounded snapshot selection, roving focus, original-overwrite gating, empty-note Trash access and visible loading failure.
- Thirteen unchanged recovery/controller checks pass.
- Workbench `pnpm exec tsc --noEmit` passes.
- Related UI suites: 180 passed and one unrelated inherited tab-move argument assertion failed. The untouched New Note tooltip contract and four pre-existing gallery/Reading checks also fail; these were not silently repaired. New Note is separately owned.
- Local React checks report zero errors. The extracted JSX-heavy dialog adds one complexity warning; the existing large route and utility warnings remain. No remote score or release-quality claim is made.

Exact focused command:

```sh
cd plugins/tocktutor/packages/tockteam-tocktutor-workbench
pnpm exec vitest run tests/route-recovery-dialog.test.tsx tests/route-panel-controls.test.tsx --environment jsdom -t 'opens File Recovery from|never portals recovery|refreshes the clicked file|keeps capture and clear|selected vault with no active note|shows recovery loading|File Recovery and Trash|snapshot preview when|bounded snapshot in|roving tab stop'
pnpm exec tsc --noEmit
node --test --test-name-pattern='snapshot|recovery|Recovery|trash|Trash' tests/route.test.ts
```

## Rendered Proof

The accepted app-scoped Electron capture uses a 1512 × 949 CSS viewport at 2×, producing a 3024 × 1898 PNG. The dialog is 1100 × 804 CSS pixels at x=206, y=72.5. The note is in Live Preview, the application is explicitly dark, and the document and body have no active skin. The snapshot content matches the existing Obsidian reference's `3a55316a…` fixture exactly.

Built-in light/dark and Navy, Jade and Ember light/dark all pass inverse-system-appearance checks. The minimum measured text and icon contrast is 4.7666:1. The open dialog fits a 500 × 700 viewport, all its controls remain within it, keyboard focus is visible, and reduced motion is honored. JavaScript/console errors and failed requests are empty.

Real app flows exercise capture, selection, original restore, restore-as-new, clear, Trash restore, sidebar-target recovery without replacing A, refresh, Command Palette opening and dismissal. The final short run independently records the canonical picture, eight appearance samples, narrow layout, focus and reduced motion. Inactive ownership is also covered by the component regression test.

All three owned Electron runs, attached CLI sessions and their recorded descendants were stopped. The accepted run's 36 PIDs are gone, its CDP port is closed and the source fence has no drift. The first exploratory run exceeded its seven-minute coordination lease because an estimated timestamp was announced; later runs use actual entry timestamps and independent app-quit timers. Harness failures and this timing limitation are recorded rather than hidden.

## Scope and Remaining Gates

Only the approved File Recovery picture, description and related proof/tests are published. Unrelated gallery pictures, sections and records remain preserved; earlier Recovery pixels are archived for historical checks. New Note has separate source/publication ownership.

This proof builds only current Workbench and semantic skins browser bundles over an unchanged copied prior Desktop/runtime. It is not a fresh root/native/SDK/installed build, a release, or human visual acceptance.

The shared Workbench output publisher is `01a109d9`, with a separate bounded output/manifest lease. Normal skin output ownership must be explicitly released: the old `dist/plugins/skins/client.js` lacks the dialog's 804px/1100px/248px rules. No Root, UI library, staging, install, Git or push authority is inferred from the screenshot approval. Restart Electron only after the coordinated Workbench and style update is ready.
