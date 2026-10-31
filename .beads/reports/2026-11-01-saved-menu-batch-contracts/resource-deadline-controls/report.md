# Private Resource and Deadline Controls

The resource and deadline controls pass **25/25 small checks**. Both isolated rejected-Promise probes also pass with the original error retained and zero unhandled rejections. These checks use fake numeric and clock ports; they do not establish real host capacity, job duration, process custody, or launch readiness.

## Findings and Review

**Current confirmed findings: 0.** One historical P2 failure family affected resource and clock ports: an accidentally returned rejected Promise could escape the synchronous refusal as a separate unhandled rejection. The original resource finding, its correction, the analogous clock reproduction, and final review are preserved. Root and the independent reviewer applied the code simplification, security and hardening, and performance references.

Declared async callbacks are now refused before invocation. A shared helper observes rejection only for verified ordinary same-realm native Promises while each policy still refuses the returned value synchronously. Both observer callbacks return undefined, so a fulfilled value is discarded without being assimilated again. Ordinary records, proxies, and thenables do not have their getters invoked. The rejection reason is retained separately from the immutable scalar policy record.

This is a narrow trusted first-party port contract. Altered, subclassed, or cross-realm Promise shapes are refused without invoking their constructor/species getters, and their later rejection is not observed. No universal Promise containment is claimed. The one-slot retained reason refers to the original object; its graph is not size-bounded.

## Resource Policy

The helper copies ten numeric fields, preserves immutable snapshots, and latches the first refusal. It cannot read again after that refusal. History is capped at 2048 records. Invalid finite magnitudes outside the safe scalar-number range are retained as diagnostic text; threshold evaluation still uses the original numeric values.

| Check | Fixed Boundary |
| --- | --- |
| Available memory | At least 4 GiB |
| Unused free memory | At least 512 MiB |
| Total memory | At least 8 GiB |
| Known nonzero process constraint | At least 4 GiB |
| Process RSS | At most 2 GiB |
| Free disk | At least 12 GiB |

A zero process constraint remains unknown, not a memory reservation. The disk limit applies when the helper is called; real preflight and during-run placement are not implemented or reviewed here. No floor was lowered and no actual resource check was retried.

## Deadline Policy

The private preparation constants are 45 minutes for setup and 60 minutes overall, measured from the same original start reading. Setup completion must pass its deadline check and cannot reset the overall budget. Backwards, invalid, or expired clock readings permanently refuse further work. Repeated and fractional nondecreasing readings are accepted. These constants remain subject to the separate driver and launch review.

The deadline helper admits work only. Cleanup must still run outside the failed guard. Fake-clock checks do not prove that an actual controller enforces its deadline, stops an owned process, or completes cleanup.

## Preserved Verification

The final `runs/combined-coverage-01/exec-result.json` records actual execution **4d6982**, exit 0, 25 passed, and zero failures, skips, or cancellations. It covers numeric limits, malformed records, immutable evidence, no retry, the history cap, native-Promise protocol mistakes, getter avoidance, clock boundaries, phase transitions, and deadline refusal.

Five genuine runtime RED/GREEN cycles are retained:

| Cycle | Intended Behavior | RED | GREEN |
| --- | --- | --- | --- |
| Resource 01 | Refuse another read after the first resource failure | 5d5e1d, exit 1 | 67d24d, exit 0 |
| Resource 02 | Keep an invalid large numeric value recordable as scalar evidence | 267938, exit 1 | 23691f, exit 0 |
| Resource 03 | Contain an ordinary rejected reader Promise | c22d60, exit 1 | f5d12d, exit 0 |
| Deadline 01 | Refuse a backwards clock instead of extending time | 73536a, exit 1 | 57b66b, exit 0 |
| Deadline 02 | Contain an ordinary rejected clock Promise during construction | a37522, exit 1 | b7c3b8, exit 0 |

The resource Promise control was checked again after the shared-helper extraction: **d5619d**, exit 0, zero unhandled rejections, retained reason, one read. The clock control's three exact source files match its earlier successful b7c3b8 receipt; it was not repeated for freshness. Earlier resource 8/8 and 13/13 and deadline 9/9 histories remain intact.

Each RED failed at the intended runtime assertion. The two rejection probes are short isolated CLI programs with their own temporary unhandled-rejection listeners, removed in finally. They are not node:test selectors or real workload runs. Test draft corrections made before first execution are not counted as REDs or product bugs.

The final node:test command used the staged Node 24.20.0 with NODE_OPTIONS, NODE_PATH, and ELECTRON_RUN_AS_NODE cleared, NODE_DISABLE_COMPILE_CACHE=1, and `--test --test-reporter=tap --test-concurrency=4`, followed by only these seven selectors under `work/saved-menu-boundaries-coverage-01.noindex`:

- saved-menu-snapshot-resources.test.mjs
- saved-menu-snapshot-resource-evidence.test.mjs
- saved-menu-snapshot-resources-boundaries.test.mjs
- saved-menu-snapshot-resource-promises.test.mjs
- saved-menu-snapshot-deadlines.test.mjs
- saved-menu-snapshot-deadlines-boundaries.test.mjs
- saved-menu-snapshot-deadline-promises.test.mjs

Actual parsing and execution provide syntax verification for the private JavaScript. Product TypeScript did not change. From this report's directory, `/usr/bin/shasum -a 256 -c SHA256SUMS` checks the saved bytes without importing any test, product, native, or benchmark code.

## Remaining Gates

No real collector or API-to-field mapping, host resource/disk/clock sampling, sampling cadence, retained guard lifetime across a driver, actual deadline enforcement, process/fixture cleanup composition, or actor custody is established here. The actual driver and its separate launch review remain required. Resource and checkpoint work must be comparable across all three methods; checkpoint timing and recovery claims must follow the frozen plan. No direct comparison with the historical uninstrumented 735.324 ms pause is justified.

Product source remains `e78fb59dd37f3c8fab007af59a57cff6dcfd633f`; the inherited ledger remains unchanged at 277 entries and 1057 source pins. No experimental addon, large fixture, real command, app, GUI, installation, or provider/account operation ran. The original resident experiment still has zero timed samples. The saved-menu performance parent and full 37 groups, 131 clauses, three exclusions, approved controls, and final acceptance remain incomplete.
