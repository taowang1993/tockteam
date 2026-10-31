# Authenticated Launcher Artwork Inventory

Installed inventory and catalog discovery now accept an explicit
`{ launcherArtwork: true }` option. Ordinary management, status and cold-menu
callers keep their prior row shape and retain no new image buffers. Opted-in
available commands expose a private frozen artwork record. A command with no
own `icon` property inherits the extension's declared icon. Any explicit command
icon, including a missing or invalid value, remains independent.

Artwork comes only from `assets/` members in the same fresh, fully authenticated
file map already used for command metadata. The resolver performs no filesystem
operation, imports no command, creates no state, changes no approval or enablement,
and adds no root `icon.png` fallback. A live-source edit after approval cannot
replace installed artwork. Changed or linked installed files still invalidate
the whole inventory under the existing bundle checks.

Relative asset names use the existing ASCII copy-safe path vocabulary, with
bounded depth/components and no absolute path, URL, backslash or dot segments.
Accepted image data is at most 65,536 bytes with nonzero dimensions at most
1,024 per side. The existing PNG container/CRC validator strips ancillary and
animation metadata. This is container admission, not pixel decompression.
Missing or malformed admitted artwork preserves healthy command metadata.
Each distinct asset is sanitized once per inventory and each returned row gets
its own byte copy. Unavailable commands omit artwork records.

The new synchronous read-trace check restores every patched built-in descriptor
and ESM binding in `finally`. Default and opted-in inventory produced exactly
the same ordered filesystem-operation trace, including actual file reads.
This proves no additional reads in the measured first-party fixture; it is not
a performance benchmark or permission to cache bundle authentication.

Total confirmed findings: **3**, all fixed in the initial verification code.
No product defect was confirmed in this finite implementation.

1. **P2 — The initial tamper test expected healthy inventory rows after an
   installed file changed.** Path: `tests/user-raycast-launcher-artwork.test.ts`.
   That expectation contradicted whole-bundle authentication. The test now
   requires the entire inventory to be unavailable for changed or linked bytes,
   while asserting inspection preserves those bytes and the link target.
2. **P3 — The initial PNG fixtures did not prove precedence or sanitization.**
   Path: `tests/user-raycast-launcher-artwork.test.ts`. The same repository image
   was used for both roles and its ancillary metadata was compared as if it were
   canonical output. Independent small PNGs now distinguish extension, command
   and nested artwork; a separate annotated PNG proves metadata removal without
   rewriting the admitted file.
3. **P3 — The first CRC-corruption fixture used an unchecked buffer index.**
   Path: `tests/user-raycast-launcher-artwork.test.ts`. TypeScript rejected that
   possible `undefined` value. Bounded `readUInt8`/`writeUInt8` fixed the fixture;
   the final tests use Node's built-in CRC helper and typechecking passes.

The genuine initial RED was missing `launcherArtwork` on every opted-in command.
Its unmodified 1,943,083-byte TAP is retained as
`2026-10-30-raycast-launcher-artwork-inventory-red.tap.gz` (gzip without timestamps).
Raw SHA-256: `ef302f2882f393989f7654d39c9688b89c365c8ba9ca1e39cd45b2e53ce3c425`.
Compressed SHA-256: `b2179ccc10ad5815d4ddcbab2a26b484b6309fa492e00d5b846db9c1eaeb8ff7`.
Those three early tests included the corrected expectations above; the final
seven tests replace and strengthen that initial fixture.

Parent final verification passed **114/114**, with no failures, skips or
cancellations. TypeScript and whitespace checks exited 0. The exact final TAP
is `2026-10-30-raycast-launcher-artwork-inventory.tap`, SHA-256
`e5a6ecdb368e015b2403c15f0be3aa695a9dce645be06b53a331a34d67bd7a1d`.

```sh
.stage/node-runtime/bin/node --test --test-reporter=tap tests/user-raycast-launcher-artwork.test.ts tests/user-raycast-installed-inventory.test.ts tests/user-raycast-catalog.test.ts tests/user-raycast-root-search.test.ts tests/user-raycast-selection-api.test.ts tests/user-raycast-selection-runtime.test.ts tests/user-raycast-install-selection.test.ts tests/user-raycast-preferences-install.test.ts tests/user-raycast-no-view-refresh-install.test.ts tests/user-raycast-command-metadata-install.test.ts
.stage/node-runtime/bin/node node_modules/typescript/bin/tsc --noEmit --pretty false
git diff --check
```

Parent and independent reviews applied all three references: simplification,
security and performance. The final independent review found zero remaining
findings and freshly passed 81 tests across the new artwork, install, inventory
and catalog selectors. These checks overlap the parent suite and are not added
to its count. Reviewed source SHA-256:

```text
097620470615169890b92b53fdcd730eb3f93caa9c95ea2154db13e902d3149a  src/user-raycast-launcher-artwork.ts
85dbef9d7b68cd779828157d3522bffc44e3dec023bdea07c9183f330f7ab010  src/user-raycast-install.ts
6f5edc7f1d36ff2fd21b7384b842c1edae74ed0137cb6d5661393a6d2b754aa4  src/user-raycast-catalog.ts
42b2f87042942ba8750da00123af30e92c219b0d212c76be56ecb5644c31e8be  tests/user-raycast-launcher-artwork.test.ts
```

This closes only source foundation `tockteam-qwzg.10.3.3.1`. The provider does
not opt in yet, and native original-artwork normalization, current-setting
overlays and the picker remain separate work. No native addon, AppKit, Electron,
browser, GUI, screenshot, installed app, product build, package or stage refresh
was run. The required extended-display tool remains unavailable. The latest
product CPU build still covers nickname source `d229959e`. No Tinycast code or
artwork, third-party dependency, user profile, worktree or push was used.
The original 37 groups / 131 clauses / three exclusions, 735.324 ms restoration
pause, outer proof, native/provider/fidelity/installed/release/human acceptance
and whole goal remain incomplete.
