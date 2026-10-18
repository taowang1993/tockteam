# TockTutor Graph Reliability

## Result and Scope

The requested recommendation was copied verbatim to `/Users/taowang/research/tasks.md`. The graph reliability fix is implemented, generated app files were refreshed with the user's permission, and the refreshed code passed a real isolated Electron graph check. Restart Electron to use the refreshed development app.

This is graph acceptance for a frozen development snapshot—not installed-app, native-window geometry, native-shortcut, full-product, peer Grid/commands, release, or human visual acceptance. The existing renderer and its **180-node / 512-link** limits are unchanged. Pagination is bounded to **32 pages**. No agent loop, plugin composition, authority, dependency, or data-root contract changed.

## Confirmed Findings Fixed

**Total: 3 confirmed graph findings fixed.**

1. **P2 — Global Graph silently lost connections after the first page.** A real 180-note/180-link vault returns its notes and links on separate pages; the original controller read only the first. A bounded collector now retains the eligible connections and identifies capped/incomplete results. Affected paths: workbench `src/graph.ts` and `src/route.tsx`. **Fix and verification:** initial real-inspector regression failed, then passed; Electron rendered exactly **180 nodes and 180 links**.
2. **P2 — Graph preferences left the view stale and canceled unrelated note work.** Tags, Attachments, Orphans, and Local Depth did not consistently refresh the relevant view; the shared operation counter could invalidate a pending note navigation or save. Graph requests now have their own cancellation, and graph preferences refresh/reproject the appropriate main or linked view. Existing source epoch, owner lifetime, and vault guards remain intact. Affected path: workbench `src/route.tsx`. **Fix and verification:** failing preference/navigation cases became green; the final 16-case graph suite covers pending navigation/save preservation, stale/superseded responses, disposal, paging/cursor limits, and linked depth/orphan updates. Electron verified immediate preference changes and Local Depth increasing from **4 to 9 nodes**.
3. **P2 — Main Graph View did not distinguish loading, failure, or incomplete data.** A failed load looked like an empty/unopened graph, with no meaningful retry. The main view now exposes Loading Graph, a polite error state with Retry Graph, and incomplete-result feedback. Unsupported Tags and Attachments controls are disabled in Local Graph with an explanation. Affected path: workbench `src/note-graph.tsx`. **Fix and verification:** loading/error/retry/incomplete/local-control regressions failed first, then passed; Electron exercised capped feedback and disabled local controls. The new status message met **4.5:1** contrast in all eight app theme/skin combinations, including an opposite system appearance; observed minimum **5.80:1**.

## Scoped Source Review

The implementation-only comparison uses saved pre-edit files versus source content extracted from the **actually loaded client source map**, with exact source hashes checked. It excludes inherited command/editor/tab work and later peer work:

- `src/graph.ts`: **+62 / −1 lines**.
- `src/route.tsx`: **+56 / −24 lines**.
- `src/note-graph.tsx`: **+9 / −4 lines**.
- New focused test: `tests/route-graph-reliability.test.tsx`.
- New reusable connect-only proof/fixture helper: `scripts/tocktutor-graph-proof.mjs`; it reuses the existing capture recipes, validation, binding, PNG checks, and full executable-byte witness. It never launches Electron or writes the Gallery.

The graph-only delta has **zero whitespace errors**. A separate `git diff --check` warning in an inherited `Go to Tab` command line was already present in the saved baseline and was preserved. No source was reverted or replaced. Git index, commit, and push were not touched.

### Frozen Verified Source Hashes

```text
graph.ts       0eba89af30da30c97762ed873333c873af5a398e251e59d7e66797495e604fad
route.tsx      7eb1c4a2586a472e23e0319d4efcb74a205573aa555da7cf829fbc265a8121c1
note-graph.tsx f8fe7a9120c32e5fe9219c9eb63eaa8ab6d09789e792e22fd10e1080cb4a824d
Desktop main   4344e84bb2815b9913bd651ccca776bcdca1382a90cbd59913b4beb63e50369b
Proof helper   a5ea48bd9015b72716888087e17d40b4ab579193ccf14c15065f810c6b11d9c3
```

