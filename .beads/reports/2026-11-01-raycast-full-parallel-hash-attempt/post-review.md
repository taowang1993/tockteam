# Full-Size Hash Run Post-Review

Date: 2026-11-01

## Result

**Confirmed evidence-integrity findings: 0. Actual timed-throughput evidence: 0 samples.** I reviewed only the saved owner, resource, measurement, checkpoint, and supervisor receipts; I did not run or import the measurement source, workload, addon, tests, or build tools. I applied all three review references: Code Simplification, Security and Hardening, and Performance Optimization.

This run allocated the synthetic corpus, computed 64 product-reference digests, and compared each with a Node digest, then stopped at the pre-measurement `after-parity` free-memory check. Recorded free memory was **85,245,952 bytes**, below the predeclared **536,870,912-byte (512 MiB)** floor. No sample was started and the native `digestJobs` method was not called. The run therefore supplies **no 64-job throughput result** and does not pass or fail the speedup gate. No retry or lower memory floor is reflected in these receipts.

## Saved Evidence

- The fresh pre-owner resource preflight passed with free memory `965,705,728` bytes, available memory `24,552,374,272` bytes, total memory `68,719,476,736` bytes, RSS `399,540,224` bytes, and `constrainedMemory: 0` recorded as unknown. The measurement's pre-allocation check recorded free memory `1,335,672,832` bytes and RSS `451,608,576` bytes. After fixture creation, RSS was `1,523,548,160` bytes. After parity, RSS remained below the 2 GiB cap at `1,523,679,232` bytes and available memory was `24,634,556,416` bytes, but `os.freemem()` was only `85,245,952` bytes, which correctly triggered the configured guard. The saved records do not establish why free pages dropped.
- The fixture summary records 64 jobs, 8,192 files, `1,069,661,386` aggregate file bytes and `1,069,854,570` aggregate framed-span bytes. The expected digest list has 64 entries with 32 ordinary and 32 executable jobs. Those are setup/parity work, not timed samples.
- `measurement.json` records `samples: []`, `checksPassed: false`, `complete: false`, `materialGain: false`, `oneGiBWorkingSetMeasured: false`, `productIntegration: false`, and `fullGoalComplete: false`. `measure-driver.json` records the experimental CPU addon was loaded in this private measurement process, but `productNativeAddonLoaded`, `productIntegration`, and `guiOrAppRun` are false. The driver records both input verification checkpoints as passed.
- Five mode-0600 checkpoints exist in order: `before-native-load`, `before-allocation`, `after-fixture`, `after-parity`, and `terminal`. The largest is 20,114 bytes, below the 512 KiB limit. The terminal checkpoint preserves the failing resource reading and both the phase-specific and top-level guard errors. No sample checkpoint or timing row exists.
- The supervised measure phase terminated with code 1 because the measurement driver correctly rejected the incomplete result. The supervisor's saved receipt independently reports actual child termination, `processCleanupPassed: true`, `cleanupPassed: true`, `homePreserved: true`, final census passed, zero remaining-owned/unresolved/unowned-marker/unowned-group rows, and its verified temporary root removed. Treat this as a guarded measurement refusal with successful cleanup, not as a process-cleanup failure.

The decision and source copies in the owner’s frozen directory match the reviewed pins for the measurement function, driver, decision, and native source. The copied native module also matches the previously reviewed experimental module hash. These pins support this run’s provenance; they do not turn the declined measurement into completed performance evidence. The existing `735.324 ms` observation and product integration status remain unchanged.

## Pins

- Decision: `work/parallel-hash-full-decision.json`, SHA-256 `e2d72d1fe83741c7d8dbbdbec9daf18be92045f389431d3c880ad211a2ee3460`.
- Owner: `work/parallel-hash-experiment.noindex-sgXyu4/owner.json`, SHA-256 `abc6de82f73bda756bb03045bcc6e073e398f6e864e952c5c1c91508301bab8f`.
- Preflight: `work/parallel-hash-full-preflight.json`, SHA-256 `8eb6fc53d8fa489c939b0813485eb1171573768e99d4b223aa748da89e441fb7`.
- Owner locator: `work/parallel-hash-full-root.json`, SHA-256 `7536cb7317626181ebf1c8ce3c41dadd6f94c5aaffafef50ff07d6b4ccb970b5`.
- Owner-creation receipt: `work/parallel-hash-full-create-owner-result.json`, SHA-256 `f2419c4612bb4b11f4020f161c5bd13e896dbf63a54ff4d572f41ec0e58f4ae9`.
- Measure launch/terminal receipt: `work/parallel-hash-full-measure-exec-result.json`, SHA-256 `4538158ec059ee43c9618cc6ebd6522750ae16a576625265e394b764fbf8d53f`.
- Measurement result: `work/parallel-hash-experiment.noindex-sgXyu4/measurement.json`, SHA-256 `74c8eed5f83f72abe69c231a68fc7c65a31fb0af2e863b7a7920f4a7e6d37985`.
- Driver receipt: `work/parallel-hash-experiment.noindex-sgXyu4/measure-driver.json`, SHA-256 `098e5c53439f286ba021d596d6693dd3b58443d25de70a64e66841412d96ce81`.
- Supervisor receipt: `work/parallel-hash-experiment.noindex-sgXyu4/measure-result.json`, SHA-256 `bff83797370bc525ea8043b5c9c798db9d9503401537b0e202c4b7a490d157d2`.
- Driver log: `work/parallel-hash-experiment.noindex-sgXyu4/measure.log`, SHA-256 `bf2f071079f03b9e69479ae00160adafefe3abf4884583d18e0f6f8cffa56f82`.
- Checkpoints 000–004, respectively: `c930f6e4b6edb2c3d6984a087a9bebdc740574af971504c21210d6414bf0a2ba`, `d72a4222bc80c6afcd9a4545582ef096f0084ed8ede7672786b33c59b8826ac0`, `44b0bbcdfdd84f34c264ec1271d83cccacbe366f3696805009588c1584ff7110`, `1ee3659b2192dab020c87ae0fdf39d53bd5dd2a1e0c98b89157d631db05b5238`, and `82feba7ceb389653876b7f2a5846571fe7a4ce46fbf5e5c58a2fd4da19ed3b82`.
- Frozen measurement function, driver, decision, and native source match the prelaunch pins: `409617da63b1332f36bd6479dfd401dcef3f9d2a74b6795e6191e6f2cb608db1`, `ba0258aaca725b2479590a225a37ba71fc84ef65a1cffcf04ca8095146c36c69`, `e2d72d1fe83741c7d8dbbdbec9daf18be92045f389431d3c880ad211a2ee3460`, and `63c98f6e78caaa290209dcd63dfc6fbdb695b602e10bd29aea271d56e5afa5ad`.

## Scope

This is a finite receipt review of one CPU-only run. It is not evidence for filesystem restore speed, product/native-addon use, app or GUI behavior, or overall task completion. The full-size throughput question remains open under the existing free-memory policy.
