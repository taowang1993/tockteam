# Saved Menu Comparison Dispatcher: Independent Review

Review date: 2026-11-01

## Findings

**Confirmed findings: 1 (P3, test harness only); product findings: 0.** The dispatcher itself is a small sequential orchestrator for trusted first-party case and checkpoint ports. The real public-API test is meaningful for nine tiny saved installations, and the final generation correction preserves the content-equivalence assertion while adding a distinct valid UUIDv4 requirement for every controller instance.

## Finding

1. **P3 — Early fixture setup can leave a partial test directory without a cleanup diagnostic.** In `work/saved-menu-comparison-dispatch.test.mjs:30-35`, the test creates and chmods `fixtureRoot` and `privateSourceRoot` before entering the `try/finally` at line 65. If a chmod or the second directory creation fails after `fixtureRoot` exists, execution skips the later preservation diagnostic and receipt-bound cleanup path. This can leave a unique private test directory under `work/`. The recorded successful run is unaffected: it sealed the full fixture receipt and removed the exact 115,668-byte tree. The setup operations should be covered by the same guarded failure path; without a complete receipt, preserve and report the exact path rather than attempting broad deletion.

## Dispatcher and Test Evidence

The dispatcher emits the fixed three-round rotation of `current-node`, `batched-node`, and `batched-native-four`, awaiting `onCase` before and after each sequential `runCase`. It returns a frozen array of frozen row wrappers containing the opaque trusted case value. It does not calculate timings, attest cleanup, assess gain, access the filesystem, or grant launch authority. Its awaited callbacks establish ordering; they are outside the private restore operation. Because the ports are trusted first-party functions, this module is not a parser or sandbox for arbitrary callers.

The generation correction is narrow and appropriate. The preserved first GREEN attempt compared all snapshots byte-for-byte and failed because the real `user-raycast-desktop-menu.ts` creates each controller’s generation with `randomUUID()`. The final test excludes only `generation` from the content-equality projection, then independently requires every generation to be a valid UUIDv4 and all 81 values to be unique. All other snapshot fields remain deeply compared against the current-Node baseline. This strengthens the generation assertion without relaxing the menu-content assertion.

Saved execution history:

- Initial genuine RED: `4772df`, exit 1, the requested comparator-rotation order was missing; the 115,668-byte fixture was removed by its receipt-bound cleanup.
- First GREEN source attempt: `9bfdfd`, exit 1 because the test incorrectly expected random generations to match. Its truncated failure output is preserved; this was a harness error, not a dispatcher defect.
- Corrected final run: `749887`, exit 0, 1/1 test; 9 actual restores, 81 controllers restored and closed exactly once, 81 unique UUIDv4 generations, equivalent menu content excluding generation, `[8, 1]` batch sizes and 27 digests for each Node-backed batch variant, and zero open/send/tracking/runtime calls. The 115,668-byte fixture was removed after a full identity/content comparison.
- External preflight `86e68c`, exit 0, checked the staged Node and the nine exact source/test/variant inputs. The final frozen manifest pins the current dispatcher, test, emitter, original install/catalog/desktop-menu sources, saved-state helper, icon fixture, and generation source.

The `batched-native-four` case uses the same `node:crypto` SHA-256 helper as `batched-node`; it is a label for future matrix plumbing, not a native run. The fixture is nine small public-API installations, not the planned 64-install workload. No native addon, actual clock/resource sampling, performance timing, or actor-cleanup experiment is established here.

## Integration Limits and Review References

The dispatcher does not validate the returned case value, freeze nested values, authenticate rows, enforce resource/cleanup controls, or establish that the producer has passed the required unmeasured parity check. The future driver and assessment caller must authenticate those facts and keep matrix completion false until parity and all cleanup/checkpoint conditions pass. None of those future integration requirements is a product finding in this small dispatcher slice.

All three review references were applied: Code Simplification, Security and Hardening, and Performance Optimization. No tests or programs were rerun for this review.

## Pins Reviewed

| Artifact | SHA-256 |
| --- | --- |
| dispatcher `work/saved-menu-comparison-dispatch.mjs` | `af2fe5f0f9320bfdd65acc7a1a3ee38aadcd9bfa19dc5a4710e416802debbcbd` |
| test `work/saved-menu-comparison-dispatch.test.mjs` | `19b164b7ed898e9c99908ec7e4852c9cb7cb95bbf92a5216da40fb785f23f865` |
| emitter `work/saved-menu-batch-variant.mjs` | `9ee5ad8cab9def9b1f119e43182a24b3dccf50ce8374e40e90ce5f566f66131f` |
| final frozen run receipt | `d85d34b67751e7914f3a9678750f4addb33ebb3e2f634d771b1c6decf6877cd9` |
| final frozen manifest | `8a5b23216e83ab969e9f518967ef82393803b795b6a2ffd144499237a2928a8d` |
| external preflight receipt | `99285c3db61d61e7ebfaa9f50ce5cbfada0e35d2c0eea67dc84af069c32258f0` |
| approved experiment plan | `feb816dd536c7d141a2f656961de8769363ca9f77a338e0afcde35f60ad21e65` |