The saved route baseline was `eda5992b73876f3f221ca29d8fcfe7d083b3f816efaefd5f8d6e537b5e0c50d4`. Original/final snapshots and logs are retained in `/tmp/tocktutor-graph-reliability.noindex-HwbgLy`. The review-only implementation patch is published alongside the screenshots.

## Verification Commands and Results

Final source gate, before releasing source/artifact custody to the separate command implementation:

```bash
pnpm -C plugins/tocktutor/packages/tockteam-tocktutor-workbench exec vitest run \
  tests/route-graph-reliability.test.tsx tests/note-graph.test.tsx \
  tests/route-linked-panes.test.tsx tests/route-panel-controls.test.tsx \
  tests/route-gallery-palette.test.tsx tests/route-next-palette.test.tsx \
  tests/route-palette-actions.test.tsx tests/route-palette-workflows.test.tsx \
  tests/route-theme-palette.test.tsx tests/route-editor-readiness.test.tsx \
  --environment jsdom
```

**314 passed / 3 failed / 317 total; 8 of 10 files passed.** All **16 graph reliability tests**, all linked-pane tests, and the additional palette/readiness suites passed. The three failures are reproduced on the saved **pre-graph** implementation, not silently excluded or attributed from assumption.

```bash
node --test plugins/tocktutor/packages/tockteam-tocktutor-workbench/tests/graph.test.ts
pnpm -C plugins/tocktutor/packages/tockteam-tocktutor-workbench exec tsc --noEmit
node scripts/tocktutor-build-manifest.mjs --check
node --check scripts/tocktutor-graph-proof.mjs
```

Results: graph engine **3/3**, workbench noEmit **passed**, generated manifest **passed**, helper syntax **passed**. Earlier authorized refresh used the workbench TypeScript/client build, manifest update, and standard `pnpm run build`; generated outputs were backed up and inventoried first. Root `client.d.ts` and `host.d.ts` stayed unchanged (`64cf689b…` / `dbcdfb17…`). The externally owned Grid helper was preserved and included in the refreshed build, without adopting its acceptance.

React Doctor **0.9.16** ran locally with `--scope full --no-score --no-supply-chain --json --yes --no-cache`; no score API or supply-chain service was used. Isolated before/after Graph UI snapshots both report **0 errors / 1 existing complexity warning**. Its complexity metrics rose from **18 / 21 / 3** to **25 / 36 / 5** (cyclomatic / cognitive / nesting). A full workbench scan reported **2 errors / 118 warnings**, so no full React quality/score acceptance is claimed. The initial single-file invocation selected no projects and was not used as verification.

## Pre-Existing and Out-of-Scope Gate Failures

**Three selected-suite failures are confirmed pre-graph check failures; their runtime impact is not asserted.** Saved and current three-case comparisons used matching automatic JSX, browser conditions, React deduplication, test selection, and JSDOM settings, without swapping live files.

1. **P2 — Root typecheck is not green.** `tests/tocktutor-gallery-palette-proof.test.ts:26` calls `buildTailwindCss` with three arguments while its declaration accepts at most two (`TS2554`). **Impact:** blocks the root type gate. **Status:** unresolved, outside graph-owned source; no helper/test/interface repair attempted.
2. **P3 — Palette inventory expectation is outdated relative to the saved implementation.** `tests/route-palette-actions.test.tsx` expects **65**, while both saved and graph-fixed implementations returned **72**. **Impact:** one regression-gate failure. **Status:** reproduced before/after; not fixed or borrowed as acceptance for later commands.
3. **P3 — Tab callback expectation omits an existing fourth argument.** `tests/route-panel-controls.test.tsx:1103` expects three arguments; both implementations pass an additional `undefined` tab ID. **Impact:** one regression-gate failure. **Status:** reproduced before/after; no callback contract changed by the graph fix.
4. **P3 — Web Viewer empty-state expectation differs from existing copy.** `tests/route-panel-controls.test.tsx:2021` expects `No supported notes found.`; both implementations render `No supported files found.`. **Impact:** one regression-gate failure. **Status:** reproduced before/after; existing user/peer copy was preserved.

