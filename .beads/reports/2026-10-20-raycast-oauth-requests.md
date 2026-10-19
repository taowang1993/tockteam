# Owned OAuth Authorization Requests

Commits `0c3957c4` and `33a3340f` create the complete PKCE request before sign-in starts: client ID, verifier, S256 challenge, state, callback URI and `toURL()`. The listener now uses those original private values and publishes the validated canonical URL. Creating a request starts no listener or browser. Each issued request can authorize once; another public client, a copied request or a replay cannot adopt it.

The shared helper accepts a configured independent loopback callback path, scope and bounded provider parameters. A customized authorization URL must preserve the original origin/path and every reserved OAuth value exactly once. Inputs and callback options are captured before asynchronous work. Cancellation, denial, timeout, occupied ports and failed URL presentation release the owned listener without disturbing an existing listener.

The public client remains the existing **read-only Linear pilot**. Reconstructed, equivalent URLs work; additional provider parameters remain rejected by its existing eight-key Host policy. This checkpoint does not register providers or implement all public redirect methods. The pinned SDK 2.0.3 declaration supplies the request-field and custom-URL contract. No Raycast/com.raycast handler, sign-in proxy, Tinycast implementation or new dependency was added.

## Confirmed Findings

Total confirmed boundary findings: **4**, all fixed and verified. These include hardening of existing callback/Host behavior and defects caught in the intermediate request implementation. There are **0 unresolved findings in this source slice**. The original missing pre-authorization request values were the planned feature gap, separately demonstrated by the initial failing public check.

1. **P2 — Changed options could replace an already-validated authorization URL.** Affected path: `src/user-raycast-oauth.ts`. The helper validated `options.url`, awaited listener binding, then read it again. A failing fake-only check changed it to another origin during that wait and observed the changed URL offered. The helper now captures validated own data fields before binding. **Fixed and verified.**
2. **P3 — Input accessors and Proxy exceptions could expose their text.** Affected paths: `src/user-raycast-oauth.ts`, `src/trusted-raycast-compat-api.ts`. Failing public/shared checks observed a getter or a Proxy exception escaping input validation. Descriptor snapshots now reject accessors without invoking them and sanitize descriptor failures. **Fixed and verified.**
3. **P3 — Normalized callback paths admitted a different raw target.** Affected path: `src/user-raycast-oauth.ts`. A request to `/wrong/../custom/callback` with matching state received 200. The listener now requires the exact raw configured path; wrong methods, Host, state and ambiguous responses remain rejected. **Fixed and verified.**
4. **P3 — URL canonicality checks missed empty components and emitted unchecked input bytes.** Affected paths: `src/user-raycast-oauth.ts`, `src/user-raycast-contract.ts`. Node reports an empty hash/search for bare trailing `#`/`?`, while retaining those bytes in the URL. Failing checks showed an empty endpoint fragment accepted, a custom URL offered and the Host predicate returning true for a trailing `#` or padded URL. The helper also parsed a custom URL but offered the original string. Forbidden components, including empty ones, are now rejected; the helper emits validated `custom.href`, and Host rejects raw surrounding whitespace. Provider endpoint query parameters remain supported. This was policy inconsistency; no OAuth-parameter bypass was demonstrated. **Fixed and verified.**

## Verification

The final nine-file selection passed **65/65**, with no failures, skips or cancellations:

```sh
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs oauth-request-final-20261020-d --test --test-concurrency=1 --test-timeout=45000 tests/user-raycast-oauth-request-callback.test.ts tests/user-raycast-oauth-authorization.test.ts tests/user-raycast-oauth-tokens.test.ts tests/user-raycast-oauth-token-set.test.ts tests/user-raycast-oauth-token-runtime.test.ts tests/user-raycast-oauth-cleanup.test.ts tests/user-raycast-oauth.test.ts tests/user-raycast-oauth-runtime.test.ts tests/user-raycast-build.test.ts
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs oauth-request-types-20261020-f node_modules/typescript/lib/tsc.js --noEmit
```

Typecheck and whitespace checks exited 0. The real first-party child verifies its advertised verifier/challenge/state/URI before authorization, uses a reconstructed URL, and verifies the values remain unchanged afterward. Its fake-token cleanup and existing honest-failure/shutdown checks pass. No verifier or token was added to the launcher projection.

The focused tests cover full request values and independent snapshots, S256, customized queries, reserved-field tampering, copied/replayed/foreign-client requests, overlap, input bounds/accessors, exact callback admission, malformed responses and listener cleanup. Tests rebind the callback port after completion/failure and preserve a pre-existing listener on binding conflict. The two new public/core files contribute 19 tests to the final selection.

Independent review applied all three required simplification, security/hardening and performance references. Its broader run passed **65/65 before the delimiter corrections**; a subsequent request/public/legacy callback run passed **25/25 after the helper delimiter corrections but before the final canonical-emission/Host changes**; the final public selection passed **4/4 after all corrections**. All six final source/test hashes matched the reviewer's before/after snapshot. The earlier 65 and 25 are explicitly phase-limited. These counts overlap with the final parent run and must not be added. Exact hashes and receipts are in the adjacent JSON proof.

The final bundled projection/message/package contract selection passed **6**, skipped **1**, failed **0**:

```sh
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs oauth-request-bundled-contracts-20261020-c --test --test-timeout=45000 tests/trusted-raycast-projection.test.ts tests/trusted-raycast-view-contract.test.ts tests/trusted-raycast-package-contract.test.ts
```

The archive check was skipped because no configured archive was supplied; no archive-integrity pass or third-party command execution follows. Earlier typecheck diagnostics concerned explicit undefined values under the repository's strict optional-property rules and were corrected. An intermediate final run passed 64/65 because a test expected rejection from the helper after the strengthened Host guard correctly rejected earlier; the assertion now accepts either safe rejection. No product regression was established by that message mismatch.

## Cleanup and Remaining Work

One initial delimiter probe had an inadequate failure callback and waited for the default timeout. Its owned process group was stopped; it is excluded from behavioral RED evidence. The fixture was bounded and made to throw immediately if an invalid URL was offered, producing the valid two-failure RED before correction.

The 23 parent wrappers/root groups were audited once: all 69 positive/negative PID probes returned ESRCH and all 65 logged disposable-root receipts were absent. Helpers and the independent reviewer separately confirmed their owned groups stopped. The evidence generator initially underestimated the ledger's new pins; its correction reused the saved audit without re-probing. Earlier token/calendar/menu IDs were not re-probed. This is current owned-group and logged-root evidence, not a complete historical descendant journal.

Provider-approved generic registrations and public redirect-method/customization behavior, secure per-extension/provider token persistence, removal/uninstall ownership and the original real Linear cleanup warning remain open. Tokens remain in memory. No actual provider account, revocation, native/clipboard/Keychain effect, GUI, product build/stage/install or push occurred. Installed Electron is unchanged; restart it after a later permitted updated build/install.

Beads `tockteam-qwzg.8.37.2` closes only for this request/callback source foundation. The parent OAuth task, full implementation and acceptance remain open. The updated ledger has **551 matching source pins** and **37 requirement groups**; full completion and final requirement-audit flags remain false. The four newly pinned paths include the two new tests and the existing OAuth helper/runtime test, which had not previously been listed.
