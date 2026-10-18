# Local Graph Filters and Filtered Orphans

## Result

Implemented the approved Local Graph filters. **Local Links** offers **Both Directions**, **Incoming Links**, and **Outgoing Links**. **Neighbor Links** changes connections without adding notes. Defaults remain Both Directions, Neighbor Links on, and the existing Depth/Orphans preferences.

Main and linked graphs share one bounded projection for layout, drawn connections, counts, and Graph Nodes. Complete graphs hide newly disconnected notes when Orphans is off; a self-link counts as a connection. Incomplete results retain matching candidates and explain why missing connections cannot establish isolation. The existing service, generation checks, cancellation, limits (180 nodes / 512 connections / 32 pages), and source/tab ownership are preserved. Incoming still uses the existing `backlinks` wire value; no Host API or authority was added.

## Confirmed Findings

**Total: 1 confirmed finding, fixed and verified.**

1. **P2 — Linked direction refresh removed the focused control.** A pending linked graph request unmounted its settings, dropping keyboard focus and closing the disclosure. Affected paths: `plugins/tocktutor/packages/tockteam-tocktutor-workbench/src/linked-note-pane.tsx` and `src/note-graph.tsx` in that package. The graph panel now remains mounted with a loading state; the existing linked loading wording and retry behavior remain intact. Verification: the new focus regression failed with a disconnected control, then passed; all 86 focused cases and the real Desktop linked direction/focus check passed.

## Desktop Proof

A fresh private vault and copied runtime were launched using generic Electron only through `extended_display`, on non-main display **51**. Playwright connected only to the returned owned endpoint. HOME was preserved; user data, incidental home/app data, and the vault were isolated, with mock Keychain and no user-app attachment. The current pinned runtime was `@deepseek-ai/dsh` **0.1.2-rc.1**. Exact full Workbench and skin client bytes were witnessed in the loaded resource.

Actual visible controls verified:

- Depth 1, Both Directions: **5 nodes / 5 connections** without neighbors; **5 / 6** with neighbors.
- Incoming Links without neighbors: **4 / 3**.
- Outgoing Links: **3 / 2** without neighbors; **3 / 3** with neighbors.
- Linked controls, direction-focus retention, following the exact owner, and pinned ownership while another note opens.
- Depth 2 outgoing traversal and return cycle: **4 / 5** without neighbors.
- Persisted direction, depth, and Neighbor Links after reload.
- Complete filtered Island: Orphans off **0 / 0**, on **1 / 0**; a Self note remains **1 / 1** with Orphans off.
- All eight built-in/theme-skin combinations, each with the opposite system appearance and reduced motion; text contrast at least **5.79:1**, checked-mark contrast at least **6.01:1**, visible keyboard focus, and control/descendant containment.
- An additional **780 × 949 CSS px / DPR 2** narrow check.
- The exact active Hub tab retained its **Unsaved** marker; the unpublished draft survived graph changes, reload, and appearance changes. Original fixture file hashes stayed unchanged.

Following/pinning is tested before creating the draft: ordinary note navigation intentionally saves a dirty note (`route.tsx`). This preserves that existing behavior rather than pretending navigation cannot save. Graph changes are separately tested against an unsaved draft; pending-save protection is covered by the focused regressions.

Final proof: **0 renderer/console errors, 0 failed requests, 0 observed cancellations**. The helper separately tests its narrow cancellation classifications; save/mutation failures are never exempt.

Owned instance `416e2899-6a71-40c9-91a4-1f734cb71f87`, root PID **76680**, was stopped explicitly. The guard recorded **25 process identities** and verified **`remaining: []` before publication**. Four earlier attempts were also fully stopped and never published: a helper locator error, a utility-overlay interaction, recorded superseded inspection reads, and a proof sequence that intentionally triggered the existing navigation-save guard. Those attempts are not accepted screenshots.

## Published Screenshots

Only these new images and `proof.json` were published transactionally. All four captures are **1512 × 949 CSS px / DPR 2 / 3024 × 1898 PNG px**, explicit built-in dark, with no document/body skin. No Gallery baseline or frozen reliability artifact was changed.

```text
/Users/taowang/projects/tockteam/.beads/reports/2026-10-08-tocktutor-local-graph-filters/local-directions.png
/Users/taowang/projects/tockteam/.beads/reports/2026-10-08-tocktutor-local-graph-filters/local-neighbors.png
/Users/taowang/projects/tockteam/.beads/reports/2026-10-08-tocktutor-local-graph-filters/linked-local-graph.png
/Users/taowang/projects/tockteam/.beads/reports/2026-10-08-tocktutor-local-graph-filters/filtered-orphans.png
/Users/taowang/projects/tockteam/.beads/reports/2026-10-08-tocktutor-local-graph-filters/proof.json
```

