# Raycast Finder Actions — Simulated Response Checkpoint

## Scope

Continues `tockteam-qwzg.8.9.15` and `.16` under the full Raycast Goal. This is an independently written, bounded `@raycast/api` 2.0.3 / pinned Tinycast behavior checkpoint, **not completion of compatibility**. No Tinycast implementation or artwork was copied.

`showInFinder`, `Action.ShowInFinder`, and `ShowInFinderAction` now share private action requests. The macOS Main adapter checks the target and current owner before requesting Finder dispatch. The screenshot uses a **simulated Finder response**; Finder was never opened.

## Verified Behavior

- Public string, local file URL and UTF-8 Buffer inputs normalize to bounded absolute filesystem targets. Relative string values and URL/Buffer callback values are retained; mutable inputs are snapshotted before awaiting acknowledgement. Invalid inputs fail explicitly. Non-UTF-8 Buffer filenames remain unsupported.
- Filesystem targets and callbacks stay private: the inert action contains a label, shortcut and opaque action handle, not a filesystem path or callable extension code.
- The current action, originating asynchronous context, original revision, session and one-effect allowance remain required. Fields, Back, stale owners/events, forged messages, ambient work and a second effect cannot acquire Finder authority.
- Host errors suppress `onShow`; asynchronous callback errors report failure without replaying an accepted request. Closing or timing out the originating action while its filesystem check waits prevents late dispatch or a callback, including after another healthy action.
- A pure Host helper checks existing private fixture files, folders and links. A separately labeled isolated Main factory expression, with fake Electron boundaries, exercises proof-mode denial, owner/window loss, menu ownership and stale-action checks. Neither check runs the complete application.
- The actual first-party child/current Manager/inert-renderer flow exercised six simulated requests and six outcomes: initial Host refusal, current URL action, legacy Buffer action, direct API call, intentional callback failure and healthy recovery. Four successful callbacks, one retained root, keyboard shortcuts, pending/duplicate guards and private targets were observed. There were zero actual Finder/native calls, unexpected renderer errors or network requests.

## Confirmed Findings

**Total: 1 confirmed source finding, fixed; 0 unresolved confirmed findings in this bounded checkpoint.**

1. **P2 — Malformed Unicode Could Cross the New Path Boundary.** A lone surrogate passed the first version of the private absolute-path check and could be silently replaced during UTF-8 conversion. Affected path: `src/user-raycast-contract.ts`. The public test failed before adding well-formed Unicode validation; it now passes through the contract and Host path checks. Fix and focused verification are complete. This does not establish native Finder behavior.

## Fresh Verification

Actual source command prefixes below use the pinned staged Node 24.20.0 binary. Full argv and results are in the published proof.

```text
/Users/taowang/projects/tockteam/.stage/node-runtime/bin/node /tmp/tockteam-finder-source-20261008.noindex-EqR4sn/run.mjs finder-initial-red
/Users/taowang/projects/tockteam/.stage/node-runtime/bin/node /tmp/tockteam-finder-source-20261008.noindex-EqR4sn/run.mjs finder-actions-public-red
/Users/taowang/projects/tockteam/.stage/node-runtime/bin/node /tmp/tockteam-finder-source-20261008.noindex-EqR4sn/run.mjs finder-main-green
/Users/taowang/projects/tockteam/.stage/node-runtime/bin/node /tmp/tockteam-finder-source-20261008.noindex-EqR4sn/run.mjs regression-final
/Users/taowang/projects/tockteam/.stage/node-runtime/bin/node /tmp/tockteam-finder-source-20261008.noindex-EqR4sn/run.mjs typecheck-final
/Users/taowang/projects/tockteam/.stage/node-runtime/bin/node /tmp/tockteam-finder-source-20261008.noindex-EqR4sn/run.mjs compile-private-main-esm-final
/Users/taowang/projects/tockteam/.stage/node-runtime/bin/node /tmp/tockteam-finder-preview-20261008.noindex-QmJeso/run.mjs finder-proof-red
/Users/taowang/projects/tockteam/.stage/node-runtime/bin/node /tmp/tockteam-finder-preview-20261008.noindex-QmJeso/run.mjs finder-proof-green
/Users/taowang/projects/tockteam/.stage/node-runtime/bin/node /tmp/tockteam-finder-preview-20261008.noindex-QmJeso/run.mjs prepare-retry
/Users/taowang/projects/tockteam/.stage/node-runtime/bin/node /tmp/tockteam-finder-preview-20261008.noindex-QmJeso/run.mjs capture
/Users/taowang/projects/tockteam/.stage/node-runtime/bin/node /tmp/tockteam-finder-preview-20261008.noindex-QmJeso/run.mjs regression-postcapture
/Users/taowang/projects/tockteam/.stage/node-runtime/bin/node /tmp/tockteam-finder-preview-20261008.noindex-QmJeso/run.mjs typecheck-postcapture
```

