# Plan: Local Graph Filters and Filtered Orphans

## Purpose

Help people distinguish notes linking **to** the current note, notes it links **to**, and connections between neighboring notes. Make the Orphans option describe the graph actually on screen after filtering.

The completed reliability work already loads bounded graph pages, refreshes preferences, protects editing/navigation, and reports loading/error/incomplete results. This plan builds on that work; it does not replace the drawing engine.

**Status: plan only.** The user requested this document, not implementation. No product source, generated output, test, Gallery, Git index, or GUI changes are authorized by writing it. Implementation requires explicit approval and a fresh source/output/display handback. The writing-command task `tockteam-v31q` currently owns overlapping Workbench files.

## Scope

Deliver these behaviors in main and linked Local Graph:

- A **Local Links** choice: **Both Directions**, **Incoming Links**, or **Outgoing Links**.
- A **Neighbor Links** option that changes connections without adding notes.
- Immediate, persisted updates with the existing source note/pane binding intact.

For both Global and Local Graph, remove newly disconnected notes after the existing path filter when Orphans is off. Keep the canvas, connection count, and accessible Graph Nodes list consistent.

### Defaults and Compatibility

This is not an automatic switch to all Obsidian defaults:

- Preserve Both Directions, current Depth, and existing Orphans preference.
- Default the new Neighbor Links preference to **on**, preserving the current display of connections between admitted neighbors. Missing/invalid new settings fall back to Both Directions/on; do not rewrite unrelated settings or user profile files.
- Use three direction choices rather than two independent switches: there is no new unsupported “neither direction” service mode.
- For the documented Obsidian comparison, explicitly select **Depth 1** and turn **Neighbor Links off**. Changing the startup depth or neighbor default is a separate product decision.
- Depth remains **1–3**; limits remain **180 nodes / 512 connections / 32 pages**.

## Evidence and Existing Owners

The primary reference is `/Users/taowang/research/tutor/graph.md`, especially Local Graph, Graph Meaning and Filters, and Recommended Order. Completed reliability evidence remains frozen in `.beads/reports/2026-10-08-tocktutor-graph-reliability.md`; do not rewrite it with new results.

Current source was inspected read-only for this plan. CodeGraph reported stale slices for `route.tsx` and `graph.ts`; those current slices were read directly rather than trusting indexed line numbers. Recheck the exact baseline after the current writer returns it.

- Workbench `src/settings.ts`: persisted preferences and normalization.
- Workbench `src/route.tsx`: main/linked requests, graph cancellation, source/tab lifetimes, derived layout and preference refresh.
- Workbench `src/graph.ts`: bounded collection, pure projection and deterministic finite layout.
- Workbench `src/note-graph.tsx`: controls, rendered connections, visible counts and accessible node actions.
- Workbench `src/types.ts` and `src/host-read.ts`: existing graph DTO/Host validation. Incoming maps to **`backlinks`**, not a new `incoming` wire value.
- `tockbot-note-runtime/src/index.ts` and `tockbot-note-vault/inspection.js`: existing authoritative, generation-bound graph service.

The service already accepts `both`, `backlinks`, and `outgoing`. Local results include each admitted node's depth and the connections between admitted nodes. There is no existing `includeNeighborLinks` request field. This plan therefore uses the existing service and a client-owned projection; it does not invent a Host flag, rescan files, or change authority.

## Implementation Decisions

### One Visible Projection

Keep the immutable raw `VaultGraphResult` and its completeness information. Derive one bounded visible projection from that result and the preferences. The controller's layout and the renderer's connections/count/list must consume the same projection.

The current renderer filters paths again and draws raw `snapshot.graph.edges`; simply filtering the layout would let it draw connections that the new policy excluded. Remove that split. Reuse `projectGraph` and existing per-pane snapshot ownership; a read-only derived projection may travel alongside the existing layout, but must not become a persisted graph store or another service/cache.

