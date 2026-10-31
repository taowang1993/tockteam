# Assertion-Semantics Review at 15809826

## Scope and inputs

This is a read-only review of the differing assertion-call vectors for the 100 modified test and fixture files in the frozen compatibility snapshot. The reviewed range is baseline `46463044b552bffca25803f39b0f391f91db3a82` to snapshot `15809826d3c8230ee1cfcba890edcdd67c657b96`. This review does not evaluate test bodies or template literals, and does not claim full compatibility coverage.

- Assertion-delta artifact: `/Users/taowang/Documents/Codex/2026-10-31/read/work/compatibility-assertion-deltas-15809826.json`, SHA-256 `56691c43a839facb363d564bcfff575a624ab7dbb92e81d81889b61224c797f9`.
- Frozen all-changes manifest: `/Users/taowang/Documents/Codex/2026-10-31/read/work/compatibility-all-changes-15809826/manifest.json`, SHA-256 `3c38add0e92572ff1f8646462088857e085657d9d57c5e6f1984a4f87cfc59fa`.
- Collector: `/Users/taowang/Documents/Codex/2026-10-31/read/work/compatibility-assertion-deltas-15809826.mjs`, SHA-256 `90ed2c19f41534b8f08520a772724aeab3e04ec0ced3979aa4e8bc0b0ba64386`.

The artifact records 100 modified test rows, 65 exact ordered assertion vectors and 35 differing vectors. Across the vectors it reports 4,278 old calls, 4,415 current calls, 49 changed texts, 138 additions, and one removal. Its acceptance, semantic, coverage, and execution-readiness flags are false.

I independently checked the JSON and manifest hashes, then cross-checked the saved old/current/diff byte hashes for all 100 rows against the assertion artifact and manifest rows: 100/100 matched. The first local check snippet stopped before reading any row because it assumed a `manifest.files` field; the corrected read-only check used the actual `manifest.rows` field and passed. I did not rerun Git-object extraction; the manifest records the old/current Git-object matches.

## Differing assertion paths

Each row below maps one of the 35 differing files to its assertion-vector delta and the meaning of the changed calls. Exact call text, line numbers, and hashes remain in the pinned assertion-delta artifact.

| File | Changed / added / removed | Review classification |
|---|---:|---|
| `tests/launcher-command-inputs.test.ts` | 0 / 21 / 0 | Additive readiness, shortcut-seeded arguments, stale-callback retirement, normal-input preservation, and dialog keyboard-focus checks. |
| `tests/launcher-core-search.test.ts` | 2 / 0 / 0 | Persistence expectations separate favorite writes from exclusion writes; favorite order now includes the excluded item when explicitly favorited. |
| `tests/launcher-fallback-persistence.test.ts` | 0 / 2 / 0 | Adds stale queued-write rejection and verifies removed fallback state stays empty. |
| `tests/launcher-integration.test.ts` | 1 / 2 / 0 | Replaces a broad regex with assertions for one origin capture and the `beforeShow` callback binding. More direct structural check. |
| `tests/launcher-ipc.test.ts` | 0 / 8 / 0 | Adds publication/ownership, action inspection, response-shape, and extra-argument rejection checks; rejected input must not create observers. |
| `tests/launcher-preload-bridge.test.ts` | 1 / 0 / 0 | Expands the exact sorted bridge-key allowlist for the new named APIs. It remains an explicit allowlist, not a permissive presence check. |
| `tests/launcher-renderer-contract.test.ts` | 1 / 0 / 0 | Expects sections to be mapped into renderer view models rather than spread through unchanged. |
| `tests/launcher-settings-contract.test.ts` | 3 / 0 / 0 | Updates the exact runtime-setting count from 103 to 107 and names the four appended settings; uniqueness and catalog count remain checked. |
| `tests/launcher-settings-i18n.test.ts` | 1 / 0 / 0 | Updates the displayed count from 103 to 107 to match the new runtime keys. |
| `tests/launcher-window-controller.test.ts` | 0 / 8 / 0 | Adds hide/blur and retired-window lifecycle assertions. |
| `tests/raycast-packaged-desktop-proof.test.ts` | 0 / 79 / 0 | Additive proof-progress, interruption persistence, directory-identity, cleanup, and terminal-receipt assertions. No old assertion vector is removed. |
| `tests/user-raycast-action-push.test.ts` | 1 / 0 / 0 | Replaces a retired numeric process-group probe with a captured child retirement receipt after manager close. |
| `tests/user-raycast-action-shortcuts.test.ts` | 1 / 0 / 0 | Routes media guards through the narrowly scoped inert-preview query helper. |
| `tests/user-raycast-action-style.test.ts` | 2 / 0 / 0 | Same strict media-query helper; generated and hostile media checks remain expressed. |
| `tests/user-raycast-action-submenu.test.ts` | 1 / 0 / 0 | Replaces a retired numeric process-group probe with the captured group-retirement receipt. |
| `tests/user-raycast-application-helper.test.ts` | 5 / 9 / 0 | Replaces AbortSignal/group-number fake assumptions with a detached child-handle and bounded fake-`ps` model; asserts actual fake `close`, final snapshot absence, expected handle signals, and zero numeric `process.kill` calls. Adds exit-without-close coverage. |
| `tests/user-raycast-collection-renderer.test.ts` | 1 / 0 / 0 | Routes the image guard through the strict inert-preview helper. |
| `tests/user-raycast-command-metadata-renderer.test.ts` | 1 / 0 / 0 | Same strict media-query helper. |
| `tests/user-raycast-detail-api.test.ts` | 1 / 0 / 0 | Replaces a retired numeric process-group probe with the captured group-retirement receipt. |
| `tests/user-raycast-detail-limits.test.ts` | 1 / 0 / 0 | Same captured child retirement check. |
| `tests/user-raycast-detail-link.test.ts` | 1 / 0 / 0 | Same captured child retirement check. |
| `tests/user-raycast-form-files-renderer.test.ts` | 1 / 0 / 0 | Routes image guard through the strict inert-preview helper. |
| `tests/user-raycast-form-presentation.test.ts` | 1 / 0 / 0 | Replaces a retired numeric process-group probe with the captured group-retirement receipt. |
| `tests/user-raycast-grid-content.test.ts` | 10 / 0 / 0 | Routes all image/script/iframe/SVG guards and positive image-presence checks through the strict inert-preview helper. |
| `tests/user-raycast-installation-main.test.ts` | 1 / 8 / 0 | Changes one identity comparison to structural equality; adds assertions for current shortcut presentation while preserving the original authenticated snapshot and unchanged installed digest. See unresolved concern below. |
| `tests/user-raycast-list-accessory-renderer.test.ts` | 1 / 0 / 0 | Routes the hostile-media guard through the strict inert-preview helper. |
| `tests/user-raycast-list-images.test.ts` | 4 / 0 / 0 | Routes image lookup and positive/negative image assertions through the strict inert-preview helper. |
| `tests/user-raycast-markdown-images-child.test.ts` | 1 / 0 / 0 | Replaces a retired numeric process-group probe with the captured group-retirement receipt. |
| `tests/user-raycast-markdown-links-child.test.ts` | 1 / 0 / 0 | Same captured child retirement check. |
| `tests/user-raycast-markdown-tables-child.test.ts` | 1 / 0 / 1 | Replaces manager-child retirement probing with captured group proof; the standalone Host-boundary test also replaces its raw group-zero probe with capture plus `assertRetired({ group: true })`. The proof call is a custom receipt method and is not counted as a Node assertion call. |
| `tests/user-raycast-navigation.test.ts` | 1 / 0 / 0 | Replaces a retired numeric process-group probe with the captured group-retirement receipt. |
| `tests/user-raycast-preferences-editor-owner.test.ts` | 0 / 1 / 0 | Adds an explicit preferences close reason and checks installed command inventory is preserved. |
| `tests/user-raycast-preferences-renderer.test.ts` | 1 / 0 / 0 | Routes the image guard through the strict inert-preview helper. |
| `tests/user-raycast-refresh-settings-renderer.test.ts` | 1 / 0 / 0 | Same strict media-query helper. |
| `tests/user-raycast-search-dropdown-renderer.test.ts` | 1 / 0 / 0 | Same strict media-query helper. |

