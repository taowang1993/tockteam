# Owned Symbol Catalog, Preview and Appearance API

This source slice supplies the restricted interface for the selected-extension
icon picker. It closes only `tockteam-qwzg.10.3.4.1`; the visible editor remains
separate under `.10.3.4`.

Main exposes three finite operations through the existing owned launcher IPC and
restricted preload:

- Read a symbol catalog page, with an echoed query/category/offset, at most 32
  symbols and immutable category metadata.
- Prepare a selected symbol/tint preview and return only its appearance and PNG
  data URL.
- Save or reset the exact selected installation's appearance through the existing
  controller/store checks for installation ID, digest, prior choice and complete
  queued settings snapshot.

Catalog and preview reads require a current launcher owner before and after
asynchronous work. They do not require an enabled or installed extension because
they expose only public metadata and generated display pixels. Mutations require
the selected installed identity and confirmed prior metadata; disabled installs
remain editable. Every saved reply must confirm the same identity and appearance,
including `null` for **Use Original**. Unknown replies, changed owners and private
callback failures do not become successful confirmations.

The shared image service now exposes its owned lazy catalog read. Browsing
metadata does not construct the native renderer. Concurrent readers share the
same load; a retired caller cannot cancel a current reader. Closing aborts and
drains the catalog, and late reads cannot publish metadata or start native work.
Symbol preparation reuses that same catalog and the existing bounded pixel cache.
Preview reads do not write settings or publish a launcher override.

Transport requests allow 128 query characters, 512 UTF-8 bytes and offsets through
16,384. Pages allow at most 256 unique category records, 32 symbols, 33 category
tags per symbol and a total through 16,384. The 33-tag bound accommodates a curated
Suggested tag added to 32 source tags. Labels have bounded well-formed text;
pagination and category references must agree with the page. Oversized category
tables reject rather than silently clipping. Preview requests retain the fixed
18-color palette. Preview transport checks exact fields and PNG URL syntax through
87,500 characters; canonical 80 × 80 pixel/container checks remain in the Host
service. No path, arbitrary color, native options, font handle, action or execution
capability enters these DTOs.

## Verification

The new read operation first failed because the current service returned no
catalog to a picker caller. Its retained receipt is
`2026-10-30-raycast-symbol-picker-api-catalog-red.tap`, SHA-256
`9cde12149feeb28ac3e5438b376096c16d60c73cb192a7816383736606f0b86e`.
Four service tests now cover lazy reads without renderer construction, shared
readers, close/abort/drain and fixed failure text. The contract and new endpoint
tests are positive foundation checks; no meaningful prior endpoint regression RED
is claimed. Initial incorrect test assumptions and generic-error assertion
mismatches were corrected without describing them as product defects.

The private first-party roundtrip uses the real repository, settings-operation
queue, install catalog, selection controller, appearance store, image service,
preload and IPC, with injected catalog/renderer dependencies. It verifies disabled
save and reset, reuse of preview pixels, exactly the appearance-setting writes,
preservation of favorites/nicknames/visibility, cold reopening of the persisted
reset state, no command import or execution, and refusal after installed bytes
change despite a warm pixel cache.

Actual Main callbacks are extracted by the existing AST helper without importing
Main. Tests cover paging, no renderer for metadata, preview generation, selected
update forwarding, non-Mac unavailability, generation changes during catalog
loading and quitting during preview rendering. An artificial VM/Host boundary is
normalized only in fixtures; production validators retain strict own-data and
prototype checks.

Final parent selection: **98/98**, zero failures, skips or cancellations. Raw TAP:
`2026-10-30-raycast-symbol-picker-api.tap`, SHA-256
`1f0a27bcee7cfddef55becacfd4964d4650e2d3da6d9ea34fcc1b6d8638b9be6`.

```sh
.stage/node-runtime/bin/node --experimental-strip-types --test --test-reporter=tap tests/user-raycast-symbol-picker-contract.test.ts tests/launcher-icon-catalog-service.test.ts tests/user-raycast-symbol-picker-ipc.test.ts tests/user-raycast-extension-appearance-preload.test.ts tests/user-raycast-symbol-picker-main.test.ts tests/user-raycast-extension-appearance-roundtrip.test.ts tests/launcher-extension-icon-assets.test.ts tests/launcher-preload-bridge.test.ts tests/user-raycast-ipc.test.ts tests/user-raycast-command-alias-ipc.test.ts tests/user-raycast-command-visibility-ipc.test.ts tests/user-raycast-extension-visibility-ipc.test.ts tests/user-raycast-launcher-visibility-ipc.test.ts tests/user-raycast-saved-text-actions-ipc.test.ts tests/user-raycast-extension-appearance-selection.test.ts tests/launcher-extension-appearance-store.test.ts tests/user-raycast-extension-icons-main.test.ts tests/launcher-result-images.test.ts tests/launcher-result-images-preload.test.ts tests/launcher-result-images-renderer.test.ts
.stage/node-runtime/bin/node node_modules/typescript/bin/tsc --noEmit --pretty false
.stage/node-runtime/bin/node --check scripts/user-raycast-root-search-proof.mjs
git diff --check -- . ':(exclude,glob).beads/reports/2026-10-30-raycast-symbol-picker-api*.tap'
```

TypeScript, helper syntax and source/document whitespace checks exited zero. Raw
Node failure output retains its indented blank lines; the scoped whitespace check
excludes only this checkpoint's byte-exact TAP receipts.

Parent and independent reviews applied all three references: simplification,
security and hardening, and performance. Independent review found zero confirmed
findings, passed 51 focused checks and TypeScript, then reviewed the added real
queue/pending Main timing checks and freshly passed their four tests. Those
selections overlap the parent run and are not added to its count.

| Reviewed Source | SHA-256 |
| --- | --- |
| `src/user-raycast-symbol-picker-contract.ts` | `8042600ed30cbd8875f64439e3db95d40be4873ef32f620ad8cfc3d836d5a6ac` |
| `src/launcher-extension-icon-assets.ts` | `1b81b02f3bf19331bfdfded182f5e219c8bf4cf53afea15305d75a3309208556` |
| `src/user-raycast-ipc.ts` | `43e60921b2bae4f5b1b7105a3c52a6a827d37700eaafb5ddbcbf88e4c4dd2b68` |
| `src/launcher-preload-bridge.ts` | `2d0e831fa4c4dc9896e69f0f9ae90a982dbc7410ebade38dbf918d9aab548435` |
| `src/main.ts` | `5e05dc1a639d811fdc116db144cdc0f76694f1db72f4d7ee3742abc4cb7545d6` |
| `scripts/user-raycast-root-search-proof.mjs` | `87175ba3493d3376cbc3172dcd87f7fa036430d1bbdae8ee6603bac9c760b2ad` |

## Limits

This is source and inert CPU/private-fixture evidence. No Main import, native
add-on, OS catalog reader, AppKit, Electron, GUI, real command, account, installed
app or user profile was exercised. No screenshot, actual symbol pixel, native
capacity/cleanup, Desktop or installed acceptance follows. The required guarded
display tool remains unavailable. React diagnostics do not apply to these
non-React modules.

The visible picker and actual native/visual gates remain open. The last product
CPU build is still nickname-only `d229959e`; no build, package, stage refresh,
dependency, worktree or push occurred. The historical compatibility ledger and
failed receipts remain unchanged. The full 37 groups / 131 clauses / three
exclusions, approved extra controls, 735.324 ms pause, outer proof and broader
native/provider/fidelity/installed/release/human gates remain open.
