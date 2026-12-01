# Selected-Text Source and Build Verification

Source 8d526576 finished with 7,675 passes and 11 conditional skips. Three test files remain outside the approved suite. All 38 opt-in cases passed. The oversized selected-text retry passed in the default run. All 250 previously cited test names matched unique passing results on this source. [Evidence](proof.json) · [Cited Tests](evidence/current-cited-tests.json)

The first source run recorded 7,525 passes, 112 failures and 49 skips. The private copy started without its scratch folder. That caused 110 failed results across ten test files, including failures reported by their parent tests. Once the folder existed, the targeted rerun passed all 110. Two checkout-dependent cases passed separately against 120 inputs that matched the current source. The original output and both reruns are archived. [Original Output](evidence/default-suite.tap.gz) · [Scratch Rerun](evidence/missing-cache-replay.tap.gz) · [Checkout Rerun](evidence/checkout-controls.tap.gz)

The first build check found a missing tracked fixture directory in the private copy. After restoring those files from Git, both production builds matched across all 208 files, and TypeScript passed. The selection helper and the recorded source path in the notice inventory account for the differences from d9fd4fd5. The built helper hash matches the earlier ad hoc signed package check. [Build Comparison](evidence/reproducible-build.json) · [Signed Package](../2026-12-01-raycast-selected-text-retry/evidence/signed-package-verification.json)

The controlled installed results still apply to d9fd4fd5. Live Mac and iPad acceptance, provider authorization, and normal release signing remain open.
