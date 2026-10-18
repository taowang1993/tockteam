# List and Grid Search: Bounded Compatibility Checkpoint

## Result and Limits

Selected commands now have default/custom/explicit/legacy filtering, fuzzy title/subtitle/keyword matching, ranked matching sections with `keepSectionOrder`, empty/loading states, and 64-result pages with current row actions. Returning to a mounted screen restores its page. Search focus, caret and composition are retained; oversized commands report their finite 256-item limit (64 for the existing Kaomoji identity). No action/frame limit was raised.

This closes only `tockteam-qwzg.8.7.1` and `.8.7.2`. Selection, accessories/persistence, images, Grid geometry, Detail, remaining Forms/SDK/native/menu/OAuth behavior and final installed compatibility remain open. Tinycast `6fc6aa1b909ca24e3cd25e35c078a7c808ca34a9` and API `2.0.3` are bounded references, not universal Store coverage. No Tinycast implementation was copied.

## Confirmed Findings: 2

1. **P1 — Re-rendering a row consumed its command's lifetime item budget.** `src/trusted-raycast-compat-api.ts` / `src/user-raycast-child.ts`: one mounted row could lose its actions after repeated updates. Fixed by applying selected-command limits to visible child serialization rather than component invocation; bundled caps remain. Public 260-update regression failed before the change and now passes, as do hidden-screen and overflow checks. Guarded Desktop proof also checks mounted updates and bounded results.
2. **P2 — New controls could stay disabled after an action's visible patch.** `src/user-raycast-renderer.ts`: freshly projected buttons/search could retain pending state after the owned outcome. Fixed in the common pending-state path; focused regression and actual-source Desktop outcome/recovery checks pass. Navigation Back recovery was separately documented in the navigation checkpoint.

The six old Date/Form regression failures were **not confirmed product defects**: each stopped on `ENOENT` before its behavior assertion because it assumed new Cache entries still lived in the legacy storage file. `tests/user-raycast-form-date.test.ts` and `tests/user-raycast-form-persistence.test.ts` now read real Cache values and check exact native payload bytes. Coverage retains last-good/oversize/retired/corrupt-value protection, file modes, and both native and legacy symlink rejection. A separate cold-restore check proves old Form tuples are read without Cache initialization or migration and accepted new saves preserve exact raw and typed LocalStorage bytes. No storage/Form limit or production persistence logic changed in this correction.

## Fresh Checks

All commands use `.stage/node-runtime/bin/node`, SHA-256 `9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a`, Node `24.20.0`, SQLite `3.53.4`; no pnpm wrapper, install or shared emitting build.

- Original Date/Form subset: **15 passed, 6 failed**. Corrected and strengthened subset: **22/22 passed**.
- Final native/source regression: **308/308 passed**, zero failed/skipped/cancelled/todo. Its exact 22-file command is recorded in `collections-and-forms-native-final-return.json` below. Scope includes collection/navigation/renderer/reconciliation, Form values/editing/persistence/presentation/Date, typed/legacy storage, Cache API/admission/publication/durability, environment/view data and aliases. Counts overlap earlier checks and must not be added together.
- Bundled gate before the test-only Form correction: **54/54 passed**; no bundled production source changed afterward.
- `.stage/node-runtime/bin/node node_modules/typescript/bin/tsc --noEmit`: final exit **0**. An earlier run found two peer-owned in-progress palette errors, now fixed by that owner; neither is counted as an SDK finding. The peer's wider source remains independently owned and not accepted here.
- Scoped whitespace check: exit **0**. All three review references (simplification, security, performance) applied. No throughput, whole-repository review or effective React Doctor score claim.

Exact commands, before/after failures and final process results:

```text
/tmp/tockteam-compat-goal-20261005.noindex-bDsHi0/forms-native-baseline-red-return.json
/tmp/tockteam-compat-goal-20261005.noindex-bDsHi0/forms-native-and-legacy-green-return.json
/tmp/tockteam-compat-goal-20261005.noindex-bDsHi0/collections-and-forms-native-final-return.json
/tmp/tockteam-collections-20261005.noindex-6e3cWg/typecheck-after-peer-fix.log
```

## Actual-Source Electron Evidence

The isolated first-party command used the real API/child/manager/IPC/restricted preload/inert renderer composition, not the whole product. **23 assertions passed**, zero renderer runtime errors. Exact source hashes still matched the harness at final proof reconciliation. Capture geometry: **1512 × 949 CSS pixels, DPR 2, 3024 × 1898 PNG pixels**, explicit dark color scheme and no `data-tockteam-skin`. Isolated `skins.json` contains `{"activeId":null,"fallbackTheme":"dark"}`. Proof records route, visible state, source hashes, error evidence and screenshot hashes.

Only four allowlisted screenshots and their proof/checks were published by private-directory preparation and atomic rename. Grid filtering is shown, **not Grid tile geometry**. The inline image reader could not display the original PNG; no human visual approval is inferred.

```text
/Users/taowang/projects/tockteam/.beads/reports/2026-10-05-raycast-collections/proof.json
/Users/taowang/projects/tockteam/.beads/reports/2026-10-05-raycast-collections/default-filter.png
/Users/taowang/projects/tockteam/.beads/reports/2026-10-05-raycast-collections/grid-filter.png
/Users/taowang/projects/tockteam/.beads/reports/2026-10-05-raycast-collections/custom-results.png
/Users/taowang/projects/tockteam/.beads/reports/2026-10-05-raycast-collections/bounded-results.png
```

## Cleanup and Custody

Desktop root `18947` and fixture groups `19602`, `19994`, `20378`, `20691` independently return `ESRCH` for both PID and process-group probes. Its owned app, browser connection and inspector were stopped. Final native gate root `24253` and 256 reported detached fixture groups were stopped; no remaining group or test fixture is recorded. This is not process enumeration of unrelated user apps.

No user account, credentials, Keychain, real clipboard/native effects, unapproved third-party code, root build/stage, installed smoke, Git index/HEAD/save or push was touched. TockTutor sources/generated artifacts/gallery/reports remain peer-owned. Earlier custody reconciliation attributes shared peer output and the `bin/tockteam` ctime-only touch; attribution is not authorization or a claim of ignored dependency/link/native metadata invariance. Raw pre-run binary-index invariance remains unproven.

Full Cache/SDK/installed gates stay open. Missing early Cache recovery state still requires owner resolution; nothing was recreated or adopted. A fresh coordinated product build and Electron restart will be needed before the user's installed app sees the final compatibility changes.
