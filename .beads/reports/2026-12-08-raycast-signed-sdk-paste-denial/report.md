# Packaged Paste Permission and Signing Checks

## Paste Permission

A background macOS probe measured both Accessibility trust and event-posting permission as denied. The packaged `f0703077` Raycast worker ran the Clipboard Paste and Paste Action paths. Both returned “macOS Accessibility permission is required for Paste” after a test adapter passed the measured result through the production Paste controller. The controller recorded zero clipboard preparations, clipboard writes, key events or success callbacks. [Permission Result](evidence/native-permission-observation.json) · [SDK Result](evidence/paste-sdk-permission-receipt.json)

## Clipboard Add-On Signing

The first precheck failed because the retained ad hoc package has an unsigned Intel slice in its clipboard add-on. The ARM slice passed its standalone signature check, and the ARM SDK retry passed. The patched Electron release signer discovered the same add-on in an isolated package and signed it individually using an ad hoc identity. Both architectures then passed strict signature verification. [Initial Precheck](evidence/initial-sdk-precheck.stderr) · [Signing Rehearsal](evidence/clipboard-signing-reviewed.json)

The background jobs and SDK worker retired, and cleanup removed the temporary source, runtime, permission probe and signing fixture. Live Paste and the receiver’s document readback, hosted release verification, Developer ID signing and notarization remain open. The tracker still has 18 open items, including 13 live Mac or iPad checks. [Evidence Index](proof.json)
