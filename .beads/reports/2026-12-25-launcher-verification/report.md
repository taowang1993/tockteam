# TockLauncher Verification

December 25, 2026 · [Tested code](https://github.com/taowang1993/tockteam/commit/23c54cc0e9d65c2e554779207e937b2de108efda) · [Installation records](https://github.com/taowang1993/tockteam/commit/b0b1eaab60ce53b5d0b779e0829f4a2959c6e7fd) · [Measurements](results.json)

**All 27 installation checks passed.** The [six source CI jobs](https://github.com/taowang1993/tockteam/actions/runs/51787738950) and [three installation jobs](https://github.com/taowang1993/tockteam/actions/runs/51794059683) tested `23c54cc0`. Release approval remains open.

## Confirmed Findings

I confirmed and fixed three issues.

1. **Medium · The Mac helper had an unsigned Intel slice.** [The build script](../../../scripts/user-raycast-applications-build.mjs) could publish a universal helper that failed strict verification across all architectures. Commit `f94d094f` signs the completed helper before publishing it. Both slices passed in a fresh ad hoc signed package. The live run used Apple silicon. Intel execution on a physical Mac remains unverified.
2. **Low · Search kept a stale “Extension exited” message.** After canceling a failed shortcut, the message could make a new search look broken. Commit `5f95e864` in [the launcher](../../../src/launcher.ts) clears feedback belonging to the failed action. Tests cover successful and superseded actions. Both screenshots after Cancel showed the search field with focus and no leftover error.
3. **Low · TockTutor retried a request after Desktop stopped.** The [Desktop channel](../../../src/desktop-dispatch-channel.ts) returned the same response for a stopped session and temporary unavailability. The [client](../../../plugins/tocktutor/packages/tockbot-note-desktop/src/client-actions.tsx) then made a second request that the closed session rejected. All three reproductions failed before `25c75617`. All three ended with one request afterward. A fresh request from the closed session was still rejected. The signed app logged no TockTutor dispatch error during shutdown.

## Mac Observations

The test invoked the registered shortcut handler once in a separate signed test copy on the iPad display. macOS reported failure after the notification request returned. One **Command Could Not Run** warning appeared. The test dismissed it automatically and observed focus on **Cancel** for 5.5 seconds before returning to search. The app quit normally and released its shortcuts. I reviewed five captures, including two at 3024 × 1898 pixels. The screenshots remain local. The temporary app, profile and build were removed.

The notification failed to arrive. The observed warning confirms the fallback. This run supplied no physical keystrokes. A separate Desktop check stopped before launch because the Mac locked during preparation. Its temporary build was removed.

## Installation and Test Results

- [macOS](../../../scripts/ueli/evidence/installed-macos.json) passed 12 checks, including 66 packaged assets and delivery to one running app through Launch Services.
- [Windows](../../../scripts/ueli/evidence/installed-windows.json) passed seven checks on the portable archive.
- [Linux](../../../scripts/ueli/evidence/installed-linux.json) passed eight checks on Debian and AppImage. Following a validation failure, Debian reinstalled the [previous package](https://github.com/taowang1993/tockteam/actions/runs/51709598308). The application archive matched its previous hash and the saved setting returned to 0.6. Recovery took multiple steps.

All three jobs confirmed that their process trees stopped and temporary installations were removed. Windows and Linux still had upload directories when they wrote the reports. Their later removal was unobserved. Commit `b0b1eaab` changed only the catalog, the three reports and two references. Validation rejected ten damaged reports. The focused suite passed 553 tests and skipped 2.

The local root suite passed 7,925 tests, skipped 48 and had zero failures. The [coverage index](../2026-12-23-launcher-acceptance/report.md) links 37 groups and 131 clauses. The suite covered 237 named cases directly. Focused checks accounted for the remaining 13 of 250. These counts overlap.

Injected responses exercised 386 Finder cases and 983 Paste cases. The selection tests passed 41 cases and caught six simulated regressions. No clipboard, account or permission changes were made. The [keyboard record](../2026-12-24-launcher-keyboard/report.md) remains at six of nine passes. H13, H16 and H17 still require the specified live evidence. H08 remains skipped by request. The [eight open entries](../2026-12-24-launcher-actions/report.md#eight-entries-still-open) share requirements, including actual permission outcomes, the historical Linear diagnostic and final acceptance decisions.

## Reproduction

Run the first command with local Git history to check this snapshot. The second checks the current checkout with Node 24. Neither command launches the app.

```sh
python3 -IB .beads/reports/2026-12-25-launcher-verification/verify.py
node scripts/ueli/installed-evidence.mjs --release
```

For the source checks, use a disposable macOS checkout with the pinned dependencies. Run these commands from its root. The plugin tests require the compiled TockTutor package.

```sh
node scripts/build.mjs
node node_modules/typescript/bin/tsc --noEmit --pretty false
node --test tests/user-raycast-process-ownership.test.ts tests/user-raycast-applications-build.test.ts
node --test tests/launcher-command-shortcut-roundtrip.test.ts
node --test tests/desktop-dispatch-channel.test.ts tests/desktop-dispatch-owner.test.ts tests/desktop-caller-bridge.test.ts tests/permissions.test.ts
node --test tests/tocktutor-build-manifest.test.ts tests/user-raycast-command-owner-renderer.test.ts
(cd plugins/tocktutor/packages/tockbot-note-desktop && node --test tests/client-actions.test.ts tests/client-lifecycle.test.ts tests/client-actions-view.test.ts)
node scripts/ci-root-tests.mjs
```
