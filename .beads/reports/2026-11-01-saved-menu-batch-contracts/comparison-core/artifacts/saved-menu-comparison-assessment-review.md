# Saved Menu Comparison Assessment: Independent Review

Review date: 2026-11-01

## Findings

**Confirmed findings: 0.** The pure assessment function implements the frozen comparison gate and rejects malformed records without reading accessor properties, invoking proxy traps, or coercing measurement values. It returns only a frozen two-scalar result and does not authenticate its inputs or grant launch or operating-system authority.

I reviewed source, tests, the saved green receipt, and the approved plan only. I did not execute the module or tests, collect resources, launch a fixture or addon, or measure performance.

## Contract and Boundary Review

`assessSavedMenuComparison` requires an exact own-data top-level record with only `rows` and `controls`. Controls are an exact seven-boolean record. Rows must be a dense bounded array of exactly nine records following the three-round comparator rotation. Each record has the exact required own fields, fixed 64 restored-button and 64 closed-controller counts, zero runtime calls, finite nonnegative timing numbers, and exactly eight native-call timings on the native comparator rows and none on the other rows.

The gate uses the median of each comparator’s three samples, requires the native median event-loop gap to be at most 80% of the current-Node median and the native median wall time at most 90%, requires every paired native round to strictly improve both measurements, and caps every native hash call at 50 ms. A well-formed partial result or any valid false control returns frozen `{ evaluated: false, materialGain: null }`; malformed shapes or values throw `TypeError`. A fully evaluated result is a frozen object containing only `evaluated` and `materialGain`.

The boundary checks are appropriately ordered for this scope: proxy detection precedes reflection, records are inspected through own property descriptors, arrays are size-checked before own-key enumeration, and numbers are accepted only as primitive finite nonnegative values. The copied rows and timings are small and bounded. The helper has no callbacks, file access, subprocess access, native code, or new dependency beyond Node’s built-in `node:util` type checks. Its compact helpers name the two important concepts—exact records and dense bounded arrays—without duplicating the validation rules.

The main integration condition remains external to this helper. The approved plan requires an unmeasured parity pass before timing. This schema has `matrixFinished` but no separate `parityPassed` flag; the future producer must keep the matrix unfinished until parity succeeds and the caller must authenticate that control and the rows. The helper itself cannot prove fixture identity, source integrity, resource checks, cleanup, or that a row came from an actual run. This is an integration boundary, not a current defect in the pure assessor.

## Saved Verification

The preserved pure histories show three RED/GREEN cycles: cycle 1, 0/1 to 1/1; cycle 2, 1/2 to 2/2; cycle 3, 7/15 to 15/15. The final cycle’s saved TAP result records zero failures, skips, or cancellations. These were synthetic metadata checks. The initially preserved boundary draft was strengthened before the expanded run; it was not an additional runtime RED.

| Artifact | SHA-256 |
| --- | --- |
| assessor `work/saved-menu-comparison-assessment.mjs` | `d3cab0b7ed13af4ecfd43f17f1ebf32b5e330311d9610ee62f2a86d1d21fe57f` |
| primary test `work/saved-menu-comparison-assessment-cycle-03-green.noindex/saved-menu-comparison-assessment.test.mjs` | `2db18b9017cfb5962bf963b98a9b0885ae75ed9b4990c4b31b526090eedf604c` |
| control test `work/saved-menu-comparison-assessment-cycle-03-green.noindex/saved-menu-comparison-controls.test.mjs` | `e8c6447300ebbb01eaec1266ca13b2e5173f3a07294efe1e6d6c1bd73c24459e` |
| boundary test `work/saved-menu-comparison-assessment-cycle-03-green.noindex/saved-menu-comparison-boundaries.test.mjs` | `aba75af592ad41c87e4c73e5d162653093821913b6b0032ea151742b255c923a` |
| green raw execution result | `e2f371eea388b89e777fd80847e6ae61ed934cc6bebb34fa9bca46d240165adb` |
| green frozen manifest | `8f2fd02b23606c34fe931bfbbd3f3a30edffa8ec08ed67bcf9e7ea12d7aabdad` |
| approved experiment plan | `feb816dd536c7d141a2f656961de8769363ca9f77a338e0afcde35f60ad21e65` |

## Remaining Acceptance

All three review references were applied: Code Simplification, Security and Hardening, and Performance Optimization. This validates only the pure assessment contract. It is not evidence of producer authenticity, the future comparison driver, the 64-install fixture, resource or actor cleanup, actual addon behavior, timing, product integration, or launch readiness. The original 735.324 ms pause and broader goal remain unresolved.
