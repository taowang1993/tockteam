# Launcher Result Image Contract RED/GREEN Receipt

- RED command: `.stage/node-runtime/bin/node --experimental-strip-types --test tests/launcher-result-images-contract.test.ts`
- RED evidence: the test file ran against temporary undefined-returning exports; 5 tests selected, 2 malformed-input tests passed, and 3 valid-snapshot/boundary tests failed because valid patches returned `undefined`.
- GREEN command: `.stage/node-runtime/bin/node --experimental-strip-types --test tests/launcher-result-images-contract.test.ts`
- GREEN result: 5/5 passed, 0 failed, skipped, or cancelled.
- Type check: `.stage/node-runtime/bin/node node_modules/typescript/bin/tsc --noEmit` exited 0.
- Browser-safety check: `rg -n "node:|Buffer" src/launcher-result-images-contract.ts` found no matches.
- Source SHA-256: `27c44c4c426b1a262d196c2cd64cb5316f64084ba5404e6979bc3af31ede8ea3`.
- Test SHA-256: `506287f608618d5712124227b36f72466fdba9ea378a56e6b8e4a560600b58d9`.
