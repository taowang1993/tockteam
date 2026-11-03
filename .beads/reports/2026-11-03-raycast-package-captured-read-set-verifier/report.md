# Captured Read-Set Verifier

The packaging preparation now has one shared read-only verifier for the previously captured directory, manifest, alias and absence records. This avoids duplicating the five file-identity checks in the next worker and caller. The original completed query and saved-result consumer remain unchanged.

The helper is 3,239 bytes, SHA-256 `4a73c2bd86ba8d84ac6a8907cc88126670a2a73a50727c3cb9f8a01920ed7215`. Root compared the extracted check body against the corrected 26,195-byte saved consumer. Only the prefix and function names, indentation, imports and the factory wrapper differ. The wrapper validates the lexical prefix without filesystem access. It reuses the existing bounded reader and captured-identity comparator.

The new positive test first failed against the saved unimplemented stub and then passed against the helper, using the same test bytes, Node executable and command. It collects a small private filesystem fixture containing all four witness kinds and passes genuine foreign-prototype JSON rows into the verifier. The final aggregate passed **11/11 tests across three exact files**, with no skips or cancellations. It includes wrong identity fields, false absence, digest/byte mismatches and actual manifest, alias and directory changes. Every fixture removes only its known owned leaves and directories in `finally`.

The positive verification command was:

```sh
/usr/bin/env -i HOME=/Users/taowang PATH=/usr/bin:/bin LANG=C LC_ALL=C NODE_DISABLE_COMPILE_CACHE=1 /Users/taowang/projects/tockteam/.stage/node-runtime/bin/node --test --test-reporter=tap --test-concurrency=4 --test-timeout=30000 /Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-captured-read-set-verifier-positive-01.test.mjs
```

The aggregate uses the same executable, environment and flags with the positive test, `launcher-package-captured-read-set-verifier-guards-01.test.mjs` and `launcher-package-captured-identity-01.test.mjs`. Exact commands, full source identities and raw TAP are preserved in the JSON receipts.

Root and an independent reviewer applied all three review references. **Confirmed findings: 0.** This verification-only change adds no third-party dependency. The 64 KiB manifest and 4,096-byte alias limits remain; it makes no total-heap or speed claim.

The helper checks one row. The next caller still needs complete-set authentication, duplicate/count/encoded-size limits, and graph-to-witness reconciliation. The next read-only query must check the prior 1,006 physical witnesses and the original 12-directory/11-manifest/10-alias baseline before and after it enumerates all reached declarations, retaining unresolved aliases as data.

No worker02/caller02 or installed-dependency query02 has been created or run at this checkpoint. No actual package owner, acquisition, builder, signing, app, native or installed action occurred. Preparation task `tockteam-qwzg.10.5.12.11` remains in progress. The pnpm legacy-deploy frozen-input issue, Mac/installed acceptance, 735.324 ms pause and the full 37-group/131-clause objective remain open. Actual packaging still requires completed preparation and a separate reviewed go-ahead.
