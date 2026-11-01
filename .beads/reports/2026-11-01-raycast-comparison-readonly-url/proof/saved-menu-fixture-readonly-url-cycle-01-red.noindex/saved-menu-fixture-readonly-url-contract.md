# Controlled Read-Only File URL Regression

## Problem and Scope

The actual public-harness IPC attempt 7c0b14 stopped during fixture setup because Node's ESM loader passed a file URL through fs.readFileSync to the witness's strict string-only read open. That saved attempt is a fixture setup failure, with complete known cleanup, zero acknowledgements and no public harness or package module evaluation. It is not the behavioral RED for this focused correction.

This new test, saved-menu-fixture-readonly-url.test.mjs (593361a4bdf171d02677ea0f44e5913cfb6f1d1a0d24a6a1d165bd9cd0a014e8), reads the pinned witness source as text. Its baseline is the unchanged 8608f130427cb9a0e647f02a8f3c1acccbd9e87194c17c03e15f950846010bf1 source. The proposed pure helper saved-menu-readonly-file-url.mjs must be absent during the baseline. No implementation of that helper or witness normalization is admitted before a genuine failing check.

## Controlled Execution

Extract only the actual open, pathWithin, cookie, closeKnown and close function bodies with unique adjacent-source anchors. Compile those exact bodies in one realm with explicit fake native FS, descriptor maps, identity, mutation and guard ports. Do not import or instantiate the witness, install hooks, load application modules, create fixtures, launch comparison children, or touch actual fake-path resources. The only real filesystem work in the test is bounded reading of its adjacent pinned source, plus the future adjacent pure helper when its exact import is present.

The fake paths beneath /controlled-module and /controlled-fixture and fake descriptor 71 are data only. Never stat, open, close, signal or query those values through the operating system. Fake calls must record the original receiver, flags, mode, canonical path and descriptor identity. Accepted reads must register a read-only descriptor, then retire it through the actual extracted cookie/closeKnown/close functions using only fake native methods. Each case captures its result and records, then clears its in-memory maps before the final oracle.

Require genuine file URLs made with Node's pathToFileURL to work for the existing read-only string and numeric flags. Existing absolute string behavior must remain. Missing read-only state must propagate the same ENOENT without marking the witness failed. A genuine URL's custom own href/coercion callbacks must not run.

Reject proxies, arbitrary URL-like objects, forged URL prototypes, subclasses, buffers, non-file URLs, query/fragment variants and encoded separators before fake native open. File URLs with wx inside or outside the root must still fail the unchanged actual pathWithin mutation guard without invoking normalization or native open. Reject write, append, read-write and disallowed numeric flags before native open. Keep the current read-only flag mask, canonical absolute path and root-membership checks, descriptor registration before post-open validation, and tracked close behavior.

The test may conditionally import the future pure helper only when the witness text contains exactly its new static import line. The baseline injects an unused undefined helper and must reach the existing path-type rejection, rather than a missing-module preparation error.

## TDD and Source Change

First run exactly this unchanged test against 8608 after a concrete controlled launch review, a fresh source freeze and native checksum preflight. Classify preparation failures separately from behavioral URL-acceptance failures. Preserve the original native tool results and fake-state outcomes.

Only after the behavioral RED may Root implement the small pure normalization helper and add one import and one call in the witness's read-only branch. Keep the wx branch before normalization, and leave every mutation path string-only. Borrow the built-in URL href getter with a native brand/prototype check, reject proxies and generic objects, convert only file URLs with fileURLToPath, and require an exact pathToFileURL round trip. This keeps custom accessors/coercion unused and preserves the existing canonical path and open-flag checks.

Run the SAME test source under a separately reviewed Green freezer that includes the new pure helper. No witness module, global hook, real application fixture, public module, IPC, native addon, resource query or benchmark is part of this controlled cycle. The later actual public-harness integration needs updated source/dependency pins and a new concrete one-attempt review.

## Envelope and Evidence

Use source head 7e2c1e3ccb6014f7ec0077a9606f316eaf97664d, the exact staged Node v24.20.0/ABI137/V8 13.6.233.17-node.53 SHA-256 9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a, env-i with HOME preserved, PATH=/usr/bin:/bin, LANG=C, LC_ALL=C and NODE_DISABLE_COMPILE_CACHE=1. No options or preloads. Use only --test --test-concurrency=4 and this exact new selector, with a ten-second test timeout.

The RED freezer copies seven known inputs as private exclusive metadata files: witness, test, custody helper, failed-setup source review, this contract, the new controlled launch review and itself. Freeze the current runtime, ledger and external helper pins. The new helper must be absent. A Green freezer additionally copies and pins the new helper. Store four original freeze/checksum/execution/postflight tool-return objects verbatim; verify exact membership and current original/copy identities. Do not query any retired actor or fake descriptor.

All seven assessment controls and audit/full-goal flags stay false. The comparison evidence task, parent driver, 735.324 ms issue and full 37-group/131-clause goal with exactly three exclusions and approved extras remain open. The existing failed intended-Green proof root and its immutable 41 leaves remain preserved. This contract grants no replay of its consumed GO, no retry of the full resident experiment and no native/resource/performance/GUI/build/profile/account/Keychain work.
