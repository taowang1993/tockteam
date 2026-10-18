# Mounted Raycast Navigation Verification

## Result and Scope

Mounted, owned navigation is verified against the current four implementation source files. This is a bounded Tinycast macOS-reference / SDK 2.0.3 navigation checkpoint, not full Raycast, installed-runtime, Cache-parent, release, or TockTutor acceptance. `closeMainWindow` remains separate Host lifecycle work. No universal Store-compatibility claim is made.

The new private screen keys keep React state mounted across push/pop and prevent a new screen at the same depth from inheriting a removed screen's state. Hidden screens do not publish actions, fields, or search handlers. The visible screen owns its search callback, query, Back handle and search-clearing request. Stack depth is capped at 32. Escape clears a query first, then returns to the prior screen, and closes only at the root; bare Backspace returns while editing Backspace remains native. Root Escape also cancels a pending action through the Host.

## Confirmed Findings

Total confirmed findings: **6, all fixed**. This list covers the snapshot defects addressed by this navigation task and two defects caught in its own implementation; it is not a new repository-wide audit.

1. **[P1] Returning to a screen discarded its work.** In `src/user-raycast-child.ts`, swapping the sole rendered view unmounted the root and lost React/Form state. Fixed by retaining keyed screen containers and projecting only the visible screen. First-party source regression and actual sandboxed preload/IPC/manager proof verify a root updated while hidden and a controlled Form retaining `Remembered Form Value` after push/pop.
2. **[P2] Search state and callback ownership were global rather than screen-owned.** In `src/user-raycast-child.ts` and `src/user-raycast-renderer.ts`, queries could bleed between screens and callbacks could retain an old closure or be replaced by a hidden screen. Fixed by visible-root traversal, per-screen query state and owned projection metadata. Source checks verify hidden callback exclusion and a callback seeing updated `count=1`; real Desktop checks verify child/root queries, `clearSearchBar` and pop-to-root keep/default-clear behavior. The awaited clear rejects a failed asynchronous callback rather than claiming success.
3. **[P2] A replacement screen at the same depth reused removed state.** In `src/user-raycast-child.ts`, depth alone was not a screen identity. Fixed with monotonically unique screen keys. The source regression verifies a pop/push replacement begins at its new default; stale Back handles fail before dispatch.
4. **[P2] Escape could close a nested command instead of clearing or returning.** In `src/user-raycast-renderer.ts`, the unconditional close path skipped the visible query and navigation depth. Fixed with clear -> Back -> root-close ordering and editing-aware Backspace. Renderer regression and real app-scoped keyboard checks verify each branch without a foreground/native-popup input claim.
5. **[P2] The initial busy guard trapped Root Escape during a pending action.** In `src/user-raycast-renderer.ts`, Root Escape must remain Host cancellation rather than extension navigation. Fixed at the shared key handler. A focused regression and an actual never-completing first-party action prove Root Escape closes and awaits full child cleanup.
6. **[P2] The Back button stayed disabled after an action outcome.** In `src/user-raycast-renderer.ts`, the pending-state helper updated actions but not Back. The actual-source Desktop rerun exposed this defect; the focused check failed with `Navigation must not stay disabled after the action succeeds`. The one-line shared fix sets `back.disabled = pending`. Its GREEN renderer check and the newly fenced exact-source rerun prove Form -> Child -> enabled Back -> preserved Form.

## Fresh Checks

- Exact packaged Node 24.20.0 / SQLite 3.53.4: **213/213** navigation, renderer, Cache and existing focused source checks; zero failed/cancelled/skipped/todo. Return: `/tmp/tockteam-compat-goal-20261005.noindex-bDsHi0/navigation-native-and-cache-regression-return.json`.
- Existing bundled API/renderer/IPC/security regressions: **66/66**, no failures/skips. Return: `/tmp/tockteam-compat-goal-20261005.noindex-bDsHi0/navigation-bundled-regression-return.json`.
- Additional current source/renderer repeat: **14/14**, including fresh dynamic search closures and asynchronous search-callback rejection. Return: `/tmp/tockteam-compat-goal-20261005.noindex-bDsHi0/navigation-dynamic-and-failure-gate-return.json`. These overlap the first gate; counts are not summed as distinct tests.
- `pnpm exec tsc --noEmit`: exit 0. Scoped tracked and new-test whitespace checks: exit 0.
- Focused React Doctor diff scan: `ok: true`, zero diagnostics; no React-project score or baseline-score claim.
- All three strict-review references applied: simplification, security/hardening and performance. No dependency, new plugin/agent loop, profile root, permission bypass, or native-effect authority was added. No throughput/latency optimization is claimed.

Commands used the existing bounded `/tmp/tockteam-compat-goal-20261005.noindex-bDsHi0/run.mjs` wrapper and exact staged Node, with `--test --test-reporter=tap --test-concurrency=1`. Exact command arrays and cleanup are retained in the returns above and the published proof.

## Exact Source Binding

SHA-256 at verification:

- `src/trusted-raycast-compat-api.ts`: `d7d7d7315c375cc7364e20d0adfba8f3baca6bbc2ecd5106e27ad4d91929622f`
- `src/user-raycast-child.ts`: `b8c504cd3a283cbb24c918ee399529013ff532a458cbbf07fbd77d9a8cee68a4`
- `src/user-raycast-manager.ts`: `3bce7791ef817040553499bcdbfcc1f1f41b9a232bd2800ecb8d15e839cd9dde`
- `src/user-raycast-renderer.ts` (including the Back fix): `cf9097be67e5b95cfa2750be4d912293c7f757e5e46b4306e038a2122e874254`
- Exact public API bundle: `da863231fbd172317d3387130a2072b0e1e0ea1148225083529a166adfc009d0`; five source inputs, externals only `react`, `node:crypto`, `node:http`.
- Exact Node executable SHA-256: `9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a`.

The four implementation hashes match the harness build manifest. Only the source test was subsequently expanded, then rerun; implementation code did not change after the clean Desktop proof.

## Guarded Desktop Proof

The fresh exact-source rerun was inside the 10:39–10:49Z fence on extended display **44**, using generic Electron through `extended_display`, preserved HOME/mock-keychain and app-scoped Playwright/CDP. It used the actual first-party sandboxed preload, IPC, manager, child and inert renderer; the fixture contained independently written first-party commands. No product build/stage output, user app/account/clipboard/Keychain, third-party module, native popup or OS input was exercised.

The clean rerun passed **16 explicit flow assertions** (12 main + 4 scroll/cancellation), with no page errors. Route: `file:///tmp/tockteam-navigation-20261005.noindex-QhvLSj/app/launcher.html`. Geometry: **1512 × 949 CSS pixels, device scale 2; PNGs 3024 × 1898 pixels**. `colorScheme=dark`, root/body skin absent, renderer `require` and React globals absent. Placement receipt: display44, window1 at `{x:1512,y:96,width:1366,height:994}`, visible but not focused. CDP viewport geometry is independently recorded rather than inferred from native window bounds.

Scroll proof: `forceScrollToTop:false` preserved scroll **40**; default clearing returned it to **0**. The Back-enabled assertion passed before using Back to return to the mounted Form. Root Escape cancellation completed after both command processes had stopped.

Published screenshots (only the allowlisted two PNGs, plus proof JSON, were copied into a new directory using atomic rename):

```
/Users/taowang/projects/tockteam/.beads/reports/2026-10-05-raycast-navigation/root-return.png
```

```
/Users/taowang/projects/tockteam/.beads/reports/2026-10-05-raycast-navigation/form-return.png
```

```
/Users/taowang/projects/tockteam/.beads/reports/2026-10-05-raycast-navigation/navigation-proof.json
```

## All Owned App Roots and Cleanup

Every successfully launched owned instance was explicitly stopped. Stop receipts and a fresh ESRCH check are retained in the proof:

- `c9863a9f-8389-461d-a56e-6bed0536a463`: root7530, recorded `[7530,7532,7533,7534]`, `remaining: []`.
- `a84e75ac-6354-4d51-b4a0-7c29ca2eb095`: root8225, recorded `[8225,8227,8228,8229]`, `remaining: []`.
- `753f4b0e-f8c0-4e53-bab2-1aae9e0ddb01`: root8696, recorded `[8696,8698,8699,8700,8740,9022]`, `remaining: []`.
- `b268f07a-ac1d-4190-a099-71771d8a4450`: root9495, recorded `[9495,9497,9498,9499,9551]`, `remaining: []`.
- **Clean fixed-source rerun** `91db9aa1-9d0a-4f08-bab2-456714cffdf3`: root10275, recorded `[10275,10279,10280,10281,10323,10339]`, `remaining: []`; stopped before10:49Z.
- Failed initial ESM-top-level-await harness root7446/process group: ESRCH. Inspector PIDs7431/7433/7434: ESRCH. Private harness bootstrap/state-method/preload-adapter corrections are listed separately in JSON, not counted as product defects.

All fixture process groups in host logs and regression wrapper return lists are stopped. Playwright was detached before the final owned display stop.

## Custody and Exclusions

The complete **2,542-entry recorded tracked/source/artifact baseline** was reconciled: **1,889 exact seven-field tuples match; 6 authorized own source differences; 646 peer-attributed output/previous UI-library tuple touches; 1 peer-attributed ctime-only `bin/tockteam` touch**. All 646 immutable-return peer output hashes, sizes and mtimes match. Selected Cache, bundled-runtime, profile/style and TockTutor paths remain preserved by the new navigation work.

The bin touch was attributed by the peer to its09:55 real-checkout TockTutor installer test/pnpm linkBin `chmod`; bytes, inode, mode and mtime remain unchanged. It is an acknowledged unplanned scope touch, **not retroactive authorization**. Nothing was restored or reproduced. Ignored nested installer dependency/link metadata was absent from the baseline and is **not separately attested**.

HEAD and staged-tree delta match the navigation baseline. Fresh Git attestation reads use `GIT_OPTIONAL_LOCKS=0`. Earlier routine whitespace checks did not explicitly set this flag, and a pre-run binary index hash was not captured, so **raw Git-index/stat-cache invariance is unproven**; no false binary-custody claim is made. No staging, intentional index/HEAD mutation, commit/save, push or product build/stage operation was performed by this task.

Full compatibility, full Cache acceptance and installed-runtime gates remain open. TockTutor's human visual acceptance remains separate. Restart Electron only after the updated application is built; this checkpoint used temporary exact-source bundles and did not update the installed product.
