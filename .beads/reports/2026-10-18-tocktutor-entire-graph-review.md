# Entire TockTutor Graph Implementation Review

Read `.agents/references/tocktutor.md` and the graph package contract. This extends the earlier three-finding review in `2026-10-18-tocktutor-graph-review.md`. The implementation audit is complete; real Electron verification on the second display remains pending. The earlier component screenshot is not full-app evidence.

Product fixes, regression checks, generated package outputs, and source/output manifest are saved in `a06a5ce4`.

Tracking: `tockteam-3kj8` owns the implementation audit, `tockteam-jb1z` the pending full Electron check, and `tockteam-f5km` the separate Runtime/route test failures.

## Coverage

- **Extraction and scanning:** `tockbot-note-vault/inspection.js` Markdown/Canvas link records, safe inventory and reads, resolution, record and work budgets, Local traversal, Global combined-stream paging, incomplete states, cancellation, and public graph entry.
- **Runtime and transport:** `tockbot-note-runtime/src/index.ts` inspection creation, Runtime graph limits, generation/cancellation checks; Workbench request/result contracts and Host validation; `tockteam-note-vault-tools` schema, adapter, and generation removal. Host and renderer authority remain separate.
- **Collection and display:** Workbench `src/graph.ts`, `src/note-graph.tsx`, `src/graph-settings.tsx`, graph preferences in `src/settings.ts`, and inherited appearance tokens. Reviewed paging, node/edge identity, finite deterministic layout, query parsing, semantic filters, Local depth/direction/neighbor links, orphans, grouping, colors, drafts, Undo, viewport controls, keyboard/focus behavior, copy, and note actions.
- **Route and pane ownership:** Workbench `src/route.tsx`, `src/linked-note-pane.tsx`, and linked session ownership. Traced Workspace/palette entry, selection and pane focus, source navigation/blank tabs, save/watcher invalidation, dirty drafts, settings updates, abort/supersession, retry, vault replacement, and disposal.
- **Evidence tools:** `scripts/capture-tocktutor.mjs`, all four graph proof scripts, graph preparation/copy/capture handoff, artifact publication and shared capture helpers. Reviewed viewport, dark/no-skin baseline, route/mode, exact loaded-client bytes, runtime errors, owned CDP admission, allowlists, publication, and process cleanup. No Electron or browser was launched during this expanded audit.

Applied the review skill's simplification, security/hardening, and performance references. Independent reviewers covered backend, rendering/settings, capture tools, and the final changed lifecycle paths; the parent verified their findings and owns the fixes.

## Confirmed Findings

Total: **11 confirmed product findings, all fixed: 8 additional findings here and 3 fixed in `0d0a104b`.** No unresolved confirmed graph product findings remain in the reviewed implementation.

1. **[P2] Undo Delete overwrote another graph panel's saved colors.** Affected: Workbench `src/graph-settings.tsx`. Undo restored a whole old array, silently losing edits from another open graph panel. **Fixed:** retain only the deleted record and its position; merge it into current settings without replacing an already-restored ID. **Verified:** two real main/linked graph panels share a controller; delete in one, recolor in the other, Undo, then reopen the saved settings.

2. **[P2] Opening Graph View could leave it unloaded.** Affected: Workbench `src/route.tsx`, `openNavigation`. The selected Global scope did not trigger a request when entering through Workspace or the shared palette dispatch. **Fixed:** opening Graph View requests its current scope. **Verified:** the mounted route's Workspace → Graph View flow now makes one request and renders nodes. Existing capture recipes manually pressed scope controls and concealed this gap; their entry paths now wait for a loaded canvas first.

3. **[P2] Local Graph retained the previous note after navigation.** Affected: Workbench `src/route.tsx`, selection/focus/blank-tab paths. The active note could change while the graph still represented the old source. **Fixed:** retarget Local Graph on selection/focus, withdraw it for an unsupported or blank source, and retain stale-response guards. **Verified:** Files navigation, blank-tab clearing, and a late response from the previous note.

