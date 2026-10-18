# Graph Source Save and Recorder Diagnosis

## Result

The requested local Graph-only source checkpoint is committed as **`dcc37850e1a576f06ecfaceabb8bbb5e43570a8d`**, `feat(tocktutor): save Graph queries, filters, and color groups`. No push occurred. The recorder investigation followed the commit; no new operational attempt was started.

Graph remains **INCOMPLETE**, `tockteam-nq5v.24.10` remains **BLOCKED**, Launcher remains **HELD**, and screenshot publication remains **WITHHELD**. This report does not establish runtime acceptance, original command execution extent, recorder health, owner-tree/host closure, loaded images, or atomic OpenSSL consumption.

**Confirmed diagnostic findings: 1. Confirmed Graph product bugs from this investigation: 0.** The exact predicate that rejected the consumed run is still unknown.

## Source Checkpoint Scope

The commit contains 12 source/test files, 1,519 insertions and 66 deletions, limited to the workbench's Graph implementation and regression coverage:

- `src/graph.ts`, `src/note-graph.tsx`, and new `src/graph-settings.tsx`.
- Selected Graph-only changes in `src/route.tsx`, `src/settings.ts`, and `src/linked-note-pane.tsx`.
- Six Graph test/fixture files: `graph-preferences-fixture.tsx`, `note-graph.test.tsx`, `route-graph-color-groups.test.tsx`, `route-graph-filters.test.tsx`, `route-graph-queries.test.tsx`, and `route-graph-reliability.test.tsx`.

All paths above are under `plugins/tocktutor/packages/tockteam-tocktutor-workbench/`.

The mixed-file selection was independently audited, then reviewed and applied to Git's index against original HEAD `41bee1024197498ee72003fc43717959c2c72b22`. It contained 26 unique, nonoverlapping replacements. Two newly added test files used staged-only assertions against the already-existing `pagePreview` preference rather than pulling unrelated new editor preferences into the commit. Their working versions were not rewritten.

Unrelated editor preferences, Backlinks changes, folder creation, attachments, palette work, recovery, Raycast work, shared UI changes, generated bundles/declarations/maps, manifests, gallery/screenshots, verification machinery, and existing reports were excluded. The existing base linked-pane tests were used unchanged in the verification fixture.

All 2,914 pre-existing working-file nine-field tuples were verified unchanged before the commit. No working source file was edited. Mixed-file and test differences intentionally remain outside the checkpoint. The index was empty after the commit. Generated outputs were neither rebuilt nor committed; this is not a packaged or installable-runtime verification claim.

## Focused Source Checks

A disposable ordinary data fixture was archived from the original base and overlaid with exactly the reviewed index contents. Existing dependencies were linked without installation. This was not a worktree, app, SDK session, or new verification owner.

**119/119 tests passed across six Vitest files**, including the unchanged base linked-pane regressions. The successful command, after the existing wrapper's SHA pin and inert precheck, was:

```sh
cd /private/var/folders/fv/18g6fp8n0xnbycsgy4zsj7f40000gn/T/graph-save-investigate.noindex-ZpJwY7/staged-fixture/plugins/tocktutor/packages/tockteam-tocktutor-workbench
/bin/bash -p /private/var/folders/fv/18g6fp8n0xnbycsgy4zsj7f40000gn/T/graph-assignment-v2-source.noindex-XqM4sd/run-node.sh node_modules/vitest/vitest.mjs run tests/route-graph-queries.test.tsx tests/route-graph-color-groups.test.tsx tests/route-graph-filters.test.tsx tests/route-graph-reliability.test.tsx tests/route-linked-panes.test.tsx tests/note-graph.test.tsx --environment jsdom --no-cache --configLoader native --maxWorkers 1 --no-file-parallelism --reporter dot
```

The first fixture run failed during import setup, before executing tests, because the archived shared UI lacked the base root `tsconfig.json`. Adding that unchanged file from HEAD to the disposable fixture resolved setup; no production code was changed to obtain the passing result. The passing run also emitted a React ref warning from the unchanged shared `ToggleGroupItem`; it was not a clean-console or runtime acceptance check.

React Doctor 0.9.17 was run locally on the fixture before and after overlay, with scoring and supply-chain checks disabled. The base scan reported 2 errors and 100 warnings. The staged scan compared against that baseline reported **one additional static error**, `no-ref-current-in-render` at `src/note-graph.tsx:31`. This is not a clean React Doctor result, and no numerical score or score-regression claim is made. An earlier file-path invocation yielded no analyzed projects and is not counted as coverage.

`git diff --cached --check` passed. No product build, dependency installation, full repository gate, installed smoke, Electron/browser run, visual verification, or screenshot capture was performed. Those omissions are not counted as product bugs.

## Recorder Investigation

The consumed public run remains `5e5c6ed9-03ee-4e5f-8d39-14d85631aba8`. Its reported failure remains exactly:

