# Read-Only File URL Regression Launch Review

**Decision:** Bounded GO for one controlled baseline test attempt only. This does not authorize an actual witness import, public module load, or a retry.

**Review references applied:** Code Simplification, Security and Hardening, and Performance Optimization.

## Reviewed Inputs

- Witness: [saved-menu-fixture-mutation-witness.mjs](/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-fixture-mutation-witness.mjs:398), SHA-256 `8608f130427cb9a0e647f02a8f3c1acccbd9e87194c17c03e15f950846010bf1`.
- Controlled test: [saved-menu-fixture-readonly-url.test.mjs](/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-fixture-readonly-url.test.mjs:1), SHA-256 `593361a4bdf171d02677ea0f44e5913cfb6f1d1a0d24a6a1d165bd9cd0a014e8`.
- Contract: [saved-menu-fixture-readonly-url-contract.md](/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-fixture-readonly-url-contract.md), SHA-256 `f60da4091f9eee3e910cd107cdf0ca0f76cfa8f85ffc2613eafa871d273ff8f0`.
- Freezer: [freeze-saved-menu-fixture-readonly-url-proof.mjs](/Users/taowang/Documents/Codex/2026-10-31/read/work/freeze-saved-menu-fixture-readonly-url-proof.mjs:1), SHA-256 `dd85b2b1ed1b2c92518790ad23418595333f2d79904ba2f430b482b5c26e56bb`.
- The future `saved-menu-readonly-file-url.mjs` helper is absent. The freezer enforces that absence and pins the unchanged witness and exact test.

## Scope And Safety

The test reads the pinned witness as text, extracts five exact function blocks between unique anchors, and compiles only those functions with explicit fake filesystem, identity, descriptor, and guard ports. It does not import the witness, install hooks, load application modules, create a filesystem fixture, or launch a child. The paths under `/controlled-module` and `/controlled-fixture` and descriptor 71 remain in-memory data. The only real filesystem operation in the test is reading the witness text; the future optional helper import is absent for this baseline.

The test checks that file URLs reach the fake read-only open and are converted to canonical strings, that accepted descriptors are registered and closed through the extracted witness code, and that missing files preserve the original `ENOENT`. It also checks that `wx` URLs never reach normalization or native open, and that proxies, URL-like objects, subclasses, non-file URLs, query/fragment URLs, encoded separators, and write-capable flags are rejected without opening or registering a descriptor. Fake maps are cleared before the final assertions, so an expected assertion failure leaves no real resource to clean up.

The freezer bounds each source to 64 KiB, pins the witness, test, reviewed custody helper, this review and contract, its own source, runtime, ledger and external helper, and creates only the new private proof root. It does not run the test. The proposed single test invocation uses the pinned Node runtime, an empty environment except the preserved `HOME` and declared locale/path/cache settings, and no preload or execution arguments. The review and freezer are input-hash guarded. This is sufficient for the controlled baseline because the test itself uses no actual fixture or process APIs.

## Finding And Expected Result

1. **[P2] Open witness compatibility defect under test.** The current read-only `openSync` path rejects every non-string path at line 420. The saved IPC setup failure showed Node's ESM loader passing a file URL through `fs.readFileSync`, which reached this check before the public module source loaded. This is one confirmed open private-tooling finding; it is not a product finding. The controlled test should fail at its first file-URL-read oracle against the unchanged witness, after emitting its bounded diagnostic. A helper or source-extraction error would be a fixture/setup failure instead and must not be counted as the expected RED.

   For the later correction, normalize only a genuine `file:` URL in the read-only branch. Keep the `wx` branch string-only; reapply the canonical absolute path and root checks to the converted string, preserve the existing `'r'` case and numeric read-flag mask, and retain descriptor registration before post-open validation and the tracked close path. Reject other URL forms without generic coercion. The current test covers these boundaries and does not weaken mutation checks.

## Limits

The expected RED is a controlled regression of extracted functions, not another actual public-harness attempt and not a product behavior result. No performance measurement is made. All seven assessment controls remain false; actual public setup, package evaluation, real fixture behavior, the owner-refusal selector, native/resource/clock checks, and `.3.7` remain open. Current launch-scope blockers beyond the known P2 under test: 0. Product findings: 0.
