# Paste Focus Timing

December 20, 2026 · `tockteam-qwzg.8.35` · macOS arm64 · Node 24.20.0

## Confirmed Findings

1. **P2 · A late focus check could still send Paste. Fixed in `6cf24d18`.** In [the external Paste policy](../../../src/user-raycast-paste.ts#L77), the loop used to exit as soon as it saw the target become active. A delayed poll could skip the one-second limit and allow a clipboard write, an input event and a hidden launcher after the allotted wait. The policy now checks the deadline on every poll, including the first successful one. It releases both prepared objects on refusal. This applies to the original target when focus arrives late. The in-app document path did not change.

## Reproduction and Verification

The 28 original policy tests passed. With the new 1,001 ms regression test, the unchanged implementation accepted a late result and failed the expected rejection. The same test passed with the fix. I then added both sides of the boundary to the [policy tests](../../../tests/user-raycast-paste-policy.test.ts#L119). All 31 passed. At 999 ms the test observed one write and one dispatch. At 1,000 and 1,001 ms there was no commit, write, input or hide.

I also ran [the same clock exercise](clock.mjs) against each version, using Node timers and an in-memory target. The original `3947369c` attempted the simulated write at 1,102 ms. The fixed version discarded the prepared content at 1,104 ms. Both versions handled an ordinary poll, cancellation, expiry during a 5.2-second preparation and a successful next paste. No system input, clipboard contents or real apps were used for these exercises.

The first command below was used before and after the change. The clock exercise accepts a `baseline` argument only when run from the original source. The type check and build ran in isolated, disposable source copies.

```sh
.stage/node-runtime/bin/node --test --test-reporter=tap tests/user-raycast-paste-policy.test.ts
.stage/node-runtime/bin/node .beads/reports/2026-12-20-raycast-paste-timing/clock.mjs fixed
.stage/node-runtime/bin/node node_modules/typescript/bin/tsc --noEmit --pretty false
.stage/node-runtime/bin/node scripts/build.mjs
```

## Regression Results

**7,276 cases passed across the same 951 test files as the [previous run](../2026-12-19-raycast-automated-checks/report.md).** The increase of three is the focus boundary coverage.

- The initial 28 batches passed 7,221 cases with 47 conditions left to exercise. All 47 matched passing titles in separate runs. The Mac runs added 39 of those titles and eight nested application metadata cases. The Linux guest added eight. Each result is counted once.
- The 250 named compatibility tests passed. Of these, 237 ran in the first batches and 13 needed an isolated test directory. The 133 focused checks across 14 Paste, selection and application helper files are included in the wider test scope.
- The public translation check used only the existing synthetic “hello world” test phrase with its project prefix. No account sign-in, selected text, clipboard content or speech output was used. The separate Linux guest had no network, disks or shared folders and powered off cleanly. All disposable test roots were removed.
- The type check and build passed. Against the pre-fix build at the same directory depth, 206 of 208 outputs matched. Only `main.js` and `main.js.map` changed.

The [run record](results.json) contains the exact source revision, test file changes from the [949-file reference](../2026-12-18-raycast-overnight/checks.json), test and build digests, conditional commands and title matches. The initial runs used `node --test --test-reporter=tap --test-concurrency=1` with the staged Node binary. The 12 JavaScript test files and the inherited-group test ran separately. The other TypeScript files ran in sorted groups of 40. Two additional files covered native menu compilation and simulated native effects. The latter excluded configured text-to-speech.

```sh
python3 -I -B .beads/reports/2026-12-20-raycast-paste-timing/verify.py
```

The offline verifier checks the local Git inputs and totals. I also ran it with `--logs` against the original private run directory to check the logs, titles and output hashes. Negative checks rejected a missing title, an inflated count, a changed guest configuration, a different source digest and a changed test-first sequence.

## Remaining Acceptance

The 24 signed Mac checks and the [native selected-text and paste observation](../2026-12-19-raycast-mac-permissions/report.md) predate this change. The new timing tests verify the dispatch decision with a simulated target. They cannot establish OS permission behavior, actual document insertion or signed installation on this revision.

All 48 release workflow tests passed. Both `node scripts/ueli/installed-evidence.mjs` and its `--release` form exited 1 solely on freshness. The 27 Mac, Windows and Linux records verify at `a6326d27`. The gate flags 1,911 paths since then, including 376 under `src/`. No package was released.
