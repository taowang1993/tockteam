# Visible Action Alert Checks

Commit `50aa6a92` repairs five alert queries in the action-panel renderer tests. Production behavior is unchanged. The combined calendar, date, action-panel and artwork selection now passes **122/122**, with no failures, skips or cancellations. This resolves the two baseline failures recorded in the preceding calendar report.

## Diagnosis and Finding

Total confirmed findings: **1 test defect**; **0 product defects**:

1. **P3 — Icon-error checks selected a closed dialog's empty alert.** Affected path: `tests/user-raycast-action-panel-renderer.test.ts`. Querying the first `[role="alert"]` found an empty paragraph under the hidden confirmation dialog. This incorrectly failed both a check expecting no visible error and a check expecting the current icon error. The tests now reuse `userRaycastUnhiddenAlert` from the existing fixture helper. They still require the current icon error, clear it after filtering/closing, reject late failures from removed icons, and preserve a newer unrelated failure. **Fixed and verified.**

The original failures reproduced in the current tree and with the exact saved baseline renderer/date-renderer: 9/11. A private first-party probe tested late callbacks, image readiness and feedback replacement. Its tagged snapshots showed an empty hidden alert before any image error; the current error added the expected visible icon message and marker; filtering removed both; a detached image's later error produced no visible alert. The failure came from the test query. The probe made no native or external effects and its disposable source was removed after recording its hash and output in the JSON proof.

## Verification

The focused four-file selection passed **24/24**:

```sh
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs action-feedback-green-20261020-a --test --test-concurrency=4 --test-timeout=30000 tests/user-raycast-action-panel-renderer.test.ts tests/user-raycast-action-images.test.ts tests/user-raycast-action-panel-boundaries.test.ts tests/user-raycast-action-panel-runtime.test.ts
```

The final combined 20-file selection passed **122/122**, including all repaired checks and the current calendar source:

```sh
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs calendar-actions-final-20261020-e --test --test-concurrency=4 --test-timeout=45000 tests/user-raycast-calendar.test.ts tests/user-raycast-calendar-renderer.test.ts tests/user-raycast-date.test.ts tests/user-raycast-date-expression.test.ts tests/user-raycast-date-expression-calendar.test.ts tests/user-raycast-date-suggestions.test.ts tests/user-raycast-date-expression-renderer.test.ts tests/user-raycast-date-controls-renderer.test.ts tests/user-raycast-date-controls-runtime.test.ts tests/user-raycast-date-expression-runtime.test.ts tests/user-raycast-form-date.test.ts tests/user-raycast-form-date-renderer.test.ts tests/user-raycast-form-date-reset.test.ts tests/user-raycast-pick-date.test.ts tests/user-raycast-pick-date-renderer.test.ts tests/user-raycast-field-focus.test.ts tests/user-raycast-action-panel-renderer.test.ts tests/user-raycast-action-panel-boundaries.test.ts tests/user-raycast-action-panel-runtime.test.ts tests/user-raycast-action-images.test.ts
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs action-feedback-types-20261020-a node_modules/typescript/lib/tsc.js --noEmit
```

Global typecheck and whitespace checks exited 0. Independent review confirmed the selector migration preserves the intended checks, applied all three simplification, security/hardening and performance references, and found no new issue. Its fresh single-file run passed **11/11**, with unchanged test/helper hashes. These counts overlap; do not add them. Exact commands, hashes and receipts are in the adjacent JSON proof.

## Cleanup and Limits

Four new parent wrappers/root groups were checked once: all 12 positive/negative PID probes returned ESRCH, and all 30 logged disposable-root receipts were absent. The reviewer separately confirmed its wrapper/group stopped. Previously audited calendar/helper processes were not re-probed. The fixture tests assert their own process-group and private-root cleanup; this is not a complete historical descendant journal.

This is a test repair and supplies no new visual, accessibility-tool, native or installed proof. The calendar source remains `00f25d59`; its current rendered/guarded acceptance remains open. No GUI/native/account/clipboard/Keychain effect, third-party command, product build/stage/install or push occurred. The coverage ledger retains 543 matching source pins and all 37 requirement groups, with full completion and requirement-audit flags false.
