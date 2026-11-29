# Linear Offline Verification and Historical Evidence

All seven offline checks passed with the 78aa9a81 signed runtime. The test provider simulated the read-only query, successful and HTTP 401 cleanup, and shutdown while a query was pending. Three checks exercised the one-use local page and its owner checks. The fixture also verified that an unproved process exit preserves the temporary directory. All actual test process groups retired. [Evidence](proof.json)

The September 30 read-only run projected four issue rows, recorded a cleanup warning and verified local teardown. It kept no revocation status or deadline outcome for individual requests. The October 1 run also projected four rows and recorded at least one actual HTTP 401 during cleanup. The request identity and any companion request outcome remain unknown. [September 30 record](../2026-09-30-linear-readonly-ready-now.md) · [October 1 record](../2026-10-01-linear-readonly-cleanup-status.md)

Linear documents the token form field, a token type hint when available and HTTP 200 as confirmation. The public contract leaves the companion token’s outcome unspecified. The available records leave the September warning unexplained and provider-side revocation unverified. [Linear OAuth documentation](https://linear.app/developers/oauth-2-0-authentication)

The prepared runner remains disabled. The test registration’s public Client ID and fresh permission are still required for a live attempt. The current tests used synthetic provider responses and a loopback callback.

## Current Signed Runtime

The signed `6c2a1de1` API bundle and dependency archive matched the earlier test inputs byte for byte. The extension worker differed. All seven offline checks passed with the current worker, including the mock HTTP 401, shutdown during a pending query, and the one-use local page. All test process groups retired and their temporary data was removed. [Signed Runtime Evidence](signed-6c2a1de1/proof.json)

The September warning still has no recorded cause. Live revocation and Keychain acceptance remain open. The live test runner remains disabled.
