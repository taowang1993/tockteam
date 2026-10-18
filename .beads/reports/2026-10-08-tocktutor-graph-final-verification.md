# Graph Final Verification and Next Recommendation

## Result

**Desktop verification remains blocked; no screenshots were published.** The implemented path queries and ordered color groups passed the focused source checks, but the rendered checks found an error-text contrast failure. A later final query check also timed out and is not yet classified as a product or verification-driver problem. `tockteam-nq5v.5` and the epic remain open.

This pass kept Graph product source, generated outputs, prior evidence, Gallery, AGENTS.md, and the Git index protected. It changed only the new query proof helper and its safety test: contrast samples are retained, and values below 4.5:1 or not finitely measured cannot pass. No next feature was implemented.

## Confirmed Findings

**Total: 1 newly confirmed Graph finding, unresolved.** Historical findings in the earlier implementation report are not recounted here. The timeout and broader gate failures are separate below.

1. **P2 — Invalid Graph filter text misses the required contrast in built-in Light.** Affected surface: Workbench `src/graph-settings.tsx` (`Filter Graph` and its inline error), using the shared `plugins/ui/src/field.tsx` destructive-text recipe and `plugins/skins/src/client/tailwind.css` semantic mapping. Actual foreground `rgb(236, 19, 19)` over `rgb(255, 255, 255)` measured **4.497629938189608:1**, below **4.5:1**. Impact: ordinary validation text fails the readability contract; a rounded 4.50 is not acceptance. **Status:** reproduced in the isolated production Desktop; product source was read-only, so no palette or UI repair was made. The proof safety regression passed RED → GREEN and preserves this failure rather than accepting it.

## Checks and Evidence

Fresh focused checks passed:

- Six Graph/linked-pane Vitest files: **121/121**.
- Owning Workbench `tsc --noEmit`: passed.
- Query/filter/capture proof-safety tests after the helper change: **16/16** (the initial unchanged batch was 15/15).
- Built-output Graph/settings Node tests: **8/8**; these test the existing generated snapshot, not a fresh rebuild.
- Existing build-manifest check: passed. No new nested/root build or installer was run in this read-only product pass.

Exact commands used the staged Node at `/Users/taowang/projects/tockteam/.stage/node-runtime/bin/node`. From the Workbench directory:

```sh
node node_modules/vitest/vitest.mjs run \
  tests/route-graph-queries.test.tsx tests/route-graph-color-groups.test.tsx \
  tests/route-graph-filters.test.tsx tests/route-graph-reliability.test.tsx \
  tests/route-linked-panes.test.tsx tests/note-graph.test.tsx \
  --environment jsdom --no-cache --configLoader native \
  --maxWorkers 1 --no-file-parallelism
node node_modules/typescript/bin/tsc --noEmit
```

From the repository root:

```sh
node --test tests/tocktutor-graph-queries-proof.test.ts \
  tests/tocktutor-graph-filters-proof.test.ts tests/tocktutor-capture.test.ts
node --test plugins/tocktutor/packages/tockteam-tocktutor-workbench/tests/graph.test.ts \
  plugins/tocktutor/packages/tockteam-tocktutor-workbench/tests/settings.test.ts
node scripts/tocktutor-build-manifest.mjs --check
node node_modules/typescript/bin/tsc --noEmit
```

The last command **failed** with TS2554 at `tests/tocktutor-gallery-palette-proof.test.ts(26,63)` (expected 0–2 arguments, got 3). That unchanged failure and the earlier root test failures remain outside this pass; there is no whole-repository green claim.

### Rendered Observations

The fresh matrix used the real isolated Desktop/Host, owned CDP, and witnessed the exact copied executable clients. It checked Global query membership, post-filter Orphans, quoted paths, first-match/reorder/recolor/delete/undo behavior, main/linked color synchronization, Local source accent, real Host draft acknowledgement, reload recovery, and original Hub bytes/active-tab Unsaved ownership before the failure.

All eight Default/Navy/Jade/Ember × Light/Dark appearances were sampled with the app appearance opposite the system appearance. Their recorded geometry, keyboard focus, pane containment, and input/text overflow checks passed. Seven appearances met measured text contrast; built-in Light did not. The 780px narrow sample passed containment and overflow checks. This is an incomplete proof, not blanket accessibility or appearance acceptance.

