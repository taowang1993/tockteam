# OAuth Token Sets

Commit `3043858c` implements the shared OAuth token-data foundation. Both public input forms now preserve access, refresh and ID tokens, scope and expiry metadata. Scope arrays become a space-delimited string. Each read returns a fresh token object and Date; caller mutations cannot change stored values, expiry calculations or cleanup targets. The original Linear-only authorization gate and honest cleanup failures remain intact.

The [public OAuth documentation](https://developers.raycast.com/api-reference/oauth) describes the two input forms, returned metadata and early expiry behavior. The pinned SDK 2.0.3 declarations accept string or string-array scopes and declare a string output. The implemented 30-second margin follows the read-only behavior reference; the SDK does not specify its duration. No Tinycast implementation, artwork or AGPL code was imported.

## Confirmed Findings

Total confirmed pre-save findings: **4**, all fixed and verified; **0 unresolved token-source findings**. Three were independently reviewed; the parent also found the getter issue.

1. **P2 — Valid scope arrays were rejected.** Affected paths: `src/user-raycast-oauth-tokens.ts`, `tests/user-raycast-oauth-token-set.test.ts`. SDK input allows arrays, but the initial implementation accepted only strings. A public-API failing check demonstrated the rejection. Inputs now normalize bounded arrays to the documented string output, retaining no caller-owned array. **Fixed and verified.**
2. **P2 — The initial expiry margin differed from the behavior reference.** Affected paths: `src/user-raycast-oauth-tokens.ts`, `tests/user-raycast-oauth-token-set.test.ts`. A five-second margin could keep a token usable after the reference reports it expired. A boundary check failed before the margin changed to 30 seconds. Fractional, exact-boundary, zero and absent expiry cases now pass. **Fixed and verified.**
3. **P3 — Reading a scope array's length could invoke a getter and expose its exception.** Affected paths: `src/user-raycast-oauth-tokens.ts`, `tests/user-raycast-oauth-tokens.test.ts`. A Proxy fixture threw a fake secret through a direct property read. Own data descriptors and a generic validation error now reject the input without exposing its text. **Fixed and verified.**
4. **P3 — The array bound was checked after inspecting its entries.** Affected paths: `src/user-raycast-oauth-tokens.ts`, `tests/user-raycast-oauth-tokens.test.ts`. A 257-entry input caused 257 entry-descriptor reads before rejection. The own length descriptor is now checked against the 256-part limit first; the failing check now records zero entry reads. **Fixed and verified.**

The initial camel-case acceptance check also failed before the new foundation was implemented. Validation precedes mutation and uses private primitive snapshots. Field text is limited to 8,192 UTF-8 bytes, joined scope text to 8,192 bytes, and top-level properties to 64; these are local input policies, not SDK constants. Unknown provider extras are ignored without invoking getters. Token input is captured before awaiting earlier cleanup; its timestamp is recorded when storage actually occurs. Cleanup still uses the original access/refresh values, deduplicates them and preserves failed or repeated cleanup outcomes.

## Verification

The final seven-file selection passed **46/46**, with no failures, skips or cancellations:

```sh
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs oauth-token-final-20261020-f --test --test-concurrency=4 --test-timeout=45000 tests/user-raycast-oauth-tokens.test.ts tests/user-raycast-oauth-token-set.test.ts tests/user-raycast-oauth-token-runtime.test.ts tests/user-raycast-oauth-cleanup.test.ts tests/user-raycast-oauth.test.ts tests/user-raycast-oauth-runtime.test.ts tests/user-raycast-build.test.ts
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs oauth-token-types-20261020-d node_modules/typescript/lib/tsc.js --noEmit
```

The private first-party child test exercised the real runtime and Main projection with fake revoke responses. It verified metadata isolation, the expiry boundary, original-token cleanup and no fake-token projection. It made zero native calls. The existing callback, cleanup and private-build checks also passed. Typecheck and whitespace checks exited 0.

Independent review applied the simplification, security/hardening and performance references. Its earlier six-file run passed **44/44**; after the final cardinality correction, the current pure/public selection passed **16/16**. These counts overlap with the parent selection and must not be added. The final independent delta hashes match the saved source/tests.

The bounded bundled contract selection passed **6**, skipped **1** and failed **0**:

```sh
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs oauth-token-bundled-contracts-20261020-a --test --test-timeout=45000 tests/trusted-raycast-projection.test.ts tests/trusted-raycast-view-contract.test.ts tests/trusted-raycast-package-contract.test.ts
```

The configured archive check was skipped because no artifact archive was supplied. The passing checks cover finite projection/messages and package/build/staging metadata; this is not a product build, archive-integrity result or third-party command execution. Exact commands, test/source/runtime hashes, failing checks and run receipts are in the adjacent JSON proof.

## Cleanup and Remaining Work

The original 19 parent wrappers were audited once: all 57 positive/negative PID probes returned ESRCH, and all 61 logged removed-root receipts were absent. The separate bundled contract run added three successful stopped-process probes and created no fixture roots. Helpers and the independent reviewer separately reported their owned groups stopped and private roots removed. Earlier audited processes were not re-probed. Tests assert their own group/root cleanup; no complete historical descendant journal is claimed.

Early runtime-fixture attempts included a duplicate declaration, pre-assertion exits and loading/observation-predicate failures. They are setup or unclassified early failures, not passing evidence or confirmed product defects. The final fixture passed and was strengthened and rerun by the parent.

Tokens remain private **in memory** and the public client remains **Linear-only**. Generic provider-approved independent callbacks, secure credentials scoped to each extension/provider, persistence/removal/uninstall ownership and the historical real Linear cleanup warning remain open. No real sign-in, provider revocation, native effect, Keychain access, GUI launch, product build/stage/install or push occurred. This backend change adds no visible UI; installed Electron is unchanged.

Beads `tockteam-qwzg.8.37.1` closes only at this token-foundation source scope. Its parent OAuth work and the full implementation remain open. The ledger retains **547 matching source pins** and **37 requirement groups**, with full-completion and final-audit flags false. Guarded Desktop, installed, human and full 37-group acceptance are still pending.
