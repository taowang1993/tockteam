# OAuth SDK Token Persistence

Commits `fc9e1aa8` and `ce14ac19` connect generic public token methods through the existing private child/Manager channel to encrypted per-installation, extension and provider Host storage. Selected Main bindings use the existing secure codec seam with current catalog, approved digest/session and deny-effects/quit checks. Fresh first-party child runtimes restore exact fake token metadata and timestamp without rewriting saved bytes. Scoped removal and uninstall preserve other providers/installations and legacy data.

OAuth client behavior was extracted from the shared API into `src/user-raycast-oauth-client.ts`; the shared API shrank from 1,011 to 925 lines. The historical Linear pilot retains its memory storage, read-only authorization and truthful cleanup diagnostics. Generic authorization still reports that provider registration is unavailable. No independent client registration or URL scheme authority is invented.

## Confirmed Findings

Total confirmed development findings: **3**, all fixed and verified; **0 unresolved findings** in this reviewed slice. The independent review confirmed the quota issue below; it is counted once.

1. **P2 — Public overridden Linear removal was bypassed by the new wrapper.** Affected path: `src/user-raycast-oauth-client.ts`. Cleanup could bypass the public removeTokens override and conceal its failure. Track public wrapper identity in the existing cleanup registry. **Fixed and verified.**
2. **P2 — Distinct providers could grow credential files without a bound.** Affected path: `src/user-raycast-install.ts; src/user-raycast-oauth-credential-quota.ts`. An approved extension could grow persisted credential state indefinitely through distinct provider IDs. 32 durable provider files, 2 MiB prospective stable/old-staging bytes, 1024-entry bounded scan, parent-scoped reentrancy lock and second publication admission. **Fixed and verified.**
3. **P3 — Explicit null client options collapsed to defaults.** Affected path: `src/user-raycast-oauth-client.ts`. Malformed explicit options were accepted rather than rejected. Default only omitted/undefined options and reject explicit null. **Fixed and verified.**

## Verification

The first public non-Linear persistence check failed because the constructor rejected it; the real first-party child then reproduced unavailable credential transport. Separate behavioral RED checks reproduced each development finding. Fixture setup/type errors and the quota observation-predicate timeout are excluded from product findings.

Final parent checks passed **115 OAuth tests** and **33 disjoint settings/installation tests**. After that broad run, a single test-only parameter annotation changed; reversing that annotation exactly reproduces the broad manifest hash. The current quota test passed again, and final noEmit exited 0 with an empty log. Production source did not change after the broad run. Independent review passed **25 focused**, **19 Linear cleanup**, and **1 current quota** checks; these overlap and are not additive. Bundled projection/message/package checks passed **6**, skipped **1**, failed **0**; the archive was unconfigured, so no archive-integrity or broader third-party execution claim follows. Source and staged whitespace checks passed.

```sh
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs oauth-persistence-final-20261020-a --test --test-concurrency=1 --test-timeout=45000 tests/user-raycast-oauth-request-callback.test.ts tests/user-raycast-oauth-authorization.test.ts tests/user-raycast-oauth-tokens.test.ts tests/user-raycast-oauth-token-set.test.ts tests/user-raycast-oauth-token-runtime.test.ts tests/user-raycast-oauth-cleanup.test.ts tests/user-raycast-oauth.test.ts tests/user-raycast-oauth-runtime.test.ts tests/user-raycast-build.test.ts tests/user-raycast-oauth-credentials.test.ts tests/user-raycast-oauth-credentials-install.test.ts tests/user-raycast-oauth-persistence.test.ts tests/user-raycast-oauth-persistence-runtime.test.ts tests/user-raycast-oauth-credential-channel.test.ts tests/user-raycast-oauth-credential-quota.test.ts tests/user-raycast-oauth-credential-capacity.test.ts
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs oauth-persistence-lifecycle-20261020-a --test --test-concurrency=1 --test-timeout=45000 tests/user-raycast-install.test.ts tests/user-raycast-preferences-install.test.ts tests/user-raycast-preference-store.test.ts
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs oauth-persistence-types-20261020-f node_modules/typescript/lib/tsc.js --noEmit
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs oauth-persistence-quota-final-20261020-a --test --test-concurrency=1 --test-timeout=45000 tests/user-raycast-oauth-credential-quota.test.ts
```

Tests cover captured/default provider identity, complete token metadata and independent snapshots, old/in-flight owner rejection, malformed input/result sanitization, private frame identity/sequence/replay/cancel/close, encrypted fresh-child restoration, separate catalog installations, scoped removal/uninstall, unavailable codec and revoked approval. Selected actual Main code uses an injected AES-GCM test codec; actual safeStorage and Keychain are never invoked. Tokens never enter public renderer messages.

Capacity is limited to **32 durable provider files** and **2 MiB prospective stable plus preserved old-staging bytes** per installation, with a **1,024-entry** bounded root scan. The separately bounded current candidate can be up to 256 KiB during atomic staging. Replacement accounting, second admission, private regular single-link files, preservation of unrelated/external replacements and cross-provider reentrancy are tested. This is a single-Host bound, not an OS disk quota or adversarial cross-process guarantee. Post-publication directory-flush failure remains indeterminate; rollback is not promised.

Parent and independent review used all three required references: code simplification, security and hardening, and performance optimization. Lazy installation identity proves one catalog lookup across the 32-provider fixture; no latency improvement is claimed.

## Cleanup and Remaining Scope

The saved current parent audit covers **24 wrappers**, **72 ESRCH probes**, and **188 absent disposable-root receipts**. Test fixtures assert their owned child groups stopped. The reviewer separately checked each positive wrapper and negative root group once; the helper reported its narrower probes. The helper's types-c log/metadata label was later overwritten by the parent's types-c run, so that helper type result is excluded from log-based proof. Final types-f is unique. Exact receipts and the existing audit are embedded in the JSON; no process IDs were re-probed to generate this report. These are current owned-group receipts, not a complete historical process journal.

Generic provider-approved registrations, public independent redirects/custom URLs, automatic logout preferences/provider presentation and the historical actual Linear cleanup warning remain open. No real provider/account/revocation, Keychain, native/GUI/screenshot, product build/stage/install or human proof occurred. Installed Electron is unchanged; restart it after a later permitted updated build/install.

Beads `tockteam-qwzg.8.37.4` closes only at SDK token-persistence source scope. OAuth and the full implementation remain active. The updated ledger has **564 matching source pins** and **37 unique requirement groups**, with both full-completion flags false.