Suggested persisted fields are `graphLocalDirection: 'both' | 'backlinks' | 'outgoing'` and `graphIncludeNeighborLinks: boolean`. They remain graph preferences, so changing them must not bump the document operation counter or abort a pending save/navigation.

### Direction and Neighbor Connections

Direction selects how the existing service walks from the source note. Retain the original source/target orientation of every displayed connection; do not reverse arrows or manufacture undirected edges.

For Local Graph with requested depth `D`:

- Outgoing traversal connections have a source node depth less than `D`.
- Incoming traversal connections have a target node depth less than `D`.
- Both Directions includes either condition.
- Neighbor Links off displays only those traversal connections.
- Neighbor Links on also includes returned connections between two admitted **non-source** notes. It does not add another root-incident connection that the selected traversal did not admit, and it never expands the node set.

At depth greater than one, a valid outward walk can encounter a cycle pointing back to the source. That remains a directed traversal connection, not an error. Test this rather than assuming all displayed arrows must point away from the source.

Use the raw service depths, not a second client traversal after filtering. Reject invalid local depth metadata through the existing graph failure/retry path rather than guessing. Global Graph ignores these Local Graph preferences. Repeated-reference counting, missing-target nodes, and other node-type changes are deferred.

### Filtered Orphans

For a complete result, apply the shared projection in this order:

1. Select nodes with the **existing case-insensitive literal path filter**.
2. Select connections with both endpoints present and the applicable local direction/neighbor policy.
3. If Orphans is off, remove nodes with no remaining connection; a self-link counts as a connection.
4. Build layout, counts and node actions from this final projection.

A Local Graph source note is subject to the same visible filtering/orphan rule; its ownership stays bound even if filtering produces an empty view. Orphans on retains matching zero-degree nodes. Do not add a hidden exception that defeats the filter.

For an incomplete/capped result, an absent connection is not evidence of isolation. Retain matching node candidates even with Orphans off, preserve incomplete metadata, and explain that not all connections are available. Show this feedback in main **and linked** Graph View. Do not label incomplete input complete because the visible subset is small.

### UI and Lifecycle

Add the controls only to Local Graph settings using public `@tockteam/ui` controls, explicit visible labels, focus treatment, and existing Tailwind/DSH semantic colors. Explain Neighbor Links in one sentence; keep Global-only Tags/Attachments behavior unchanged. Do not add another stylesheet, palette, disclosure system, or animation.

Refresh main Local Graph and affected linked graphs using their own existing cancellation/lifetime checks. Do not reload Global Graph for a Local Links-only change. Query/Orphans/Neighbor changes reproject retained data where possible; a direction change requests the appropriate existing local neighborhood. Preserve pinned views, exact `sourceGroupId`/`sourceTabId`, duplicate-path tabs, unload/disposal, retries, drafts, selection and undo.

## Fixture and Acceptance Examples

Reuse the document's small synthetic Hub fixture in a private vault: Hub links to Alpha/Beta; Beta, Inbound and Archive/Hidden link to Hub; Alpha links to Beta/Gamma; Gamma and Folder/Nested link to Alpha; Island is disconnected. Keep attachment/missing/Canvas records present as background data, without claiming new semantics for them.

Each comparison independently restores its stated options:

- Depth 1, Both Directions, Neighbor Links off: **5 nodes / 5 connections**.
- Same options with Neighbor Links on: **5 / 6**; Alpha → Beta is the additional connection.
- Depth 1, Incoming Links, Neighbor Links off: **4 / 3**.
- Depth 1, Outgoing Links, Neighbor Links off: **3 / 2**; turning neighbors on adds Alpha → Beta, giving **3 / 3**, without adding Beta → Hub.
- Test depth 2 frontier connections and a return cycle explicitly. The current service returns unresolved targets separately, so do **not** claim the document's Obsidian **8/9** depth-2 count as a TockTutor expectation.
- Complete A → B graph, path filter A: Orphans off gives **0 / 0**; Orphans on gives **1 / 0**.
- The equivalent incomplete input retains A and exposes an incomplete status, not a claim that A is isolated.

