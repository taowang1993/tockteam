# Read-Only Review: Child Retirement Proof Migrations (v2)

Date: 2026-10-31

## Scope and result

Reviewed the eight v2 factory migrations, the two previously migrated action fixtures affected by the observer correction, and the observer plus its pure unit test. Applied the code simplification, security and hardening, and performance review references. I found no remaining material source issue in the 12 reviewed paths.

The fixture changes keep the original test statements and embedded templates intact. Their scope is to observe the actual `ChildProcess` returned by spawn, save an immutable proof for that exact object, then require `manager.close()` and `assertRetired({ group: true })` before fixture-root cleanup. The assertion only reads existing close/retirement state; it does not run cleanup or query PIDs. `markdown-links-child` restarts its manager after `closeOwner`; subsequent manager output passes through `rememberChild`, so the reopened PID is captured too. `form-presentation` can reopen through its bridge and captures synchronously in `userRaycastOpen`.

The observer fix validates that the current PID maps to exactly one observed child before returning a cached proof. Its duplicate-reuse test closes and retires the first fake child before adding a second with the same PID, then confirms capture rejects the ambiguity. Capture retains an immutable proof for repeated observations of the same child. The fake tests guard `process.kill` and `execFile` against OS access, restore the spawn mock and builtin ESM exports, and refuse overlapping observer contexts.

## Deferred and verification limits

`tests/user-raycast-markdown-tables-child.test.ts` still contains the separate Host-boundary body’s `process.kill(-pid, 0)` probe at line 150. It is unchanged and explicitly deferred; I did not run that selector or any process probe. It needs its own ownership-proof migration before that Host-boundary check can be considered migrated.

The interim parent-check JSON reported 72 unchanged test-containing statements because its matcher omitted three loop-containing top-level statements in `detail-limits`. The original v2 acceptance records four such statements there; counting all ten reviewed fixtures gives 75 test-containing top-level statements and 147 template literals. The source diffs leave those loop bodies and all templates unchanged. This is a static source count, not a runtime test count; the parent is correcting the saved check.

No selectors, tests, builds, or PID/process queries were run for this review. Parent-reported evidence is limited to the pure observer test (3/3) and staged TypeScript check (exit 0); the eight v2 selectors remain unrun, and the action-push/submenu rerun was still pending after the observer update.

## Frozen source pins (SHA-256)

- `tests/fixtures/user-raycast-child-retirement.ts`: `10426784542db48be2c5646c481248bd0e1f6742709551d973c219219335b1a5`
- `tests/user-raycast-child-retirement.test.ts`: `60718695b7337f99e837cda51f4ca42c36249ae1921cc96a4ae2d698d472e321`
- `tests/user-raycast-action-push.test.ts`: `d3bc73238a696aebfdf06ed4b9160d2199c2b44d9af677cf23e59b620bdae2e4`
- `tests/user-raycast-action-submenu.test.ts`: `ee344ae7ab7919f7a68f1beaf971262d779efb8b5a87bf4aac173fb4a6b04155`
- `tests/user-raycast-detail-api.test.ts`: `c38010b846dec0a559f064340ab4bcc7d4900df4edaacd2bfb7ef2424804c76f`
- `tests/user-raycast-detail-limits.test.ts`: `4c5bd4cd9dd86499e89e9ba087cd0188d23973fb37f30947e2180892d98bd0af`
- `tests/user-raycast-detail-link.test.ts`: `c31dc81ea426d2a5bbad8f1b331a5b44850a954a41cb5cde4eb888e4e62df839`
- `tests/user-raycast-form-presentation.test.ts`: `99ec6afd9b182653b732859ccf6e066325c68b22f541e7aeea855fcf3bbd3c55`
- `tests/user-raycast-markdown-links-child.test.ts`: `0127ef9282a9a01641a1feaa37e88cbe0daca27b47adca8dd63c46521f1bdaab`
- `tests/user-raycast-markdown-tables-child.test.ts`: `a29fafd74751f0d324553193cea7aa76c623c9ef0b4941b56fcf85e31eaf5df1`
- `tests/user-raycast-markdown-images-child.test.ts`: `b226c589242cebe3ffc0d29bb508f6a6f45a7f4815727fe4cca7c8322fd24104`
- `tests/user-raycast-navigation.test.ts`: `c9e917766724e72c18bb94e970205aaa64b3bb8675feb1866c42bf34a2a15fc6`
