# Raycast Chosen-Application Opens — Simulated Responses

## Result

Added bounded explicit-application selection to `open(target, application)`, `Action.Open`, and legacy `OpenAction`. An isolated first-party command exercised current, legacy, and direct API actions through the actual child, current Manager, and existing inert renderer. Responses were simulated: **no real application, file, website, Finder operation, clipboard change, or other native extension effect was performed.**

Confirmed product findings in this bounded checkpoint: **0**. This is not full Raycast compatibility, product Main/full-app, installed-runtime, native-effect, pixel-level visual, or human acceptance.

## Behavior

- Explicit selections accept a bounded application name, bundle ID, absolute `.app` path, or an `Application` object containing a valid name and absolute path. Objects select their path; name/bundle selectors have a 256-byte limit and canonical paths a 4,096-byte limit. Unsupported or malformed selections are refused, never silently ignored.
- Local paths and file URLs resolve to private absolute targets; bounded HTTP(S) URLs are canonicalized. Relative targets resolve in the owned command workspace. Other URI schemes do not fall back to a filesystem target.
- Targets and application selectors remain in private requests, absent from inert view projections and visible content. Success callbacks retain the original target string rather than the normalized private dispatch target.
- Original owner/session/action/revision and async-context ownership remain required. Stale, duplicate, closed-owner, detached and ambient work cannot borrow another action’s finite effect slot. Callback failure never replays the native request.
- The macOS source adapter preflights local targets and selected app paths, rechecks the lease, and uses one fixed `/usr/bin/open` invocation with `-a` or `-b` and a `--` target separator. It disables shell interpretation, bounds time/output, and aborts on owner/action retirement. Native error details containing private paths are not forwarded. Existing no-application Open and browser-only behavior remain separate.

Filesystem checks do not lock identity against races. Process acknowledgement would not prove visible application rendering. A trusted extension child is not an account-level filesystem/process/network sandbox. The native invocation itself was not exercised in this checkpoint.

## Verification

All checks used independently written first-party fixtures, temporary data, and simulated dispatch.

1. Source implementation: failing public API, finite Host adapter, and input/selector checks preceded fixes; final **42/42** focused and **466/466** scoped tests passed. Scoped no-emit and private Main/renderer compilation passed. Native app discovery and real opening were not run.
2. Preview helper: intended missing command, own mode, fake adapter and mixed-mode refusal checks failed before implementation; final **5/5** helper checks and **471/471** scoped regressions passed. No-emit had **0 diagnostics**, 34 roots/415 files. Nineteen prior generator/renderer/preload outputs and eight prior Main modes remained byte-exact. Private preparation and compilation passed.
3. Guarded Electron/CDP preview: **6 simulated requests**, **4 successful callbacks**, **Root Mount 1**. It checked pending-without-callback, duplicate refusal, simulated refusal and recovery, current/legacy/direct API acknowledgement, Meta+O/Enter/Space activation, asynchronous callback rejection without replay, private targets/selectors, owner close and stale action rejection. Requests selected a path, bundle ID and name; the direct relative target resolved inside an owned temporary workspace which was removed.
4. Post-capture scoped regressions passed **471/471**, with no skips. No-emit again had **0 diagnostics**, 34 roots/415 files, 11,133,489 input bytes. No runtime or unexpected network errors were recorded.

Exact recorded verification commands:

```sh
node /tmp/tockteam-app-open-source-20261008.noindex-lTM9qh/run.mjs application-final42
node /tmp/tockteam-app-open-source-20261008.noindex-lTM9qh/run.mjs regression-final42
node /tmp/tockteam-app-open-source-20261008.noindex-lTM9qh/run.mjs typecheck-final42
node /tmp/tockteam-app-open-preview-20261008.noindex-a5e1ys/run.mjs application-proof-final
node /tmp/tockteam-app-open-capture-20261009.noindex-oVNahF/run.mjs prepare
node /tmp/tockteam-app-open-capture-20261009.noindex-oVNahF/run.mjs capture
node /tmp/tockteam-app-open-capture-20261009.noindex-oVNahF/run.mjs regression-postcapture
node /tmp/tockteam-app-open-capture-20261009.noindex-oVNahF/run.mjs typecheck-postcapture
```

These are historical evidence, not permission to rerun expired scopes or launch another app. Every new run needs current pins, its own clock and permitted launch path. Simplification, security and performance self-review were applied; no new dependency or effective React Doctor/product-wide quality gate is claimed.

## Screenshot and Cleanup

DOM evidence confirms the separately labeled **Application Open Actions — Simulated Responses** preview and the warning that files and applications are never opened. The captured state has Callback Count **4**, Last Callback **Current**, Root Mount **1**, and focus on **Open With Chosen App**.

- Built-in dark theme, no selected skin; root/body skin attributes absent.
- Emulated viewport **1512 × 949 CSS pixels**, DPR **2**; original PNG **3024 × 1898**. Actual inactive window **1366 × 994** on non-main display **52**: **not native-fit evidence**. Focus emulation did not control the foreground app, keyboard or cursor.
- The image reader omitted both the original PNG and a smaller derived review PNG. Thus the recorded DOM state and original PNG geometry are verified, but **pixel-level visual approval is unverified**. Only the original allowlisted capture is published.
- Guard run `2c9eb45a-a024-4dec-8d0e-05464c4f0ef3`, root PID **23133**, explicitly stopped with no remaining recorded processes. Inspection PID **22872** and Manager group **23335** were also absent. Capture checked **412 recorded PIDs** and **332 groups** absent; finalizer **24447** and return checker **24530** were independently checked absent after return. Fixtures and the command workspace were empty/removed.
- Capture protected **3,796 current file tuples**, including all **25 TockTutor** and **9 Raycast** returned paths, with **zero exclusions**. HEAD stayed `41bee1024197498ee72003fc43717959c2c72b22`; the index stayed empty. Existing Grid/Tag/Graph and published evidence stayed untouched.

The first scope-opener attempt compared TockTutor’s old pre-write route pin rather than its actual returned pin, and correctly refused before opening any clock or GUI. The corrected opener checked all actual returned pins plus remaining original protections, without exclusions. The failed opener’s PID was not journaled; its observed exit is distinct from the later recorded-actor audit. No unknown-actor/global containment claim follows. The peer’s older missing-PID cleanup gap and four owning typecheck blockers remain separate and unverified.

Screenshot:

```text
/Users/taowang/projects/tockteam/.beads/reports/2026-10-09-raycast-chosen-application-opens/open-actions-preview.png
```

Proof:

```text
/Users/taowang/projects/tockteam/.beads/reports/2026-10-09-raycast-chosen-application-opens/proof.json
```

Actual capture return:

```text
/tmp/tockteam-app-open-capture-20261009.noindex-oVNahF/actual-source-return.json
```

## Still Unverified

Real application discovery/selection/opening, visible native outcomes, filesystem identity races, full Desktop routing/Main/IPC, installed runtime, pinned real-extension commands, full SDK options, other appearances, native-fit geometry and pixel/human visual acceptance remain open. `Action.OpenWith`, `Action.PickDate`, remaining SDK/native/menu/provider behavior and final release gates are still required separately. Neither issue nor Goal is closed. Restart Electron only after a separately authorized product build; this isolated preview did not refresh the running product.