Also cover rapid preference changes, rejected requests, invalid settings/depths, source navigation, closed/replaced owner tabs, disposal, pending saves/navigation, persisted reopening, empty results, self-links and both directions between the same pair. These are changed-behavior checks, not a request for whole-repository coverage expansion.

## Sequential Vertical Slices

Task status lives in Beads; this document is the behavioral plan, not a second task checklist. One source writer owns each slice. No worktrees or concurrent writers are proposed.

### Slice 1: Choose Local Link Direction — `tockteam-4on8.2`

Deliver the Local Links control, preference normalization/persistence, real request mapping, canonical connection projection and matching main/linked behavior. Initially retain the existing Neighbor Links-on behavior.

Acceptance: Both **5/6**, Incoming **4/3**, Outgoing **3/3** at depth 1 with neighbors on; unknown settings fall back safely; changing direction updates only relevant graphs and cannot cancel/save over a draft. Controller and renderer agree on the selected connections.

Likely scope: `settings.ts`, `route.tsx`, `graph.ts`, `note-graph.tsx`, new `tests/route-graph-filters.test.tsx`. Start with one public-interface RED test, implement the minimum GREEN path, then add persistence/ownership cases. Blocked by approval and `tockteam-v31q` source handback.

### Slice 2: Toggle Neighbor Connections — `tockteam-4on8.3`

Deliver the Neighbor Links control and persisted preference through the same shared projection; no new Host request field or filesystem work.

Acceptance: Both **5/5 ↔ 5/6** and Outgoing **3/2 ↔ 3/3**, without changing node membership; depth-2/cycle/invalid-depth tests pass; main/linked graph behavior and incomplete metadata remain consistent. Depends on Slice 1; uses the same focused source/test owners.

### Slice 3: Hide Newly Disconnected Notes — `tockteam-4on8.4`

Deliver post-filter orphan handling for both graph scopes and consistent empty/list/count feedback. Expose honest partial-result feedback in linked Graph View too.

Acceptance: complete A → B filtered to A gives **0/0** with Orphans off and **1/0** with it on; self-links and an empty Local Graph are explicit; incomplete input retains candidates and warns. Canvas and accessible list show the same nodes/connections. Depends on Slice 2; likely `graph.ts`, `route.tsx`, `note-graph.tsx` and filter tests.

### Slice 4: Verify the Real Desktop Flow — `tockteam-4on8.5`

After all source slices pass, obtain generated/output and current extended-display custody. Refresh via standard owners, then verify a fresh private Desktop fixture against exact current source/executable inputs. Reuse applicable existing `scripts/` helpers without modifying frozen graph or peer artifacts.

Acceptance: actual direction/neighbor/orphan controls, main/linked source following and persisted reopening work; original vault bytes and unsaved drafts remain intact; focus, narrow layout, eight app theme/skin combinations with opposed system appearance, reduced motion and errors are recorded. Canonical captures are explicit dark/no skin, **1512 × 949 CSS px / DPR 2 / 3024 × 1898 PNG**. Stop the entire owned process tree and verify `remaining: []` before publishing only newly allowlisted proof/screenshots under `.beads/reports/`. No Gallery baseline, installed-app, full SDK, or human visual acceptance is inferred.

## Verification Commands

These are future implementation commands; none were executed while writing this plan. Add the new source-importing Vitest file named above, avoiding stale `dist` output during RED:

```bash
pnpm -C plugins/tocktutor/packages/tockteam-tocktutor-workbench exec vitest run \
  tests/route-graph-filters.test.tsx tests/route-graph-reliability.test.tsx \
  tests/route-linked-panes.test.tsx tests/note-graph.test.tsx \
  --environment jsdom
pnpm -C plugins/tocktutor/packages/tockteam-tocktutor-workbench exec tsc --noEmit
```

