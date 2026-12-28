# Linear Search and Sign-In Guidance

**Both confirmed findings are fixed.** The [earlier run](installed.md#installed-app) used `0ac8df0a`. The follow-up used the ad hoc signed macOS arm64 build at `566208b8`. The [verification record](usability.json) identifies the package, build, test results and screenshots.

## Findings

1. **Medium. Missing sign-in setup gave no next step.** Opening **Search Projects** without a matching registration gave a generic error. The [registration check](../../../src/user-raycast-oauth-host.ts) now distinguishes missing setup on a current command from cancellation. The [IPC handler](../../../src/launcher-ipc.ts) returns a fixed reason without provider details. The [launcher](../../../src/launcher.ts) explains how to recover in English and Simplified Chinese. Verified in the installed app with sign-in blocked, in both language previews and in the shortcut dialog tests.
2. **Low. Searching for Linear missed all nine commands.** Users had to know each command title. The [installed command index](../../../src/user-raycast-launcher-search.ts) adds the Linear alias to the [reviewed read-only views](../../../src/user-raycast-linear-package.ts). [Search](../../../src/launcher-core-search.ts) honors exact aliases in both engines and gives a matching personal nickname priority. The installed app found all nine by package name and by title. Disabling the extension removed the matches. Tests also covered hidden commands, strict matching and other packages.

## What the User Sees

With **Linear (Read-Only Views)** enabled, type `Linear` to list the commands. Choose **Search Projects** and select **Open Command**. When setup is missing, the selected command and search text stay in place. The message appears above the footer.

> Linear sign-in isn’t set up for this installation. Add a read-only registration, then restart TockTeam Desktop.

For this package, use the [registration fields](report.md#public-registration) with the [nine-view package digest](views.md#reviewed-package) and the current installation ID. The earlier single-command registration belongs to a different package.

## Verification

The first search tests reproduced the empty results. The initial setup tests failed in the response parser, IPC handler and renderer. After both fixes, 193 focused tests passed. The [five related suites](views.md#verification-commands) passed 483 tests. Those runs overlap with each other and the local CI suite. Local CI reported 7,950 passes, 52 skips and no failures.

Two Desktop builds matched on all 208 output files. The temporary Mac app on the extended display captured the disabled, enabled, selected, blocked and disabled-again states. No app window had focus at the start or finish. The setup message fit its status area and used a polite live region. No page or console errors occurred during interaction. The only console message during shutdown was the [expected connection teardown](../../../tests/launcher-installed-first-use.test.ts) for `net::ERR_INCOMPLETE_CHUNKED_ENCODING`. The test disabled the extension again and removed the private installation, backups and profile.

The separate Chromium previews used the launcher at 750 × 475 within a 1512 × 949 viewport at 2×. English used the built-in dark theme with fuzzysort. Simplified Chinese used the light theme with Fuse.js. Both retained search focus with the guidance fully visible. The previews used a test bridge and recorded the known warning about a `frame-ancestors` directive in a meta tag.

All 10 [registration checks](installed.md#registration-regression) passed against the extracted main bundle. A modified lookup failed as expected. The [offline replay](views.md#offline-checks) used the installed worker and renderer files with synthetic data. The 43 reads matched by command and all 55 screenshots matched the prior gallery byte for byte. Every worker stopped and every callback listener closed.

Two separate simulations exercised **Search Issues** sign-in. One confirmed both revocations. In the other, the simulated provider confirmed refresh-token revocation, then rejected both the access-token revocation and a repeat read. The check correctly reported incomplete confirmation.

### Verification Commands

Run from the repository root with Node 24. Set `output` to the [reviewed SDK output](report.md#reviewed-build) and `main` to the extracted `dist/main.js` from the verified build.

```sh
TOCKTEAM_LINEAR_OUTPUT="$output" node --test --test-concurrency=1 --test-reporter=tap \
  tests/launcher-ipc.test.ts tests/launcher-contract.test.ts \
  tests/launcher-installed-command-renderer.test.ts tests/user-raycast-linear-registration.test.ts \
  tests/user-raycast-oauth-host-main.test.ts tests/user-raycast-oauth-host.test.ts \
  tests/launcher-renderer-invocation.test.ts tests/launcher-command-shortcut-dialog.test.ts \
  tests/launcher-command-shortcut-roundtrip.test.ts tests/launcher-actions.test.ts \
  tests/launcher-preload-bridge.test.ts tests/launcher-ipc-owned-frame.test.ts \
  tests/launcher-ipc-owned-frame-lifecycle.test.ts tests/launcher-command-shortcut-main.test.ts \
  tests/user-raycast-root-search.test.ts tests/user-raycast-root-search-main.test.ts \
  tests/launcher-core-search.test.ts tests/user-raycast-linear-views.test.ts \
  tests/user-raycast-fallback-search.test.ts tests/launcher-command-alias-search.test.ts \
  tests/launcher-command-alias-persistence.test.ts

TOCKTEAM_LINEAR_OUTPUT="$output" TOCKTEAM_LINEAR_INSTALLED_MAIN="$main" node --test --test-reporter=tap .beads/reports/2026-12-28-launcher-linear/installed-registration.mjs

node scripts/prepare-core-tests.mjs
node scripts/build.mjs
node node_modules/typescript/bin/tsc --noEmit --pretty false
node scripts/ci-root-tests.mjs
```

## Remaining Verification

The usability checks ran offline. A [subsequent live check](views.md#live-search-issues) verified **Search Issues** and loss of access after cleanup in the nine-view package. Direct revocation confirmation remained incomplete. The 27 installation records cover an earlier runtime. Both `node scripts/ueli/installed-evidence.mjs` and `node scripts/ueli/installed-evidence.mjs --release` correctly reported the eight newer source files. Hosted CI and a fresh cross-platform installation run remain pending. Release is on hold.
