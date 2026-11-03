# Builder Manifest Query

The first read-only builder declaration query completed once and saved an incomplete walk. Its captured read set is now independently verified: **1,006 records covering 615 directories, 111 manifests, 279 aliases and one absent alias**. The producer was not rerun.

The stopping point is `electron-winstaller@5.4.0` → `@electron/windows-sign`. A separate read of that one manifest, bound to its captured identity and SHA-256, confirms the declaration is **optionalDependencies: ^1.1.2**. The manifest has no `os` field and names `lib/index.js` as `main`. Mac route reachability remains unverified. This diagnostic does not establish a product defect.

The actual worker exited 0 after 182 ms and saved the 314,634-byte candidate. Its traversal is incomplete, and its graph/node/edge summaries remain null. That elapsed time measures this partial metadata query only. It is not a packaging or menu-performance result.

The original caller exited 1 during independent post-checking because strict object comparison rejected identity objects created by the parser's JavaScript context. The captured seven identity fields matched. The original caller, its failure, the worker receipt and candidate are preserved.

A small identity comparator now compares all own captured fields and their types in the caller's context. Its exact 898-byte test failed against the former comparison (one failure, two negative cases passing), then passed all three cases unchanged after the fix. The command used the pinned Node 24.20.0 runtime:

```sh
/usr/bin/env -i HOME=/Users/taowang PATH=/usr/bin:/bin LANG=C LC_ALL=C NODE_DISABLE_COMPILE_CACHE=1 /Users/taowang/projects/tockteam/.stage/node-runtime/bin/node --test --test-reporter=tap --test-concurrency=4 --test-timeout=30000 /Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-captured-identity-01.test.mjs
```

The corrected saved-result consumer exited 0. It checked the existing candidate with the accepted streaming reader: two independent passes plus a post-write pass, each with source hashes, exact row counts, strict JSON/UTF-8 EOF and descriptor closure. It compared all captured physical identities, manifest hashes, alias literals and recorded absence, and rechecked the original builder baseline. The observed-terminal receipt binds this success to the saved admission. The original caller's failed admission remains absent.

Three confirmed findings are tracked here: one inherited architecture prerequisite remains open and two tooling defects are fixed. No product finding is established.

1. **P1 — Legacy deployment is not frozen by the CLI flag alone (inherited, open).** In the previously captured pnpm 11.21.0 `dist/pnpm.mjs`, legacy deployment forces `frozenLockfile: false` and `preferFrozenLockfile: false` and removes its destination. Impact: the proposed legacy deploy route cannot be admitted using that flag as integrity proof. The earlier dependency-preparation checkpoint contains the pinned projections. A guarded alternative still needs implementation and review.

2. **P2 — Parser-context identity objects blocked the independent saved-result check (fixed).** Affected source: the original `launcher-package-builder-declared-graph-caller-01.mjs`. Its strict comparisons rejected identical fields because their object prototypes came from different JavaScript contexts. The successor saved consumer uses `assertCapturedIdentity` at all five captured-identity comparisons. Verification: genuine red/green three-case regression and actual status-0 saved consumption of all 1,006 records. The original failure is preserved.

3. **P3 — A review transcript was saved as object text instead of JSON (fixed).** The first binding-review transcript contained the 16 bytes `[object Object]\n`. The valid 8,716-byte preflight was the actual reviewed scope input. The malformed original remains unchanged, its exact bytes are included as a text snapshot, and a corrected JSON transcript is included.

Root and the independent reviewer applied the simplification, security/hardening and performance references. Final review found zero remaining issues in the corrected consumer and narrow classification. Syntax checks, the real worker's terminal receipt, the failed original caller, the saved-consumer terminal and the classifier's direct terminal record are included. The prior guard checkpoint remains valid at commit `0c7cd2c0`, with its separate 63 checks across 16 files.

The result admits the captured read set as evidence. Dependency resolution, complete tool payloads, Mac reachability, packaging execution and the full 37-group/131-clause goal remain open. The next declaration-walk slice will retain missing declared aliases as unresolved records so the remaining present targets can be examined under a new bounded review.

No product source, accepted CPU build, stage refresh, app, signer or installed build changed. No Electron restart is needed.