- API RED: 1 selected public test failed on unsupported `showInFinder`. Current/legacy and Unicode public RED: 2 failures out of 3. Final Finder checks: **28/28**; scoped source regressions: **350/350**, no skips.
- Helper RED: **3/3 failed**, then **3/3 passed**. Post-capture scoped regressions: **353/353**, no skips.
- TypeScript no-emit: source **404 files**, then helper proof **406 files**, zero diagnostics. This includes Main but is not the full repository gate.
- Private Main ESM compilation and browser renderer compilation passed with zero warnings; no root product outputs were built or staged. Main/non-region and alias-test/non-region bytes were preserved. All twelve previous command/renderer generator outputs and the default Main generator output remain byte-for-byte identical.
- Source return protected 3,264 other tuples and froze eight source/test paths. Helper return protected 3,271 other tuples and froze its two paths. HEAD stayed `41bee1024197498ee72003fc43717959c2c72b22`; the index stayed empty.
- All three review references—security, simplification and performance—were applied. The isolated screenshot was viewed by the parent. User visual acceptance remains pending.

Temporary setup causes are not product findings: an absolute-pin prefix error before source scope creation; an initial alias test's module-load exit replaced by explicit public-action RED; an old-outcome test oracle corrected to select fresh messages; initial private CJS compilation warnings corrected by matching the existing ESM build; and an unnecessary owned Tag-proof pre-copy that caused `EEXIST`. Failed preparation artifacts were retained under `failed-prepare-1`; retry stayed inside the same, unextended scope. Inherited TockTutor whitespace was preserved and is not counted here.

## Screenshot and Cleanup

The caption is **Finder Actions — Simulated Responses**. It shows **Callback Count** 4, **Last Callback** Current, **Root Mount** 1, a focused **Show in Finder** button, and the current/legacy/API/error actions. No private target appears in the visible content.

- Verified **1512 × 949 CSS pixels**, **2×** scale and **3024 × 1898** PNG pixels; explicit dark scheme with no active skin. Current pinned/staged DSH theme: `0.1.2-rc.1`.
- Geometry is **emulated**, not native-fit. The owned, inactive window was 1366 × 994 at (1512, 96) on extended display 51; it never took focus or fell back to the main display.
- Owned guard `dce931bf-c649-4473-a070-de75984c1f48`, root PID 84109, was explicitly stopped; five recorded guard processes had none remaining. Source and helper return checks found 701 / 596 recorded PIDs and 557 / 464 process groups absent respectively, with empty fixture directories. These receipts cover recorded actors, not unknown descendants, global containment or an OS sandbox.

```text
/Users/taowang/projects/tockteam/.beads/reports/2026-10-08-raycast-finder-actions/open-actions-preview.png
/Users/taowang/projects/tockteam/.beads/reports/2026-10-08-raycast-finder-actions/proof.json
```

## Still Open

Electron's `showItemInFolder` acknowledges dispatch, **not Finder's observed visible selection**. That native outcome, full-app Main/IPC behavior, installed release, native-fit, real-extension matrix, other API families and human acceptance are unverified. An existence check is not a filesystem-identity lock or confinement; approved extensions retain account authority.

No actual Finder, external app, native dialog, clipboard, account, Keychain or OS input was used. No Gallery, Graph index, existing publication, root product build/stage/install, Git/index mutation, push, issue closure or Goal closure occurred. Restart Electron only after an approved application rebuild; the installed application is unchanged.
