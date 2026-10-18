# Focused Graph Verification: Passed

## Result

The focused real-app Graph check passed. Exactly four reviewed screenshots and their proof were published transactionally after verified process cleanup. All existing Gallery entries, Obsidian references, historical evidence and preexisting tracked work remain unchanged. Goal mode is inactive; the retired audit/approval workflow was not restored.

Graph no longer blocks starting the separate launcher task. This is not installed/release, whole-Desktop, full-SDK, native-shortcut or user visual acceptance.

## Confirmed Findings

**1 capture-check finding, fixed and verified; 0 newly confirmed Graph product bugs.**

1. **P2 — A selected Global scope was mistaken for a loaded map.** The capture recipe skipped the Global button when `aria-pressed` was already true. A newly opened Graph panel could therefore remain unloaded and the check would time out at zero nodes. A scope click also closes Settings, so the recipe must reopen them afterward. Affected paths: `scripts/tocktutor-graph-queries-proof.mjs` and `tests/tocktutor-graph-queries-proof.test.ts`. The strengthened regression failed with “A pressed scope button does not mean a graph has loaded”; the minimal fix explicitly loads Global, reopens Settings, clears the query and restores Orphans. The full fresh app check then passed using unchanged app client bytes. **Status: fixed; regression and real-app verification passed.**

No app product code, shared build, dependency or theme was changed. The existing five-second ownership-receipt check and seven-/nine-minute work/cleanup limits were not relaxed or renewed.

## Real-App Evidence

- Fresh isolated Desktop copy from current checkout outputs and staged runtime, not an installed user app or previous app/profile/vault.
- Generic Electron **42.3.0**, pinned DSH **0.1.2-rc.1**, and the staged Node binary were used. All 124 project inputs embedded in the Workbench client source map and 17 in the skin client map matched current files.
- Owned `extended_display` run **4b9973b9-e78e-4969-b4fc-34080f2c8e05**, root PID **75227**, secondary display **95**, “OpenDisplay — iPad.” Native placement reported `focused: false`. No main-screen launch, user-app attachment, native chooser, cursor control or Keychain interaction was used.
- HOME was preserved; app/profile/vault and Playwright artifact data were isolated. The profile was seeded with `activeId: null` and `fallbackTheme: dark`.
- Actual loaded Workbench and skin module frames matched every expected executable byte. Their shared served resource SHA-256 was `403a18c482d825baafa348ab5d3c681b92a7a1e7ce5b7253d59c2d30b835e735`.
- The passing check ran **21:13:03.954–21:13:12.924 UTC**. It verified literal and quoted path filters; Orphans; color precedence, reordering, black colors, delete and undo; unchanged topology and no rescans from color-only edits; linked Local Graph and active-note accent; pinning; exact unsaved source draft and vault-byte preservation; and order/draft recovery after reload.
- Invalid `path:` preserved the last valid `path:Folder` result: exactly one node, zero edges, and the visible explanation “The last applied filter is unchanged.”
- Default, Navy, Jade and Ember each passed Light and Dark checks against the opposite system appearance. Minimum sampled text contrast: **5.799289506181867:1**; minimum input contrast: **9.094534641582378:1**. All eight exceeded 4.5:1. The historical sub-4.5 Light result is not reproduced by this current run; its old report remains untouched.
- Keyboard focus, Escape focus restoration, reduced motion and a **780 × 949 CSS-pixel** narrow viewport passed the recipe’s bounds/overflow checks.
- **0 page/runtime-console errors, 0 failed requests, 0 recorded cancellations.**

## Four Published Screenshots

Each is **1512 × 949 CSS pixels**, **DPR 2**, **3024 × 1898 PNG pixels**, built-in dark, with no document or body skin. Route: `/tocktutor/Hub.md`; Workbench phase: `ready`. CSS geometry was emulated; the physical secondary window was not claimed to have those dimensions. All four images were visually reviewed before publication.

