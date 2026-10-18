# Plan: Graph Path Queries and Color Groups

## Purpose and Authority

Help people narrow the graph to a useful set of notes and give related notes recognizable colors. Build on the completed Local Links, Neighbor Links, filtered Orphans, and graph-reliability work without replacing the drawing system.

**Status: plan only.** The user asked for this document, not implementation. Only this new plan and its Beads records are being written. Product source, tests, helpers, generated outputs, existing reports/screenshots, Gallery, research documents, AGENTS.md, Git index, and GUI activity remain outside this request. Implementation requires explicit approval and a fresh ownership handback.

The next slice is **query filtering and color groups only**. Pointer zoom, background/node dragging, neighborhood highlighting, stable-position redesign, and performance experiments remain later work.

## User-Visible Outcome

In main and linked Graph View, people can:

- Keep using ordinary path text, or enter a small supported path query such as `path:Archive`.
- Create a color group by giving it a query and choosing a color.
- Edit, recolor, remove, and reorder groups; the first matching group wins.
- Reopen the graph with the same applied filter and group order.
- Understand invalid input without losing the last usable graph, their input, or an unsaved note.

This is a deliberately small TockTutor query subset, **not full Obsidian search compatibility**.

## Evidence and Current Owners

The research source is `/Users/taowang/research/tutor/graph.md`: query-based filtering and query-plus-color groups are separate from simulation and drawing. Its live `path:Archive` example establishes one matching group; overlapping priority was not verified. First-match priority below is a proposed TockTutor rule, not an Obsidian parity claim.

Current inspected behavior:

- `src/graph.ts`: `projectGraph` performs case-insensitive literal path matching, local connection selection, and conservative post-filter orphan removal. `layoutGraph` stays finite.
- `src/note-graph.tsx`: Filter Note Paths, folder/default coloring, folder/list grouping, graph controls, and accessible Graph Nodes actions. There is no current query-plus-color rule editor.
- `src/settings.ts`: per-vault `tocktutor.settings.v1.<opaque-vault-id>`, an existing 1 MiB settings envelope, and existing graph preferences.
- `src/route.tsx`: `graphView` supplies the canonical projection/layout; `changeSettings` reprojects retained main/linked results without a graph fetch for query-only changes. Graph-pref changes do not advance document operations.

These paths are under `plugins/tocktutor/packages/tockteam-tocktutor-workbench/`. CodeGraph previously reported stale graph slices, so current source was read directly; do not rely on its old line numbers.

`tockteam-b0u7` currently owns overlapping Workbench source and shared compiler/output/private-copy/display custody. `tockteam-6g6x` also remains open with separately scoped graph-toolbar/Gallery follow-up. Recheck actual owners before implementation; neither issue status nor a historical receipt is a new source/build/capture grant. Preserve both lanes' work.

Frozen predecessors remain historical evidence: `.beads/reports/2026-10-08-tocktutor-graph-reliability.md` and `.beads/reports/2026-10-08-tocktutor-local-graph-filters.md`, their assets and helpers. New results go into new owning report paths, never those reports or Gallery baselines.

## Decisions Proposed for Approval

### Small Query Language

Use one bounded, pure matcher for **both** graph selection and color-group matching:

1. Empty filter means all admitted graph nodes. A saved color group's query must be nonempty.
2. Bare text keeps today's case-insensitive substring matching against the already-returned vault-relative graph path/identity. Spaces and punctuation remain literal.
3. A leading, case-insensitive `path:` introduces one path term. `path:Archive` means the path contains `Archive`; this is not exact-folder-only or filesystem glob matching.
4. Values containing spaces use double quotes: `path:"Research Notes"`. Require a complete quoted value; support ordinary escaped quote/backslash syntax with bounded standard-library parsing. Unquoted path terms cannot contain whitespace. `path:` with no value, unfinished quotes, or multiple terms is invalid.
5. Only `path:` has special meaning in this version. Other bare text, including colon-containing existing identifiers such as `tag:review`, stays literal for compatibility. Helper copy states this explicitly; `tag:`, `file:`, Boolean operators, regular expressions, and content search are not claimed as supported commands.
6. Retain the existing 1,000-character query limit. Compile once per query change, not once per node. No evaluation, regex execution, new parser dependency, Host query, metadata scan, or second graph cache.

`path:` is a newly reserved prefix. An old saved value using that prefix will acquire the documented query meaning; ordinary existing filters retain their meaning. Do not rename the existing storage key or silently convert all old values into a different language.

Selection still follows the canonical pipeline: query selects admitted nodes, applicable connections are selected, complete-result Orphans removes disconnected nodes, then layout/counts/list use that same projection. Partial results keep matching candidates and their incomplete explanation. Query syntax never expands membership, increases depth, or changes completeness.

