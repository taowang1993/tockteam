# Saved-Menu Setup Preservation

Six small checks passed against the existing cleanup policy. Incomplete setup preserves and reports the fixture; an old receipt cannot authorize removal of a replacement root. A fully receipted fixture is removed through the existing bounded helper. This is filesystem-policy evidence, not process-custody or performance evidence.

## Findings and Scope

**Confirmed findings: 0.** Root and the independent reviewer applied the code simplification, security and hardening, and performance references. No product behavior changed. RED was explicitly skipped because these tests cover an already implemented policy; no failed behavior check is claimed.

The test adapter copies only the cleanup block from the pinned roster benchmark. It returns the existing output and exit status instead of printing them or setting process.exitCode. The full benchmark is never imported or run. The original checked removal helper remains authoritative.

## Current Checks

The frozen `runs/03/exec-result.json` records actual execution `c40164`, exit 0: **6 tests passed, 0 failed, skipped, or cancelled**.

1. Partial source creation preserves its exact root, bytes, phase, original failure, and cleanup refusal.
2. Real public catalog preparation and approval preserve the resulting installation after an injected interruption.
3. The first public command-metadata write preserves the resulting state after an injected interruption.
4. A completed, fully receipted fixture is removed once, with identity and content verification.
5. An injected exception after one known unlink stops further deletion, retains the error, and preserves the exact remainder.
6. Replacing the root leaves both the displaced tree and replacement intact when the controller receives the earlier identity and complete receipt.

Source creation, approval, and state checks give the system under test no completed fixture receipt. The test harness has a separate receipt, validated and sealed before injection, solely to clean its controlled test data after preservation assertions. For the unlink fault, the harness verifies the one known mutation and seals its remainder inside the controlled wrapper before throwing. It does not adopt an unexplained tree after failure. Both trees in the replacement test are also recorded before the system under test runs.

The current setup-prefix fixtures contain 1,482, 3,232, and 3,299 bytes; the completed cleanup fixture contains 1,336 bytes. The unlink fault leaves 27 bytes. All fixtures remain below 1 MiB. Each current test verifies removal of its own controlled data after the required preservation assertion, using exact receipts. No unknown tree is recursively removed.

## Preserved History and Reproduction

`runs/01` retains the first source-preservation check: actual `1525c2`, exit 0, 1/1. `runs/02` retains the next expansion: actual `0ed63d`, exit 0, 5/5. `runs/03` retains the final 6/6. These are three cumulative histories, not twelve unique cases. No failing runtime test occurred in this policy-coverage slice. Earlier drafts and the exact changed frozen bytes remain available in these histories.

The final focused check used the staged Node 24.20.0, a cleared Node environment, and the three exact selectors:

```sh
/usr/bin/env -u NODE_OPTIONS -u NODE_PATH -u ELECTRON_RUN_AS_NODE NODE_DISABLE_COMPILE_CACHE=1 \
  /Users/taowang/projects/tockteam/.stage/node-runtime/bin/node --test --test-concurrency=4 \
  /Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-setup-preservation-03.noindex/saved-menu-setup-preservation.test.mjs \
  /Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-setup-preservation-03.noindex/saved-menu-setup-public-prefix.test.mjs \
  /Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-setup-preservation-03.noindex/saved-menu-setup-cleanup-boundary.test.mjs
```

This command requires the original checked checkout and scratch location. The evidence copies are for inspection; they are not a relocated runnable benchmark. Syntax checks and actual Node test parsing cover the private JavaScript files. The unchanged product TypeScript is not rechecked by this report.

From this report's directory, `/usr/bin/shasum -a 256 -c SHA256SUMS` verifies the saved artifact bytes without importing test or product code. `checks.json` records the exact inventory, source pins, result totals, and inherited ledger pin.

## Remaining Gates

No abrupt process termination, child-handle drainage, OS-signal behavior, new comparison driver, large fixture, native hash call, timing comparison, app, GUI, installation, account, or provider acceptance is established here. The new driver still needs reviewed deadlines, resource and disk checks, durable progress, actual owned-process cleanup, and a separate launch GO before any large fixture or native module load.

The original resident attempt remains unchanged with zero timed samples. This slice makes no speedup claim and does not resolve the recorded 735.324 ms saved-menu pause. Product source remains `e78fb59dd37f3c8fab007af59a57cff6dcfd633f`; the inherited ledger remains at 277 entries and 1,057 source pins. The full 37 groups, 131 clauses, three exclusions, and approved extra controls remain incomplete.
