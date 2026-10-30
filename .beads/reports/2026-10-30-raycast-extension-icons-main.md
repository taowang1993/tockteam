# Extension Icon Main Integration and Live Result Images

This source checkpoint wires the bounded icon service into Main startup, command
inventory, selected appearance persistence, settings synchronization and shutdown.
It also fixes two timing gaps: preparing an icon could cancel a pending search,
and an icon that finished after a search reply left displayed rows unchanged.
The selected-extension picker remains separate under `tockteam-qwzg.10.3.4`.

## Result

- Mac Main constructs the lazy renderer using the owned
  `user-raycast/menu-native.node` path and the abortable fixed-source catalog.
  Non-Mac initialization does not construct the image service or renderer.
- Appearance writes prepare a non-reset symbol before persisting it. Native
  refusal prevents a write. Reset removes the choice without preparing a symbol.
  Lost write confirmations synchronize the actual stored choice.
- Fresh command inventory opts into authenticated original artwork. Commands
  with their own icons retain them. Only explicitly inheriting rows receive the
  current per-extension override.
- Startup and existing settings-change hooks synchronize/prune the current
  prepared map. Image changes do not rescan providers, cancel pending searches,
  stop command runtimes, replace result sets or renew action leases.
- The core retains original image bases in a WeakMap and re-projects image
  fields for already-returned internal rows. Private inheritance metadata stays
  in the Host.
- A bounded observer follows only the action store's currently published
  owner/result-set pair. It sends a complete current image snapshot when any
  eligible image changes. Pixels share an asset table; packets carry no actions,
  paths, native handles or inheritance flags.
- The observer retains at most eight owners and 200 rows per frame. The transport
  allows 128 distinct PNG data URLs of at most 87,500 characters each, checks the
  aggregate bound, rejects extra fields/accessors and freezes detached snapshots.
  Pixel/container validation remains in the existing Host image path; the
  browser-safe transport parser validates shape and URL syntax only.
- Main sends only to the live registered launcher window with the same owner,
  result nonce, session and allowed main-frame URL. Cleared/replaced owners,
  navigation, failed sends and shutdown retire observers.
- The preload exposes only a removable image-event subscription. The renderer
  updates owned image fields and row/footer markers without replacing row/action
  nodes or disturbing selection, an open menu, focus or scroll. Up to four
  pending nonces cover events arriving before a search reply; the latest complete
  image snapshot safely replaces earlier packets for that nonce.
- Shutdown retires image observers before closing the service, aborts its owned
  catalog and awaits admitted image work even when an independent earlier cleanup
  fails. Original cleanup errors remain observable.

## Regression Evidence

The following original failures are retained, without converting them into
successful runtime receipts:

| Receipt | Observed Failure |
| --- | --- |
| `2026-10-30-raycast-extension-icons-main-prepare-cleanup-red.tap` | Actual Main bindings accepted an unprepared appearance and failed to close image work. |
| `2026-10-30-raycast-extension-icons-main-startup-red.tap` | A saved icon completing during the first inventory wait superseded the active query. |
| `2026-10-30-raycast-extension-icons-main-returned-row-red.tap` | A returned row retained its old image after the map changed. |
| `2026-10-30-raycast-extension-icons-main-renderer-red.tap` | Compact and detailed DOM rows retained their old image after a late event. |
| `2026-10-30-raycast-extension-icons-main-contract-red-green.md` | New contract tests rejected valid snapshots against a temporary undefined-returning implementation, then passed with the bounded parser. This is a foundation test, not a production regression claim. |

The first wider run passed 131 of 132 tests. Its sole failure was the old static
renderer assertion requiring a spread of response sections. Image fields now
need owned row copies; the assertion accepts the corresponding section mapping.
That failure remains in
`2026-10-30-raycast-extension-icons-main-old-fixture-failure.tap`.
An older root-search fixture also lacked the existing installed-command
visibility setting and used the wrong platform spelling; only those fixture
dependencies were corrected.

Final parent verification passed **132/132**, with zero skipped or cancelled
tests. The raw TAP file is
`2026-10-30-raycast-extension-icons-main.tap`, SHA-256
`de27e5e5e03b32a7153eaf6b7a78542546a0a7aa7ac78113aa44911d69721028`.

