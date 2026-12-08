# Hosted Installer Report Downloads

The earlier successful installed workflow bundled the Windows and Linux reports with large installers. The Windows archive is 590,440,128 bytes and the Linux archive is 751,822,132 bytes. Both exceed the connector’s 536,870,912-byte limit. The macOS archive is 7,658 bytes, and the connector returned a downloadable file for it. [Earlier Hosted Run](https://github.com/taowang1993/tockteam/actions/runs/35339263744)

Commit `0c51f1c4` adds a separate report download after the required checks pass. Each new artifact contains the exact JSON report. A later rollback run can fetch the Debian package from the selected run’s installer archive.

- Windows uses `tocklauncher-installed-windows-x64-report-<run-id>`.
- Linux uses `tocklauncher-installed-linux-x64-report-<run-id>`.
- The existing macOS artifact already provides a small report download.

## Verification

Both regression checks failed before the separate downloads were added. All 66 focused tests passed afterward. The workflow audit checks that each report uploads after its required gates, uses a separate name, and contains only its JSON file. The YAML parsed successfully.

```sh
node --test tests/launcher-installed.test.ts tests/release-workflow.test.ts tests/ueli-package-feasibility.test.ts
```

The change covers the workflow, its audit and its tests. The full local Linux result is recorded at `78e0404c`. A hosted run on the updated workflow, using the Debian archive from run `35337301769`, is still pending. [Full Local Linux Report](/Users/taowang/Documents/Codex/2026-10-31/read/outputs/tocklauncher-full-linux-rollback-78e0404c/report.md)

Eighteen acceptance items remain open, including 13 live Mac or iPad checks.
