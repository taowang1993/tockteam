# Authenticated Original Icons in Launcher Search

The installed-command search provider now accepts an optional image-scan factory.
When present, it opts the existing catalog inventory into artwork and normalizes
original PNG bytes from that same freshly authenticated snapshot. Ordinary
callers keep the prior inventory/result shape. A one-entry fixture confirms one
opted-in catalog admission per indexed read for both command images; later edits
to the original source folder cannot replace installed artwork.

Indexed and saved-text rows carry only a prepared image URL and the private
inheritance marker. They retain their original artwork even when an extension
has a saved symbol choice. The core applies the current override later, so reset
restores originals without indexing again and command-owned icons stay separate.
No raw image buffer or path reaches a result row. The provider applies the existing
PNG URL policy; the image service separately owns complete canonical PNG validation.

Artwork is optional display work. Missing scan factories, normalization errors
and disallowed URLs preserve healthy commands with the generic marker and fixed
error behavior. Before and after awaiting artwork, the provider checks its current
scan sequence and cancellation signal. A canceled scan cannot publish stale rows;
it can share an image job with a newer live scan without poisoning the newer caller.
Disabled commands are still omitted, and core visibility/exclusions remain in
force. The global saved-text hiding policy is unchanged.

Image caching does not grant command authority. The new private integration test
warms the real image service, then changes an installed JavaScript file. Fresh
discovery returns no command rows and resolving the old action refuses the changed
installation; no extra native-fake render occurs. No command-import marker is
created. The existing full byte/member/namespace/trust/digest checks remain in the
catalog and action path. Native-menu final authenticated publication is untouched.

Total confirmed findings: **2**, both fixed in verification fixtures.
No product defect was confirmed in this finite implementation.

1. **P3 — The no-rescan counter counted a manual setup call instead of the core
   loader.** Path: `tests/user-raycast-launcher-icons.test.ts`. It could pass even
   if a future icon reset rescanned. The fixture now counts the actual core-to-
   provider loader and confirms it remains at one across chosen/reset indexed
   and saved-text searches.
2. **P3 — The first normalization fixture returned one image for both icon roles.**
   Path: `tests/user-raycast-launcher-icons.test.ts`. That verified image presence
   without distinguishing the normalized own and inherited results. Distinct
   outputs now verify correct mapping, alongside the captured admitted input bytes.

The initial public RED was missing `imageUrl` on available installed rows despite
the injected normalizer. Its unchanged receipt is
`2026-10-30-raycast-launcher-icons-provider-red.tap`. The final six tests cover
original/own mapping, explicit opt-in and one inventory read, source-after-approval
changes, saved text and core reset, soft image failures, hidden/disabled rows,
warm-cache tamper/action refusal and canceled/live shared work.

Parent final verification passed **46/46**, with no failures, skips or
cancellations. TypeScript and whitespace checks exited 0. Exact raw output is
`2026-10-30-raycast-launcher-icons-provider.tap`.

```sh
.stage/node-runtime/bin/node --test --test-reporter=tap tests/user-raycast-launcher-icons.test.ts tests/user-raycast-root-search.test.ts tests/user-raycast-fallback-search.test.ts tests/user-raycast-command-visibility-roundtrip.test.ts tests/user-raycast-command-alias-roundtrip.test.ts tests/launcher-extension-icon-assets.test.ts tests/launcher-extension-icons.test.ts tests/launcher-extension-icons-core.test.ts
.stage/node-runtime/bin/node node_modules/typescript/bin/tsc --noEmit --pretty false
git diff --check
```

Parent and independent reviews applied all three references: simplification,
security and performance. Final independent review found zero remaining findings,
freshly passed six icon tests and 17 root/fallback tests, and passed TypeScript.
Those selections overlap the parent run and are not added to its count.
Reviewed source SHA-256:
`043767fa76289005cb9eb30cc1cf6769345189462fffe050c3f82d514a67d933`.
Reviewed test SHA-256:
`40861f95b0212d71d79561e31428fe4c0bd3f0b20801d12987b95a38fcc04ffc`.

This closes only source child `.10.3.3.6`. Main startup/settings/cleanup wiring
and the picker remain separate. Tests use private first-party fixtures and fake
image renderers; no addon, AppKit, OS metadata, Electron, GUI or installed app was
invoked. Actual pixels and native lifecycle remain open under `.10.3.3.3` and
`.10.3.2.2.2`; the required extended-display tool is unavailable. No product build,
package, stage refresh, new dependency, Tinycast code/artwork, user-profile change,
worktree or push occurred. The last product CPU build is still nickname-only
`d229959e`. The full 37 groups / 131 clauses / three exclusions, 735.324 ms pause,
outer proof and native/provider/fidelity/installed/release/human gates remain open.
