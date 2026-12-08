# Installed Evidence Gate on Local Main

Commit 75d895dc brings the reviewed 6cdf4b7b installed-evidence gate to local main. Tagged release validation now requires every catalog row to be verified before packaging. A Linux baseline alone cannot verify rollback. [Verification](proof.json)

Three regressions failed before the change. The CLI also skipped the audit through a directory alias, which another regression reproduced. The canonical entry path fixed that case. All 11 workflow tests and TypeScript passed. The real catalog was rejected because its report commit predates runtime changes.

The hosted Linux baseline, installed rollback, normal macOS signing and notarization remain pending. This change was committed locally.
