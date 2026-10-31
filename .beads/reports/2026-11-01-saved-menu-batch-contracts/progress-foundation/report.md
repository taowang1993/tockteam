# Private Snapshot Progress Foundation

The private checkpoint encoder and writer pass **14/14 small checks**. Records contain bounded scalar metadata, use exclusive fixed filenames, and stop permanently after an I/O or ownership failure. Read/write failures and later descriptor-close failures are retained together. This is a foundation for the proposed experiment driver; it is not a launch or performance result.

## Findings and Review

**Confirmed current findings: 0.** Root and the independent reviewer applied the code simplification, security and hardening, and performance references. The initial review and final descriptor-helper addendum are preserved separately. No product code changed.

The encoder rejects binary, nested, executable, accessor, symbol, and proxy values without invoking getters, proxy traps, or toJSON. It accepts plain own-data records containing null, boolean, bounded string, and finite bounded number values. Limits are 48 metadata fields, 4096 UTF-8 bytes per string, 64 characters per key, 80 per stage, sequence 0–127, and 512 KiB per encoded record. UTF-8 byte limits do not impose a separate Unicode-wellformedness policy.

The writer requires the creator's actual canonical directory identity and a SHA-256-pinned owner.json. It checks the private directory and owner file before and after writing. Owner reads are bounded and no-follow, with descriptor/path identity checks. Files are created exclusively with mode 0600, written and fsynced, then closed once. A shared synchronous descriptor helper preserves operation and close errors in order. The writer grants no deletion authority.

## Actual Verification

The final frozen `runs/coverage-02/exec-result.json` records actual execution **30b7b4**, exit 0, 14 passed and zero failures, skips, or cancellations. Six small filesystem fixtures report successful exact-receipt cleanup.

Coverage includes deterministic copied JSON bytes, plain/null-prototype records, UTF-8 and numeric bounds, malformed inputs, zero getter/proxy/toJSON calls, 128 successful exclusive records and refusal of the next record, preservation of an existing filename, changed-owner refusal, permanent refusal after an interrupted write, and ordered read/write-plus-close error retention. The 128-record fixture has 129 files including its owner file and stays below 1 MiB. These are unit and small filesystem checks, not a system-resource or timing measurement.

Four genuine private RED/GREEN cycles are preserved:

| Cycle | Intended Missing Behavior | RED | GREEN |
| --- | --- | --- | --- |
| 01 | Refuse binary arguments instead of direct JSON serialization | e630c7, exit 1 | 1e55af, exit 0 |
| 02 | Refuse further writes after a checkpoint I/O failure | 9b33e3, exit 1 | 7e3db4, exit 0 |
| 03 | Retain a write/fsync error when descriptor close also throws | 27da3c, exit 1 | a3e631, exit 0 |
| 04 | Retain an owner-read error when descriptor close also throws | 681d06, exit 1 | db87c9, exit 0 |

Each RED failed on its intended runtime assertion. None was a missing-module, dependency, syntax, or fixture-setup failure. These cycles add private experiment controls; they do not identify four product bugs. Earlier 8/8 encoder and 13/13 combined receipts are retained alongside the final 14/14 result.

Fault fixtures seal cleanup authority before injection. Where a known checkpoint is written before an injected fsync failure, the harness verifies its expected bytes and actual descriptor identity and seals that exact creator-owned mutation before throwing. Close-error mocks perform real close before throwing. Mocks are restored before harness cleanup. No unexplained post-failure scan becomes deletion authority.

Verification used the staged Node 24.20.0 with NODE_OPTIONS, NODE_PATH, and ELECTRON_RUN_AS_NODE cleared, NODE_DISABLE_COMPILE_CACHE=1, and these exact six frozen selectors under `work/saved-menu-progress-coverage-02.noindex`:

- saved-menu-snapshot-progress.test.mjs
- saved-menu-snapshot-progress-encoding-boundaries.test.mjs
- saved-menu-snapshot-progress-writer.test.mjs
- saved-menu-snapshot-progress-writer-errors.test.mjs
- saved-menu-snapshot-progress-writer-boundaries.test.mjs
- saved-menu-snapshot-progress-owner-errors.test.mjs

The Node arguments were `--test --test-reporter=tap --test-concurrency=4` followed by only those selectors. Actual parsing and execution provide syntax checks for the private JavaScript modules. Product TypeScript was unchanged and was not rechecked for this slice.

From this report's directory, `/usr/bin/shasum -a 256 -c SHA256SUMS` verifies saved artifact bytes without importing or executing any test, product, native, or benchmark code.

## Remaining Gates

Root-directory replacement, replaced/symlinked owner paths, and an OS close error with uncertain descriptor state remain outside the current test coverage. File fsync is not a power-loss or parent-directory crash-consistency proof. Checkpoint I/O remains synchronous; later integration must account for its cost consistently across comparators and include it in end-to-end timing.

Resource and disk checks, reviewed setup/overall deadlines, actual child custody, abrupt termination, complete driver composition, and a separate launch GO remain required before a large fixture, native module load, or timing comparison. Completed checkpoints will be recovery boundaries; an interrupted active operation may remain incomplete.

The inherited compatibility ledger remains unchanged at 277 entries and 1,057 source pins. Product source remains `e78fb59dd37f3c8fab007af59a57cff6dcfd633f`. The 735.324 ms saved-menu pause, original resident test with zero timed samples, full 37 groups, 131 clauses, three exclusions, approved extra controls, and native/visual/provider/installed/human acceptance remain incomplete.
