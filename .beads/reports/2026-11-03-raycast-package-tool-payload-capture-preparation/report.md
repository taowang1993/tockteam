# Tool Payload Capture Preparation

The new pure helper can capture at most 245 tool roots with builder indices from 0 through 261, including index 9. Its explicit hash budget is 137,954,692 bytes per actor: two passes over the 68,977,346 logical file bytes recorded by the earlier metadata observation. The earlier 84-root helper and all spent query packets remain unchanged.

This checkpoint accepts the pure helper and private synthetic tests. No real tool payload was opened or hashed.

## Current Verification

The current helper is 9,623 bytes with SHA-256 `081bf4a95ca85006fabf8584beac9e485292cebe8c9c6be286aa1d3d479b9f5f`. Parent checks authenticated the helper, test sources, pure dependencies and fixed Node identity before and after each run. Raw returns were saved before status and postcheck assertions.

There are **22 distinct passing tests on this exact helper**: 20 in the final positive, boundary and nested-call run, plus two separate tests for rejected Promises returned after caught nested-call failures. No current test was skipped or cancelled. The tests use files held entirely in memory and trusted synthetic ports.

| Coverage | Current Tests |
| --- | ---: |
| 245-Root Positive Capture | 1 |
| Bounds, Drift, Clock, Promise and Sticky Failure Checks | 16 |
| Caught Nested Call Failures | 3 |
| Rejected Promises After Caught Nested Failures | 2 |

The boundary tests also group several independent constructor, invalid-index and falsy-error scenarios; those scenarios are not counted as extra tests.

## Failure-State Repair

Review found a P2 failure-state bug in the initial implementation. A synchronous callback could catch a nested call's active-call rejection and let the outer capture report success. The nested call could also release the outer active guard, and a later callback error could replace the original failure.

The corrected helper retains the first error, lets only the invocation that acquired the guard release it, and refuses further work after a callback records a failure. A subsequent regression exposed an unhandled rejection when such a callback returned a rejected Promise. Returned values now pass through the synchronous rejection drain before the sticky error is rethrown.

Three genuine red-to-green cycles are preserved:

1. The same positive test failed on the 113-byte stub, then passed on the initial implementation.
2. The same three nested-call tests reproduced false success or error replacement, then passed after the first repair.
3. The same two combined nested-call and Promise tests failed with actual unhandled rejections, then passed after the drain-order repair.

The earlier source bodies, exact test files, raw failures, successful returns and change records accompany this report. The final source also passed the positive and earlier regression cases after the last repair.

## Review and Evidence

Root and an independent reviewer applied all three review references. The current material blocker count is **0**. Acceptance is limited to the pure helper and synthetic checks.

Before the first positive test run, Root corrected missing fixture ports and an assertion for a field outside the public result contract. Before the first boundary run, Root corrected invalid-index cases that had shared an already-failed session. Their original bodies and correction receipts are preserved.

Two Parent preflight failures are also preserved: a clean-tree expectation encountered Root's own pending observation publication, and a saved-source comparison included a newline added by tool output. Both stopped before the relevant test execution and changed no test assertions or helper behavior. They are not red-to-green cycles.

The runner evidence bundles contain the Parent source text and actual tool returns in bounded JSON files. Each source entry has its own byte count and SHA-256. These bundles are saved evidence and do not authorize replay.

## Remaining Integration

The helper's ports and clock are trusted tooling. Its counters and deadlines are cooperative limits; they do not establish a kernel limit or a total heap bound. The caller must authenticate each complete root, identity, manifest and namespace tuple against the saved plan, bind the original absolute parents, and establish a fresh reviewed entry process before use.

The authenticated 245-root session, independent reader/caller, output seals, retained-entry postchecks and exact launch packet are still required. A possible later two-actor job would perform four hash passes totaling 275,909,384 bytes and requires a new bounded pipeline plus fresh Root and independent launch review.

No package owner, acquisition, builder import, package-manager command, signing, app, GUI, native or installed action ran. Source provenance, projection, dependency resolution, package closure and execution remain unaccepted. Task `tockteam-qwzg.10.5.12.11` remains preparation only and in progress. The 37 groups, 131 clauses, exactly three exclusions and approved extra controls remain incomplete; the saved 735.324 ms pause remains open.
