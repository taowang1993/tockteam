# Raycast Detail Tag Controls — Owned Component Proof

## Result and Scope

The existing first-party preview helper now verifies `Detail.Metadata.TagList.Item.onAction` controls in an isolated Electron renderer on extended display51. The public API generates the inert fixture shape; a simulated first-party bridge supplies callback outcomes. This is **component behavior evidence**, not a real selected extension, real child/Host transport, full-app, native-effect, installed, SDK-wide or human visual acceptance.

The earlier source-only callback checkpoint remains separate: four production paths and three Detail test files were unchanged during this proof phase. No Markdown, images, metadata icons/colors, native/account effects, root/nested build, staging, installer, Git/index or Gallery work occurred. `tockteam-qwzg.8.8`, `.8.8.3`, `.8.8.4` and the overall compatibility goal remain open; no issue closure follows.

## Verified Behavior

- Native Shift+Tab reaches the **Count Tag** button. Current-tag focus survives a content-only patch.
- Enter activates a count callback; the pending button disables, refuses a duplicate native click, then re-enables after its explicit outcome.
- Space activates **Retry Tag**. The first simulated failure appears as **Fixture Retry Failure**; retry remains available and a later Enter succeeds.
- **Show Item Detail** opens the selected-row layout; selecting **Second Item** retires the old tag control. Clicking that detached control sends no event; the second item's Space activation increments only its counter.
- **Back** restores standalone Detail. Six fixture events retain the expected current session/revision/handle shape.
- Callback tags remain native buttons; **Static <b>Tag</b>** stays inert literal text. **<script>Not Executable</script>** remains literal metadata. No active script/image/iframe/SVG/link occurs in the content.
- Tags remain inside the480CSS-pixel narrow panel. The canonical final capture explicitly restores1512×949CSS,2×,3024×1898PNG, built-in dark appearance and no active skin, even with light system emulation.
- Exact loaded fixture JavaScript bytes match the124836-byte prepared bundle. All four browser source inputs are pinned; no React browser import or extension code execution occurs. The actual six staged DSH theme sheets are pinned and match `dsh-source.json` (`0.1.2-rc.1`).
- Runtime errors, failed requests and unexpected resource requests are all empty. The component is disposed before the browser connection closes.

## Verification Commands

Reviewed Node: `/Users/taowang/projects/tockteam/.stage/node-runtime/bin/node` (`24.20.0`).

```sh
.stage/node-runtime/bin/node --test --test-isolation=none tests/user-raycast-detail-api.test.ts tests/user-raycast-detail-limits.test.ts tests/user-raycast-detail-renderer.test.ts tests/user-raycast-detail-proof.test.ts
```

Result: **68 passed,0failed,0skipped** (all67Detail source checks plus the new helper check).

```sh
.stage/node-runtime/bin/node node_modules/typescript/bin/tsc --ignoreConfig --noEmit --incremental false --target ES2024 --module NodeNext --moduleResolution NodeNext --jsx react-jsx --lib ES2024,DOM --types node --allowImportingTsExtensions --strict --noUncheckedIndexedAccess --exactOptionalPropertyTypes --skipLibCheck src/trusted-raycast-compat-api.ts src/user-raycast-child.ts src/user-raycast-manager.ts src/user-raycast-renderer.ts tests/user-raycast-detail-api.test.ts tests/user-raycast-detail-renderer.test.ts tests/user-raycast-detail-limits.test.ts tests/user-raycast-detail-proof.test.ts client.d.ts host.d.ts
```

Result: **zero diagnostics**. This is not the broader root typecheck; the previously reported rootTS2554 and unrelated inherited command-inventory mismatch remain unaccepted.

Private preparation/capture used only the existing helper:

```sh
.stage/node-runtime/bin/node scripts/user-raycast-grid-proof.mjs prepare --evidence /tmp/tockteam-detail-visible-20261008.noindex-WkxN4w/retry
.stage/node-runtime/bin/node scripts/user-raycast-grid-proof.mjs capture --evidence /tmp/tockteam-detail-visible-20261008.noindex-WkxN4w/retry
```

The app was launched **only** through `extended_display` using the generic Electron42.3.0 runtime and the private CJS dynamic-import entry. No raw app, user-app attachment, active cursor/keyboard, main-display fallback, native dialog or Keychain access occurred. The helper reuses the reviewed owned-CDP/geometry/PNG binding, denies window opens/navigation/permissions and keeps external resources unavailable.

## Confirmed Findings and Fixes

Total confirmed findings: **1 harness finding;0confirmed production findings**.

1. **P2 — The new simulated navigation adapter expected the wrong event shape.** Impact: the first preview could not return from selected-row Detail and produced an unhandled fixture error, so it correctly failed publication. Affected path: `scripts/user-raycast-grid-proof.mjs`. The real renderer sends `eventId: 'back'` with `kind: 'action'`, not `kind: 'back'`. Status: fixed with one adapter condition after a failing real preview and a new failing helper flow; the helper regression and fresh owned Electron retry pass. No production source was changed to make the fixture pass.

Setup rejection, not a product finding: the initial `.mjs` top-level-await entry was incompatible with the guard bootstrap's synchronous require. Its known root93187was observedESRCH with zero window events; unknown descendants were not verified. A CJS dynamic-import adapter stayed within the same guarded launch protocol and unchanged work clock. Failed captures and their PNG remain private/unpublished.

## Publication, Ownership and Cleanup

Only `detail-tag-preview.png` and `proof.json` were allowlisted. Hashes, exact geometry/mode/theme, loaded bytes, successful checks and matching cleanup were validated before exclusive publication; `proof.json` was linked last. No historical screenshot or report was overwritten.

Published evidence:

```text
/Users/taowang/projects/tockteam/.beads/reports/2026-10-08-raycast-detail-tag-controls
```

Private audit/logs:

```text
/tmp/tockteam-detail-visible-20261008.noindex-WkxN4w/final-return-census.json
```

Accepted run: owned ID `d9759589-d1cd-404c-853e-3375efb93b3c`, root94171; the tool's recorded four-process census94171/94173/94174/94175stopped with `remaining: []`. The failed capture's recorded root93475tree also stopped. Including recorded producer/wrapper/fixture PIDs, **69known identities were independently observedESRCH**. These receipts cover recorded actors only, not strict unknown-descendant, memory or broker-crash-independent containment.

The fresh2712-pin editor return was independently checked before work. Final audit preserves2711byte/mode/size/mtime/ctime tuples; the only existing-path change is the owned preview helper, plus the new owned helper test. The editor report-only tail also matches. Current callback7 and all other prior Raycast inputs, Graph/editor sources/tests/proofs, Gallery, AGENTS and shared generated outputs remain unchanged. HEAD41beeand the empty index remain unmodified. Source/capture deadline03:42Z and closure03:47Z were not renewed.

## Remaining Requirements

The screenshot confirms the isolated controls only. Full-app typography, all product palettes, native-window geometry, real Host/child integration, installed behavior and human visual approval are unverified. The canonical viewport/DPR is explicitly emulated and recorded, not a native-window-size claim. Existing root command-inventory/alias-input failures are separate and were not repaired or hidden by this68-test scope. The prior201-test source cohort is not reasserted as fresh evidence for this helper change.

Next required Detail work is CommonMark rendering, metadata links/icons/colors and validated images, followed by the remaining owner-approved compatibility ledger and final coordinated command/effect/installed gates. Restart Electron after an updated product build is ready; this component proof does not install or replace the running application.
