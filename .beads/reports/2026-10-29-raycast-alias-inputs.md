# Legacy Alias Test Inputs

The legacy alias fixture now includes exactly the three first-party modules introduced by internal command links: `user-raycast-deep-link.ts`, `user-raycast-internal-link.ts`, and `user-raycast-sdk-open.ts`. Its explicit dependency allowlist, approved private React archive, external dependencies, and canonical alias assertions remain intact. [The proof](2026-10-29-raycast-alias-inputs.json) records exact commands and logs. No production behavior changed.

Total confirmed findings: **1**, fixed.

1. **P2 — A stale API input list prevented the legacy alias checks from running.** `tests/user-raycast-action-aliases.test.ts` failed its setup guard because the compiled graph contained the three new reviewed inputs. This was a fixture failure, not evidence that the legacy components were broken. The focused guard reproducer failed before the correction; all **21 alias checks pass** afterward, and direct TypeScript no-emit exits zero.

The provisional 800-file root run was interrupted after this mismatch was confirmed. Its 1,450 observed actors stopped. Two detached private-fixture compiler jobs had started between observations and reparented at interruption; the initial cleanup receipt correctly reported incomplete cleanup. A follow-up checked their recorded identities and the owned private temporary directory, confirmed both had self-exited and no marker processes remained, and saved a separate repair receipt. The original receipt was not overwritten. All 4,558 tracked files, 205 outputs, and five selected stage files stayed unchanged. This is **not a passing root result**; a new final barrier is required. No app, native input, account, installed, or full-goal acceptance follows.
