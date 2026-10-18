# Focused Graph Verification: Awaiting the Secondary Display

## Status

Graph is **not yet verified in the app**. The 121 focused component tests pass, as do 53 capture/isolation checks and both scoped typechecks. No screenshot was taken or published. Goal mode remains inactive; the removed audit/approval workflow has not been restored.

The secondary display was available initially as display 94, “OpenDisplay — iPad.” It later became unavailable. The second app launch and a follow-up display inspection both returned:

> No eligible extended display. Refusing to open on the main or mirrored display.

Reconnect the secondary display in extended, not mirrored, mode before continuing. No main-screen fallback or foreground automation was attempted.

## Confirmed Findings

**0 newly confirmed Graph product findings.** The blocked rendered checks are not evidence that Graph works or fails.

## Work Completed

- Re-ran the six focused Graph/linked-pane component suites: **121 passed**.
- Workbench `tsc --noEmit` passed.
- Confirmed that all 124 project inputs represented in the existing Workbench client source map and all 17 in the skin client map match current files, including the shared Field recipe and Graph components.
- The existing Desktop main map has two unrelated Raycast source mismatches (`src/user-raycast-manager.ts` and `src/user-raycast-contract.ts`). No shared rebuild or Raycast change was made. The isolated fixture disables Raycast extensions. This is not current whole-Desktop or launcher acceptance.
- Prepared fresh independent runtime/source copies using the existing capture helpers, with 667 source/output files, 88,546,980 copied bytes and 18,798 contained package aliases per prepared app.
- Added a small connect-only CLI to the existing artifact helper. It validates owned status, initializes private Playwright artifacts, and calls the existing Graph query proof. It does not launch an app, read session transcripts, request model reviews or publish images. Canonical and aliased invocations reject unowned plans before loading Playwright. The new regression failed with exit 0 before implementation and passes afterward.
- Final capture/isolation suite: **53 passed, 0 failed, 0 skipped**, including the installed Playwright connection-failure/artifact-cleanup test against an owned dummy HTTP/WebSocket server. That test never launches a browser.
- Capture-helper/test no-emit typecheck and changed-file whitespace checks passed. All preexisting tracked work remains byte-identical to the initial tracked diff. No staging, commit, push, gallery edit or product-source edit was performed.

Changed code:

```text
/Users/taowang/projects/tockteam/scripts/tocktutor-graph-capture-handoff.mjs
/Users/taowang/projects/tockteam/tests/tocktutor-graph-capture-handoff.test.ts
```

## App Attempt and Cleanup

The first fresh isolated app used only `extended_display`, generic Electron 42.3.0, display 94, mock Keychain and isolated app/profile/vault data, preserving HOME. Owned ID `380b7f5c-a86e-48ad-93a1-dae04c82e6d7`, root PID 64954. The native placement receipt reported `focused: false`.

The existing five-second receipt-freshness check rejected the manually transported status before any Playwright connection or Graph interaction. Its limit was not loosened. One direct scenario CLI invocation through `/var` returned without executing its main guard because the loaded module had a canonical `/private/var` path; the absence of a proof file exposed this, and it was not accepted as success. The new artifact-helper CLI handles aliased invocation and centralizes artifact setup, but its real-app happy path remains unverified.

The first app was explicitly stopped using `extended_display.stop`. The returned receipt lists 28 recorded process identities, `stopped: true`, and `remaining: []`. The later launch was refused for lack of an eligible display; its entry was not executed (`app-root.json` is absent). No successful rendered proof or screenshot exists.

Private evidence from this task only:

```text
/private/var/folders/fv/18g6fp8n0xnbycsgy4zsj7f40000gn/T/tockteam-graph-final-20261016.noindex-grfWF9
/private/var/folders/fv/18g6fp8n0xnbycsgy4zsj7f40000gn/T/tockteam-graph-capture-20261016.noindex-DSrmfx
```

Historical roots, failed attempts, reports, approvals and receipts remain untouched and are not authority for another run. A continuation needs a fresh app clock and current owned launch/status receipts, not a renewed timestamp on an old attempt.

## Exact Verification Commands

Commands used clean Node 24 environments with HOME preserved. From the Workbench directory:

```sh
node node_modules/vitest/vitest.mjs run \
  tests/route-graph-queries.test.tsx tests/route-graph-color-groups.test.tsx \
  tests/route-graph-filters.test.tsx tests/route-graph-reliability.test.tsx \
  tests/route-linked-panes.test.tsx tests/note-graph.test.tsx \
  --environment jsdom --no-cache --configLoader native \
  --maxWorkers 1 --no-file-parallelism
node node_modules/typescript/bin/tsc --noEmit
```

From the repository root, with `TOCKTEAM_GRAPH_PLAYWRIGHT_MODULE` set to the exact already-installed Playwright manifest:

```sh
node --test tests/tocktutor-graph-capture-handoff.test.ts \
  tests/tocktutor-graph-queries-proof.test.ts tests/tocktutor-graph-filters-proof.test.ts \
  tests/tocktutor-graph-prepare-copy.test.ts tests/tocktutor-graph-runtime-copy.test.ts \
  tests/tocktutor-capture.test.ts tests/tocktutor-capture-artifact.test.ts
node node_modules/typescript/bin/tsc --ignoreConfig --noEmit --target ES2024 \
  --module NodeNext --moduleResolution NodeNext --types node --esModuleInterop \
  --allowJs --checkJs false --skipLibCheck tests/tocktutor-graph-capture-handoff.test.ts
```

The component suite emitted an existing React ref warning in a linked-pane test; passing assertions are not a claim of warning-free production behavior.

## Still Unverified

The real-app Graph flow, all eight rendered appearances, exact draft/persistence behavior, the four canonical screenshots, installed/release acceptance and user visual acceptance remain unfinished. No launcher work has started. Resume the focused Graph proof after the secondary display is reconnected; retain dark/no-skin, geometry, owned CDP, full cleanup and transactional publication checks.
