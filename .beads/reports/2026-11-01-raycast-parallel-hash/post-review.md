# Parallel Hash Limited Run — Saved-Evidence Review

## Decision

**Confirmed evidence discrepancies: 0.** I independently reviewed the saved compile/small/declined-measure records, the two prior compile-failure post-checks, and the final limited-run owner, measurement, and supervisor receipts. The figures below recompute from the persisted rows. I applied all three review references: Code Simplification, Security and Hardening, and Performance Optimization.

The result passes the limited 128 MiB CPU gate. It does not complete or validate the original 1 GiB measurement, does not alter the 735.324 ms restore observation, and does not approve product integration or complete the larger compatibility goal.

## Prior Attempts and Reuse Binding

- Attempt 1 (`parallel-hash-experiment.noindex-jlmS19`) failed compilation because Clang could not find the standard C++ header `memory`. Its post-check reports 1,057 source pins and 225 distribution entries unchanged, the temporary root removed, no addon created/loaded, and no product mutation.
- Attempt 2 (`parallel-hash-experiment.noindex-Q0IXqb`) failed compilation under `-Werror` on the Node registration macro’s incompatible function-pointer cast. Its post-check likewise reports unchanged inputs, cleanup complete, and no addon created/loaded.
- Third owner (`parallel-hash-experiment.noindex-d4NXX1`) compiled successfully, passed all 89 private boundary checks, then declined the 1 GiB measurement at the unchanged 2 GiB free-memory guard. The saved measurement driver failed before `makeDistinctWorkload`; it produced no `measurement.json`. The module was loaded before the guard, but the declined measurement made no digest calls and recorded no timings.
- The limited owner (`parallel-hash-experiment.noindex-hNAiHS`) binds the third owner SHA and copies the exact module SHA `394f999d…2635b599` into its fresh root. It records 12 reuse pins, 14 proof pins and 14 frozen proof pins, together with 1,057 source rows, 225 distribution entries, 3,428 Node-header entries and 1,774 C++-header entries. The new owner’s module hash matches the reused module hash. The saved driver reports inputs unchanged before and after, successful checks, `oneGiBMeasurementComplete: false`, and no product mutation.

## Recomputed Limited Measurement

The saved measurement contains eight jobs with 128 files each: 1,024 files total, 133,706,816 file bytes and 133,730,964 framed span bytes (about 128 MiB). Four jobs use ordinary framing and four use executable framing. The four ordinary jobs each have 256 spans; the four executable jobs each have 385 spans. The pinned workload directly allocates eight unique large backing buffers, and the successful run records the workload assertions passing.

Each sample has one eight-job batch. The balanced order is:

| Sample | Method order | Node/OpenSSL (ms) | Native 1 thread (ms) | Native 4 threads (ms) |
|---|---|---:|---:|---:|
| 1 | Node, native 1, native 4 | 45.016917 | 45.400375 | 11.248041 |
| 2 | Native 1, native 4, Node | 46.651500 | 46.343750 | 12.622500 |
| 3 | Native 4, Node, native 1 | 46.683875 | 47.038042 | 11.213541 |

Sorting each three-sample series gives exact persisted medians of 46.65149999999994 ms for Node/OpenSSL, 46.34375 ms for native one-thread, and 11.248041000000057 ms for native four-thread. The four-thread/Node median ratio recomputes to 0.24110781003826398. All three paired native-four samples are faster than Node; the maximum native-four batch is 12.622499999999945 ms. Thus the saved `materialGain: true` matches the declared gate of ratio ≤0.60, all paired samples faster, and maximum batch ≤50 ms.

All three native-one calls report one thread started and joined, peak one active thread and zero pending threads. All three native-four calls report four started and joined, peak four active threads and zero pending threads. Each call reports 133,730,964 span bytes and 133,824,512 unique backing-store bytes. The measurement reports parity checks complete and `checksPassed: true`.

The saved pre-allocation memory check records 1,360,281,600 system-free bytes against the 536,870,912-byte floor and 68,719,476,736 total bytes. The fixture RSS rises from 428,523,520 to 564,985,856 bytes. This is evidence for this single 128 MiB in-memory run, not a 1 GiB or end-to-end restore result.

## Cleanup and Scope

The limited measurement supervisor receipt records terminal exit 0, successful process cleanup, temporary-root removal and terminal inspection, preserved `HOME`, empty failure/remaining/unresolved/unowned-marker/unowned-group arrays, and no newly detected `SecurityAgent`. The limited run observed one owned phase-root row. The earlier compile/small/declined-measure phases were separate runs and are not counted as limited-run actors.

No extension, app, Electron, provider, filesystem reader, UI, or restore operation was part of this measurement. No saved PID was queried, and I did not rerun or load the addon. The original 1 GiB result remains explicitly unverified.

## Pins

- Limited-run owner: `parallel-hash-experiment.noindex-hNAiHS/owner.json`, SHA-256 `fa0af068318459b38787dfbff50cba88bc80cbcdf30c14568f0283afc8403fa5`.
- Limited-run copied addon: SHA-256 `394f999d3b7c0c3873712cfd60fa0288d326d517e5e7f0fc61f49f402635b599`.
- Limited-run measurement: `measurement.json`, SHA-256 `08594c657130f18715beb48b8f87b85364aa2d2ce19ff2847dd1b679ba928e1f`.
- Limited-run driver receipt: SHA-256 `2518b843ceb02467736d42d214be85d721279223801da60fa1b411fb48f1ea38`.
- Limited-run supervisor result: SHA-256 `e5fd45e94630605287715e915b9e0a0e005bb4217fc996e799a2147c846c1026`.
- Limited decision: SHA-256 `10766c2a3e804c71acff238dd02db15c9d39716de31344916ef8402c354da326`.
- Limited workload: SHA-256 `70497d426d09c7648958beb6c5a95fba0ca6eab4f6adba4ea1d0f12af3fc94c3`.
- Limited measurement code: SHA-256 `e385a3acd66d56659e6d34fcec1de3c0717c087076c53eaafa2632b6837ac599`.
- Reused third-owner `owner.json`: SHA-256 `a8ac44ae7fa88d2802efaa59b3cee7af6e5c088cb94547e33dbe6134c79bfb4b`.
- Reused third-owner `small-checks.json`: SHA-256 `066fb2f8c39e63a31268112faf2ab0ddb22783a40bd05162360c5c6333e6e9be` (89 passed, 0 failed).
- Declined 1 GiB driver/result receipts: SHA-256 `ccde62bba11ac905f1d0de8ca5bcffaeccf77980b7f8702f9b9fbcf12b20d6f0` and `97baa0a00ab47e2278926de77b7fdfc6ca0950a70708fa49ac527d67bef428af`.
- Prior compile-failure post-checks: attempt 1 SHA-256 `8f579b702b1f12a70310692802ae1bd89c171ec9e2c34d5326455aa009388d64`; attempt 2 SHA-256 `c37bd4b3f0cec5a93dacaba083e569181bbb7b1ee01c9f01f6b9e1bd4a037ae4`.

No compiler, addon, workload, test, benchmark, app, or process query was run for this review.

