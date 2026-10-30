# Current Extension Icons in Launcher Results

The launcher core now accepts a private map of prepared extension icons and
applies current choices when presenting results. An icon overlays only an exact
installed or saved-text command selector from `User Extensions` with the explicit
private `inheritsExtensionIcon` marker. Commands with their own icon, unmarked
rows, malformed selectors and other sources retain their original image.

The core stores original provider rows. Replacing the map changes presentation;
resetting it restores original images immediately. Neither operation rescans,
cancels an inventory scan, persists a key, edits favorites/ranking/nicknames nor
changes command names or action objects. A changed map invalidates pending search
results and stale core action handles. An identical map keeps a pending query
current; invalid input rejects before changing existing state. Settings replacement
does not implicitly clear this independently managed derived map.

Prepared records are exact own-data snapshots with at most 128 distinct legacy
or 64-hex installation IDs. Each image must already be canonical PNG data, at most
64 KiB and exactly 80 × 80 pixels in its validated header. Getters, extra fields,
holes, exotic records, duplicate IDs, unsupported URLs and malformed PNGs fail
closed. PNG data is validated on map replacement, rather than on each result.
These derived display records grant no installation or command authority.

Presentation covers indexed, pinned, recent, instant and saved-text results in
the flat arrays and grouped sections, with both search engines. Visibility and
exclusions still filter results. Public action publication preserves the overlaid
image and the original action metadata while omitting the private inheritance
marker. The existing explicit public serializer required no change.

Total confirmed findings: **2**, both fixed in verification fixtures.
No product defect was confirmed in this finite implementation.

1. **P3 — Marker-absent fixtures explicitly assigned `undefined` to an optional
   field.** Paths: `tests/launcher-extension-icons.test.ts` and
   `tests/launcher-extension-icons-core.test.ts`. The repository uses exact
   optional-property types, so TypeScript rejected those objects. The tests now
   actually omit the field and still prove that unmarked rows do not inherit.
2. **P3 — A pending-scan fixture used an unbounded polling loop and assumed
   fallback admission after one event-loop tick.** Path:
   `tests/launcher-extension-icons-core.test.ts`. A regression could hang the
   test or miss the intended race. Explicit scan-start and fallback-start gates
   now establish the awaited work before changing the icon map; owned gates are
   released in `finally` and the core closes.

The initial public RED showed `initialExtensionIcons` being ignored: a command
kept its original image string. Its raw output is retained as
`2026-10-30-raycast-extension-icons-core-red.tap`. The final fixture uses distinct
valid canonical PNGs for original, chosen and changed icons. Further tests cover
source-row preservation, reset, pending scan/fallback supersession without scan
abort, identical-map query retention, invalid-map atomic rejection, stale favorite
actions and actual core-to-public snapshot projection.

Parent final verification passed **72/72**, with no failures, skips or
cancellations. TypeScript and whitespace checks exited 0. Exact raw output is
`2026-10-30-raycast-extension-icons-core.tap`.

```sh
.stage/node-runtime/bin/node --test --test-reporter=tap tests/launcher-extension-icons.test.ts tests/launcher-extension-icons-core.test.ts tests/launcher-core-search.test.ts tests/launcher-favorite-search.test.ts tests/launcher-installed-command-visibility.test.ts tests/launcher-command-visibility.test.ts tests/launcher-actions.test.ts tests/user-raycast-root-search.test.ts
.stage/node-runtime/bin/node node_modules/typescript/bin/tsc --noEmit --pretty false
git diff --check
```

Parent and independent reviews applied all three references: simplification,
security and performance. Final independent review found zero remaining findings
and freshly passed 33 icon/core, nickname, fallback and favorite-order tests plus
TypeScript. Those checks overlap the parent selection and are not added to its
count. Reviewed SHA-256:

```text
078002aa8b8d259b3cef4badf58525a1fc90f5427f1dd7bc78683110058cc542  src/launcher-extension-icons.ts
01ad7b4ef37f3ff2363f800a8eb395f7139d38fe6eee18f347fbf2fa91b016ef  src/launcher-core-search.ts
896b342fcf8364058d82c5ea1e7a7481ca8d277f5029219d6407aa9f535b996e  src/launcher-actions.ts
16f880a56f05cb33ae08e84a8f1e35f1fabaac5b732f672d3aac629057bad355  tests/launcher-extension-icons.test.ts
5b6795218cc0d8d285e02573160e76b090bfc219f561834b15bd1e710ffd32f5  tests/launcher-extension-icons-core.test.ts
```

This closes only source child `.10.3.3.4`. Main/provider preparation and the
settings picker do not use the map yet. Actual native rendering, pixels,
Desktop/installed/visual/release checks and human acceptance remain open; the
required extended-display tool remains unavailable. No addon, AppKit, GUI,
screenshot, product build, package or stage refresh was run. The last product
CPU build remains nickname-only `d229959e`; the installed app and user profile
are unchanged. No new dependency, Tinycast code/artwork, worktree or push was
used. The full 37 groups / 131 clauses / three exclusions, 735.324 ms pause,
outer proof and native/provider/fidelity/installed/release/human gates remain open.
