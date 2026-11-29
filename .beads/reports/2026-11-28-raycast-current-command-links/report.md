# Current macOS Command-Link Preparation

The closed-app and running-app command-link checks are prepared for the signed 6c2a1de1 package. The closed-app copy is staged with a private profile, and the running-app runner will make a separate copy after approval. The paired file check read two default handler records. A previous configuration and attempts without approval were refused.

The signed extension worker received the fixture's exact inputs, kept the saved primary command and retired without opening an app or sending a link. The running-app runner requires the result from the exact prepared closed-app check. All eight tests for that result binding passed.

Actual macOS delivery in both states, normal app exits, and the comparison of default handlers across those launches are still pending. No approval was claimed.

## macOS Process Snapshot Correction

The closed-app runner rejected a macOS process list containing the `nobody` UID. The corrected parser records that row as unowned and still requires a matching nonnegative user ID for the test app and its descendants. The original parser failed against the live Mac snapshot. The replacement parsed all 940 rows and kept the single `nobody` row unowned. Six focused tests passed, covering ownership and process retirement checks.

The corrected runner accepted the same sealed cold copy and current signed package. The paired file check found both default link-handler records and retained the matching cold prerequisite for the running-app check. Three approval and configuration refusals passed. Live macOS link delivery and normal quit still require fresh approval. [Process Check Evidence](macos-process-check-recovery.json)