```text
guarded_bash failed (exit 1): Graph evidence recording failed: Call Admission or Session Binding Failed
```

Source review located the message at `scripts/tocktutor-graph-tool-evidence.mjs:204`, in the `tool_call` catch, not the result-validation catch. That catch covers call-envelope validation, approved-input serialization/digest validation, owner/session metadata checks, evidence-directory creation, directory identity checks, and filesystem/helper exceptions. The message therefore does not itself identify a session mismatch or a failed readiness command.

The investigation read source, planned inputs, and existing bodyless metadata only. It did not read an operational session/log body, reconstruct a raw tool-event wrapper, execute a frozen program, invoke Native/SDK management, probe owners/PIDs/control sockets, or change a safety check.

### Confirmed Finding

1. **P2 — The recorder discards the admission rejection's specific cause.** **Impact:** a failed first admission can leave only the aggregate public message, so saved non-body metadata cannot distinguish a wrong call/input from owner/session checks or a filesystem failure. **Affected paths:** `scripts/tocktutor-graph-tool-evidence.mjs:190–204` catches the original exception without retaining its predicate; `:154–160` can attempt a generic failure receipt only after `outputIdentity` exists, and suppresses receipt-write failure. The separate binding observer is not evidence that this recorder's admission succeeded. **Status:** confirmed by source review and five disposable synthetic checks; not repaired. A separately approved future improvement could retain bounded, redacted predicate codes without relaxing any admission condition or modifying a consumed root. Missing `failed.json` is not proof of a particular phase, recorder health, or absence of a later failure.

### Source Consistency and Synthetic Checks

The frozen recorder and session-binding helper were byte-identical to the repository copies. The saved task exactly matched the proposed invocation's task. Both planned tool-input digests matched their frozen recorder manifest:

- Readiness: `ca396db51452e10633f90a0561d198b73bfa7d642fe183b3ff6640253115edd5`.
- Inspect: `c657b1fb75b0c09336a2e69d1eae038008dc7b5beb51082848efaf2b34ddafd6`.

This rules out a mismatch between those **planned source documents**, not a mismatch in the unavailable actual call. Saved binding metadata has the same intended session root, but proves only the separate binding observer's historical observation. No actual first-call envelope/input or persisted raw rejection receipt is available in the permitted evidence.

Five synthetic checks passed against byte-identical copies of the helpers. An exact synthetic call was admitted; changed input, reordered but deeply equal JSON keys, a wrong owner cwd, and an invalid direct-call ID each produced the same exact aggregate failure with no evidence directory. These were direct callbacks on a plain fake event registry with new disposable empty metadata files. They did not run a real tool or use an operational session.

Ordinary `JSON.stringify` makes the input digest sensitive to key order. That is a demonstrated rejection condition, **not the identified cause of the consumed run**, not a confirmed Graph bug, and not permission to canonicalize or weaken the approved-input check.

The exact synthetic command, after the wrapper pin and inert precheck, was:

```sh
/bin/bash -p /private/var/folders/fv/18g6fp8n0xnbycsgy4zsj7f40000gn/T/graph-assignment-v2-source.noindex-XqM4sd/run-node.sh --test /private/var/folders/fv/18g6fp8n0xnbycsgy4zsj7f40000gn/T/graph-save-investigate.noindex-ZpJwY7/recorder-admission.test.mjs
```

Local source-consistency output:

```text
/private/var/folders/fv/18g6fp8n0xnbycsgy4zsj7f40000gn/T/graph-save-investigate.noindex-ZpJwY7/recorder-source-consistency.json
```

## Unresolved Concerns and Next Boundary

- **Actual rejection cause:** unknown. Source and permitted saved metadata cannot select the failed predicate. Original actual-call metadata, if available, would require separately approved access; no session/log-body access is implied. Future diagnostic changes or runtime attempts require their own authority.
- **New static UI error:** the render-time assignment `currentOwner.current = ownerKey` is a confirmed React Doctor rule violation, but an actual behavior bug was not reproduced. An abandoned render could potentially cause still-committed query/color handlers to reject valid changes. Tracked separately as `tockteam-nq5v.24.13`; no silent source fix was made, and the passing 119 tests do not prove interrupted-render behavior.
- **Runtime and visual acceptance:** all four required Graph screenshots remain absent. No source/synthetic check substitutes for genuine runtime evidence, cleanup, or user acceptance. Do not restart Electron on the strength of this source checkpoint; no build or new run is authorized here.

The eight historical owners `48389/8712/16495/22680/26398/40771/68781/75259`, binding-only owner `89661`, all consumed roots/receipts/review slots/clocks, and frozen baselines remain consumed and must not be revived, retried, renewed, or rewritten. The Graph commit changes the current repository HEAD only; it does not revise any historical evidence or baseline.
