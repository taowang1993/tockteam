# TockLauncher Overnight Verification

December 24–25, 2026 · [Recorded results](results.json) · [Offline check](verify.py) · [Physical keyboard evidence](../2026-12-24-launcher-keyboard/report.md)

**Six of nine physical keyboard checks passed.** The remaining three need a live Mac session. The overnight checks used simulated windows, input and permissions. They add no physical passes. H08 remains skipped by request.

## Confirmed Findings

Both confirmed findings were fixed locally.

1. **Medium · A canceled Paste could make one extra focus query.** In [user-raycast-paste.ts](../../../src/user-raycast-paste.ts), cancellation, target replacement or expiry during a wait could still lead to another native readiness check. This could produce the wrong failure message. No unwanted paste was observed. Commit `c84ec4ee` validates the action, target and deadline before and after each query. The old code failed five of six timing controls. All 11 elapsed-time cases passed after the fix. Only the intended success reached simulated input dispatch.
2. **Low · Editing repository guidance invalidated the installation records.** The [installation verifier](../../../scripts/ueli/installed-evidence.mjs) treated the root `AGENTS.md` as runtime code. This blocked review after a documentation change. Commit `9a6cdbac` excludes that exact path. The regression test failed first and passed after the fix. The 53 focused checks passed, including rejection of changes to the installer, runtime and nested `src/AGENTS.md`.

## Verification Scope

- **Current local code at `c84ec4ee`** passed the build, type check and local root suite with 7,914 passes, 48 skips and no failures. The separate preflight had 95 passes and one skip. Only `main.js` and its map changed among 208 build outputs compared with `65395fcd`. An independent build of the candidate and the follow-up build matched all 208 outputs.
- **Compatibility review** covered 37 groups and 131 clauses. All 510 source and test references resolved across 629 links. The root suite reported 237 named cases directly. Nine focused suites passed 158 tests and accounted for the other 13 named cases. These overlapping runs cover all 250 names. The count does not measure human acceptance.
- **Shortcut behavior** passed eight simulated scenarios, including 12 rounds of cancellation, hiding and replacement. Modified Return, key repeat and composition left the passphrase unsubmitted. Each of four notification failures produced a single warning. After the warning, Cancel kept focus beyond four seconds and Esc returned to search. In isolated copies the tests caught nine deliberately introduced regressions.
- **Idle behavior at `9a6cdbac`** used real elapsed time with simulated Mac services. The same session ran for 7 hours and 15 minutes, including four idle periods. Each five-minute timeout was checked after 305 seconds. The old passphrase field was empty and detached. At 15, 60, 120 and 240 minutes, stale targets were rejected, Cancel regained focus and a new passphrase submitted once. The later Paste fix was checked separately against real one-second and five-second deadlines.

## Remaining Work

The [eight open entries](../2026-12-24-launcher-actions/report.md#eight-entries-still-open) share requirements. No entry qualified for closure from these tests.

- **H13** needs physical focus, Esc, reload and one submission in Test Passphrase. **H16** needs the actual **Command Could Not Run** notification. **H17** needs the native warning, reactivation, focus on Cancel beyond four seconds and Esc back to search. The extended-display tool prevents those observations.
- **Selected text, Finder and Paste** still require the native permission outcomes and acceptance specified by clause 81. The missing historical Linear diagnostic and the final licensing and release decisions remain open.
- **Installation evidence** remains valid at `65395fcd` for 12 macOS, seven Windows and eight Linux records. The release check correctly rejects reuse for the current code because the verifier and Paste implementation changed. A new hosted installation run and the outstanding review decisions are required for release.

## Reproduction

The offline check verifies the saved measurements and their link to the earlier keyboard record. It launches no application. To rerun the source checks in a prepared development checkout, use the following commands from the repository root. The last command is expected to fail against the earlier installation records.

```sh
python3 -IB .beads/reports/2026-12-25-launcher-overnight/verify.py
.stage/node-runtime/bin/node --test --test-reporter=tap --test-concurrency=1 tests/user-raycast-paste-main.test.ts tests/user-raycast-paste-policy.test.ts
.stage/node-runtime/bin/node --test --test-concurrency=1 --test-reporter=tap tests/launcher-installed.test.ts tests/release-workflow.test.ts
.stage/node-runtime/bin/node --test --test-concurrency=2 --test-reporter=tap tests/launcher-command-shortcut-roundtrip.test.ts tests/launcher-command-shortcut-main.test.ts
.stage/node-runtime/bin/node scripts/build.mjs
.stage/node-runtime/bin/node node_modules/typescript/bin/tsc --noEmit --pretty false
.stage/node-runtime/bin/node scripts/ci-root-tests.mjs
.stage/node-runtime/bin/node scripts/ueli/installed-evidence.mjs --release
```
