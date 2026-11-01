# Saved Menu Comparison Dispatcher: Review Addendum

Review date: 2026-11-01

## Conclusion

**Current confirmed findings: 0.** The earlier P3 test-custody finding in `work/saved-menu-comparison-dispatch-review.md` is fixed in the current test harness. The dispatcher source is unchanged. The added pure characterization suite covers callback-shape validation and preserves synchronous or asynchronous failure reasons without continuing later cases.

This addendum is based on saved sources and receipts only. I did not rerun the public-API test, pure characterization tests, fixture, or any process/resource/native/performance work.

## Prior Finding Resolution

The prior finding concerned fixture-directory creation outside the test’s `try/finally`. The final test now places both directory-creation and mode-setting sequences inside that guarded scope. It logs the planned path, records the creation attempt before `mkdir`, acknowledges successful creation, then records and validates the creator-owned directory identity before any private-source writes. If the test exits before producing a complete full-tree receipt, it reports the exact attempted root and preserves it without adopting or deleting an unreceipted tree. On the recorded success path, the full receipt is still captured before restore cases and used for exact identity/content checking and removal.

The correction is appropriately narrow: it adds no broad cleanup and does not relax the final full-fixture receipt requirement. No early-failure injection was run, so the revised partial-setup branch is statically reviewed rather than fault-injection proven.

## Saved Verification and Scope

The corrected focused public-API test receipt `56f7a3` exits 0 with 1/1 passing. It records nine real tiny saved-menu restores, 81 controllers closed once, 81 distinct UUIDv4 generations, equal snapshot content after excluding only the fresh generation field, and fixture cleanup for the exact 115,668-byte tree. External preflight `f70a37` exited 0 after checking the staged Node and exact source/test/variant inputs. A separate filesystem-only receipt `15615f` records that the known fixture path is absent and the six expected source/proof leaves remain.

The pure dispatcher characterization receipt `d3255a` exits 0 with 5/5 passing. It checks missing/nonfunction ports are refused before callback invocation, synchronous throws and rejected promises preserve original reasons and stop at the failing second case, and frozen callback metadata. It uses only fake callbacks and no application or filesystem work. The prior dispatcher rotation RED, first-green generation harness failure, and corrected-green result remain preserved separately; the generation correction still compares all non-generation snapshot content and asserts 81 valid unique UUIDv4 values.

These results establish only the small public-API dispatch path and pure callback sequencing. The `batched-native-four` backend remains a Node SHA-256 stub, with no native addon loaded or timing performed. This does not establish the full 64-install fixture, real resource/actor custody, comparison-driver authenticity, the required pre-timing parity integration, native behavior, performance gain, GUI behavior, or launch readiness.

All three review references were applied: Code Simplification, Security and Hardening, and Performance Optimization.

## Pins Reviewed

| Artifact | SHA-256 |
| --- | --- |
| dispatcher `work/saved-menu-comparison-dispatch.mjs` | `af2fe5f0f9320bfdd65acc7a1a3ee38aadcd9bfa19dc5a4710e416802debbcbd` |
| corrected public-API test | `eeaa36994e5adfd8e811ff3bf8eb5aa17e6c2dbdc69db05878b8cb4a6f16441a` |
| public-API test execution result | `f43059423063a1f99ec6def2996a06ab67653bf085ef642bde2625fb71f19561` |
| external preflight result | `1cbf09934d98c0541906a9fc02ead1dccfeec81bce9c9e2da796162662ae323a` |
| frozen test manifest | `6ce3c6a8cf48a16b4113edefc240061c03484ff95265a97aecc59ef53d1d8891` |
| pure failure-path test | `c06f979f8e16b96979a1e1b8fab5345ff7010467b7be38793178fff36ec144e5` |
| pure failure-path execution result | `cef11216eeb5062123f1a4408711ea6e3c87ed9c4ea011995b0de4b7fc8eb008` |
| pure failure-path manifest | `6558fa2e599a6f46d705689105c28328196748181a39e3c8e21dff9643845043` |
| approved experiment plan | `feb816dd536c7d141a2f656961de8769363ca9f77a338e0afcde35f60ad21e65` |

