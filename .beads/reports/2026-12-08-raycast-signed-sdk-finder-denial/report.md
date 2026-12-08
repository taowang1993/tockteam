# Signed SDK Finder Automation Denial

A first-party Raycast test extension called the packaged `getSelectedFinderItems()` API. macOS returned consent required (−1744), and the extension received `macOS Automation permission is required for Finder selection`. The command recorded the expected error and completed. [SDK Result](evidence/finder-sdk-permission-receipt.json)

The signed `f0703077` worker used the release manager and selected-text reader. A separate background fixture compiled the production Finder and process-identity checks. It tested the current System Finder identity with the operating system’s permission query, with prompting disabled. The stale identity control stopped before the permission query. The successful run sent zero Apple Events and read zero Finder paths. [Native Result](evidence/finder-preflight-observation.json) · [Native Fixture](evidence/finder-preflight-fixture.m)

The first setup stopped during Finder identity lookup. The diagnostic retry recorded a timeout in the nested process. The direct background run supplied the permission result to the SDK. Both background jobs and the extension worker retired, and cleanup removed the temporary source copies and native executables. [Initial Failure](evidence/initial-capture.stderr) · [Timeout](evidence/nested-capture-timeout.stderr) · [Cleanup](evidence/scratch-cleanup.json)

This adds Finder Automation denial evidence for clause 81. Live Finder selection and Reveal remain open. The tracker still has 18 open items, including 13 live Mac or iPad checks. [Evidence Index](proof.json)