4. **[P2] A bound graph missed saved changes in another note.** Affected: Workbench `src/route.tsx`, `refreshRelationships`. A pinned Hub graph could omit a newly connected neighbor after saving Alpha because the graph's own source revision had not changed. **Fixed:** vault-wide relationship invalidation also reloads graph linked panes. **Verified:** a pinned Hub graph gains Island after saving an Alpha → Island link while the editor remains on Alpha.

5. **[P2] Draft typing invalidated a saved graph in flight.** Affected: Workbench `src/route.tsx`, main and linked graph loading. An unsaved edit changed the document epoch although graph data represents saved files; this caused an empty main graph or a linked error. **Fixed:** keep document identity/lifetime/vault ownership checks while allowing draft edits. Saves still supersede the previous graph request. **Verified:** delayed main and linked graph results publish saved relationships while retaining the exact unsaved draft.

6. **[P2] Runtime clipped an explicit 180-item graph request at 50.** Affected: `tockbot-note-runtime/src/index.ts`, `runInspection`/`graph`. A real root linked to 30 targets returned 31 nodes and only 19 edges, with no Local cursor to recover the other 11 edges. **Fixed:** explicit graph requests can use the existing configured result ceiling; omitted limits retain 50. Other inspection defaults and all scan/read/work limits remain unchanged. **Verified:** real Cordis Runtime returns 31 nodes/30 edges for 180, retains the default 50 behavior, and honors a configured 40-item ceiling.

7. **[P2] Saved links left the main graph stale.** Affected: Workbench `src/route.tsx`. **Fixed previously in `0d0a104b`:** reload an already-open/loading main graph through relationship invalidation. **Verified:** save and external-change regressions, superseded responses, and no scans for unopened graphs; retained by this audit's focused suite.

8. **[P2] Distinct same-line edges shared a rendering key.** Affected: Workbench `src/graph.ts` and `src/note-graph.tsx`. **Fixed previously in `0d0a104b`:** use source, target, line, syntax kind, and fragment for both collection and rendering identity. **Verified:** distinct links survive filter changes without duplicate-key warnings.

9. **[P2] Unsupported node actions appeared available.** Affected: Workbench `src/note-graph.tsx`. **Fixed previously in `0d0a104b`:** disable note/Local actions for tag and attachment nodes and Local scope for unsupported Base sources. **Verified:** unavailable actions, retained copy/display, and supported Markdown/Canvas actions.

10. **[P3] Local node navigation started two scans.** Affected: Workbench `src/route.tsx`, `openGraphNode`. Automatic retargeting and the node action both requested the same graph, aborting one scan. **Fixed during final review:** reuse and await the request started by selection. **Verified:** a delayed-remote regression asserts exactly one request and that navigation remains pending until it completes.

11. **[P3] Undo could create 17 rows in a 16-group editor.** Affected: Workbench `src/graph-settings.tsx`. Restoring a saved group ignored an unsaved draft row. **Fixed:** Undo respects the combined visible-row budget and remains available after removing the draft. **Verified:** 16 saved groups → delete → add draft → blocked Undo → remove draft → successful Undo, with persisted counts checked.

## Verification

Focused regression commands were run RED before each nontrivial fix. Final relevant checks:

