# Host-Registered OAuth Request Creation

Commit `d11b9f5d` lets generic public `authorizationRequest()` obtain an explicit independent loopback registration through the existing private OAuth channel. It captures client options before waiting, matches the registered endpoint and client ID, then returns the existing authentic immutable request with independent state, verifier, S256 challenge, callback and `toURL()`. The registration lookup uses the current Manager command/digest/session identity and never calls token storage.

This checkpoint creates requests only. **Main has no production generic provider registration**, and generic `authorize()` remains unavailable. The injected first-party Manager fixture supplies fake registration data. It proves the source path, not provider approval, browser presentation, a new callback listener or a working account login. App/AppURI/custom-scheme routes remain incomplete; no Raycast scheme is claimed.

## Review and Verification

Total confirmed introduced findings: **0**. **0 unresolved findings** in this reviewed source slice. Parent and independent review applied all three required references: code simplification, security and hardening, and performance optimization. No performance improvement is claimed.

The public behavior failed first with unavailable registration; the real first-party child then reproduced unavailable transport before the bridge was added. Early direct-TypeScript import and expected-origin fixture errors are excluded from behavioral RED. Intermediate type checks identified the prior actor-only public dictionary type and helper-test typings; these were corrected before final verification.

Final parent OAuth checks passed **133/133**. Focused checks passed **51/51** and independent review passed **18/18**; these counts overlap. Final noEmit exited 0 with an empty log. Bundled projection/message/package checks passed **6**, skipped **1**, failed **0**; the archive was unconfigured. Final source/test hashes match the manifests and all 11 reviewed paths. Staged whitespace passed.

```sh
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs oauth-registration-final-20261020-a --test --test-concurrency=1 --test-timeout=45000 tests/user-raycast-oauth-registration.test.ts tests/user-raycast-oauth-registration-channel.test.ts tests/user-raycast-oauth-registration-runtime.test.ts tests/user-raycast-oauth-request-callback.test.ts tests/user-raycast-oauth-authorization.test.ts tests/user-raycast-oauth-tokens.test.ts tests/user-raycast-oauth-token-set.test.ts tests/user-raycast-oauth-token-runtime.test.ts tests/user-raycast-oauth-cleanup.test.ts tests/user-raycast-oauth.test.ts tests/user-raycast-oauth-runtime.test.ts tests/user-raycast-build.test.ts tests/user-raycast-oauth-credentials.test.ts tests/user-raycast-oauth-credentials-install.test.ts tests/user-raycast-oauth-persistence.test.ts tests/user-raycast-oauth-persistence-runtime.test.ts tests/user-raycast-oauth-credential-channel.test.ts tests/user-raycast-oauth-credential-quota.test.ts tests/user-raycast-oauth-credential-capacity.test.ts
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs oauth-registration-types-20261020-c node_modules/typescript/lib/tsc.js --noEmit
```

Tests cover exact frozen registration data, literal 127.0.0.1/nonzero-port callbacks, endpoint/client matching, independent PKCE values, captured input/provider/owner, malformed/accessor/Proxy data, foreign/unsafe callbacks, other redirect-method rejection, shared sequence/replay/currentness, stale approvals, sanitized errors and continued token operations after a failed lookup. Real first-party child tests cover successful private registration and missing, foreign, revoked and throwing providers. Generic authorization remains unavailable and no private OAuth frame/verifier is projected. Existing Linear and token-storage regressions pass.

## Cleanup and Remaining Scope

The saved current parent audit covers **13 wrappers**, **39 ESRCH probes** and **129 absent disposable-root receipts**. Test fixtures assert owned child groups stopped. The reviewer checked its positive wrapper and negative root group once; the helper reported a negative-group-only check. Exact receipts are embedded in JSON. Earlier persistence/credential and historical process IDs were not re-probed; these records are not a complete historical descendant journal.

Actual Main provider configuration/approval, generic authorization and provider presentation, public independent/custom callbacks and automatic logout preferences remain open, together with the historical actual Linear cleanup warning. No real provider/account/Keychain/native/GUI/screenshot, product build/stage/install or human acceptance occurred. Installed Electron is unchanged; restart it after a later permitted updated build/install.

Beads `tockteam-qwzg.8.37.5` closes only at generic registered-request source scope. OAuth and the full implementation remain active. The ledger has **567 matching source pins**, **37 unique requirement groups**, and both full-completion flags remain false.
