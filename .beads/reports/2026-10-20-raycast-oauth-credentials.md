# Owned OAuth Credential Storage

Commit `96fbd894` adds encrypted Host storage keyed by installation, extension and provider, and connects it to `UserRaycastInstall`. Full token metadata and its original timestamp survive a fresh owner and a separate Node process. Scoped removal leaves other providers intact; existing uninstall removes the installation's encrypted state. Reading missing credentials creates no files and never calls the secure codec.

The store uses the existing Host codec type, canonical directory and bounded no-follow file helpers. It requires private directories and single-link 0600 files, validates the encrypted identity and payload, rejects unknown/corrupt/oversized data, rechecks approval and ancestry, and publishes through an owned temporary inode with file and directory flushes. It caches no plaintext and adds no dependency or plaintext fallback. Errors from the private codec/store are replaced by a generic message without their cause.

The production Main encryption adapter has **not** been connected or invoked. The public SDK still keeps the existing Linear pilot's tokens in memory. This is the necessary storage and installation foundation; private transport, generic approved registrations and full sign-in integration remain open.

## Confirmed Findings

Total confirmed development findings: **2**, both fixed and verified. **0 unresolved findings** remain in this reviewed source slice.

1. **P2 — Approval callbacks could replace the parent before a first write.** Affected path: `src/user-raycast-oauth-credentials.ts`. An intermediate implementation could create a staging file under a replacement directory before rejecting publication. Canonical ancestry is now checked both before and after each approval callback, and replacement data stays untouched. **Fixed and verified.**
2. **P3 — Revoked approval prevented owned staging cleanup.** Affected path: `src/user-raycast-oauth-credentials.ts`. Failed saves could leave an unchanged encrypted temporary file because cleanup called the revoked approval callback. Cleanup now checks only original ancestry and the exact owned inode; externally replaced staging files remain preserved. **Fixed and verified.**

## Verification

The initial RED was an intentional **type-contract check**, run before production code: exactly three TS2339 diagnostics for missing `UserRaycastInstall.oauthTokens`. It was not a runtime failure. Subsequent helper checks reproduced both development defects (17/19), then passed 19/19 after the fixes. Earlier helper setup mistakes were corrected and are excluded from product findings. Parent extensions bring the credential selection to **25/25**.

The final OAuth selection passed **90/90**. The disjoint existing installation/settings selection passed **33/33**. Independent review passed **25/25**, found zero remaining issues and matched all four final source/test hashes. Counts overlap and must not be added to the earlier focused runs.

```sh
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs oauth-credentials-final-20261020-a --test --test-concurrency=1 --test-timeout=45000 tests/user-raycast-oauth-credentials.test.ts tests/user-raycast-oauth-credentials-install.test.ts tests/user-raycast-oauth-request-callback.test.ts tests/user-raycast-oauth-authorization.test.ts tests/user-raycast-oauth-tokens.test.ts tests/user-raycast-oauth-token-set.test.ts tests/user-raycast-oauth-token-runtime.test.ts tests/user-raycast-oauth-cleanup.test.ts tests/user-raycast-oauth.test.ts tests/user-raycast-oauth-runtime.test.ts tests/user-raycast-build.test.ts
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs oauth-credentials-lifecycle-20261020-a --test --test-concurrency=1 --test-timeout=45000 tests/user-raycast-install.test.ts tests/user-raycast-preferences-install.test.ts tests/user-raycast-preference-store.test.ts
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs oauth-credentials-types-20261020-c node_modules/typescript/lib/tsc.js --noEmit
```

Typecheck and staged whitespace checks exited 0. The existing bundled projection/message/package checks passed **6**, skipped **1**, failed **0**. The skip was the archive check without a configured archive; no archive integrity or broader third-party execution was proved.

The actual cold-reopen test launches pinned Node with an injected AES-GCM codec, restores exact fake values and timestamp, checks that bytes and inode/timestamps did not change, and verifies the child stopped. Fault injection uses a separate opaque-map codec. No production encryption or Keychain access occurs. Boundary tests cover unavailable storage, identity confusion, copied encrypted payloads, malformed tokens/timestamps/UTF-8, size limits including maximum escaped fields, link/mode/ancestor/staging replacement, revoked approval, write/flush/rename errors, same-Host reentrancy and scoped removal.

Parent and independent review applied all three required references: code simplification, security and hardening, and performance optimization. Storage work is bounded and outside rendering hot paths; no latency improvement is claimed. The threat boundary is approved Host identity/codec versus tampered filesystem data. A copied foreign provider envelope or replaced path must not disclose, overwrite or delete another owner's data. Trusted local extensions still execute as account-level code.

## Cleanup and Remaining Scope

All **10 parent wrappers/root groups** were checked once: **30** positive/negative PID probes returned ESRCH; **71** logged disposable-root receipts were absent. The helper separately confirmed its five owned groups stopped. The independent reviewer checked its own wrapper/root/group once and reported 25 fixture roots absent. Tests check the cold child and runtime descendants themselves. These receipts are current owned-group evidence, not a complete historical process journal. Earlier request/token/calendar/menu IDs were not re-probed.

Publication follows the existing single-Host synchronous ownership model. No adversarial cross-process compare-and-swap or full crash guarantee is claimed. A directory-flush failure after publication returns an error with an indeterminate durable outcome; it does not promise rollback.

Private child/Manager/Main credential transport, public SDK persistence, provider-approved registrations and public redirect/customization behavior, and the historical actual Linear cleanup warning remain open. Real provider/account/revocation/Keychain, guarded GUI/native/accessibility/screenshots, product build/stage/install and human acceptance were not exercised. Installed Electron is unchanged; restart it after a later permitted updated build/install.

Beads `tockteam-qwzg.8.37.3` closes only at Host credential-store/installation source scope. The OAuth parent and full implementation remain active. The ledger has **554 matching source pins**, **37 requirement groups**, and both full-completion flags remain false. Exact hashes, commands, phase limits and cleanup receipts are in the adjacent JSON proof.
