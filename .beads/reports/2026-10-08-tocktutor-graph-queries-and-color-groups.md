# Graph Queries and Color Groups: Implemented, Verification Incomplete

## Status

The query editor and ordered color groups are implemented. **This is not a fully verified or completed feature:** the new Desktop proof is incomplete, no screenshots were published, and the broader repository gates are not green. The earlier edit-tool block cleared on a normal retry after an explicit peer handback; no alternate writer or guard bypass was used.

Beads `tockteam-nq5v`: approval `.1` and implementation slices `.2`–`.4` are closed; verification `.5` remains open/blocked. Custody was explicitly returned at 05:11:57Z, before the 05:12:05Z deadline; all captures stopped before 05:02:05Z. No automatic extension is taken. After return, only private/read-only reconciliation and report/receipt bookkeeping continued.

## Implemented Behavior

- Literal, case-insensitive path matching remains compatible. A bounded query compiler adds `path:Folder` and `path:"Research Notes"`; unsupported syntax explains the problem and preserves the last usable graph.
- Main and linked graphs share the editor, matcher, saved preferences and validation. Failed storage readback preserves previous preferences and reports the failure.
- Up to 16 valid color groups are remembered per vault. The first matching group wins; Local Graph source-note accent takes priority, followed by groups and then the existing folder/default fallback.
- Groups support editing, moving, deleting and undo. Invalid drafts stay visible without being applied; malformed saved groups are ignored without silently rewriting storage.
- Settings dismiss with Escape/outside interaction and restore trigger focus. Graph limits remain 180 nodes, 512 links and 32 pages. Host/API, editor, save and source/tab authority were not expanded.

Product source is limited to Workbench `src/graph.ts`, `src/graph-settings.tsx`, `src/settings.ts`, `src/route.tsx`, `src/note-graph.tsx` and `src/linked-note-pane.tsx`. New tests are `tests/graph-preferences-fixture.tsx`, `tests/route-graph-queries.test.tsx` and `tests/route-graph-color-groups.test.tsx`. The connect-only proof and safety tests are `scripts/tocktutor-graph-queries-proof.mjs` and `tests/tocktutor-graph-queries-proof.test.ts`. Generated outputs were rebuilt normally, not hand-edited.

## Confirmed Findings

**1 confirmed finding, fixed and regression-tested.** Unverified contrast concerns and environment-blocked checks below are not counted as bugs.

1. **P2 — Restored IDs could be mistaken for inherited error entries.** In Workbench `src/graph-settings.tsx`, a valid saved group with ID `constructor` indexed a plain error object, producing an empty alert and a React function-child warning. The regression failed first; replacing the dictionary with a `Map` fixed it. Verification: the final six-file graph suite passed **121/121**, including the new saved-ID test. The final source fix has not been reverified in Desktop after the capture cutoff.

## Verification

From `plugins/tocktutor/packages/tockteam-tocktutor-workbench`:

```sh
node node_modules/vitest/vitest.mjs run \
  tests/route-graph-queries.test.tsx tests/route-graph-color-groups.test.tsx \
  tests/route-graph-filters.test.tsx tests/route-graph-reliability.test.tsx \
  tests/route-linked-panes.test.tsx tests/note-graph.test.tsx \
  --environment jsdom --no-cache --configLoader native \
  --maxWorkers 1 --no-file-parallelism
node node_modules/typescript/bin/tsc --noEmit
```

Both passed: **121 tests** and owning no-emit typecheck. Query, group creation and ordering, dismissal, and saved-ID cases have genuine RED-to-GREEN records. Final proof-safety tests passed **3/3**:

```sh
node --test tests/tocktutor-graph-queries-proof.test.ts
```

`pnpm run typecheck:tocktutor` passed earlier. After the final Map fix, `pnpm run build:tocktutor`, `pnpm run build` and `node scripts/tocktutor-build-manifest.mjs --check` passed again. These checks used the staged Node runtime where required.

