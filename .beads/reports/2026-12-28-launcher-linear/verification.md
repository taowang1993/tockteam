# Linear Read-Only Verification

December 28–29, 2026 · [Runtime 55e3cb83](https://github.com/taowang1993/tockteam/commit/55e3cb83f9ba427ffa767c24a0dae08229b06c8e) · [Offline results and file hashes](verification.json)

**All nine read-only views passed with simulated data.** The Mac package was signed, installed in a private folder and rolled back after a deliberate validation failure. The checks used the worker and renderer recovered from the installation. The Desktop window stayed closed and there was no live sign-in.

## Confirmed Findings

**Five confirmed findings.** Four affect Linear behavior and one affects Mac CI. The live sign-out question is separate.

1. **High. Notifications requested three unavailable fields.** Both the initial list and refresh requested `title`, `subtitle` and `url` from the base notification type. The earlier simulated response had hidden the failure. [Preparation](../../../scripts/prepare-linear-views.mjs) now derives labels and available links from the event and its related resources. Both requests passed the [schema check](audit-read.mjs).
2. **High. A missing sender could prevent the inbox from opening.** The first corrected package tried to use a 213,961-byte app logo where a list icon may be at most 65,536 bytes. The failure reproduced with installed files. [Notification rows](../../../scripts/prepare-linear-views.mjs) now use the built-in bell for missing senders and bots, while user rows keep their avatars. Verified the original case and an unknown bot with simulated data. The [regression test](../../../tests/user-raycast-linear-views.test.ts) protects the fallback.
3. **Medium. A slow refresh reply could arrive after the worker stopped listening.** A 1,050 ms reply reliably missed the old 750 ms limit. The [client](../../../src/user-raycast-oauth-client.ts) now gives refresh up to 1,200 ms when both tokens exist. It keeps the 1,500 ms total deadline and the existing shutdown limit. The delayed reply and stalled endpoint tests passed. Only a direct HTTP 200 counts as confirmation.
4. **Medium. The Intel Mac job missed a process check.** The [failing run](https://github.com/taowang1993/tockteam/actions/runs/52314425144/job/161792907660) missed a descendant during a five-second observation. A package inventory probe also exceeded ten seconds. All 17 tests in the affected file passed alone. The [Mac runner](../../../scripts/ci-root-tests.mjs) now schedules that file in its serial group. The timeouts and process assertions are unchanged. The two focused files passed all 34 tests. [All six hosted jobs](https://github.com/taowang1993/tockteam/actions/runs/52327135991) passed on `55e3cb83`, including the [Intel Mac job](https://github.com/taowang1993/tockteam/actions/runs/52327135991/job/161836466848).
5. **Low. Active Cycle requested an unused, deprecated viewer field.** The old viewer query included `User.inviteHash`. [Preparation](../../../scripts/prepare-linear-views.mjs) now requests only the ID for this lookup. The three initial cycle requests and follow-up screens passed without deprecation warnings.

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

## What Remains Unverified

The [earlier live search](views.md#live-search-issues) ran on a different package. That session lost access, but the worker recorded zero confirmations and no timing measurements. The offline timeout reproduction cannot establish why that happened. The current package needs an attended read-only check in the installed Desktop window. No live provider outcome can be inferred from these simulations.

The four commands that change Linear data and the background menu remain outside this read-only package. No permission was widened. Release remains on hold.

## Verification Commands

Counts overlap. The root suite passed 7,953 tests with 52 skipped and zero failures. The five focused groups passed 488 with no skips. The separate sign-in, request and cleanup run passed 44 tests. The schema verifier passed ten assertions.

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
