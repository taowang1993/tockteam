# Saved-Menu Comparison Observer, Sampling, and Native Port Foundations

The final checks passed separately: **8 observer checks**, **14 sampling checks**, **11 native-port checks**, and **one public-API check covering six tiny restore attempts**. The public-API check restored and closed 27 simulated controllers across three successful cases; three injected sampling failures published no controllers. This is preparation for the bounded comparison, with no performance result.

Product source remains `e78fb59dd37f3c8fab007af59a57cff6dcfd633f`. This checkpoint was prepared from clean repository HEAD `796b1701c85e285441c5e6375393c3fc1b4b861b`. The compatibility ledger remains 277 entries / 1,057 pins, SHA-256 `09957d93a0020a88510b35d7518394b6290d77fea6c99e8d938bfa92aa3e1257`; no ledger entry or completion flag changed. The full 37 groups / 131 clauses / exactly three exclusions plus approved extras, and the recorded 735.324 ms pause, remain open.

## Reused Observer

`createSavedMenuComparisonObserver` takes explicit trusted currentness, clock, and immediate-scheduler ports. Its measurement body matches the pinned original roster benchmark byte for byte. Wall time stops before the final immediate barrier; the event-loop observer remains active through that barrier. The checks cover synchronous and promise-returning operations, exact error propagation, currentness failures, queued-tick cleanup, frozen results, and source equivalence.

Receipt `40b02a`, exit 0, passed 8/8 using a manual clock and in-memory scheduler. This characterizes existing observer behavior; no RED was manufactured by removing behavior from the original implementation. It did not wire the observer to a real restoration clock or measure performance. Observer SHA-256: `7d607fa60f572871829e54cec38e772864dde187e89cb122fa38078ff58bb65f`.

## Synchronous Sampling Protocol

`createSavedMenuComparisonSampler` copies a dense, unique first-use ID order, capped at 64. Each group of up to eight final-authentication IDs has four synchronous sampling events and two clock readings. The final partial group follows the same schedule. The original comparator measures its terminal snapshot as a diagnostic; the derived comparators bracket their framed hash call. Those diagnostic spans represent different work and must not be compared as end-to-end timings.

The helper preserves the opaque reader and hash results, enforces exact order and one hash per derived group, retains the first failure including a falsy thrown value, attempts cleanup sampling, and blocks later work after failure. It rejects invalid or decreasing clock values, asynchronous ports and ordinary native-Promise returns; it observes ordinary native-Promise rejections. It rejects read reentry and swallowed protocol failures. Returned trace metadata is frozen, bounded and contains no byte maps.

Receipt `d2918c`, exit 0, passed 14/14 across four exact selectors. The maximum 64-ID shape used fake reads and tiny buffers; it created no 64-install filesystem fixture. Sampling-helper SHA-256: `6e4a9ed1280faaf8d175209d3fd0aeb9144aced3e11fdd116bdfb8bdc49a0392`.

## Checked Native-Port Interface

`createSavedMenuNativeHashBackend` accepts an injected trusted synchronous `digestJobs(jobs, 4)` port. It does not load an addon. It checks the eight-job, 512-spans/job, 17 MiB/job, 136 MiB logical-span and unique-full-backing limits. Captured typed-array getters read actual view/storage metadata while ignoring shadowing properties. Proxy or accessor arrays, non-byte views, shared, resizable and detached storage are refused.

The result must contain exactly six own-data worker/byte statistics plus a dense digest array. Reported span and full-backing bytes must equal the submitted inputs; worker fields must report four starts, four joins, zero pending threads and a peak from one through four. Digests must have the correct count and lowercase SHA-256 format. The wrapper freezes copies, limits retained observations to 64, preserves the first failure and blocks reentry and later calls.

Receipt `25f630`, exit 0, passed 11/11 across three exact selectors. The largest allocated test backing was 64 KiB. Logical 17 MiB and 136 MiB boundaries were exercised by repeating views over that small backing; no such large allocation or hashing occurred. Native-port wrapper SHA-256: `f0c255f9d098cb39b60cc8ff9753269e005994f16ea81fbbefeaaa06630febfb`.

These checks validate interface shape and accounting against JavaScript fake ports. They do not authenticate digest correctness, actual thread creation/joining or a native implementation. The existing pinned C++ source and earlier native receipts remain separate evidence; its unchanged 89 checks were not replayed, and its addon was not loaded in this checkpoint. This wrapper is not yet wired into the public-API test described below.

The direct-V8 addon remains restricted to the exact staged Node 24.20.0 / ABI 137 and its pinned configuration. Product Host, Node-API and Electron compatibility remain unverified by this prototype.

## Actual Tiny Public-API Composition

Receipt `c3c76c`, exit 0, passed the corrected selector. External preflight `3e1b06`, exit 0, authenticated 11 runtime, source and reference inputs before evaluation. Nine synthetic installations were prepared, approved, enabled and given saved buttons through the real public APIs. Command bodies throw if executed. The original graph and the two private derived catalog instances used the same sealed fixture and actual menu-controller code with simulated native ports.