### Invalid Input and Persistence

Keep unapplied form drafts with the owning Graph panel, separate from applied settings. Valid filter changes can apply immediately, as today. Invalid edits display linked inline feedback and retain the last applied view; they must not throw, replace it with a misleading empty graph, or persist a partially typed expression.

A malformed restored query has no previous valid view to recover: show the stored text with feedback and use an explicitly explained neutral filter until corrected. Do not rewrite storage merely by loading it. A group with a malformed query/color is not applied; loading must remain bounded and honest rather than executing or inventing a replacement rule.

Use the existing per-vault settings owner. Verify that a requested applied change was actually remembered before claiming success, following the existing editor-pref readback/error pattern. On quota/unavailable-storage failure, keep the previous applied settings and preserve the user's draft with feedback. Never use a new global storage root, `.obsidian` configuration, profile patch, or vault file.

### Ordered Color Groups

Add an optional `graphColorGroups` settings field, default **empty**, containing at most **16** ordered records: stable `id`, nonempty `query`, and `color`. Bound IDs to 64 characters, queries to 1,000, and colors to validated six-digit `#RRGGBB`. Reject duplicate IDs and invalid changes through the existing settings/form boundary; preserve all valid unrelated fields. Existing oversized/malformed storage must not crash or trigger unbounded parsing or automatic repair.

Color precedence is explicit:

1. The exact Local Graph source keeps its existing semantic accent.
2. Otherwise, the first matching valid color group wins.
3. Otherwise, existing folder coloring applies when selected.
4. Otherwise, the existing default semantic node color applies.

Groups match the **visible projection**, including its existing admitted identity types; they do not introduce tag/content semantics or new node types. Group creation/recolor/reorder/deletion changes appearance only: no additional graph request, layout recalculation, membership/count change, source navigation, or viewport reset. Keep Group Nodes folder/list grouping independent from color-group precedence.

An unmatched group is valid and simply colors nothing. Deleting a winning group exposes the next match or the old fallback. Multiple rules may overlap intentionally. Use stable IDs, not array indexes, for editor keys and reorder focus.

### UI and Accessibility

Keep the existing compact Graph Settings owner and public `@tockteam/ui` components. Use **Filter Graph**, **Color Groups**, **Add Group**, **Query**, **Color**, **Move Up**, **Move Down**, and **Delete Group** labels with clear helper text. Do not invent a new sidebar, disclosure system, theme catalog, stylesheet, or color-wheel dependency.

Reuse shared inputs for query/color editing. Provide a visible validated color-code field and swatch; a standard color input may supplement it. The real app-scoped proof must be operable through the visible field without opening an OS-native chooser. Native chooser usability is a separate manual concern, not an automated/native acceptance claim.

User-selected colors are intrinsic group data, not UI theme tokens. Controls, labels, errors, focus and outlines continue to use DSH semantic tokens. Keep note labels readable and add a semantic outline where a chosen dot color lacks contrast. Show the matching group's query in accessible node information, so membership is not color-only. Do not recolor interface text using arbitrary group data.

Constrain the expanded settings/group editor to the pane with a clear scroll owner; 16 groups must not push actions beyond the viewport. Invalid drafts survive loading and disclosure toggles within the same owner. Keyboard move/delete/edit preserve predictable focus; vault/owner replacement invalidates stale edits so they cannot write into a different vault. Preserve the linked-loading focus fix, exact source-group/tab binding, source accents, note selection/history, and pending saves.

## Fixture and Acceptance Examples

Reuse a fresh copied Hub fixture: Hub, Alpha, Beta, Gamma, Inbound, Archive/Hidden, Folder/Nested, and Island, plus the existing background attachment/missing/Canvas records. Add `Research Notes/Topic.md` only for quoted-path coverage. Keep current admitted-node and repeated-reference policies unchanged; do not claim Obsidian's unresolved-node totals.

Independently restore stated options for each check:

- Complete Global Graph, `path:Folder`, Orphans on: only `Folder/Nested.md`, **1 node / 0 connections**; Orphans off: **0 / 0**.
- The same capped input retains the matching candidate and incomplete feedback with Orphans off.
- `path:"Research Notes"` selects the spaced path; ordinary `Research Notes` keeps legacy literal behavior. Case variants match consistently.
- `path:Archive` colors only visible Archive paths. It must not affect counts or add Hidden to a Local Graph whose neighborhood does not contain it.
- Two groups, first `path:Archive`, second `Hidden`, both match Archive/Hidden. The first wins; moving Hidden above it changes only the winning color. Reload preserves order. Deleting that rule restores Archive's color.
- Local source accent overrides a rule matching Hub. Nonmatching nodes retain folder/default fallback.
- `path:`, unfinished quotes, invalid colors, duplicate IDs, limit overflow, and storage failure leave the prior applied view/rules intact with feedback and retained drafts.
- Source following/pinning, duplicate-path tabs, rapid edits, loading/retry, owner replacement/disposal, per-vault isolation and pending saves remain safe. Unsaved notes and original fixture bytes stay unchanged during graph edits.

