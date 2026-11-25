# Paired Command-Link Verification

The revised runner checks macOS’s default link handlers even when a delivery step fails. It preserves the first failure and records whether the final lookup showed unchanged handlers, changed handlers, or an unavailable reading. A handler change between the two launches stops the warm step.

A clean cold result can carry forward when the earlier session stopped before warm delivery. The runner verifies the original app and process cleanup evidence, compares the current handler baseline with the original, and requires valid session approval before warm delivery. The cold runner still uses ordinary signed app startup. The warm runner is configured to target the already running test copy and request no activation or application substitution. [Apple’s AppKit launch configuration](https://developer.apple.com/documentation/appkit/nsworkspace/openconfiguration?language=_8)

The file check found both signed stages and read the two default-handler identities. Six isolated tests passed. The missing-approval and missing-cold-receipt checks stopped before launch. Live cold and warm delivery still need verification. The earlier approval expired before either link ran. Fifteen items remain across 23 tracker records.