```sh
.stage/node-runtime/bin/node --experimental-strip-types --test --test-reporter=tap tests/launcher-result-images-contract.test.ts tests/launcher-result-images.test.ts tests/launcher-result-images-preload.test.ts tests/launcher-result-images-renderer.test.ts tests/launcher-extension-icons-core.test.ts tests/user-raycast-extension-icons-main.test.ts tests/launcher-ipc.test.ts tests/launcher-actions.test.ts tests/launcher-preload-bridge.test.ts tests/launcher-core-search.test.ts tests/launcher-fallback-persistence.test.ts tests/user-raycast-root-search-main.test.ts tests/user-raycast-launcher-icons.test.ts tests/launcher-renderer-contract.test.ts tests/launcher-renderer-invocation.test.ts tests/launcher-installed-command-renderer.test.ts tests/launcher-root-refresh-renderer.test.ts tests/launcher-favorite-order-renderer.test.ts tests/launcher-favorite-order.test.ts
.stage/node-runtime/bin/node node_modules/typescript/bin/tsc --noEmit --pretty false
.stage/node-runtime/bin/node --check scripts/user-raycast-root-search-proof.mjs
git diff --check -- . ':(exclude,glob).beads/reports/2026-10-30-raycast-extension-icons-main*.tap'
```

TypeScript, helper syntax and source/document whitespace checks exited zero.
The byte-exact raw Node failure receipts retain the test runner's indented blank
lines. A full staged whitespace check reports those lines; the scoped command
above excludes only this checkpoint's raw TAP files, which were not normalized.
Parent and
independent reviews applied all three references: simplification, security and
hardening, and performance. The final independent review found zero confirmed
findings and freshly passed 66 focused checks plus TypeScript and scoped
whitespace checks. These selections overlap the parent run and are not added to
its count. The documentation update was parent-reviewed separately.

| Reviewed Implementation | SHA-256 |
| --- | --- |
| `src/main.ts` | `a7a0ce7283dc6b0af97975bf62f72632279ce04674d1a423b5fadc6b378499cf` |
| `src/launcher-core-search.ts` | `c348a1955caa25e3488efbd15cc3ce49f2b7bae57f59934621e981f8395bdb0b` |
| `src/launcher-actions.ts` | `cbced4b571123a24cedf43763efe74d6ffa250367ea01c5a88bdf8e9f07251e1` |
| `src/launcher-ipc.ts` | `31a87d14f8669982a31a6546bd8d16693ff00a6d5d62994a843859e05c47d3f1` |
| `src/launcher-preload-bridge.ts` | `070be2a9218467d7ccccfbd5d7c423514be7d7d1b92e4ce48d2ca310a4bfeb15` |
| `src/launcher-result-images.ts` | `7a6aa75a3abfe5f2fcc3219c1abb483c36a60c7f4ac98a29a41f8a16aae0ece2` |
| `src/launcher-result-images-contract.ts` | `06b96734ca5e7099b7e458a3f8ba7f0039ba25107e9ee897cb79b94285151520` |
| `src/launcher.ts` | `9010b5edccdb08b2c221e582f672575e15b988c573eb57ecb8c5996f81a3851c` |
| `scripts/user-raycast-root-search-proof.mjs` | `f3a9f4c2f8cd180b6abaf80d1c0fe0d47f3c07cc4a28e933b13e6f91661d16b6` |

## Limits

This closes only source/CPU children `.10.3.3.7`, `.10.3.3.7.1` and
`.10.3.3.7.2`. Main expressions ran with injected fakes without importing Main;
the renderer ran in JSDOM with an in-memory bundle. No native add-on, AppKit,
OS catalog reader, Electron, GUI, installed app, real third-party command,
account, clipboard or user profile was exercised. No screenshot or actual pixel
claim follows from these tests. React diagnostics are inapplicable to the touched
plain-DOM renderer paths.

Actual original artwork/native jobs remain open under `.10.3.3.3`; actual symbol
pixels/lifecycle remain open under `.10.3.2.2.2`. The required extended-display
tool is unavailable, and no alternative launch path was used. The last product
CPU build remains nickname-only `d229959e`; this slice performed no product build,
package, stage refresh, new dependency, worktree or push. Historical evidence and
the original compatibility ledger remain unchanged. The full 37 groups / 131
clauses / three exclusions, 735.324 ms pause, outer proof and
native/provider/fidelity/installed/release/human acceptance gates remain open.