Each of the six attempts retained **ten original discovery probes**: the empty `legacy` slot and nine installed entries. Only the nine button-bearing install IDs entered final sampling, in groups of eight and one. Bound original generators and singular readers preserve their receivers and results. Final sampling starts only after iterator exhaustion; derived final authentication must use the batch API. No discovery read is dropped or replaced with cached authority.

For each comparator, one attempt succeeded and one threw an injected sampling error before the second group's kernel. The successes produced matching menu content, with all 27 controller generations independently checked as unique UUIDv4 values, and all 27 controllers closed once. The three failure cases retained their original errors and published zero controllers. Submitted private job and span arrays were cleared on both paths. Runtime open, send and tracking counts stayed zero.

A queued-microtask observation remained pending through final sampling, authentication and button publication, then ran after restoration settled. This checks the uninterrupted final interval. The callback clock was a manual counter and sampling callbacks were fakes. Both derived hash backends used Node SHA-256; the `batched-native-four` name was a **stub label**, not native execution. No benchmark observer was active. Routine public-API metadata timestamps are not performance measurements.

The 115,460-byte fixture matched its complete identity/content receipt after the attempts and was removed through the existing exact cleanup helper. Filesystem-only receipt `ef3038`, exit 0, independently confirmed its absence and the exact eight remaining source/proof files. Incomplete setup continues to preserve and report an attempted root without adopting or deleting an unreceipted tree; no new early-setup fault injection is claimed here.

## Preserved Development Evidence

| Contract | RED | GREEN |
| --- | --- | --- |
| Equal Sampling Schedule, Including the Partial Group | `a5762c`, exit 1, 0/1 | `be07e5`, exit 0, 1/1 |
| First Failure, Cleanup, and Permanent Fence | `3ac85a`, exit 1, 1/3 | `799800`, exit 0, 3/3 |
| Sampling Shape, Clock, Promise, and Reentry Rules | `bc7af6`, exit 1, 5/14 | `d2918c`, exit 0, 14/14 |
| Exact Native Span and Full-Backing Accounting | `89c73e`, exit 1, 0/1 | `cfabbf`, exit 0, 1/1 |
| Own Native Result/Digest Data and Reentry Rules | `9ebbbc`, exit 1, 8/11 | `25f630`, exit 0, 11/11 |

Every GREEN used its RED's exact test files. The REDs reached the intended missing prototype behaviors; dependency, syntax or setup failures are not counted as behavioral REDs. The earlier observer characterization and already-correct input guards did not receive invented REDs.

The initial public-API run `e550be`, exit 1, failed at an assertion that obscured a captured error. Diagnostic-only run `2ad515`, exit 1, exposed the omitted legacy probe. Both immutable raw records and their 115,460-byte fixture cleanups are preserved; filesystem checks `635983` and `f2ef1f` confirmed both roots absent. Those are harness failures, not new behavior REDs. The corrected public-API test is SHA-256 `c8292bde4b7d78f46b1feef47ea2f3b566f8d6a284cf6aa1450d0d9e80a84cc9`.

## Review Findings

Confirmed findings: **two P2 test-harness findings, both fixed; zero current findings; zero product findings**.

1. **P2 — Derived discovery work was not asserted.** The unexecuted candidate counted discovery for the original comparator alone. All three catalog instances now retain and assert their original discovery reads, and derived final singular reads are refused. The correction preceded the first integration run.
2. **P2 — The expected discovery list omitted an empty legacy probe.** The test confused yielded entries with all actual discovery reads. After the preserved diagnostic run, it separately captured the original full traversal and now verifies ten probes and their snapshot-presence shape for every comparator. The corrected six-attempt run passes.

All three review perspectives were applied: simplification, security/hardening and performance. Root read the full observer review `981fa827`, sampling design `0964a50d`, sampling review `af322bf2`, public-API pre-review `38281b0c`, discovery addendum `c6e10553`, and final foundation review `a3e3e678`. The reviews distinguish synthetic interface checks from actual native or performance evidence. Original unexecuted drafts and failed records remain unchanged.

## Remaining Work and Limits

All checks used the exact staged Node 24.20.0 with `--test --test-concurrency=4 --test-reporter=tap` and explicit private selectors. No broad root profile, prohibited launch selector, finished large profile, build, package, application, installed data, account, profile, GUI or physical-input work was performed.

The complete comparison driver remains unfinished. It still needs the real case clock/resource wiring, checked adapter integration, original 64-install disk recipe, required unmeasured native parity, explicit setup/overall/cleanup deadlines, creator-bound actors and fixture custody, and terminal receipt joins. Case-boundary durability must stay explicit; no progress-write overhead may be guessed or subtracted. Instrumented results cannot be compared directly with the historical 735.324 ms observation.

A separate implementation/launch review must reach GO before a large fixture, actual addon load or timing comparison. The original resource floors, no retry, no forced GC and no cache purge remain required. The material-gain gate is unevaluated; requirement-audit, launch and full-goal flags remain false. `.9.2.3` and its performance/full-compatibility parents remain in progress.
