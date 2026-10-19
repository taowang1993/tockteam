# Deprecated Dynamic Brown and SDK Verification

Source commits `80417b61` and `80d237bb` expose `Color.Brown` as a deeply frozen Dynamic namespace value. It uses TockTeam's CSS `brown` and the existing contrast policy through icon and accessory projections. The pinned SDK 2.0.3 declaration names this deprecated member separately from its nine literal enum entries. Those nine entries, order and metadata hash remain unchanged; the public namespace now has ten members.

This is an independently chosen TockTeam color policy. The declaration supplies no native tuple, and no exact Raycast/native color or pixel match is claimed. The fixed nine-token SVG palette is unchanged.

## Findings

Total confirmed findings: **3**, all fixed and regression-verified. **0 open confirmed findings** after independent review.

1. **P2 — Missing Dynamic Brown.** `Color.Brown` was undefined, so commands using the declared member could fail or lose their tint. Affected: `src/trusted-raycast-compat-api.ts`. Fixed in `80417b61`; the public first-party child failed with “Missing Dynamic Brown” before the fix and now projects its icon and tag colors successfully.
2. **P2 — Direct-source checks could not load the OAuth client.** Constructor parameter properties were unsupported by pinned Node 24's strip-only mode. Affected: `src/user-raycast-oauth-client.ts`. Fixed in `80d237bb` with equivalent explicit readonly fields and assignments. This was a verification compatibility failure; the compiled app was not shown broken.
3. **P2 — The exact API input census was stale.** Six current first-party modules were missing, preventing all twenty alias checks from passing setup. Affected: `tests/user-raycast-action-aliases.test.ts`. Fixed in `80d237bb` by enumerating all 33 current inputs; the five-module external allowlist is unchanged. The public color test now separately counts nine literal strings and ten namespace members.

## Verification and Limits

Final color/image/legacy/Detail checks passed **105/105** and the disjoint OAuth selection **167/167**. Independent checks passed **62/62** and overlap the parent selections. Final noEmit exited 0. The public check covers deep freezing, existing literal colors, icon/tag projection, unadjusted `#a52a2aff`, and valid brown hue through all eight existing Host appearances. It is source/projection evidence, not painted UI evidence. All three required review references were applied.

```sh
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs color-brown-regression-20261020-b --test --test-concurrency=4 --test-timeout=90000 tests/user-raycast-color-brown.test.ts tests/user-raycast-image-api.test.ts tests/user-raycast-image-browser-palette.test.ts tests/user-raycast-image-color-modern.test.ts tests/user-raycast-image-color.test.ts tests/user-raycast-image-constants.test.ts tests/user-raycast-image-resource-fallback-core.test.ts tests/user-raycast-image-resource-fallback.test.ts tests/user-raycast-image-resource-leases.test.ts tests/user-raycast-image-tint.test.ts tests/user-raycast-grid-content.test.ts tests/user-raycast-grid-accessory.test.ts tests/user-raycast-list-accessories.test.ts tests/user-raycast-detail-api.test.ts tests/user-raycast-action-aliases.test.ts tests/user-raycast-build.test.ts
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs color-brown-oauth-20261020-a --test --test-concurrency=4 --test-timeout=90000 tests/user-raycast-oauth-authorization.test.ts tests/user-raycast-oauth-authorizations.test.ts tests/user-raycast-oauth-cleanup.test.ts tests/user-raycast-oauth-credential-capacity.test.ts tests/user-raycast-oauth-credential-channel.test.ts tests/user-raycast-oauth-credential-quota.test.ts tests/user-raycast-oauth-credentials-install.test.ts tests/user-raycast-oauth-credentials.test.ts tests/user-raycast-oauth-persistence-runtime.test.ts tests/user-raycast-oauth-persistence.test.ts tests/user-raycast-oauth-registration-channel.test.ts tests/user-raycast-oauth-registration-runtime.test.ts tests/user-raycast-oauth-registration.test.ts tests/user-raycast-oauth-request-callback.test.ts tests/user-raycast-oauth-runtime.test.ts tests/user-raycast-oauth-token-runtime.test.ts tests/user-raycast-oauth-token-set.test.ts tests/user-raycast-oauth-tokens.test.ts tests/user-raycast-oauth.test.ts
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs color-brown-types-20261020-b node_modules/typescript/lib/tsc.js --noEmit
```

Current cleanup audit records **7 wrappers, 21 ESRCH probes and 98 absent recorded roots**. Reviewer wrapper/group probes are in JSON; neither earlier OAuth/historical IDs nor missing fixture histories were re-probed or invented. Final source hashes and test manifests match all five changed paths.

The two Beads leaves close only at their source/verification scope. The ledger has **570 matching source pins and 37 unique groups**; full completion and the full behavior audit remain false. No native/GUI/screenshot/account/Keychain, product build/stage/install, dependency change or push occurred. Installed Electron is unchanged; restart it after a later permitted updated build/install. Actual painting, native color fidelity, production OAuth setup and the remaining full-goal gates remain open.