The ten manager-backed group-retirement replacements are in action-push, action-submenu, detail-api, detail-limits, detail-link, form-presentation, markdown-images-child, markdown-links-child, markdown-tables-child, and navigation. In each saved current file, cleanup awaits `manager.close()` before calling the captured receipt's `assertRetired({ group: true })`. The old test-side `process.kill(-pid, 0)` calls are no longer used as retirement proof. The additional Host-boundary probe in the Markdown tables file is also replaced by an actual captured-child receipt.

The media helper is a test-only query adapter. It ignores only the original settings preview image while it remains the same node under the same parent, hidden and empty-alt, with the exact expected classes/attribute set and no load/error handlers. Other document matches remain visible to the query checks. This is a narrow fixture accommodation rather than a relaxation of product media admission.

## Findings and concerns

**Confirmed findings: 0.** I did not find a changed assertion vector that removes a material behavior check without a corresponding stronger or more specific assertion in the saved current context.

**Unresolved, not confirmed:** `tests/user-raycast-installation-main.test.ts` changes `assert.equal(await f.state(snapshot), snapshot)` to `assert.deepEqual(...)`. This drops reference-identity checking while retaining strict structural equality. The adjacent new test checks that refreshed shortcut presentation is returned without changing the original snapshot, installed state, or digest. I found no stated public API contract requiring `state(snapshot)` to return the same object reference; if referential identity is intended as a contract, this assertion no longer proves it.

## Review perspectives and limits

- **Simplification:** the origin-capture assertion is more direct than the previous broad regex; the test-only media helper names and confines its preview exception; retirement receipts centralize the meaning of “stopped.” No broad cleanup recommendation is supported by these assertion diffs.
- **Security and hardening:** the bridge assertion remains an exact API allowlist. The process-test changes replace numeric retired-group probing with captured-child/group receipts, while the revised fake explicitly rejects numeric `process.kill`; the media exception is pinned to one inert node. I found no new trust-boundary weakening in the reviewed assertions.
- **Performance:** these are assertion/test-fixture changes; they establish no performance claim or product-path timing. No new product hot-path work is evidenced by this assertion-only review, so no performance measurement is indicated here.

All three review references were applied: code simplification, security and hardening, and performance optimization. This review ran no tests, build, typecheck, native/app selector, process/PID query, or runtime probe. The 271 previously recorded verification results remain historical evidence and were not rerun here. The broader compatibility ledger remains at 37 groups / 131 clauses / exactly three exclusions plus approved extra controls; this assertion review does not reconcile or complete those requirements. The saved artifact itself marks source acceptance, full semantic acceptance, coverage, and execution readiness false.
