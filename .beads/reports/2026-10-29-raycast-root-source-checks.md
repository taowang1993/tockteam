# Current Root Source Checks

The795-file bounded root selection at e16d2b02 completed with **5449 total /5402 passed /2 failed /45 skipped /0 cancelled**. One failing test was an outdated fixture and is now fixed at8196da17; the57-check cleanup/reader/window selection and current TypeScript no-emit pass. The remaining Graph contrast test requires an unavailable extended-display-owned runner and stopped before opening an app. It remains unverified. [Evidence](2026-10-29-raycast-root-source-checks.json) preserves the exact selection/arguments, complete log, terminal process receipt and frozen input/output hashes.

Total confirmed findings: **1**, fixed.

1. **P2 — Cleanup fixture omitted the captured window owner ID.** In tests/user-raycast-selected-text-main.test.ts, the fixture called the actual Main cleanup binding with only the window. The destroy-safe contract requires the ID captured before destruction. The fixture now supplies61 and makes any destroyed WebContents access throw, retaining exact clear/close order assertions. The isolated original4-check run reproduced the failure; all57 affected checks now pass. No production behavior changed.

All1703 observed actors from the broad run stopped.4528 tracked files,205 outputs and5 selected staged files stayed unchanged during that run. The later test-only change is separately recorded; no production source changed after the broad selection. The full795-file selection was not rerun for this fixture-only correction, and a literal successful pnpm test is not claimed. Exactly the two previously prohibited native-launch files stayed excluded.

The environment-blocked Graph check is separate from confirmed findings. The corrected source is ready for its coordinated build/stage/private Mac package checks; full native/installed/provider/human and whole-goal acceptance remain incomplete. No app, user profile, account, clipboard, Keychain, global input, installed-app update or push occurred.
