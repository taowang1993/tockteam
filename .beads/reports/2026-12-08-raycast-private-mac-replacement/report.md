# Private Mac Installer Verification

A private arm64 bundle for f0703077 used the ad-hoc signed 1bcea8cf bundle and three stylesheet outputs from the verified reproducible build. Each changed output matched the recorded SHA-256 exactly. The updated archive integrity and all 3,896 archive members passed readback. The bundle passed strict ad hoc signature verification.

The repository’s macOS replacement routine installed the baseline in a temporary directory. A deliberate failure after candidate promotion restored the prior bundle’s original file identity and archive hash. The successful update kept the candidate in the private destination and the prior signed bundle as a backup. The private profile fixture kept its original bytes and file identity.

The test used the production copy and signature checks with the app closed. All test copies, the backup and the temporary profile were removed. One privately assembled arm64 bundle is retained for current Mac checks.

Hosted release evidence, Developer ID signing, notarization and live Mac, iPad and Linear checks remain open.