Run each smallest failing case first using Vitest `-t`, then expand to the focused group after GREEN. Include a source-importing pure-projection case in that suite. Existing Node graph tests import `dist/graph.js`, so their result is meaningful only **after** the coordinated rebuild:

```bash
node --test plugins/tocktutor/packages/tockteam-tocktutor-workbench/tests/graph.test.ts
```

After explicit shared-artifact/installer/bin custody is arranged, use the standard owning gates:

```bash
pnpm run typecheck:tocktutor
pnpm run test:tocktutor
pnpm run build:tocktutor
node scripts/tocktutor-build-manifest.mjs --check
pnpm run typecheck
pnpm test
pnpm run build
```

These wrappers are not read-only: typecheck generates tracked Typert outputs; tests/build can rebuild shared app/UI outputs; the root suite can run installer/bin-mutating checks. Serialize them with other writers and installed smokes. Do not repair declarations by hand or skip failing cases to obtain a green report.

The previous palette/tab/empty-copy and root `TS2554` mismatches are tracked as `tockteam-uykr`. Recheck against the actual returned baseline, report any remaining failure separately, and do not fold unowned repairs into this feature. Run React Doctor for touched React code; do not claim a score without one.

Real rendered proof uses **generic Electron launched only through `extended_display`**, on the currently inspected non-main display, with app-scoped Playwright/CDP on its returned owned endpoint. Preserve HOME, isolate user data/profile/vault, use mock Keychain, never attach a user app or use raw GUI launches. Seed `skins.json` with `{"activeId":null,"fallbackTheme":"dark"}` and verify dark color-scheme and no document/body skin for canonical shots. Existing scripts must be inspected before reuse; a legacy launch path grants no authority. Run bounded and stop through `extended_display.stop` in cleanup. Tell the user to restart development Electron when implementation is finished.

## Non-Goals

No full Obsidian query grammar, query-based color groups, unresolved-target rendering, Canvas inclusion changes, repeated-link aggregation, degree sizing, arrows/force sliders, pan/zoom/node-drag/hover redesign, stable-layout overhaul or time-lapse. No worker/PixiJS/WebGL/WebAssembly migration, higher limits, graph database, new scanner, dependency, plugin/profile layer, Electron authority or Web/TUI rollout. TockTutor remains on its existing Desktop composition.

No edits to user vaults, other research documents, Gallery entries, frozen proofs, AGENTS.md, unrelated source, Git index, commits or pushes. A later user implementation request must still respect actual ownership and repository authority.

## Risks and Stop Gates

1. **Source overlap:** do not start while `tockteam-v31q` owns shared files; closing that issue is not a substitute for an explicit current handback.
2. **Misleading topology:** test directed frontier edges, cycles and incomplete input; derive render/layout/counts from one projection and never infer isolation from missing capped data.
3. **Source ownership regression:** keep exact linked tab/group identity and source epochs; no path-only substitute or broad operation cancellation.
4. **Generated/runtime mismatch:** record input/output pins and exact executable identity in new proof; builds and declaration generation need their own coordinated fence.
5. **Verification availability:** no main-display fallback, raw launch or personal-vault use. If an owned extended display is unavailable, report the blocked rendered gate rather than substituting old screenshots.

## Beads and Authority

- Planning task: **tockteam-50lc**; closes only when this document and tracker consistency are verified.
- Implementation epic: **tockteam-4on8**; remains open.
- Approval gate: **tockteam-4on8.1**; requires an explicit user implementation request.
- Sequential source/proof slices: **tockteam-4on8.2 → .3 → .4 → .5**.
- First source slice additionally depends on **tockteam-v31q** and its ownership handback.
- Existing out-of-scope gate repairs: **tockteam-uykr**; not claimed or modified here.

Writing this plan provides no feature implementation, shared-output, GUI, publication, Git or release acceptance. The next action is approval of this scoped plan, then source custody coordination—not a background build or app launch.
