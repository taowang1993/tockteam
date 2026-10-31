# Raycast Fixture Capture Migration

Source checkpoint: `89b9a44360fee274b20e993d0eaa38dc54976804`.

Eight more Manager-backed fixture factories now use captured child objects and successful group-retirement receipts. The shared observer also revalidates each in-memory PID match before returning a cached proof, including when a fixture reopens its manager. The two earlier action fixtures use the same repeated-match rule.

This is a bounded source migration and observer correction. The broader numeric-process migration and cleanup parent remain open. The full requirement is still **37 groups, 131 clauses, exactly three exclusions, plus the approved launcher controls**; the requirement audit and full goal are incomplete.

## Changes and Checks

The eight factories cover Detail API, Detail limits, Detail links, Form presentation, Markdown links, Markdown tables, Markdown images and navigation. Each retains every originally recorded group, captures its exact returned child before cleanup, and checks actual close plus `{ group: true }` retirement after `manager.close()`. Assertions never perform cleanup or query a process number.

The Markdown-link fixture can restart its manager, and the Form-presentation bridge can reopen it. Every observation now calls the shared in-memory matcher rather than skipping previously seen numbers. The matcher checks for exactly one observed child before consulting its proof cache. Repeated observations reuse one frozen proof per child; its assertion still reads current close and cleanup facts. The pure fake-child regression retires one child, creates a second with the same number, and requires the next match to fail as ambiguous.

| Gate | Result | Scope |
| --- | --- | --- |
| Source preservation | 75 statements and 147 templates unchanged | All ten migrated factory files; includes top-level loop statements containing tests |
| Observer check | 3/3 | Fake children only; metadata queries and numeric signals are guarded against operating-system access |
| Updated action fixtures | 8/8 | Only the two previously inspected first-party CPU selectors; 22 command roots had completed group proofs |
| Input stability | 11/11 hashes unchanged | Before/after the two-file runtime selection |
| TypeScript | Exit 0 | Direct staged-Node `tsc --noEmit` |
| Independent source review | No remaining material finding | All twelve touched files; all three review references |

The eight new selectors were **not executed** in this batch. The action-fixture rerun took 5,379.701 ms. Its fixed first-party commands and behavior assertions are unchanged; native/browser/clipboard effects and external fetch remain denied.

The first cache-identity check failed because repeated captures previously allocated distinct proof objects; the corrected observer passes. This RED receipt checks proof reuse. The separate duplicate-lifetime case checks ambiguity after an earlier proof exists; it does not query fabricated numbers. Both receipts and original snapshots are retained.

The interim parent checker counted only direct top-level `test(...)` expressions and omitted three loop-containing statements. The corrected checker compares all 75 test-containing top-level statements and all 147 templates byte-for-byte. These are static source counts, not executed-test counts. Both checker records are preserved so the correction is reviewable.

## Remaining Scope

The separate Host-boundary test body in `tests/user-raycast-markdown-tables-child.test.ts:150` still contains its original numeric group probe. It is explicitly deferred and remains unrun. The rest of the legacy numeric-process assertions and signals still need individual classification and migration; this batch does not authorize a blanket test run.

The sibling directory and `checks.json` contain raw receipts, immutable originals, acceptance/review notes, final source pins and the corrected preservation check. Earlier acceptance hashes describe the initial mechanical edits; the parent-adjustment and final source records describe the repeated-match correction.

No product build, package, app/native launch, installed update, provider/account action or human acceptance occurred in this batch. A fresh CPU build is being prepared separately under `.10.5.12.2.3`; no build phase has run yet. The 735.324 ms saved-menu restoration pause and the GUI/native/installed/provider/full-goal gates remain open. Retired identifiers and prior human interactions were not replayed.
