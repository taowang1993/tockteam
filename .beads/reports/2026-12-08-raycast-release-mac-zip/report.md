# macOS Release ZIP Verification

The release ZIP routine from Electron Builder 26.15.3 created a 916,926,549-byte archive from the retained arm64 TockTeam app. The archive extracted through macOS `ditto`. The restored bundle matched the original seal across 233,158 files, 41,012 directories and 18,845 symlinks. The comparison covered file bytes, modes and link targets. [Archive Receipt](evidence/mac-zip-receipt.json)

The restored app and native applications helper both passed strict code-signature verification and matched their original code-signature hashes. The app came from the retained ad hoc signed `f0703077` package. The build outputs for the current local release candidate `0c51f1c4` match those inputs after normalizing the source path in the notice inventory. [Verification Driver](evidence/verify-mac-zip.mjs)

All eight observed processes retired. Cleanup removed the ZIP and extracted app from the private test directory. The retained signed bundle passed its final seal check. [Cleanup Receipt](evidence/process-and-cleanup.json)

This records the Mac ZIP readback for the release packaging check. Developer ID signing and notarization, hosted installer verification, and the remaining live observations are pending. Eighteen acceptance items remain open, including 13 live Mac or iPad checks. [Evidence Index](proof.json)
