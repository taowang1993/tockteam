# Unsupported Service and Entry-Point Audit

The three deliberate exclusions in the pinned target now have current source and behavioral evidence at `3bcfec968b53da26caba0b8cabdb627b85852196`: unused AI/browser/window service imports work, their seven service calls fail explicitly, and tools/AI providers are not surfaced as ordinary launcher commands. Managed OAuth retains the independent Web PKCE requirement and supplies no Raycast sign-in proxy fallback. **No production defect was found and no runtime change was needed.** Beads: `tockteam-qwzg.7.21`.

Tinycast remains a behavior reference at revision `6fc6aa1b909ca24e3cd25e35c078a7c808ca34a9`, SDK 2.0.3, document SHA-256 `e7ffaf9168d5f3f4f0085ae94d3e58ae7385a03349ec1d42af7c91dffff44aab`. This audit covers the managed API/admission/build-output/inventory/search exclusions; it does not establish full compatibility or installed acceptance.

## Findings and Review

**Total confirmed findings: 0. Remaining introduced findings: 0.** Parent review applied all three references: code simplification, security and performance. A read-only Luna inventory identified missing explicit boundary tests; its later prescribed search tests were reviewed and included in the parent run. No dependency, schema, authority or production API was added.

## Source and Test Contract

| Contract | Source Boundary | Current Evidence |
| --- | --- | --- |
| Inert excluded imports and clear call failures | API re-export and `user-raycast-unavailable-services.ts:155` | Own enumerable frozen imports/constants; all seven call denials in real offline view/no-view/menu children |
| Tools-only, AI-only and missing selected commands are not source candidates | `user-raycast-registry.ts:18`, `:108` | Previous review receipt preserved byte-for-byte; current approved installation unchanged; ordinary command wins a same-name tool collision |
| Tools/providers do not trigger separate supported build entry points | `user-raycast-source-build.ts:53`, `user-raycast-build-output.ts:8` | Private tools/modelProvider omission, inert original metadata preserved, fake SDK provider marker absent, unexpected outputs rejected |
| Only declared commands reach inventory/search/action admission | `user-raycast-install.ts:99`, `:483`; `user-raycast-launcher-search.ts:31`, `:110` | Same-name tool and extra tool/provider files produce only command rows after cold catalog reopen; no module evaluation; tools-only update cannot replace enabled commands |
| No managed Raycast sign-in proxy fallback | `user-raycast-oauth-client.ts:53`; `user-raycast-oauth.ts:24` | Independent registration required; Raycast/app/other redirects refused; current fake registration/callback/retirement tests pass |

An earlier wider invocation requested a nonexistent source-url test. Proof pinning refused before any report was saved. Every filename in the corrected 12-file selection was checked before rerunning; the earlier 109-pass result is not used as final selection evidence.

Seven additional public checks were added across the existing registry, root-search and unsupported-service test files. Initial registry3/3, final search7/7, service/child7/7 and the final selection overlap. The first search run had one wrong expected error string; admission correctly refused the tools-only candidate. Correcting that expectation is not a product RED or fix.

## Verification

Final parent selection: **117 passed, 0 failed, cancelled or skipped across 12 files**. TypeScript noEmit and whitespace checks passed. No production React code changed, so React Doctor does not apply.

Exact final test command:

```sh
.stage/node-runtime/bin/node /tmp/raycast-recovery-run-20261023-a.mjs excluded-boundaries-final2-20261025 /usr/bin/env TMPDIR=/private/var/tmp/tt-root-20261024.noindex-cbp4th TMP=/private/var/tmp/tt-root-20261024.noindex-cbp4th TEMP=/private/var/tmp/tt-root-20261024.noindex-cbp4th /Users/taowang/projects/tockteam/.stage/node-runtime/bin/node --test --test-concurrency=4 --test-timeout=90000 tests/user-raycast-unsupported-services.test.ts tests/user-raycast-registry.test.ts tests/user-raycast-source-identity.test.ts tests/user-raycast-source-output.test.ts tests/user-raycast-source-build.test.ts tests/user-raycast-command-launch-api.test.ts tests/user-raycast-source-capacity.test.ts tests/user-raycast-installed-inventory.test.ts tests/user-raycast-root-search.test.ts tests/user-raycast-oauth-registration.test.ts tests/user-raycast-oauth-registration-runtime.test.ts tests/user-raycast-oauth-request-callback.test.ts
```

Exact typecheck command:

```sh
.stage/node-runtime/bin/node /tmp/raycast-recovery-run-20261023-a.mjs excluded-boundaries-typecheck-20261025 /usr/bin/env TMPDIR=/private/var/tmp/tt-root-20261024.noindex-cbp4th TMP=/private/var/tmp/tt-root-20261024.noindex-cbp4th TEMP=/private/var/tmp/tt-root-20261024.noindex-cbp4th /Users/taowang/projects/tockteam/.stage/node-runtime/bin/node node_modules/typescript/bin/tsc --noEmit --pretty false
```

The baseline has 4,439 tracked files; only three assigned test files changed before reporting. **4,436 unrelated tracked files, 205 existing output files, five selected staged files, Tinycast reference and frozen runner stayed unchanged**. All seven owned runs reached terminal cleanup with no live observed descendants, timeout or SecurityAgent event. HOME was preserved. Fixtures used owned temporary directories, loopback servers, offline first-party commands and fake build/native/provider adapters; no real extension, provider account, Keychain, native OS effect, user profile, app/browser session, shared build, install or push occurred.

## Remaining Acceptance

The `unsupported-services` row may now be called **source-verified** for this finite contract. Trusted extension code still has real Node authority; this is no sandbox/firewall claim. Original source metadata and unselected approved built files may remain inert data. Fake SDK checks establish the Host boundary, not real compiler internals or third-party tool/provider execution.

Actual Mac on-screen/native/accessibility, Electron/signed/installed, real-command/provider and human acceptance remain open. The required supported extended-display guard and returned owned CDP are unavailable, so no graphical launch or screenshot was attempted. No runtime or appearance change was made and no new restart is needed. The full source review, 37-group requirement audit and full goal remain incomplete. Earlier root/build/stage/package proofs retain their own checkpoints.

Machine-readable proof: [2026-10-25-raycast-excluded-entrypoints.json](2026-10-25-raycast-excluded-entrypoints.json), SHA-256 `e663c5df00432e7861112feb1d26e20594675a40567bfd5a6b44e4b6be5b770e`. It pins the focused source, all 12 selected test files, custody snapshots, script and seven run receipts/logs.