```sh
# From plugins/tocktutor/packages/tockteam-tocktutor-workbench
DEBUG_PRINT_LIMIT=200 pnpm exec vitest run tests/route-graph-color-groups.test.tsx tests/route-graph-lifecycle.test.tsx tests/route-graph-entry.test.tsx tests/route-graph-reliability.test.tsx tests/route-graph-filters.test.tsx tests/route-graph-queries.test.tsx tests/route-linked-panes.test.tsx tests/route-panel-controls.test.tsx tests/note-graph.test.tsx --environment jsdom --maxWorkers=2
pnpm exec tsc --noEmit
pnpm run build

# From the repository root
.stage/node-runtime/bin/node --test --test-name-pattern='local graph honors the Workbench 180-item limit through Runtime' plugins/tocktutor/packages/tockbot-note-runtime/tests/loader-composition.test.ts
.stage/node-runtime/bin/node --test --test-name-pattern='loads deterministic bounded Global and Local Graph projections' plugins/tocktutor/packages/tockteam-tocktutor-workbench/tests/route.test.ts
.stage/node-runtime/bin/node --test plugins/tocktutor/packages/tockteam-tocktutor-workbench/tests/host-read-transport.test.ts
.stage/node-runtime/bin/node --test tests/tocktutor-graph-filters-proof.test.ts tests/tocktutor-graph-queries-proof.test.ts tests/tocktutor-graph-prepare-copy.test.ts
pnpm -C plugins/tocktutor/packages/tockbot-note-runtime exec tsc --noEmit
pnpm -C plugins/tocktutor/packages/tockbot-note-runtime run build
pnpm -C plugins/tocktutor run validate:parity
node scripts/tocktutor-build-manifest.mjs --write
node scripts/tocktutor-build-manifest.mjs
git diff --check
```

The focused component suite passes **278 tests in 9 files**. The Runtime graph regression, built graph route check, **11 Host tests**, **16 capture-tool tests**, both typechecks/builds, parity, manifest, and whitespace checks pass. The graph route fixture was corrected to give the requested Local source depth zero and to expect its existing `limit: 180`; production validation was retained.

React Doctor completed a pre-bundle changed-source scan with no new issues. After the final promise fix, focused source scans retained the same **48 diagnostic sites/rules and score 79**; those warnings concern existing route complexity, effect patterns, and sequencing and were not mechanically rewritten. A subsequent directory scan hit its 60-second budget after generated outputs changed and reported incomplete maintainability analysis; that run is not claimed as a pass.

The broader component run before the final single-request regression had **1,230 passes and one existing editor assertion failure**. Core route/graph/settings checks have **192 passes and two existing route assertion failures**. Runtime/inspection/vault/tool checks have **228 passes and two existing filesystem-watcher timeouts**. The failures are separated below; these broader suites are not claimed green.

## Separate Existing Failures

- `tests/editor-adapters.test.tsx:52` expects the old unconditional gutter class. The current source uses the conditional line-number class. Already reproduced against unchanged code and tracked as `tockteam-ki1z`; untouched here.
- Workbench `tests/route.test.ts` expects a missing SSR New Note button and omits the existing `activeTabId: null` pane field. Both failures reproduce while substituting only `945d3bee`'s committed `dist/route.js` in memory.
- Runtime `tests/loader-composition.test.ts` has two filesystem-watcher timeouts, both reproduced in isolation and while substituting only `945d3bee`'s committed Runtime source in memory. These failures were not counted as graph defects or weakened by extending timeouts. Disposable baseline loader hooks were removed.

## Limits and Pending Desktop Evidence

- Byte-limited Global scan pages remain explicitly incomplete. Cross-chunk edges and orphan/missing classification can be partial; the implementation does not claim a complete map. Alias-only graph traversal is explicitly excluded by the vault package README. These are retained bounded-graph contracts, not confirmed bugs.
- Capture preparation witnesses exact copied/loaded client bytes, but does not independently prove those generated bytes were compiled from the recorded source snapshot. This run rebuilds the affected packages and verifies their source/output manifest; an old screenshot is not proof of the new build.
- Real Electron navigation, sidebar/titlebar appearance, second-display placement, theme/contrast screenshots, and human visual acceptance remain unverified. This chat exposes no `extended_display` control. The installed Pi tool is the supported owner for such launches; importing its private launcher would bypass the required ownership controls. No substitute component capture or gallery publication was made here.
- No root build, installed smoke, foreground control, worktree, or push was performed. Only owned TockTutor changes are saved; the other session's Raycast changes are excluded. Start or restart Electron after rebuilding its Desktop distribution to use these changes.