Root `pnpm run typecheck` failed at the unchanged `tests/tocktutor-gallery-palette-proof.test.ts(26,63)`: TS2554, expected 0–2 arguments but received 3. Root `pnpm test` finished with **2,199 passed, 33 failed, 15 skipped, 2,247 total**. Failures are in historical-runner, shared UI/style assertions, gallery/content/palette evidence and Raycast legacy alias tests. They are not all proven pre-existing; no broad-green claim or out-of-scope repair is made. The smaller root batch passed 17/18, failing the shared-tooltip assertion. Full nested tests and React Doctor were not completed within this window.

## Desktop Proof and Cleanup

Three isolated generic Electron instances were launched only with `extended_display` on non-main display 51. Playwright attached only to each returned owned loopback endpoint. Every instance was explicitly stopped; the guard returned `remaining: []` for all recorded trees:

- `9e01c6f7-b159-4d88-b327-8d90b0f6a5f1`, root 5329: 28 recorded identities stopped.
- `7986b544-7fdf-40a1-b00f-7ba5be0ffdb2`, root 6376: 27 recorded identities stopped.
- `9a70f6ec-fb82-447a-9de3-0e8ad79efdf6`, root 7416: 40 recorded identities stopped.

The final attempt verified actual query membership, first-match/reorder/recolor/delete/undo behavior, main/linked synchronization, Local source accent and preserved unsaved source/tab ownership. Reload recovery was checked after the real Host acknowledged draft persistence; original fixture-note bytes stayed unchanged. It produced only three private, unpublished captures at 1512 × 949 CSS pixels, 2× device scale (3024 × 1898 PNG pixels), built-in dark/no skin. No page or request errors were recorded before failure.

The first attempt exposed a proof locator needing to reopen dismissed Settings after switching scope. The second reloaded before the real draft-persistence acknowledgement. Both harness issues were corrected. The third failed the first appearance contrast assertion. The sampler was corrected to composite transparent input fills over the actual panel, and now records the failing sample, but that correction **has not been revalidated**: a fresh fourth preparation timed out after 35 seconds before creating a launch entry. No fourth app was launched. Thus there is no confirmed product contrast bug, no completed eight-appearance matrix, no fourth/error screenshot and no screenshot publication.

Legacy proofs, Gallery, approved screenshots, AGENTS.md and earlier editor evidence were not intentionally updated. No commit/index/staging/push operation was taken. Known test/compiler groups are journalled privately; final signal-zero probes found all 32 journalled PIDs/groups at ESRCH. `/bin/ps` returns EPERM, so system-wide unknown-descendant containment is not claimed. The initial unjournalled test startup and timed preparation are excluded from independent full-tree acceptance.

## Evidence and Remaining Work

Private logs, RED/GREEN receipts and final return census:

```text
/var/folders/fv/18g6fp8n0xnbycsgy4zsj7f40000gn/T/tocktutor-graph-queries.noindex-JuT6ul
```

`final-return-census-corrected.json` records 2,735 pins and 685 changed tuples, including normal compiler/build outputs. All 570 protected relative pins and six absolute-key predecessor pins match. The initial raw census incorrectly joined those absolute keys and must not be used as a new baseline. Fourteen remaining initially unclassified paths have identical bytes/modes: generated `host.d.ts` has the final build timestamp; 13 package/vendor files have only changed ctime, at 05:02:11Z during the root suite's real nested installer. These metadata effects were preserved and reported for independent ownership reconciliation, not reverted. HEAD remains `41bee1024197498ee72003fc43717959c2c72b22`; the index is empty. The post-return report hash is supplied separately rather than retroactively altering the source return.

Final incomplete Desktop proof (not an approved result):

```text
/var/folders/fv/18g6fp8n0xnbycsgy4zsj7f40000gn/T/tocktutor-graph-query-proof.noindex.4dQrFNoqHk/queries-proof.json
```

A fresh explicit custody window and baseline are required before more source, build or capture work. Revalidate the corrected contrast sampler and final source, finish the full theme/focus/overflow/error-state proof, resolve or route broader gate failures, and publish only the explicit four-screenshot allowlist transactionally after all proof checks and owned cleanup pass. Keep `.5`, the epic, installed/release acceptance and human visual acceptance open. Restart Electron to load the implemented changes; no approved new screenshot is available yet.
