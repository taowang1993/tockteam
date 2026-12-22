# TockLauncher on a Signed Mac Build

December 22, 2026 · [Verification Data](checks.json) · [Earlier Browser Comparison](../2026-12-22-launcher-renderers/report.md)

**All three fixes passed in the installed app.** The seven screenshots showed no new layout defects. TockTeam Desktop 0.1.14 ran on Apple silicon with macOS 26.6.2. The build came from `codex/tocklauncher-dropdown-footer` at `cba61551fc48dc91c138dbb01797bd2f8376169f`. The separate installation and screenshot checks used the same signed application archive.

## Verified Fixes

1. **Medium · Keyboard focus after an error.** Previously, a failed Translate session could leave focus on the page body. With the input focused, the test stopped only that command’s process in the disposable app. The search and language controls became disabled and Back to Results received focus. A single Return in the launcher brought focus back to search. This verifies the recovery path in `src/trusted-raycast-renderer.ts`. [Translate Ready](ready-dark.png) · [Expected Error](error-dark.png) · [Search After Return](returned-dark.png)
2. **Medium · Missing language selection.** Previously, an extension could expose its stored JSON in Language Set while an option was absent. The installed sample extension now showed Selection Unavailable. Only English and French appeared in the menu. English to French appeared when the option returned and remained visible through another refresh. The original value stayed intact and no change callback fired. This verifies `src/user-raycast-renderer.ts`. [Missing Option](missing-dark.png) · [Menu Open](options-dark.png) · [Option Restored](available-dark.png) · [Refreshing](refreshing-dark.png)
3. **Low · Empty footer outline.** Previously, a border remained after the last action disappeared. The populated group was visible in Translate. The group had no children and occupied zero width and height on the error screen. This verifies `plugins/skins/src/client/tailwind.css`. [Populated Footer](ready-dark.png) · [Empty Footer](error-dark.png)

## Build and Installation

The build, 33 focused tests and TypeScript check passed. Deep, strict macOS signature validation passed on the locally ad hoc signed build. The Mac test verified search, settings, one running instance after a second launch, and recovery after a forced validation failure. Reinstall restored the test search setting of 0.6. Rollback preserved the application archive byte for byte.

The first screenshot attempt stopped before opening the launcher because the app missed the 10-second startup signal. After cleanup, a fresh copy went through the installer’s package inspection, including all 66 launcher assets and the bundled Node runtime. The next attempt received the signal in 405 ms under the original limit. The check did not establish the cause of the first timeout.

A separate profile held the sample language extension. Playwright connected to the test app over loopback and used renderer focus emulation on the extended display. All seven screenshots show the packaged launcher in the built-in dark theme with no active skin. Each measures 3024 × 1898 pixels from a 1512 × 949 viewport at 2×. The seven interactions produced no page errors, console errors or failed launcher requests. After shutdown began, Chromium logged one `ERR_INCOMPLETE_CHUNKED_ENCODING`. The installed test allows this exact message during shutdown only. Both screenshot attempts left no running processes or test installations. Cleanup also removed the temporary profiles, build and signed package.

## Scope

This run verifies local macOS behavior. It used a controlled worker exit and a synthetic language list. The check excluded live translation, physical keyboard input, VoiceOver, Developer ID signing and notarization. The earlier [CI and 27 installation results](../2026-12-22-launcher-hosted/report.md) still describe `647dd3af`.

## Build and Installation Commands

The following commands ran in a disposable copy of the tested source. The last two commands used the paths of the temporary test report and signed application. The installed test ran once for this commit. A separate capture session reused `installedFirstUseSession` and the screenshot helper from `scripts/raycast-packaged-desktop-proof.mjs`.

```sh
pnpm run build
node --test --test-concurrency=2 --test-reporter=tap tests/user-raycast-search-dropdown-renderer.test.ts tests/tailwind.test.ts tests/trusted-raycast-keyboard.test.ts
node node_modules/typescript/bin/tsc --noEmit --pretty false
node scripts/launcher-installed-smoke.mjs --tockteam-launcher-installed-smoke
node scripts/check-installed-report.mjs "$REPORT"
codesign --verify --deep --strict --verbose=2 "$APP"
```
