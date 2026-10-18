# TockTutor Graph Review

Read `.agents/references/tocktutor.md` and reviewed the graph inspector, Host request validation, paged collection, projection/layout, saved filters and color groups, main/linked graph ownership, and node actions. Applied all three review references: code simplification, security/hardening, and performance. Product fixes are committed in `0d0a104b`.

## Confirmed Findings

Total: **3 confirmed graph findings, all fixed**. No unresolved confirmed graph findings remain within this review's scope.

1. **[P2] Saved link changes left an open graph stale.** `plugins/tocktutor/packages/tockteam-tocktutor-workbench/src/route.tsx:2978`. Saving a note refreshed relationships but retained the old graph; vault-change notifications had the same gap. Global and Local Graph could continue showing removed links and omit new ones. **Fixed:** refresh an already-loaded or loading graph through the existing relationship invalidation path, preserving graph cancellation and avoiding scans for unopened graphs. **Verified:** real-inspector controller/component regressions cover saves, another note changing on disk, late superseded responses, and unopened graphs. The browser check proves a save changes the visible edge from `One.md` → `Two.md` to `One.md` → `Three.md` without clicking a graph reload control.

2. **[P2] Distinct links on one line shared a rendering key.** `plugins/tocktutor/packages/tockteam-tocktutor-workbench/src/note-graph.tsx:123`, with the shared identity in `src/graph.ts:7`. Links with different fragments or syntax but the same source, target and line produced React duplicate-key warnings and unsupported reconciliation behavior. **Fixed:** collection and rendering share the complete source/target/line/kind/fragment identity. **Verified:** three same-line links survive filter removal/restoration without runtime warnings; the browser starts with all three links and no console errors.

3. **[P2] Unsupported graph actions appeared available.** `plugins/tocktutor/packages/tockteam-tocktutor-workbench/src/note-graph.tsx`. Tag and attachment nodes offered note/Local Graph actions that could not open their targets; selecting Local Graph from a Base also led to an unsupported request. **Fixed:** disable unavailable note actions and Local scope for unsupported sources. Markdown and Canvas actions remain available; contextual nodes stay visible and their copy action remains available. **Verified:** component checks cover disabled node/list actions, preserved copying and note navigation, unavailable Base scope, and available Canvas scope.

The changes retain the existing Host/runtime boundary, finite layout, and 180-node/512-edge/32-page collection limits. No dependencies or runtime authority were added. Unrelated Raycast changes were left untouched.

## Fresh Verification

From `plugins/tocktutor/packages/tockteam-tocktutor-workbench`:

- `pnpm exec vitest run tests/note-graph.test.tsx tests/route-graph-reliability.test.tsx tests/route-graph-filters.test.tsx tests/route-graph-queries.test.tsx tests/route-graph-color-groups.test.tsx tests/route-linked-panes.test.tsx --environment jsdom --maxWorkers=2`: **129 passed**. New save-refresh, same-line identity, and unavailable-action checks failed before their fixes and pass afterward.
- `pnpm exec tsc --noEmit`: passed.
- `pnpm run build`: passed; tracked Workbench payloads were regenerated through the package build.
- `pnpm exec vitest run tests/*.test.tsx tests/button-hints.test.ts --environment jsdom --maxWorkers=2`: **1,222 passed, 1 existing failure** across 71 files. The failure is described separately below.

From the repository root:

- `node --test plugins/tocktutor/packages/tockteam-tocktutor-workbench/tests/graph.test.ts`: **3 passed**.
- `node --test plugins/tocktutor/packages/tockbot-note-vault/test/inspection.test.js`: **61 passed**.
- `node --test plugins/tocktutor/packages/tockbot-note-vault/test/vault.test.js`: **38 passed**.
- `pnpm -C plugins/tocktutor run validate:parity`: passed.
- `node scripts/tocktutor-build-manifest.mjs --write` followed by `node scripts/tocktutor-build-manifest.mjs`: passed.
- `git diff --check`: passed.

React Doctor scanned the three product source files and matching read-only HEAD snapshots. Both produced the same 50 existing diagnostic sites/rules. The pre-existing render-time owner ref protects stale graph settings callbacks; it was preserved. The initial directory-wide scan was cancelled after it spent time processing generated bundles; the focused source scans completed.

## Browser Evidence

Command:

```sh
node scripts/tocktutor-graph-review-proof.mjs --output /Users/taowang/projects/tockteam/.beads/reports/2026-10-18-tocktutor-graph-review
```

The reusable helper adapts the existing sidebar browser proof and reuses the shared Tailwind compiler, PNG geometry validator, and process-tree helpers. It runs the real controller and graph component against an in-memory vault through the real inspector. This is a clearly labeled **component fixture**, with browser route `/`, controller path `One.md`, and editor mode `live-preview`; it is not an installed Desktop or gallery-parity capture.

The check observed Global Graph with three distinct links, an empty filter result and restoration, automatic refresh after saving changed bytes, then Global with three nodes/one edge and Local with two nodes/one edge. Both captures use 1512 × 949 CSS pixels at device scale 2, producing 3024 × 1898 PNGs. Built-in dark appearance and absent root/body skin were asserted for both images. Console errors, page errors, and failed requests were empty. The controller, named headless browser, server, and bundler were stopped; no owned process residue remained. `HOME` was preserved and Chromium used `--use-mock-keychain` with a private profile.

- [Global Graph after Save](2026-10-18-tocktutor-graph-review/global-after-save.png)
- [Local Graph after Save](2026-10-18-tocktutor-graph-review/local-after-save.png)
- [Source Hashes, Capture Facts, and Cleanup Proof](2026-10-18-tocktutor-graph-review/proof.json)

Only those two allowlisted PNGs and their proof were published, by renaming a completed staging directory after successful checks and cleanup. Existing gallery entries were not changed. The first helper attempt exposed a missing cleanup variable; it published nothing, its named browser was closed, and its remaining-process check was empty before the corrected run.

## Separate Existing Failure and Unverified Checks

`tests/editor-adapters.test.tsx:52` expects the old unconditional `[&_.cm-gutters]:hidden` class. Both that assertion and the current conditional `[&[data-line-numbers=false]_.cm-gutters]:hidden` implementation exist in HEAD. The isolated test reproduces the failure; neither file was changed here. Follow-up: **tockteam-ki1z**.

The root graph-script tests produced 30 passes and one skip; the contrast test requires an `extended_display`-owned runner and failed its admission check. This is an environment-blocked check, not a confirmed product bug. The eight-appearance contrast run, real Electron/installed-app verification, full nested-workspace/root packaging gates, and human visual acceptance remain unverified. No foreground app was controlled and no worktree or push was created.

The scoped graph fixes are verified. The broader component suite still needs the separately tracked assertion update. Rebuild the Desktop distribution and restart Electron to use the rebuilt package in that distribution.
