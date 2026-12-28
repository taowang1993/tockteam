# Linear Search Issues

The adapted **Search Issues** command completed a [live read-only search](#live-search-issues) at `0861e96d`. After cleanup, Linear denied the same search with the same token. The SDK kept a warning because Linear directly confirmed only one of the two revocations.

The [offline record](evidence.json) covers the earlier run at `9e0fcfed` with synthetic issues and simulated sign-in. The [live record](live.json) contains status codes and checks without account details, issue content, search terms or credentials.

## Confirmed Findings

Seven findings were confirmed. Six concern the reviewed package and command. One concerns the test helper.

1. **High. The original sign-in asked for more access than search requires.** The upstream command requested `read write` through a different provider configuration. That request could not satisfy the Desktop read-only contract. [Preparation](../../../scripts/prepare-linear-search.mjs) uses the direct endpoints and [Desktop](../../../src/user-raycast-oauth-host.ts) checks the public registration before launch and again before presenting the link. The recorded request used `read`, the user actor and S256. The [registration test](registration.mjs) rejected the wrong client, removal and disablement.
2. **High. The first adaptation still offered changes to issues.** A read-only user could reach actions that required write access. [The prepared list and detail menus](../../../scripts/prepare-linear-search.mjs) now expose only details, browser navigation, copy and refresh. Both menus passed with fake issues. Seven data requests per completed session were reads. The extra user, priority and installed-app lookups were removed.
3. **High. Both installation and reopening exceeded the extension limits.** The [SDK reader](../../../src/user-raycast-build-output.ts), [installer](../../../src/user-raycast-install.ts) and [stored bundle readers](../../../src/user-raycast-bundle-files.ts) now recognize two exact reviewed packages. Clean installs, cold reads and saved-menu reads passed. Changes to a file or its executable mode invalidated the copy.
4. **Medium. Returning from the browser could dismiss the command.** The [launcher](../../../src/launcher.ts) now preserves the owning view during sign-in and its first hidden return. Automated visibility changes and owner checks passed. The installed Desktop window’s focus during live sign-in remains unverified.
5. **Medium. Link selection and a delayed callback could leave focus on the page.** The [renderer](../../../src/user-raycast-renderer.ts) now keeps the waiting message during selection, removes it when the issue list arrives and moves focus to search only when the user stayed in the sign-in view. The delayed callback failed before the fix. It now passes with focus on the link, Back or another control.
6. **Low. An unsuccessful query looked like an empty account.** The [collection renderer](../../../src/user-raycast-renderer.ts) now checks the search text for a remotely filtered list. The offline run showed **No Matching Items**, cleared the old result and restored **Updated Recently** after clearing the query.
7. **Low. The test link expired while the user looked for the tab.** Two attempts ended before the user reached Linear. The [start page](sign-in-page.mjs) now waits up to ten minutes for **Continue to Linear** before starting the command and its two-minute sign-in window. The [page tests](sign-in-page.test.mjs) verified reload, cancellation, expiry and a single start on a double click. The next live attempt completed sign-in.

## Reviewed Build

The [October receipt](../2026-10-29-raycast-reviewed-builds.json) identifies Linear at `1063bfaa34be81528c4e397c91b57c42ec370d79`. SDK 1.104.19 produced the reviewed output. The source digest still matches all 485 input files. All 301 SDK output files matched by path, size, mode and SHA-256. The 14 JavaScript files contained 222,172,154 bytes including inline source maps.

| Layout | Files | Bytes | Package Digest |
| --- | ---: | ---: | --- |
| Reviewed SDK output after normalization | 302 | 43,850,613 | `c6dd5924c9c9ba22cf3d2ed9035c4919607e933038c5a3f5b2f3040209b9b38b` |
| Linear (Read-Only Issue Search) | 302 | 43,834,170 | `03f1279d65a790ab2cdd98fc59e176111261a72f766014bde71510a87cad0664` |

Normalization strips inline maps, records the repository and copies the application icon. The two normalized layouts differ only in `package.json` and `search-issues.js`. The [package check](../../../src/user-raycast-linear-package.ts) requires both a pinned manifest and the complete digest. The ordinary 128-file and 16 MiB limits remain in force for other packages. Approval is separate for each layout. A newly approved installation starts disabled.

To prepare a separate folder without executing the extension, use `node scripts/prepare-linear-search.mjs "$output" "$destination"` with the canonical SDK output path and a new destination outside it. Use a fresh profile for verification. An enabled copy can run with the authority of the local account. The offline and live test helpers each restricted network access for their own run.

## Public Registration

Configure [Desktop's registration list](../../../.agents/references/tocklauncher.md) before startup. Use the actual installation ID from the catalog and the prepared package digest above. Use `legacy` only for the preserved original installation. The row in `TOCKTEAM_RAYCAST_OAUTH_REGISTRATIONS` has exactly these seven fields.

| Field | Value |
| --- | --- |
| `installationId` | Current installation ID |
| `extensionId` | `linear` |
| `providerId` | `linear` |
| `digest` | Prepared read-only package digest |
| `clientId` | Registered public client ID |
| `endpoint` | `https://linear.app/oauth/authorize` |
| `redirectURI` | `http://127.0.0.1:38437/linear/callback` |

Restart Desktop for registration changes. Never put a client secret, access token or refresh token in the registration. The separate sample client setting cannot substitute for this registration.

## Offline Verification

The check used the real extension worker, API, installation manager and bundled launcher in a headless browser. A test bridge relayed launcher events and returned the worker's views. The catalog run used Desktop's registration lookup with a freshly reopened catalog. The other run used the legacy layout. A disposable macOS sandbox blocked outbound sockets, unrelated file reads and writes tested with a canary, and process creation. The test allowed the local callback listener. Synthetic responses replaced the token, GraphQL and revocation services. Browser and clipboard actions went to in-memory recorders.

- The seven screenshots matched byte for byte across the two layouts. They covered recent issues, results, the actions menu, details, Back, no matches and cleared search. The 750 × 475 launcher sat in a dark 1512 × 949 viewport at 2× with no skin. There were no runtime errors. Chromium warned that it ignores the `frame-ancestors` directive in a meta tag.
- The worker rejected an invalid state and accepted the matching callback once. Both completed sessions refreshed the list and details. Closing twice retired the worker and attempted each revocation once. Two simulated HTTP 200 responses cleared the session. A simulated HTTP 200 followed by 401 retained the warning for the unconfirmed access-token revocation.
- Cancel, decline, invalid responses followed by cancellation and a second cancel released the callback and made no provider requests. A 64-entry menu fixture also passed five restores with batches of at most eight, cancellation and rejection of the edited member. It ran no commands.
- The ad hoc signed arm64 package passed `codesign --verify --deep --strict`. The launcher HTML, CSS and JavaScript matched the captured build. Eleven files were read back from the app archive, including the worker and API. All 66 expected assets and the notices passed. This was a static inspection. The app was never launched or installed. The disposable builds, installations and test processes were removed.

## Live Search Issues

On December 28, 2026, the user approved a read-only session with **TockTeam Linear Test** in Microsoft Edge. The test used a temporary macOS catalog, the prepared package above and the command manager with a simulated launcher window. Both worker files matched the earlier Mac package. A local test service limited the command to the token exchange, the two reviewed queries and cleanup. The installed Desktop app did not run.

- **Sign-in and search passed.** The code exchange returned HTTP 200 with `read` scope. Both `issues` and `searchIssues` returned HTTP 200 with valid result lists and no GraphQL errors. The worker produced the recent and search views and reflected the query. The test sent no mutations.
- **Direct confirmation was incomplete.** Linear returned HTTP 200 for refresh token revocation and HTTP 401 for access token revocation. The SDK warned about the second request. The runner requires two direct confirmations and exited with code 1.
- **Loss of access was verified.** After the worker stopped and the callback closed, the test repeated the successful search once with the same unexpired token. Linear returned HTTP 401 with an authentication error and no data. This verifies loss of access for this session. The cause of the revocation response remains unknown. The test removed the temporary installation and workspace.

The [earlier live sample](../2026-12-27-launcher-remediation/report.md#live-linear-cleanup-result) checked a different grant. The evidence above comes from the adapted **Search Issues** command itself.

## Checks

Set `output` to the absolute path of the reviewed SDK output. The package and registration tests read it as data and use a first-party test worker. They do not initiate the separately approved third-party exercise.

```sh
TOCKTEAM_LINEAR_OUTPUT="$output" node --test --test-concurrency=1 --test-reporter=tap tests/user-raycast-linear-package.test.ts tests/user-raycast-linear-search.test.ts tests/user-raycast-linear-registration.test.ts
TOCKTEAM_LINEAR_OUTPUT="$output" node --test .beads/reports/2026-12-28-launcher-linear/registration.mjs
node --test --test-concurrency=1 --test-reporter=tap .beads/reports/2026-12-28-launcher-linear/sign-in-page.test.mjs tests/user-raycast-oauth*.test.*
node --test --test-reporter=tap --test-concurrency=1 tests/user-raycast-catalog.test.ts tests/user-raycast-install.test.ts tests/user-raycast-install-selection.test.ts tests/user-raycast-installed-inventory.test.ts tests/user-raycast-helper-source-modes.test.ts tests/user-raycast-menu-discovery.test.ts tests/user-raycast-source-build.test.ts tests/user-raycast-source-output.test.ts tests/user-raycast-source-capacity.test.ts tests/user-raycast-roster-saved-state.test.ts tests/user-raycast-roster-benchmark.test.ts .beads/reports/2026-12-28-launcher-compatibility/capacity.mjs
node --test --test-name-pattern="Linear sign-in hands focus" tests/user-raycast-renderer.test.ts
node --test --test-reporter=tap --test-concurrency=1 tests/user-raycast-renderer.test.ts tests/user-raycast-collection-renderer.test.ts tests/launcher-installed-command-renderer.test.ts
node scripts/prepare-core-tests.mjs
node scripts/build.mjs
node node_modules/typescript/bin/tsc --noEmit --pretty false
node scripts/ci-root-tests.mjs
```

The focused checks passed 465 tests, including the two opt-in SDK checks and the separate registration test. TypeScript passed. The full local macOS run at `9e0fcfed` passed 7,942 tests, skipped 51 and failed 0. The focused checks and the full suite overlap. The full suite ran in an isolated snapshot before the separate registration test and this report were added.

The updated sign-in tests above passed 219 checks at `0861e96d` with zero failures or skips. This count overlaps the earlier focused suite. An offline browser check verified the button and the immediate return from the simulated provider. An idle page expired without starting a worker.

## Open Verification

The live check covered **Search Issues** in **Linear (Read-Only Issue Search)**. A [separate offline review](views.md) covered a new package with nine read-only views. The other 13 commands have no live results from this review. The original package still requests broader access.

Both `node scripts/ueli/installed-evidence.mjs` and `node scripts/ueli/installed-evidence.mjs --release` rejected the 27 installation records at `ac0cbf8a` after the runtime changed. The 12 macOS, seven Windows and eight Linux records need a hosted refresh. The broader compatibility and publication decisions remain open. No push, release or distribution took place.
