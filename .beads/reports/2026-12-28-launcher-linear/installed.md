# Linear Views on the Signed Mac Build

**All nine read-only commands passed with sample data.** The review used two private installations of the ad hoc signed macOS arm64 build at `0ac8df0a`. Both builds produced the same 208 files and the same app archive. The [verification record](installed.json) separates the installed app from the simulation.

## Installed App

The temporary app opened on the extended display with sign-in and other external actions blocked. It kept zero focused windows at the start and finish. All nine commands appeared when searched by title. The test selected **Search Projects** and clicked **Open Command** once. The selection stayed visible. Desktop reported the extension disabled again before exit, and the reopened catalog confirmed that state.

Two usability findings were confirmed in this run. The [follow-up on `566208b8`](usability.md) verified both fixes.

1. **Medium. A blocked launch gives no setup guidance.** The [launcher](../../../src/launcher.ts) displayed “Open Command could not be completed.” That leaves the user without a way to distinguish a missing registration from another failure. Verified on the guarded build. A live sign-in failure could look different. No product change was made.
2. **Low. Searching by package name misses the commands.** Entering `Linear` showed **No Results** even when the extension was enabled. [Search](../../../src/launcher-core-search.ts) matches names and aliases. The [installed command](../../../src/user-raycast-launcher-search.ts) displays its package name separately. Verified on the installed build. Use a command title such as **My Issues** or **Search Projects**. The matching rules are unchanged.

There were no page or console errors during interaction. The one console message during shutdown was `net::ERR_INCOMPLETE_CHUNKED_ENCODING`. The [shutdown test](../../../tests/launcher-installed-first-use.test.ts) covers this exact case. No test process remained.

The installer also recovered from a forced failure during final validation. The restored archive matched the original SHA-256 digest and passed deep signature verification. Both installations, their backups, profiles and disposable builds were removed.

## Offline Views

The test read the worker, API, Node runtime and launcher files back from the first installation. It connected the worker to the launcher in headless Chromium through a test bridge. Each command used a new catalog, a simulated provider on loopback and synthetic data. The worker ran with outside connections blocked.

All nine commands refused the old installation's registration and refused sign-in when external actions were disabled. With a matching test registration, each command rejected a callback with the wrong state, accepted the matching callback, completed its reads, requested revocation of both simulated tokens and closed its listener. All workers stopped.

The 43 reads matched the [previous request sequences](views.json) command by command. The 28 view screenshots and 27 action menus matched the earlier gallery byte for byte. Visual review covered all 55, including **No Active Cycles**, project updates, documents and notifications. The browser recorded the existing warning about a `frame-ancestors` directive in a meta tag. No page errors or layout overflows were recorded.

## Registration Regression

The previous simulation used the legacy installation ID. That setup failed for every command in a separately installed catalog. The [new test](installed-registration.mjs) loads the reviewed lookup from the packaged `dist/main.js` and checks its digest before evaluating it with disposable objects. A changed lookup failed the check. A changed or removed registration invalidated a pending sign-in. The test never starts an extension or opens a browser.

Run from the repository root with Node 24. Set `output` to the absolute path of the [reviewed SDK output](report.md#reviewed-build) and `main` to the extracted `dist/main.js` from the verified app archive. Verify the file against `build.installedFiles["main.js"]` in the record.

```sh
TOCKTEAM_LINEAR_OUTPUT="$output" TOCKTEAM_LINEAR_INSTALLED_MAIN="$main" node --test --test-reporter=tap .beads/reports/2026-12-28-launcher-linear/installed-registration.mjs
node --test --test-reporter=tap --test-name-pattern="installed proof separates verified UI errors from expected connection teardown" tests/launcher-installed-first-use.test.ts
```

The [five focused suites](views.md#verification-commands) passed 482 tests. Node reported 10 passes for the new test, including its nine command subtests. The shutdown check also passed, for 493 passes with no skips or failures. Repeated checks of identical bytes are counted once.

## Remaining Verification

The [earlier live search](report.md#live-search-issues) covered a different package. These results do not establish live sign-in or real provider behavior for the nine-view package. The four write commands and **Unread Notifications** remain outside the read-only package. Release is on hold.

The [hosted installation run](https://github.com/taowang1993/tockteam/actions/runs/52251686405) covered all 27 platform checks. CI passed on the [tested source](https://github.com/taowang1993/tockteam/actions/runs/52251701797) and the [updated records](https://github.com/taowang1993/tockteam/actions/runs/52259392592). Those runs predate this report.
