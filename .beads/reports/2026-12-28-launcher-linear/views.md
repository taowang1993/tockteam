# Linear Read-Only Views

**Search Issues passed a [live read-only check](#live-search-issues) in the nine-view package.** All nine commands also passed offline with synthetic data. The offline sessions made 43 simulated reads without using a Linear account or touching the system clipboard.

## Confirmed Findings

4 findings were confirmed and fixed in the prepared package.

1. **High. Browsing could expose changes to Linear data.** The original views requested write access and exposed editing, deletion, document moves or read receipts. The [package preparation script](../../../scripts/prepare-linear-search.mjs) and [view adaptations](../../../scripts/prepare-linear-views.mjs) now select nine foreground views, use read-only sign-in and replace affected action panels. The [host](../../../src/user-raycast-oauth-host.ts) checks the package and registration. Tests rejected a broader scope for all nine views. The offline service accepted only queries.
2. **Medium. Active Cycle could display the wrong team.** The first query used a real team while the selector still showed **Selection Unavailable**. The [cycle view](../../../scripts/prepare-linear-views.mjs) now uses the same team for the selector and the query. Switching to a team without a cycle showed **No Active Cycles** and cleared the earlier issues. Switching back restored them.
3. **Medium. Project icons triggered a content security policy violation.** The SDK included inline styles in SVG files used by the launcher. [Preparation](../../../scripts/prepare-linear-search.mjs) removes those styles in the reviewed copy and retains the shapes and fallback fills. The [asset comparison](../../../tests/user-raycast-linear-views.test.ts) and project screenshots passed without changing the launcher's policy.
4. **Low. Favorites repeated the destination in the browser action.** The [adapted view](../../../scripts/prepare-linear-views.mjs) supplies the action title once. Both the row and menu now show **Open View in Browser**.

## Reviewed Package

Use `node scripts/prepare-linear-search.mjs --views "$output" "$destination"` with the [reviewed SDK output](report.md#reviewed-build) and a new folder outside that source. This prepares **Linear (Read-Only Views)** without launching it. Omitting `--views` still prepares **Linear (Read-Only Issue Search)**. Neither command modifies the input.

The [package checks](../../../src/user-raycast-linear-package.ts) require a 4,194-byte manifest and the full digest `0a866591a9b758233b06abf5c23edfab221cd5d06aeff7f3b7bbcc416ef6bc07` across 297 files totaling 29,455,200 bytes. The [machine-readable record](views.json) includes the manifest hash. A new installation starts disabled. Approval and a [public registration](report.md#public-registration) for the earlier package do not transfer. Restart Desktop after configuring a registration.

The [registration tests](registration.mjs) reopened a disposable catalog and exercised Desktop's registration lookup. **Search Issues** in the earlier package and **Search Projects** in the new one each presented one sign-in URL with a valid registration and again after restoration. A wrong client ID, removed registration or disabled installation prevented presentation. These tests used a local stand-in for the worker.

The [recovery tests](recovery.mjs) upgraded two separate catalogs from the original and issue search packages. A stale approval failed without displacing the previous version. The new copy had no active menu and rejected activation of **Unread Notifications**. Recovery rejected a stale selection, restored the correct 14-command package disabled and recovered its saved menu only after explicit enablement. The tests read the SDK files as data.

## Offline Checks

| Command | Observed Content | Reads | Screenshots |
| --- | --- | ---: | ---: |
| Search Issues | Recent issues, search results and issue details | 4 | 6 |
| My Issues | Assigned, created and subscribed issues, then issue details | 6 | 8 |
| Created Issues | Created issues and issue details | 3 | 4 |
| Active Cycle | A team with a cycle, a team without one, the first team again and issue details | 6 | 7 |
| Search Projects | Projects, project issues, issue details, documents and updates | 10 | 10 |
| Search Custom Views | A custom view, its issues and issue details | 3 | 6 |
| Search Documents | Document list and document content | 5 | 4 |
| Notifications | Unread and read rows, then issue details without a read receipt | 3 | 4 |
| Favorites | A saved view, its issues and issue details | 3 | 6 |
| **Total** | **28 states and 27 open action menus** | **43** | **55** |

The test used the command manager and real adapted worker with an isolated installation per command. A local service simulated authorization, token exchange, GraphQL and both revocations. It rejected non-query operations. Each session requested `read` as the user with S256, rejected an incorrect callback state and accepted the matching one. Each callback listener closed. Worker and browser process checks found no survivors. The temporary installations were removed.

Before each run, a macOS sandbox probe confirmed that the worker could bind its loopback listener and could not open an outbound socket, read or write the outside test file, or start the test subprocess. These restrictions applied to the verification harness. Enabled extensions normally run as local programs with the user's authority.

A browser bridge delivered the worker's views to the built launcher at `/launcher.html`. Its HTML, CSS and JavaScript matched the independent build at `bf5a6cfb`. The 750 × 475 launcher appeared in a 1512 × 949 CSS-pixel viewport at 2× in dark mode with no skin. All 55 PNGs measured 3024 × 1898. The captures passed content, menu visibility, overflow and runtime checks. Chromium reported its existing warning that a meta tag cannot enforce `frame-ancestors`. The local gallery opened every capture and passed navigation, sidebar and narrow-screen checks.

## Verification Commands

Set `output` to the absolute path of the reviewed SDK output. The focused checks passed 482 tests with no failures or skips. They covered 100 renderer tests, 12 package and registration tests, 149 installation and catalog tests, 219 sign-in tests and two recovery tests.

```sh
node --test --test-reporter=tap --test-concurrency=1 tests/user-raycast-renderer.test.ts tests/user-raycast-collection-renderer.test.ts tests/launcher-installed-command-renderer.test.ts
TOCKTEAM_LINEAR_OUTPUT="$output" node --test --test-concurrency=1 --test-reporter=tap tests/user-raycast-linear-package.test.ts tests/user-raycast-linear-search.test.ts tests/user-raycast-linear-registration.test.ts tests/user-raycast-linear-views.test.ts .beads/reports/2026-12-28-launcher-linear/registration.mjs
node --test --test-reporter=tap --test-concurrency=1 tests/user-raycast-catalog.test.ts tests/user-raycast-install.test.ts tests/user-raycast-install-selection.test.ts tests/user-raycast-installed-inventory.test.ts tests/user-raycast-helper-source-modes.test.ts tests/user-raycast-menu-discovery.test.ts tests/user-raycast-source-build.test.ts tests/user-raycast-source-output.test.ts tests/user-raycast-source-capacity.test.ts tests/user-raycast-roster-saved-state.test.ts tests/user-raycast-roster-benchmark.test.ts .beads/reports/2026-12-28-launcher-compatibility/capacity.mjs
node --test --test-concurrency=1 --test-reporter=tap tests/user-raycast-oauth-authorization.test.ts tests/user-raycast-oauth-authorizations.test.ts tests/user-raycast-oauth-cleanup.test.ts tests/user-raycast-oauth-credential-capacity.test.ts tests/user-raycast-oauth-credential-channel.test.ts tests/user-raycast-oauth-credential-quota.test.ts tests/user-raycast-oauth-credentials-install.test.ts tests/user-raycast-oauth-credentials.test.ts tests/user-raycast-oauth-host-main.test.ts tests/user-raycast-oauth-host.test.ts tests/user-raycast-oauth-linear-verification.test.mjs tests/user-raycast-oauth-persistence-runtime.test.ts tests/user-raycast-oauth-persistence.test.ts tests/user-raycast-oauth-registration-channel.test.ts tests/user-raycast-oauth-registration-runtime.test.ts tests/user-raycast-oauth-registration.test.ts tests/user-raycast-oauth-request-callback.test.ts tests/user-raycast-oauth-runtime.test.ts tests/user-raycast-oauth-token-runtime.test.ts tests/user-raycast-oauth-token-set.test.ts tests/user-raycast-oauth-tokens.test.ts tests/user-raycast-oauth.test.ts .beads/reports/2026-12-28-launcher-linear/sign-in-page.test.mjs
TOCKTEAM_LINEAR_OUTPUT="$output" node --test --test-concurrency=1 --test-reporter=tap .beads/reports/2026-12-28-launcher-linear/recovery.mjs
```

The isolated macOS build and type check passed at `bf5a6cfb`. The local root suite passed 7,945 tests with 52 skips and zero failures. Three skipped Linear cases required SDK files. All three passed in the focused run. The counts overlap. The later [registration](registration.mjs) and [recovery](recovery.mjs) tests ran separately.

```sh
node scripts/prepare-core-tests.mjs
node scripts/build.mjs
node node_modules/typescript/bin/tsc --noEmit --pretty false
node scripts/ci-root-tests.mjs
```

## Live Search Issues

On December 28, 2026, the owner approved read-only access for **TockTeam Linear Test** in Microsoft Edge. This run used **Linear (Read-Only Views)**, a fresh macOS catalog and the command manager with a simulated launcher window. The worker and API matched the [signed Mac build](usability.md). The [session record](views-live.json) separates this run from the [single-command check](report.md#live-search-issues).

- **Sign-in and search passed.** Linear granted only `read`. Both `issues` and `searchIssues` returned HTTP 200 with valid lists and no GraphQL errors. The worker rendered the recent and search views. No mutations were sent.
- **The test token lost access.** After the worker stopped and its callback closed, the test repeated the successful search once with the same unexpired access token. Linear returned HTTP 401 with an authentication error and no data. The temporary catalog and workspace were removed.
- **Direct confirmation remained incomplete.** The test service received HTTP 200 for refresh token revocation and HTTP 401 for access token revocation. The worker recorded zero confirmations from two attempts. The runner kept the warning and exited with code 1.

The [worker](../../../src/user-raycast-oauth-client.ts) allows 750 ms for the refresh request within a 1,500 ms total deadline. Two offline checks simulated the same HTTP responses. With an immediate refresh reply the worker counted one confirmation. With a 1,050 ms delay it disconnected before the reply and counted zero. The live check recorded neither response times nor the worker’s reason, so the cause of the live discrepancy remains uncertain.

The following 56 offline checks passed with no failures or skips.

```sh
node --test --test-reporter=tap --test-concurrency=1 tests/user-raycast-oauth-cleanup.test.ts tests/user-raycast-oauth-runtime.test.ts tests/user-raycast-oauth-linear-verification.test.mjs .beads/reports/2026-12-28-launcher-linear/sign-in-page.test.mjs
```

## Open Verification

The other eight commands have offline coverage only. The [signed Mac check](usability.md) verified search and setup guidance with sign-in blocked. Live sign-in through the installed Desktop window remains unverified. **Create Issue**, **Create Project**, **Create Issue for Myself** and **Quick Add Comment to Issue** require changes to Linear data. The **Unread Notifications** menu can mark notifications as read when opening them. All five are excluded from this package. Write access remains untested.

The original installation records from `ac0cbf8a` were stale when this review ran. The [subsequent installation run](https://github.com/taowang1993/tockteam/actions/runs/52251686405) verified 12 macOS, seven Windows and eight Linux records. Commit `0ac8df0a` records those results. The [later launcher fixes](usability.md#remaining-verification) require fresh records for all 27 checks. Release remains on hold.