## Verification Commands and Results

```sh
pnpm -C plugins/tocktutor/packages/tockteam-tocktutor-workbench exec vitest run \
  tests/route-graph-filters.test.tsx tests/route-graph-reliability.test.tsx \
  tests/route-linked-panes.test.tsx tests/note-graph.test.tsx --environment jsdom
# PASS: 86/86 after the final product change

node --test tests/tocktutor-graph-filters-proof.test.ts \
  plugins/tocktutor/packages/tockteam-tocktutor-workbench/tests/graph.test.ts
# PASS: 7/7 against rebuilt graph output

pnpm run typecheck:tocktutor
pnpm run build:tocktutor
node scripts/tocktutor-build-manifest.mjs --check
pnpm run build
# PASS: final owning generation, nested typecheck/build, manifest, and root build

node scripts/tocktutor-graph-filters-proof.mjs \
  --plan /tmp/tocktutor-local-graph-proof.noindex-dBhUge/plan.json
# PASS; launch/stop were separate guarded tool calls, not shell GUI commands
```

The new scenario script reuses the frozen graph/creation preparer, capture validation, and exact-client witness helpers; it never launches an app itself. Its safety checks went RED before implementation, then GREEN. No generated file was repaired by hand.

## Wider Gates and Unverified Concerns

These are separate from confirmed graph bugs, not a claim that the entire repository is green:

- `pnpm run typecheck` remains blocked by the existing **TS2554** in `tests/tocktutor-gallery-palette-proof.test.ts:26`. The new proof test adds no type error. Existing repair tracking is `tockteam-uykr`.
- `PATH="$PWD/.stage/node-runtime/bin:$PATH" pnpm test` under reviewed Node **24.20.0** reported **2176 passed / 33 failed / 15 skipped, 2224 total**, at that gate checkpoint. Failures comprise existing UI/Gallery checks, three historical-runner checks, and repeated Raycast API-input expectations. This checkpoint preceded the final linked-focus refinement and fourth helper safety case; it is not a final whole-repository passing gate. The default Node 24.21.0 run had additional runtime-qualified Cache failures, not confirmed Raycast bugs.
- `pnpm run test:tocktutor` stops at filesystem-watcher timeouts in the unchanged runtime tests. Reviewed-Node rerun: **295 / 297 passed**, two watcher timeouts; the atomic-replacement case also timed out in isolation. Later recursive packages were not reached. No watcher/Host repair was attempted.
- React Doctor scanned **219 files**, reporting **121 candidates** (two errors and 119 warnings) across the existing Workbench. Its initial changed-scope run timed out; the full local scan used `--no-score --no-supply-chain`. No numeric score or regression claim is made. These broad candidates were not automatically treated as confirmed graph defects or used to justify unrelated edits.
- Whole-file whitespace checking includes an unchanged returned palette line in `route.tsx:6672`. It was not repaired under the graph scope.
- Installed packaging, native shortcuts/window geometry, full SDK, and human visual acceptance are **not** established by this isolated source/runtime proof. CSS geometry is emulated, and no installed app was replaced.

## Ownership and Handoff

Owned product changes are limited to Workbench `settings.ts`, `graph.ts`, `route.tsx`, `note-graph.tsx`, and `linked-note-pane.tsx`, plus the new graph-filter test and connect-only proof helper/safety test. Other returned Workbench changes were preserved.

The initial 2693-file baseline census showed **2659 unchanged**, five owned source changes, 21 standard generated changes, seven explicitly authorized peer source-only Detail-window changes, and one prior peer helper change matching its returned freeze. **No unexplained change remained.** All six frozen reliability report/proof/helper hashes matched; HEAD and Git index remained unchanged. No Gallery, AGENTS.md, user-owned source, Git staging, commit, or push repair was performed.

Exact hash/mode/size/mtime/ctime handoff census:

```text
/tmp/tocktutor-graph-filters.noindex-HbbSWz/final-return-census.json
```

Task tracking is `tockteam-4on8`; implementation and scoped Desktop proof are verified. Broader gates remain separately qualified above. Restart the development Electron app from this checkout to see the new controls; the installed application has not been updated.
