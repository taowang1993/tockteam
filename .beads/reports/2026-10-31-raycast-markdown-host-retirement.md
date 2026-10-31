# Markdown Host Retirement Evidence

The standalone Markdown-table Host fixture now checks the exact spawned child's completed retirement receipt after `manager.close()`. It no longer queries a numeric process group after shutdown. Source commit: `dd07bda04781bd31c2551e0ac47d32e965f3890a`.

Only two lines changed: install the existing test-context spawn observer, then replace the old numeric absence assertion. All three original table tests, their functional assertions and nineteen template literals remain unchanged. The observer retains actual child objects and close events; its receipt rejects missing or ambiguous matches and requires successful group cleanup for that exact object. The assertion performs no cleanup or OS query.

## Verification

| Gate | Result |
| --- | --- |
| Two exact selectors, concurrency four | 6/6 passed: three observer checks, including nested checks, and three table tests |
| Fresh command-root retirement | Six command roots passed actual-close/group-retirement checks; their five private test roots were removed |
| TypeScript | `tsc --noEmit --pretty false` exited 0 |
| Preservation | Exactly the prescribed edits; three original tests and nineteen templates retained; one numeric probe became zero |
| Input pins | Six unchanged source/helper pins and staged Node matched the recorded pre-run hashes |
| Generated outputs | Four selected Main/runtime files still match the CPU build checkpoint |
| Final review | Zero confirmed blockers; all three review references |

Exact test command:

```sh
.stage/node-runtime/bin/node --test --test-concurrency=4 --test-reporter=tap tests/user-raycast-child-retirement.test.ts tests/user-raycast-markdown-tables-child.test.ts
```

The unsafe baseline probe was inspected without execution; no failing-runtime or RED claim is made. The focused run used private first-party Node commands. It did not execute native modules, app code, providers/accounts or third-party extension commands. The typecheck's empty output log is accompanied by a record of the actual tool's exit-0 return; this is a parent-observed execution record, not a launch-sealed supervisor receipt.

The sibling archive retains raw TAP/typecheck output, preservation checks, the exact baseline fixture, source pins, execution records and the independent review. A saved-files verifier checks those bytes without querying any recorded process identifiers. No broader actor census or complete stage reinspection was performed for this test-only change. The separately supervised product CPU build remains at source `f71f447d`; no product source or generated output was changed here.

This closes only `.10.5.12.2.1.3`. Seven of the eight recently migrated factory selectors remain unexecuted; broader legacy cleanup assertions and parent compatibility reconciliation remain open. The full 37-group / 131-clause objective, exactly three exclusions and approved launcher controls remain incomplete. Native/GUI/fidelity, provider/account, installed/release and human gates and the **735.324 ms** saved-menu pause are unchanged.
