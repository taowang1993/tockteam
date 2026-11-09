# OAuth Loopback Callback Path

Confirmed findings **1**, fixed at **7a68bb6a**.

1. **P3 — An exact registered double-slash path could not finish sign-in.** The independent registration accepted an absolute loopback callback ending in two slashes. The HTTP listener then resolved the raw request target as a URL reference and returned 400 for the correct callback. The listener now anchors the matching raw target to its bound origin before parsing it. A single-slash variant still gets 404. A malformed target still gets 400 and the correct callback can follow it. [Callback Listener](../../../src/user-raycast-oauth.ts) · [Regression](../../../tests/user-raycast-oauth-request-callback.test.ts)

The first correction passed the new regression and changed the malformed-target response from 400 to 404. The final version restored the distinction and passed both path tests, all 83 focused OAuth checks and TypeScript. A separate real first-party command used the public SDK and a simulated provider to complete the double-slash callback through the Manager. It also verified listener and command cleanup. The test root was removed. The review applied the code simplification, security and hardening, and performance references to the final diff. [Verification](verification.json)

The existing signed **c99eb1f7** app remains the package authority for the earlier checks. The callback fix awaits final signed packaging. Live provider acceptance, the remaining 64-menu pause and full release sign-off remain open.

## Verification Commands

Run from the repository with staged Node v24.20.0, an isolated temporary directory and the local staff group.

~~~sh
.stage/node-runtime/bin/node --test --test-concurrency=4 --test-timeout=45000 \
  tests/user-raycast-oauth-request-callback.test.ts \
  tests/user-raycast-oauth-authorization.test.ts \
  tests/user-raycast-oauth-authorizations.test.ts \
  tests/user-raycast-oauth-registration.test.ts \
  tests/user-raycast-oauth-registration-runtime.test.ts \
  tests/user-raycast-oauth.test.ts \
  tests/user-raycast-oauth-host-main.test.ts
.stage/node-runtime/bin/node --test --test-concurrency=4 --test-timeout=45000 \
  --test-name-pattern='^a real first-party child completes registered loopback authorization through a private Manager presenter$' \
  /Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-oauth-loopback.noindex-cB318O/sdk-double-slash.test.ts
.stage/node-runtime/bin/node node_modules/typescript/bin/tsc --noEmit --incremental false --pretty false
~~~