Three private canonical captures per attempt were 1512 × 949 CSS pixels at DPR 2, producing 3024 × 1898 PNG pixels, on `/tocktutor/Hub.md`, explicitly built-in dark with no root/body skin. The fourth error capture was never completed. The incomplete set was not published or added to Gallery.

**Unresolved verification concern:** the matrix timed out waiting for `Graph Nodes (1)` at the final `path:Folder` check. It did not retain the final scope/checkbox/query state, so the cause is undetermined. Earlier Folder 1-node/0-link checks passed. Do not count the final timeout as a confirmed product bug or weaken its expected count. A future run should record that state and explicitly establish the case's Global/Orphans inputs.

### Cleanup and Limits

All verification launches used `extended_display` on non-main display 52, preserved HOME, isolated app/profile/vault data, and mock Keychain. No native chooser, user-app attachment, shell GUI launch, or foreground control was used. The three actual `extended_display.stop` results were recovered from this session's execution log and retained without alteration: root 95349 stopped 31 recorded identities at 20:53:03.338Z; root 96913 stopped 34 at 21:00:29.246Z; root 98713 stopped 37 at 21:08:45.659Z. Every response has `stopped: true` and `remaining: []`. Fresh signal-zero reconciliation found all 102 recorded Desktop identities, 14 journalled command roots/groups, and the stopped headless display-inspection root absent: **117 PID probes and 14 group probes, all ESRCH**. The current unknown-launch-ID status was not used as cleanup evidence. Shell process enumeration returned EPERM, so unknown system-wide descendant containment for headless command wrappers is not claimed; no foreign missing-PID job's cleanup or acceptance is inferred.

The verification roots were 95349 (initial proof), 96913 (contrast diagnostic), and 98713 (full matrix). Geometry was emulated, not native-fit acceptance. Installed/full-app/native-effect/release and human visual acceptance remain unestablished.

Private logs and first cleanup receipt:

```text
/tmp/tocktutor-graph-final.noindex-Eayn0j
/tmp/tocktutor-graph-final.noindex-Eayn0j/attempt1-cleanup.json
/tmp/tocktutor-graph-final.noindex-Eayn0j/recovered-owned-stop-receipts.json
/tmp/tocktutor-graph-final.noindex-Eayn0j/reconciled-cleanup.json
```

The pre-report census compared 2,964 original file tuples: 2,961 were unchanged; the two query proof/helper-test paths were owned changes, and `scripts/user-raycast-open-action-proof.mjs` matched peer `01a11737`'s actual Source2 return. That peer's new trash-proof test is also externally owned and untouched. The new report is the sole additional owned repository file. HEAD stayed `41bee1024197498ee72003fc43717959c2c72b22`; the index stayed empty. No commit, staging, push, restoration, or prior evidence rewrite was performed.

Private diagnostic and incomplete matrix:

```text
/tmp/tocktutor-graph-final-probe.noindex-4DGYNK/queries-proof.json
/tmp/tocktutor-graph-final-matrix.noindex-Xkp68B/queries-proof.json
```

## Recommended Next Work

The research was read in full:

```text
/Users/taowang/research/tutor/graph.md
```

**First finish this slice:** obtain exact UI ownership for the contrast repair, capture the final query state, rerun the complete Desktop proof, and publish only after all checks and owned cleanup pass. Keep wider root gate reconciliation separate.

**Next feature recommendation: zoom toward the pointer.** Scrolling over a note should zoom around the spot under the pointer rather than only the graph's center. Keep the existing zoom buttons, accessible node actions, keyboard focus, bounded zoom, and reduced-motion behavior. Check main and linked graphs at both display scales without changing note content, selection, or layout identity. Background drag-to-pan can follow as a separate small slice; node dragging and stable-position changes should wait.

Keep the existing SVG/HTML renderer and **180-node / 512-link / 32-page** limits. The research distinguishes graph data, position simulation, drawing, and interactions; it supplies no large-vault measurement that justifies PixiJS, D3, WebAssembly, a new worker, or a graph database. Measure responsiveness at admitted sizes before replacing any layer.

No new interaction, dependency, renderer, publication, or release authority is inferred from this recommendation. No product UI changed in this pass, so there is no newly approved screenshot or new Electron restart requirement from this verification-only work.