- [Path Query](2026-10-16-tocktutor-graph-queries-and-color-groups/graph-path-query.png): Global, Live Preview, 1 node / 0 edges.
- [Color Groups](2026-10-16-tocktutor-graph-queries-and-color-groups/graph-color-groups.png): Global, Live Preview, 12 nodes / 11 edges.
- [Linked Color Groups](2026-10-16-tocktutor-graph-queries-and-color-groups/linked-graph-color-groups.png): pinned Local Graph beside the unsaved Source Mode draft, 8 nodes / 10 edges.
- [Query Error](2026-10-16-tocktutor-graph-queries-and-color-groups/graph-query-error.png): invalid query with the last valid Global result retained, Source Mode, 1 node / 0 edges.

Published folder and [machine-readable proof](2026-10-16-tocktutor-graph-queries-and-color-groups/proof.json):

```text
/Users/taowang/projects/tockteam/.beads/reports/2026-10-16-tocktutor-graph-queries-and-color-groups
```

The folder contains only the four allowlisted PNGs and `proof.json`. Publication completed at **21:15:15.717 UTC**; copied hashes were rechecked. The comparison Gallery was not replaced or edited, as that was not inferred from this four-image approval.

## Cleanup and Preservation

The final `extended_display.stop` response reported **43 recorded process identities**, `stopped: true`, and **`remaining: []`**. The first failed, pre-fix app was also explicitly stopped with no remaining owned processes. No verification app, browser or server was kept running. Public proof has `cleanupPending: false` and `publication: true` and omits raw native status/display receipts.

The full tracked diff remained byte-identical to the pre-run baseline. No staging, commit, push, shared rebuild or old-evidence rewrite was performed. Disposable input aliases pointed only to the existing connect-only CLI and exact Node executable; they introduced no new browser automation or launch route.

## Exact Checks

From the Workbench directory, using clean Node 24 environments with HOME preserved:

```sh
node node_modules/vitest/vitest.mjs run \
  tests/route-graph-queries.test.tsx tests/route-graph-color-groups.test.tsx \
  tests/route-graph-filters.test.tsx tests/route-graph-reliability.test.tsx \
  tests/route-linked-panes.test.tsx tests/note-graph.test.tsx \
  --environment jsdom --no-cache --configLoader native \
  --maxWorkers 1 --no-file-parallelism
node node_modules/typescript/bin/tsc --noEmit
```

**121 tests passed; no-emit typecheck passed.** The linked-pane component test still emitted the previously observed React ref warning; the real app had no such runtime error. This warning was not silently fixed or counted as a new Graph bug.

From the repository root, with `TOCKTEAM_GRAPH_PLAYWRIGHT_MODULE` set to the exact already-installed Playwright CLI package manifest:

```sh
node --test tests/tocktutor-graph-capture-handoff.test.ts \
  tests/tocktutor-graph-queries-proof.test.ts tests/tocktutor-graph-filters-proof.test.ts \
  tests/tocktutor-graph-prepare-copy.test.ts tests/tocktutor-graph-runtime-copy.test.ts \
  tests/tocktutor-capture.test.ts tests/tocktutor-capture-artifact.test.ts
node node_modules/typescript/bin/tsc --ignoreConfig --noEmit --target ES2024 \
  --module NodeNext --moduleResolution NodeNext --types node --esModuleInterop \
  --allowJs --checkJs false --skipLibCheck \
  tests/tocktutor-graph-queries-proof.test.ts tests/tocktutor-graph-capture-handoff.test.ts
```

**53 passed, 0 failed, 0 skipped; capture-test typecheck and whitespace checks passed.** The installed Playwright artifact-failure test used an owned dummy HTTP/WebSocket server, not a browser launch.

The real-app command called the current `scripts/tocktutor-graph-capture-handoff.mjs --plan <fresh-owned-plan>` through short input/CLI aliases, with the controller TMPDIR canonicalized. Launch and full-tree stop remained exclusively with `extended_display`.

Private current-run evidence:

```text
/private/var/folders/fv/18g6fp8n0xnbycsgy4zsj7f40000gn/T/tockteam-graph-verify-20261016.noindex-x2DuWn
```

## Separate Work and Limitations

User visual approval is still pending. No native-window geometry, system shortcut/menu, installed application, whole-repository build/test, full-SDK or release acceptance is claimed. Launcher work has not started and must get its own current-build and behavior checks. The earlier blocked display report and unsuccessful attempts remain historical, not authority for another run.
