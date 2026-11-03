# Declaration and Read-Set Reconciliation

The packaging preparation now has a pure checker that matches a reported declaration graph with its captured directory, manifest, alias and absence records. It checks every reached node's declared edges, present targets and reachability, rejects duplicate or unrelated witnesses, and reconciles missing aliases by unique path. Two declarations can share one missing-alias witness.

The helper is 9,881 bytes, SHA-256 `7f2731bf0646c99c661b2452dea1d2cbe186420f950739853fa61f1f2c4f69d8`. It retains the limits of 512 nodes, 4,096 edges and 8,192 witnesses, with 64 KiB per record and 1.5 MiB each for encoded graph and witness metadata. These are encoded-data limits, not a total-heap bound.

The same positive test first failed against the saved stub, then exposed a parser-context array mismatch in the first implementation, and passed after the correction. Its test bytes and command are unchanged. The final combined aggregate passed **32/32 tests across five exact files**, with no skips or cancellations: 21 reconciliation checks and 11 existing physical-row/identity checks. All original failures and before-correction sources are preserved.

The positive check uses a small real private filesystem fixture and genuine foreign-prototype JSON rows. Guards cover omitted/duplicate edges and witnesses, changed descriptors, identity/digest mismatches, missing targets and ancestors, extra fields, reachability and encoded-size/count bounds. The shared missing-alias case is an explicitly synthetic metadata projection, not filesystem or manifest-content admission. Its first draft collided an alias path with a synthetic directory; changing the synthetic target path corrected that fixture without changing assertions. The original 31/32 receipt remains.

The exact positive command was:

```sh
/usr/bin/env -i HOME=/Users/taowang PATH=/usr/bin:/bin LANG=C LC_ALL=C NODE_DISABLE_COMPILE_CACHE=1 /Users/taowang/projects/tockteam/.stage/node-runtime/bin/node --test --test-reporter=tap --test-concurrency=4 --test-timeout=30000 /Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-declared-graph-read-set-positive-01.test.mjs
```

The aggregate uses the same executable, environment and flags with that test, its guards test, and the three physical-verifier/identity tests. Exact commands, source identities and raw TAP are in the saved JSON receipts. The aggregate's tool response was truncated; its complete saved receipt was read directly and verified, without replaying the tests.

Root and an independent reviewer applied all three review references. There was **one confirmed tooling finding, fixed**, and **zero remaining findings**:

1. **P2 — Foreign parser arrays retained their prototype during declaration comparison.** The first implementation in `launcher-package-declared-graph-read-set-01.mjs` rejected equal declaration values from the intended parser context. `Array.from` now builds the native comparison array while retaining strict descriptor-field and value checks. The same positive test and final aggregate pass.

This helper reconciles metadata only. Its caller must first authenticate and physically check the complete witness set and independently compare each node's declarations with its authenticated manifest bytes. Execution, payload closure and actual Node dependency resolution remain unverified. Missing aliases keep traversal incomplete and all execution-admission flags false.

No worker02/caller02 or installed-dependency query02 exists at this checkpoint. The next read-only query must retain the old 1,006-witness and original 12-directory/11-manifest/10-alias checks before and after enumeration. Its candidate must fit within 4 MiB and independently expose its bounded control metadata. Preparation task `tockteam-qwzg.10.5.12.11`, Mac/installed acceptance, the pnpm frozen-input issue, the 735.324 ms pause and the full 37-group/131-clause objective remain open. No package, signing, app, native or installed action occurred.