## Sequential Vertical Slices

Task state lives in Beads, not a second Markdown checklist. One writer at a time; no worktrees, branches, parallel source writers, or delegated execution are authorized by this plan.

### Slice 1: Filter Graph by Path Queries — `tockteam-nq5v.2`

Deliver the small matcher through the current main/linked projection and visible filter, including invalid drafts, per-vault persistence and honest storage failure. No color-group UI yet.

Acceptance: exact Folder **1/0 versus 0/0** examples; quoted/case/legacy/capped input; counts/layout/list agree; query-only changes do not request a new graph or disturb focus, source ownership, pending navigation/saves or a draft.

Likely scope: `graph.ts`, `route.tsx`, `note-graph.tsx`, new `tests/route-graph-queries.test.tsx` (source imports). Public matcher result is either a valid bounded path predicate or a validation error; selection and later color rules consume that same result. Start with the smallest visible-query RED test, implement GREEN, then persistence/failure/lifecycle cases. Blocked by `.1`, `tockteam-b0u7`, and explicit current handback.

### Slice 2: Create a Saved Graph Color Group — `tockteam-nq5v.3`

Create one valid query-plus-color rule, render it in main/linked graphs, remember it per vault, and expose textual membership. Keep the existing source accent and legacy fallback.

Acceptance: Archive colors only admitted matching nodes; save/reopen and storage failure are honest; malformed data never executes/crashes; topology, positions, viewport and note bytes remain unchanged. An empty new-group draft is not a committed match-all rule.

Likely scope: `settings.ts`, `note-graph.tsx`, `route.tsx` for owned-field persistence checks, and new `tests/route-graph-color-groups.test.tsx`; reuse Slice 1's matcher. A small feature component may be extracted only if needed to keep the existing panel manageable. Depends on Slice 1; own data/UI tests go RED before implementation.

### Slice 3: Manage Ordered Graph Color Groups — `tockteam-nq5v.4`

Deliver multiple stable-ID rules with edit/recolor/delete and keyboard-accessible Move Up/Move Down. First match wins; limits, fallback and stored order remain explicit.

Acceptance: overlap/reorder/delete examples pass and persist; invalid drafts do not overwrite valid rules; focus remains on the intended group. Changes remain appearance-only in both graph scopes, including live loading and narrow panes.

Likely scope: existing settings/group-editor owners and the source-importing group suite; no Host/scanner/profile changes. Depends on Slice 2. Keep this slice separate from mouse drag-reordering or a broad settings redesign.

### Slice 4: Verify the Real Desktop Flow — `tockteam-nq5v.5`

After source checks and fresh artifact/display custody, rebuild through standard owners and drive current production Graph components through a new isolated Desktop fixture. Inspect existing `scripts/` before coding proof; reuse frozen preparer/capture/current-client witness functions without changing them. If a separate scenario driver is necessary, keep it connect-only and reusable in `scripts/`, with disposable data/captures in a private `.noindex` directory.

Acceptance: actual query and group creation/edit/recolor/order/delete/reload in main/linked graphs; strict active-tab Unsaved marker and original file hashes; keyboard, invalid input, loading, narrow containers, reduced motion, and all eight built-in/theme-skin combinations with opposed system appearance. Record exact source/runtime/client pins and errors. Standard color choice is tested via the visible field, not a native dialog.

Proposed exact new screenshot allowlist: `graph-path-query.png`, `graph-color-groups.png`, `linked-graph-color-groups.png`, `graph-query-error.png`. Use new owning `.beads/reports/2026-10-08-tocktutor-graph-queries-and-color-groups/` assets plus a separate report. Canonical captures are explicit built-in dark/no skin, **1512 × 949 CSS px / DPR 2 / 3024 × 1898 PNG px**. Stop and verify the entire owned process tree before transactional publication. No Gallery replacement, installed-app, native/full SDK, or human visual acceptance is inferred. Depends on Slice 3 and explicit compiler/output/installer-bin/private-copy/display handback.

## Future Verification Commands

No product checks or GUI commands are run to write this plan. During implementation, use source-importing tests for RED rather than stale `dist` output. From the owning Workbench directory, direct local runners avoid pretest/build/install wrappers during focused iteration:

```bash
node node_modules/vitest/vitest.mjs run \
  tests/route-graph-queries.test.tsx tests/route-graph-color-groups.test.tsx \
  tests/route-graph-filters.test.tsx tests/route-graph-reliability.test.tsx \
  tests/route-linked-panes.test.tsx tests/note-graph.test.tsx \
  --environment jsdom --no-cache
node node_modules/typescript/bin/tsc --noEmit
```

Use `-t` for the smallest newly failing behavior, then expand after GREEN. Put new persistence RED checks in the source-importing suite: existing `tests/settings.test.ts` and `tests/graph.test.ts` use `node:test` and import `dist`, so run them only after the coordinated rebuild, not under Vitest. Verify the actual runner paths and React singleton against the handed-back checkout. Run React Doctor for touched React code; record coverage/limitations and never invent a numeric score.

Only after coordinated shared-artifact/installer/bin custody, run standard owning gates from the repository root:

```bash
pnpm run typecheck:tocktutor
pnpm run test:tocktutor
pnpm run build:tocktutor
node scripts/tocktutor-build-manifest.mjs --check
node --test plugins/tocktutor/packages/tockteam-tocktutor-workbench/tests/graph.test.ts \
  plugins/tocktutor/packages/tockteam-tocktutor-workbench/tests/settings.test.ts
pnpm run typecheck
pnpm test
pnpm run build
```

These are not read-only: declaration generation, recursive tests/builds, UI outputs, installer fixtures and bin relinking need exclusive custody. Never hand-edit generated output. Recheck the actual returned baseline; existing `tockteam-uykr`/watcher/other broad failures remain separate, not permission for unrelated repairs or a clean whole-repository claim.

Rendered proof uses generic Electron **only through `extended_display`**, on an inspected non-main display, and app-scoped Playwright/CDP only on the returned owned endpoint. Preserve HOME, isolate profile/user data/vault, use mock Keychain, and do not attach a user app, open a native dialog, or launch through shell/child-process helpers. Seed `skins.json` with `{"activeId":null,"fallbackTheme":"dark"}`; verify inline dark color-scheme and absent document/body skin before canonical capture. Bound the run, clean up through `extended_display.stop`, and verify no descendants remain. A legacy script grants no launch/publication authority.

## Non-Goals

No full search language, tag/content/property filtering, regex, Boolean queries, new unresolved-target rendering, Existing Files Only switch, Canvas/tag/attachment membership change, repeated-reference aggregation, degree sizing, arrows/forces/time-lapse, drag reorder, pointer zoom/pan/node dragging, hover motion, or stable-layout overhaul.

No worker, PixiJS, Canvas/WebGL, WebAssembly, graph database, larger limits, new dependency/scanner/service, Cordis/profile/plugin layer, Electron authority, Web/TUI rollout, native OS automation, installed app update, or release acceptance. TockTutor remains on its current Desktop composition and existing **180 nodes / 512 connections / 32 pages / Depth 1–3** contract.

No modification of old graph proof/helper/report bytes, Gallery entries, research files, AGENTS.md, unrelated source, Git index, commits or pushes. A later implementation approval still must respect current ownership and repository authority.

## Risks and Stop Gates

1. **Query ambiguity:** preserve bare-text behavior; explain the reserved path prefix and limited syntax. Unsupported search commands are not advertised as working; invalid path expressions retain a usable view.
2. **Split meaning:** one matcher and one visible projection govern selection, group matching, connections, counts and node actions. Never start a separate scanner or color-only membership graph.
3. **Configuration loss:** stable IDs, bounded validation, persistence readback and no load-time repair; keep existing vault keys, folder fallback and unrelated editor preferences.
4. **Color-only information:** textual membership and semantic outlines/focus preserve access across themes without rewriting selected color data or creating a second palette.
5. **Owner/custody overlap:** explicit user approval and fresh peer handbacks precede any source/test/build/capture work. If an unknown change appears, identify its owner and stop before touching it.
6. **Proof availability:** no owned non-main display or current artifact witness means rendered acceptance is blocked, not replaced with old shots, a system browser, or a native app.

## Beads and Next Action

- Planning task: **tockteam-4rdb**; closes only when this document and dependencies are checked.
- Implementation epic: **tockteam-nq5v**; remains open.
- Approval/ownership gate: **tockteam-nq5v.1**; remains open.
- Sequential slices: **tockteam-nq5v.2 → .3 → .4 → .5**; remain open.
- First source slice also depends on **tockteam-b0u7**; a closed task does not replace explicit handback. Check the separate **tockteam-6g6x** graph-toolbar/Gallery owner as well.

Next action: approve this scoped plan, obtain the actual returned source/artifact baseline, then begin Slice 1 with its failing test. Writing the plan starts none of that work.