These four check/interface mismatches are tracked separately as **tockteam-uykr**; graph task **tockteam-y3d2** is closed only for the scoped acceptance documented here.

Baseline/current reproduction logs are `pregraph-3-automatic.log` and `current-3-automatic.log` in the private evidence directory. Their private configs redirect only the saved graph implementation files; the first unsuccessful baseline attempt had a JSX setup error and was superseded by the valid comparisons above.

## Real Electron Evidence and Cleanup

- Launched only through **extended_display**, on non-main **display 44**, without foreground control or a main-screen fallback.
- Isolated, synthetic **180-note + 1-image** vault, empty app/profile data, preserved HOME environment, mock Keychain, no personal vault, and no bridge/graph DTO mocks.
- Captured current Desktop `main.js` and exact current executable client bodies for `@tockteam/skins` and `@tockteam/tocktutor-workbench`. The identity witness follows the actual pinned DSH debug-trailer normalization, not a substring marker.
- Canonical shots: **1512 × 949 CSS px**, **DPR 2**, **3024 × 1898 PNG**, explicit **dark**, root/body skin absent, `/tocktutor/comparison.md`. Visible modes are **Global Graph** and **Local Graph**; the Live Preview editor remains mounted behind the graph. Global **180/180**, Local **7/7** nodes/links. Fonts ready, route phase ready, no runtime errors or failed requests.
- All eight Default/Navy/Jade/Ember × Light/Dark status checks passed with app appearance opposite system appearance. These are separately recorded checks, not named-skin canonical screenshots.
- Successful app ID `d911f0f3-1bdc-4b06-a1a9-18d37ce0c6f6`, root PID **11298**. Authoritative `extended_display.stop` recorded **31 PIDs**, verified **remaining: []**, and released the display before publication.
- First run (root **9034**) successfully drew the graph but failed the verifier's exact Local Depth label selector. It was fully stopped, retained privately as a failed run, and superseded by a fresh run using the real control's accessible combobox name. No successful proof was published from that run.
- A redundant manual `ps` cross-check was blocked by the shell guard. No bypass or unknown-process cleanup was attempted; cleanup acceptance rests on the owned launch/stop evidence.
- Only the two graph-allowlisted screenshots and their proof/review patch were published transactionally to a new report directory. **No Gallery changes.** Temporary evidence remains preserved, and no verification app/server is left running by this task.

## Limits and Handoff

The new status banners apply to main Graph View; existing linked-pane loading/error/owner checks were preserved, and exhaustive linked-pane cap-feedback parity was not browser-verified. Loading/error/retry and pending-save race coverage is component/controller-based; the real app check did not force artificial network failures or save delays. Installed, launcher, Web-host, full-suite, full SDK, and human visual checks remain outside this acceptance.

After the frozen gates and private artifact copies completed, command/create/split source custody and then shared generated/output custody were explicitly released to peer `01a11598` for a separate user-authorized task. Later changes/builds are externally owned and must not be reverted or represented as covered by this frozen graph proof.

## Published Artifacts

```text
/Users/taowang/projects/tockteam/.beads/reports/2026-10-08-tocktutor-graph-reliability/tocktutor-graph-global.png
/Users/taowang/projects/tockteam/.beads/reports/2026-10-08-tocktutor-graph-reliability/tocktutor-graph.png
/Users/taowang/projects/tockteam/.beads/reports/2026-10-08-tocktutor-graph-reliability/proof.json
/Users/taowang/projects/tockteam/.beads/reports/2026-10-08-tocktutor-graph-reliability/graph-implementation.patch
```
