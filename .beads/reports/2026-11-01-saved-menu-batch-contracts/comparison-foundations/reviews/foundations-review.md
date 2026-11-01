# Saved-Menu Comparison Foundation Review

## Verdict

**Current findings: 0; product findings: 0.** The bounded native-port wrapper and its frozen fake-port tests are suitable as a private interface foundation. The public-API selector also passed its six tiny attempts. This is not approval to load the add-on, run a large fixture, or make a performance claim.

All three review references were applied: code simplification, security and hardening, and performance optimization.

## Historical Findings and Fixes

1. **[P2, test-only, fixed before the first public-API run]** The first public-API candidate counted the original catalog’s discovery reads but did not assert the equivalent reads for either derived catalog. The iterator uses each catalog’s singular snapshot method during discovery. The corrected test wraps all three catalog iterators/readers, checks the complete discovery sequence, and requires the derived final phase to use batch reads.
2. **[P2, test-only, fixed before the current public-API run]** The first corrected candidate derived its expected discovery list from yielded entries and omitted the initial empty `legacy` probe. The diagnostic run exposed that harness mismatch. The current test records and checks ten discovery probes (`legacy` followed by nine installs), including which probes return no snapshot; only the nine install IDs enter final sampling.

The native-wrapper work also had two intended RED/GREEN development cycles: exact submitted span/backing statistics were initially accepted despite mismatches, then strict result/digest shape and reentrancy cases exposed three more failures. The current wrapper rejects those cases and passes the final 11-test fake-port suite. These are resolved prototype defects, not current product findings.

## Current Wrapper Assessment

`createSavedMenuNativeHashBackend` clearly marks `digestJobs` as a trusted first-party synchronous port. Before calling it, the wrapper bounds jobs, spans, logical bytes, and unique full backing stores; rejects proxy/sparse/accessor arrays, proxies and non-`Uint8Array` views, SharedArrayBuffer, resizable and detached buffers; and reads typed-array metadata through captured intrinsic getters. It latches the first failure, rejects reentry and async functions, observes ordinary native-Promise rejection, and validates exact own-data result fields and digest slots. Successful metadata and digest arrays are detached frozen copies. Retained observations are capped at 64 calls.

The wrapper validates the port’s reported digest format, byte totals, and worker counters, but those values cannot prove that a native implementation computed correct hashes or actually joined its threads. The pinned C++ implementation remains separate evidence; this review did not compile or load it. The wrapper was tested only against JavaScript fake ports, with largest actual byte backing 64 KiB. The 17 MiB/job and 136 MiB/batch cases use repeated views over that same small backing, so they are logical-bound checks, not large-memory tests.

The separate public-API run used the Node SHA-256 stub for both batched labels. Its saved result reports one test passing, six restore attempts, 27 controllers closed once, 27 distinct generations, ten discovery probes per comparator, and exact fixture cleanup. It reports no native add-on load, host clock/resource read, or performance comparison. These two suites must remain separate; the public-API pass does not exercise this native wrapper or add-on.

## Evidence Pins

| Artifact | SHA-256 |
|---|---|
| Native-port wrapper | `f0c255f9d098cb39b60cc8ff9753269e005994f16ea81fbbefeaaa06630febfb` |
| Primary fake-port test | `d928044757371641211e655689cc4f46c3f4ce920ba76305772dab1454a7736f` |
| Input-boundary tests | `43ff7eaef765de3b51af91f17ae14210f1561a56899298ab0d12c4720531f527` |
| Result/protocol tests | `ccfa0f89d428657751b27bf759498c30d46a29b25902448a7f4ed88720cede5a` |
| Shared Promise observer | `c46de9f7f3c8c72fc5bf7999fa32d2b000ec97aa133ffaa37304a8903f8c255d` |
| Native fake-port GREEN manifest | `b01446261ca926479807624ebc7873f4519b52bdea7f5b33f64eb050689aa2b4` |
| Native fake-port GREEN result (11/11) | `5b54951602978423e6b838bf57c2a20903da4a83b8bc8ae5fe1fd4aea9969e94` |
| Referenced C++ source, not loaded | `63c98f6e78caaa290209dcd63dfc6fbdb695b602e10bd29aea271d56e5afa5ad` |
| Public-API test candidate | `c8292bde4b7d78f46b1feef47ea2f3b566f8d6a284cf6aa1450d0d9e80a84cc9` |
| Public-API GREEN result | `9e11c708ab560fb38e8e326c4e32ecb4345bebe11ee71fc50f297d7a270f2af6` |

The native fake-port run is 11/11 across three exact selectors; it used no native add-on, actual host clock, or resource API. The public-API selector is a separate 1/1 pass. This was a saved-evidence and static-source review only; I ran no tests, native code, product imports, OS/resource probes, or benchmark.

## Remaining Limits

The actual native module’s digest parity, pointer lifetime, worker-start failure behavior, thread joins, and native output have not been validated by loading it. The native-port wrapper is not wired into the public-API test; the comparison’s “batched-native-four” case is a Node-hash stub. No host resource/clock sampling, large-memory corpus, or end-to-end timing was performed.
