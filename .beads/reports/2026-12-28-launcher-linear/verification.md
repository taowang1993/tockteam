# Linear Read-Only Verification

December 28–30, 2026 · [Runtime 55e3cb83](https://github.com/taowang1993/tockteam/commit/55e3cb83f9ba427ffa767c24a0dae08229b06c8e) · [Offline results and file hashes](verification.json)

**Search Issues passed in the signed Mac app.** The [December 30 test copy](#signed-mac-check-after-sign-out) verified that the same read succeeded before sign-out and failed authentication afterward. The [regular app](#signed-mac-check-with-independent-deadlines) still warns when Linear confirms refresh token revocation and returns HTTP 401 for the separate access token request. [The other eight views](#eight-live-read-only-views) loaded live data or an empty result through the Mac command manager.

**All nine read-only views passed with simulated data.** The offline run used the worker and renderer recovered from a private Mac installation. The installer rolled back after a deliberate validation failure. That run kept the Desktop window closed.

## Confirmed Findings

**Eight confirmed findings.** Five affect Linear behavior, two affect shutdown reporting and one affects Mac CI. The signed app received both replies with the new deadlines.

1. **High. Notifications requested three unavailable fields.** Both the initial list and refresh requested `title`, `subtitle` and `url` from the base notification type. The earlier simulated response had hidden the failure. [Preparation](../../../scripts/prepare-linear-views.mjs) now derives labels and available links from the event and its related resources. Both requests passed the [schema check](audit-read.mjs).
2. **High. A missing sender could prevent the inbox from opening.** The first corrected package tried to use a 213,961-byte app logo where a list icon may be at most 65,536 bytes. The failure reproduced with installed files. [Notification rows](../../../scripts/prepare-linear-views.mjs) now use the built-in bell for missing senders and bots, while user rows keep their avatars. Verified the original case and an unknown bot with simulated data. The [regression test](../../../tests/user-raycast-linear-views.test.ts) protects the fallback.
3. **Medium. A slow refresh reply could arrive after the worker stopped listening.** A 1,050 ms reply missed the old 750 ms limit. The [client](../../../src/user-raycast-oauth-client.ts) initially allowed 1,200 ms for refresh. The [independent deadlines](#independent-sign-out-deadlines) now give it 1,500 ms. The delayed reply and stalled endpoint tests passed.
4. **Medium. The first request could leave too little time for the second.** Two successful 900 ms replies reproduced a timeout. The [client](../../../src/user-raycast-oauth-client.ts) now starts a new deadline for each distinct token. The same test passed, with refresh still first.
5. **Medium. Desktop could stop the worker before it reported the second response.** With two 1,150 ms replies, the [manager](../../../src/user-raycast-manager.ts) received an unknown error. The [process helper](../../../scripts/trusted-raycast-process.mjs) now supports a longer wait that only the Linear worker requests. The test recovered the exact HTTP 401 response. The worker also reported both timeouts when neither request settled.
6. **Medium. The Intel Mac job missed a process check.** The [failing run](https://github.com/taowang1993/tockteam/actions/runs/52314425144/job/161792907660) missed a descendant during a five-second observation. A package inventory probe also exceeded ten seconds. All 17 tests in the affected file passed alone. The [Mac runner](../../../scripts/ci-root-tests.mjs) now schedules that file in its serial group. The timeouts and process assertions are unchanged. The two focused files passed all 34 tests. [All six hosted jobs](https://github.com/taowang1993/tockteam/actions/runs/52327135991) passed on `55e3cb83`, including the [Intel Mac job](https://github.com/taowang1993/tockteam/actions/runs/52327135991/job/161836466848).
7. **Low. Active Cycle requested an unused, deprecated viewer field.** The old viewer query included `User.inviteHash`. [Preparation](../../../scripts/prepare-linear-views.mjs) now requests only the ID for this lookup. The three initial cycle requests and follow-up screens passed without deprecation warnings.
8. **Low. Desktop discarded the details behind the cleanup warning.** A simulated HTTP 503 left only a generic warning in the log. The [manager](../../../src/user-raycast-manager.ts) now associates validated results with the original error. [Desktop](../../../src/main.ts) writes the summary to the local file. The [shutdown tests](../../../tests/user-raycast-oauth-runtime.test.ts) verified the fix with simulated responses.

## Corrected Package

The [package](../../../src/user-raycast-linear-package.ts) has 297 files, 29,455,644 bytes and digest `8e76c62fdceaf15e7564bf1113a9c971d59ecc1e08665c7fed5794b83b2f81f4`. The two preceding view packages remained recoverable in isolated catalogs. Recovery left each restored command disabled. Registration did not transfer between revisions. The ten [registration checks](installed-registration.mjs) passed against the main process code from the verified installation.

The [start page](sign-in-page.mjs) identifies the selected view and explains the limited read. Nine previews at 1512 × 949 CSS pixels and 2× scale showed the correct command. A second layout at 320 × 640 kept the button accessible. Viewing the page initiated zero exchanges.

## Offline Results

The installed files and the separate schema run each produced **55 screenshots**. Every pair matched byte for byte. Only the initial **Notifications** list and its action menu differed from the earlier set. The launcher occupied 750 × 475 CSS pixels within a 1512 × 949 preview at 2× scale. The dark theme had no skin. There was no overflow or runtime error. Chromium repeated the existing warning about `frame-ancestors` in a meta tag.

| Command | Read Requests | Screenshots |
| --- | ---: | ---: |
| Search Issues | 4 | 6 |
| My Issues | 6 | 8 |
| Created Issues | 3 | 4 |
| Active Cycle | 6 | 7 |
| Search Projects | 10 | 10 |
| Search Custom Views | 3 | 6 |
| Search Documents | 5 | 4 |
| Notifications | 3 | 4 |
| Favorites | 3 | 6 |
| **Total** | **43** | **55** |

All 43 requests across 20 distinct query documents matched [Linear’s public schema at aacef313](https://github.com/linear/linear/blob/aacef3137086c3c57fd854227919e997e58f62dc/packages/sdk/src/schema.graphql). The check used GraphQL 15.10.2, rejected invalid variables, required exactly one query per document and checked deprecated fields separately. Zero errors and zero deprecation warnings remained.

The [request checker](read-check.mjs) allows only the initial requests for the chosen view and one search for **Search Issues**. It checks the query digest, variables and response shape. The session test used a synthetic launcher owner and a local provider. The disposable worker could reach only the test relay. The five candidate scenarios covered all nine views. The final source repeated the populated scenario, for 54 sessions in total. All callback listeners closed and all temporary workers and profiles were removed.

- **Populated and empty lists** rendered in all nine views. With no active cycle the extra cycle request was omitted.
- **Partial data with errors** failed the check in every view. In a separate scenario the test relay rejected unexpected write access before sending any data requests and cleaned up the simulated grants.
- **Two successful revocations** produced nine clean exits. A slow successful refresh revocation followed by a 401 for access produced one confirmation and a warning. The harness intentionally returned a failure for that scenario. After the delayed cleanup, one repeated request per completed view was denied. The additional request exists only in the test.

## Live Search Issues on Desktop

On December 29, the owner approved a separate live check of **Search Issues** at [`c9c4c81b`](https://github.com/taowang1993/tockteam/commit/c9c4c81bbed96e5813aab81084ac4e5472679411). The [sanitized results](desktop-live.json) cover an ad hoc signed Mac installation with an isolated profile on the extended display. All 208 build files matched the earlier signed build. The installed app archive and bundle matched the offline record.

The first attempt stopped before the browser redirect. The [launcher action](../../../src/launcher-actions.ts) expires after 30 seconds. In a separate control, waiting 31.6 seconds left **Search Issues** selected, but opening it only refreshed the results. The test then requested fresh results, verified the selected command and registration, checked the read-only sign-in link and canceled locally. No browser redirect occurred during this control.

For the live run, the test refreshed the selection when the owner clicked **Continue to Linear**. The owner saw “Sign-in complete. You can return to TockTeam.” The signed window finished loading recent issues and one search. **Back to Search** returned to the launcher. Only read access was requested. The test saved no issue text, search term, tokens or screenshots of account data.

The command was disabled again. The callback and debugging listeners closed. No tracked processes remained. The private app, build and profile were removed.

The [second signed run](desktop-retry.json) at `4dd042c5` repeated the read-only search on the extended display. The owner confirmed sign-in. Recent issues loaded, the search completed once and **Back to Search** returned to the launcher. All 208 files matched the independently verified build. The 139 preliminary tests passed, and all ten registration tests passed again against the installed files.

The new log recorded a successful refresh token revocation and a timeout while waiting for the access token response. Both requests shared 1,500 ms. The log does not show how much time each consumed. The owner again found **TockTeam Linear Test** absent from **Authorized applications**. Both listeners closed, all tracked processes exited, and the temporary installation, profile and build were removed.

## Desktop Sign-Out Diagnostics

At `6a5e0ecf`, the [worker](../../../src/user-raycast-child.ts) reports a refresh and access result only when the [client](../../../src/user-raycast-oauth-client.ts) made exactly those two requests for one pair. The [validator](../../../src/user-raycast-contract.ts) checks both outcomes against the counts and reason codes. Two unrelated single requests cannot produce a pair.

For example, a simulated refresh confirmation followed by an access rejection produced this suffix in `desktop.log`.

```text
[reasons=http-401 attempted=2 confirmed=1 failed=1 refresh=confirmed access=http-401]
```

The visible warning, launcher messages and serialized errors carry no new details. The summary excludes token values, session IDs, URLs and provider response bodies. Missing or invalid reports yield `reasons=unknown` without invented counts. No extra request runs on sign-out.

The focused tests first reproduced the missing details, ambiguous request order and a log field that could travel with a serialized error. They passed after the fixes. All 282 checks in the broader run passed without skips. All 301 reviewed SDK files matched before and after. TypeScript, the isolated Mac build and the packaging check passed. The compiled Main, worker and SDK bundles contained the new handling. This run used simulated Linear responses and did not sign in.

Set `TOCKTEAM_LINEAR_OUTPUT` to the [reviewed SDK output](report.md#reviewed-build) for the broader run.

```sh
node --test --test-concurrency=1 --test-reporter=tap '--test-name-pattern=mocked shutdown' tests/user-raycast-oauth-runtime.test.ts
node --test --test-concurrency=1 --test-reporter=tap tests/user-raycast-oauth-cleanup.test.ts tests/user-raycast-oauth-runtime.test.ts
pnpm run typecheck
report=.beads/reports/2026-12-28-launcher-linear
node --test --test-concurrency=1 --test-reporter=tap \
  "$report/sign-in-page.test.mjs" tests/user-raycast-command-owner-main.test.ts \
  tests/user-raycast-command-owner-proof.test.ts tests/user-raycast-command-owner-runtime.test.ts \
  tests/user-raycast-linear-*.test.ts tests/user-raycast-oauth*.test.* \
  "$report/read-check.test.mjs" "$report/recovery.mjs" "$report/registration.mjs"
```

## Signed Mac Follow-Up

On December 29, a fresh ad hoc signed Mac build at `5c6888c9` passed the [offline checks](desktop-offline.json). All 208 build files matched an independent build. With no account configured, the installed launcher showed the nine read-only commands, explained why **Search Issues** could not sign in and hid the commands again when disabled. No Linear request was sent. The first runner stopped at 300 seconds after the app had quit. A fresh run with a 900-second limit completed in 355 seconds, including installer cleanup. All five screens matched the first run.

**All nine views recovered after a real two-minute timeout with a simulated provider.** Each rejected the original page after reopening. Approval on the new page succeeded after 112 seconds. Five cancellation and five denial cases also recovered. No failed attempt exchanged a code or read issues.

The 56 offline runs used a simulated launcher owner and provider. The first 22 used the worker and renderer copied from the installation. Later runs used builds with identical file hashes. All 250 simulated reads matched the previously checked queries and variables. All 326 captures matched their references across 55 distinct screens. These are repeat observations of the same states.

**Desktop warned when either sign-out request lacked confirmation.** The checks distinguished failures of the refresh request, the access request and both requests. They verified the private log summary and the absence of those details in the visible warning. Search worked after 58 minutes idle. Notifications and Search Projects stayed open for more than an hour without further reads. Both warned on incomplete sign-out after the simulated credentials expired. These timings use a one-hour test lifetime.

The local Mac suite passed 7,955 tests with 52 skipped and no failures. TypeScript, the packaging check and 77 installation and release contract tests passed. All eight installed Linear inputs matched the standard test build. Six other client bundles and their source maps differed. The builds resolved the same sources through different dependency paths and four bundles included repeated modules.

## Independent Sign-Out Deadlines

At `710a5ae7`, each request gets up to 1,500 ms. The Linear worker has 3,500 ms for two requests and shutdown. The other workers retain their existing limits. A shared token value is sent once. Following [Linear’s documented responses](https://linear.app/developers/oauth-2-0-authentication#revoke-an-access-token), the client counts a direct HTTP 200 as confirmation. It keeps the warning for a timeout or HTTP 401.

The original and fixed clients ran through six [local HTTP cases](desktop-deadlines.json). The client and worker files for each version matched the corresponding Mac package. A local server handled all 24 requests with fake credentials. Each case made three concurrent calls to clean up the same two credentials. In each run the server received exactly two requests, with refresh first.

With two 900 ms replies, the original client reported an access timeout after 1,504 ms. The fix received both confirmations in 1,811 ms. Two 1,150 ms replies ending in HTTP 401 produced the correct rejection in 2,309 ms. When refresh stalled, the second request still succeeded. Two stalled replies timed out in 3,006 ms. These results reproduce the failure mode. The live log lacks separate request durations, so the cause of that particular timeout remains uncertain.

The Mac locked before the temporary installation could launch. The test removed the copy. A separate offline check verified the signature of a fresh ad hoc signed Mac package. Its app archive was byte-for-byte identical to the one in the stopped run. The check read the files directly from that archive. All 208 build files matched two independent builds. The eight runtime files also matched the local Mac suite. The package passed ten registration tests and 29 cleanup tests using the packaged worker and API. All 19 tracked workers exited.

The broader run passed 283 tests. The local Mac suite passed 7,956 with 52 skipped and no failures. These counts overlap. The checks made no Linear account requests. The temporary files were removed. The five screens in the earlier report still describe the previous build.

The first command reproduced the shared timeout. The second reproduced the forced shutdown. Both passed after the fixes. The third includes the process ownership and retirement checks.

```sh
node --test --test-concurrency=1 --test-reporter=tap '--test-name-pattern=first-party OAuth cleanup' tests/user-raycast-oauth-cleanup.test.ts
node --test --test-concurrency=1 --test-reporter=tap '--test-name-pattern=mocked shutdown' tests/user-raycast-oauth-runtime.test.ts
node --test --test-concurrency=1 --test-reporter=tap tests/user-raycast-oauth-cleanup.test.ts tests/user-raycast-oauth-runtime.test.ts tests/user-raycast-oauth-linear-verification.test.mjs tests/trusted-raycast-process.test.ts tests/trusted-raycast-lifecycle-faults.test.ts tests/user-raycast-process-descendants.test.ts tests/user-raycast-process-ownership.test.ts
```

## Signed Mac Check With Independent Deadlines

The [third signed run](desktop-deadline-live.json) at `7b5557b3` used the fix from `710a5ae7` on an extended display. All 208 build files matched the independent build. Both private installations used the same ad hoc signed Mac archive. The package passed 59 launcher checks, 71 simulated sign-in and cleanup checks, ten registration checks and 29 installed cleanup checks. All 19 tracked test workers exited.

The offline window showed all nine commands when enabled and hid them again when disabled. Both disabled screenshots matched the earlier captures exactly. In each of the three other screenshots, 18 pixels out of 3,024 × 1,898 changed by one level out of 255. No visible difference was found. No account data was captured.

After a 31.6-second wait, opening an expired selection refreshed results without launching a command. The control attempt ended locally without a redirect. For the live check, the launcher renewed the selection in 423 ms. The owner confirmed sign-in. **Search Issues** loaded recent issues, completed one search and returned via **Back to Search**. The app recorded no command or renderer errors.

The earlier [access token timeout](desktop-retry.json) did not recur. Linear confirmed revocation of the refresh token, then returned HTTP 401 for the access token. [Linear’s response definitions](https://linear.app/developers/oauth-2-0-authentication#revoke-an-access-token) identify 401 as an authentication failure. Desktop reported one confirmation and kept the warning. The owner found **TockTeam Linear Test** absent from **Authorized applications**. The command was disabled again. Both listeners closed, no tracked processes remained and the temporary apps, profiles and build were removed.

In a separate offline test, the [verification fixture](../../../tests/fixtures/linear-revocation-verification.mjs) ran eight simulated scenarios against the same worker and API files. With the same pair of revocation replies, a follow-up read could still succeed, fail authentication or remain inconclusive. Only two direct confirmations counted as full revocation. All eight cases passed without external requests.

## Signed Mac Check After Sign-Out

On December 30, the [temporary signed copy](desktop-access-check.json) at `e4828b13` ran **Search Issues** once with read-only access. Recent issues loaded, a search completed and **Back to Search** returned to the launcher. The first setup attempt had stopped before opening the browser. After correcting how the test created its private file, eight offline startup cases passed.

The test made a small `viewer.id` request and discarded the ID. Linear confirmed refresh token revocation and returned HTTP 401 on the separate access token revocation request. After the SDK cleared its local tokens, the test repeated the same read once with the same access token, within its reported lifetime. Linear returned HTTP 401 with an authentication error and no data. **This grant had lost access.** Desktop retained the original warning.

All 208 baseline files matched the previous Mac build. Only `user-raycast/api.mjs` changed in the temporary copy to observe the two reads. The regular app makes no extra read. The same 22 simulated cases passed before signing, after signing and using the installed file. Both listeners closed, the extension was disabled again and no test processes remained. The temporary installations and build folder were removed.

## Eight Live Read-Only Views

The December 30 [results](../2026-12-30-launcher-sign-out/launcher-checks.json) cover the other eight commands at `1b88825b`. Each opened a searchable list and finished loading. Each had one **Continue to Linear** page and one read-only sign-in. The test signed out before starting the next command. That is why the same screen appeared with different titles.

The Mac check ran the real command manager and extension worker with a simulated launcher window. The restricted worker sent requests through a local relay. The [read checks](read-check.mjs) matched each query and its variables to the selected command and checked the responses. All 301 reviewed SDK files matched. The package matched the [297-file build](#corrected-package). **Search Issues** remains the only view tested live in the signed Desktop window.

| View | Successful Reads Before Sign-Out | Repeat After Sign-Out |
| --- | --- | --- |
| My Issues | Assigned issues | Denied |
| Created Issues | Created issues | Denied |
| Active Cycle | Viewer and teams | Denied |
| Search Projects | Projects and initiatives | Denied |
| Search Custom Views | Custom views | Denied |
| Search Documents | Projects, initiatives and documents | Denied |
| Notifications | Notifications | Denied |
| Favorites | Favorites | Denied |

All 12 initial reads returned HTTP 200. **Active Cycle** had no cycle to query for the initial selection. The offline run also tested a populated cycle, bringing its count to 13 reads. No command changed Linear data or marked notifications as read.

Each session produced two different results during sign-out. Linear confirmed refresh token revocation with HTTP 200 and returned HTTP 401 for the separate access token revocation. The SDK preserved its warning and the test process exited with code 1 in every case. After the worker stopped and the callback closed, the test repeated one previously successful read with the same credential within its lifetime. **All eight repeats returned HTTP 401 with an authentication error and no data.** That establishes loss of access for these eight sessions. The separate revocation requests remain unconfirmed.

Eight offline rehearsals also exercised this warning. All 21 sign-in and read checks and all 16 package, registration and recovery checks passed. The test removed the temporary workspaces. The saved results omit account data, credentials, sign-in links and response bodies.

## What Remains Unverified

Linear did not confirm separate access token revocation. [RFC 7009 §2.1](https://www.rfc-editor.org/rfc/rfc7009.html#section-2.1) allows refresh token revocation to invalidate related access tokens. The repeat reads establish the outcome for the nine tested December 30 grants. The cause of the HTTP 401 on the revocation requests remains unknown. The three earlier Desktop runs did not repeat the read. The [earlier live search](views.md#live-search-issues) verified loss of access on a different package.

The four commands that change Linear data and the background menu remain outside this read-only package. No permission was widened. The two earlier installation checks rejected the records from `160648e0` after the runtime changed. [Run #52505581311](https://github.com/taowang1993/tockteam/actions/runs/52505581311) refreshed [all 27 checks](../../../scripts/ueli/installed-evidence-catalog.json) at `1707bb52` across macOS, Windows and Linux. These checks cover installation and rollback. They do not verify Linear sign-out. The [current records](../2026-12-30-launcher-sign-out/report.md#hosted-checks-after-the-footer-fix) cover all 27 checks at `3a73fcd9` after the footer fix. Release remains on hold.

## Verification Commands

The December 29 follow-up also checked the saved installation records. The final two commands validate the records without publishing a release.

```sh
node --test --test-concurrency=1 --test-reporter=tap tests/launcher-installed.test.ts tests/installed-baseline-run.test.mjs tests/release-version.test.ts tests/release-workflow.test.ts tests/ueli-package-feasibility.test.ts
node scripts/ueli/check-package-feasibility.mjs
node scripts/check-release-version.mjs --tag v0.1.14
node scripts/ueli/installed-evidence.mjs
node scripts/ueli/installed-evidence.mjs --release
```

The Desktop check also ran these focused groups. The 59 launcher tests and 59 sign-in and cleanup tests passed without skips. The ten registration tests ran before installation and again against the installed files.

```sh
node --test --test-concurrency=1 --test-reporter=tap tests/launcher-actions.test.ts tests/launcher-installed-command-renderer.test.ts tests/launcher-ipc.test.ts
node --test --test-concurrency=1 --test-reporter=tap tests/user-raycast-oauth-cleanup.test.ts tests/user-raycast-oauth-runtime.test.ts tests/user-raycast-oauth-linear-verification.test.mjs .beads/reports/2026-12-28-launcher-linear/sign-in-page.test.mjs
```

Counts overlap. The original root suite at `55e3cb83` passed 7,953 tests with 52 skipped and zero failures. The five focused groups passed 488 with no skips. The separate sign-in, request and cleanup run passed 44 tests. The schema verifier passed ten assertions.

Use the project Node runtime and isolated temporary folders. `TOCKTEAM_LINEAR_OUTPUT` points to the [reviewed SDK output](report.md#reviewed-build). `TOCKTEAM_LINEAR_INSTALLED_MAIN` identifies the verified copy of `main.js` read back during this check. The schema verifier takes the absolute paths to the verified GraphQL module and pinned schema.

```sh
node --test --test-concurrency=1 --test-reporter=tap tests/user-raycast-oauth-cleanup.test.ts
node --test --test-concurrency=1 --test-reporter=tap tests/historical-runner.test.ts tests/release-workflow.test.ts
node --test --test-concurrency=1 --test-reporter=tap tests/user-raycast-linear-registration.test.ts tests/user-raycast-linear-views.test.ts .beads/reports/2026-12-28-launcher-linear/registration.mjs .beads/reports/2026-12-28-launcher-linear/recovery.mjs
node --test --test-concurrency=1 --test-reporter=tap .beads/reports/2026-12-28-launcher-linear/sign-in-page.test.mjs .beads/reports/2026-12-28-launcher-linear/read-check.test.mjs tests/user-raycast-oauth-cleanup.test.ts
node .beads/reports/2026-12-28-launcher-linear/verify-schema.mjs "$GRAPHQL_MODULE" "$LINEAR_SCHEMA"
node --test --test-reporter=tap .beads/reports/2026-12-28-launcher-linear/installed-registration.mjs
node --test --test-reporter=tap --test-concurrency=1 tests/user-raycast-renderer.test.ts tests/user-raycast-collection-renderer.test.ts tests/launcher-installed-command-renderer.test.ts
node --test --test-concurrency=1 --test-reporter=tap tests/user-raycast-linear-package.test.ts tests/user-raycast-linear-search.test.ts tests/user-raycast-linear-registration.test.ts tests/user-raycast-linear-views.test.ts .beads/reports/2026-12-28-launcher-linear/registration.mjs
node --test --test-reporter=tap --test-concurrency=1 tests/user-raycast-catalog.test.ts tests/user-raycast-install.test.ts tests/user-raycast-install-selection.test.ts tests/user-raycast-installed-inventory.test.ts tests/user-raycast-helper-source-modes.test.ts tests/user-raycast-menu-discovery.test.ts tests/user-raycast-source-build.test.ts tests/user-raycast-source-output.test.ts tests/user-raycast-source-capacity.test.ts tests/user-raycast-roster-saved-state.test.ts tests/user-raycast-roster-benchmark.test.ts .beads/reports/2026-12-28-launcher-compatibility/capacity.mjs
node --test --test-concurrency=1 --test-reporter=tap tests/user-raycast-oauth-authorization.test.ts tests/user-raycast-oauth-authorizations.test.ts tests/user-raycast-oauth-cleanup.test.ts tests/user-raycast-oauth-credential-capacity.test.ts tests/user-raycast-oauth-credential-channel.test.ts tests/user-raycast-oauth-credential-quota.test.ts tests/user-raycast-oauth-credentials-install.test.ts tests/user-raycast-oauth-credentials.test.ts tests/user-raycast-oauth-host-main.test.ts tests/user-raycast-oauth-host.test.ts tests/user-raycast-oauth-linear-verification.test.mjs tests/user-raycast-oauth-persistence-runtime.test.ts tests/user-raycast-oauth-persistence.test.ts tests/user-raycast-oauth-registration-channel.test.ts tests/user-raycast-oauth-registration-runtime.test.ts tests/user-raycast-oauth-registration.test.ts tests/user-raycast-oauth-request-callback.test.ts tests/user-raycast-oauth-runtime.test.ts tests/user-raycast-oauth-token-runtime.test.ts tests/user-raycast-oauth-token-set.test.ts tests/user-raycast-oauth-tokens.test.ts tests/user-raycast-oauth.test.ts .beads/reports/2026-12-28-launcher-linear/sign-in-page.test.mjs
node --test --test-concurrency=1 --test-reporter=tap .beads/reports/2026-12-28-launcher-linear/recovery.mjs
node scripts/prepare-core-tests.mjs
node scripts/build.mjs
node node_modules/typescript/bin/tsc --noEmit --pretty false
node scripts/ci-root-tests.mjs
```
