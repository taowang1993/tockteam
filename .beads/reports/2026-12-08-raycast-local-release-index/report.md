# Local Release Verification

The local verification branch f0703077 passed its admitted source suite, all 15 controlled Mac installation checks, and the local Linux installation and Debian rollback checks. The Mac package has an ad hoc signature.

## Local Results

| Check | Recorded Result |
| --- | --- |
| Source and Build | 7,706 passed, 11 skipped and three test files held. Two builds matched. [Source and Build Report](../2026-12-08-raycast-release-branch-full-source/report.md) |
| Linux Installation | AppImage and Debian passed the installed checks. Debian reinstall preserved the fixture settings, and purge passed. [Linux Installation Report](../2026-12-08-raycast-release-branch-local-linux-install/report.md) |
| Debian Rollback | The prior local package 8d528be3 was restored after the deliberate failure, with the fixture settings preserved. [Debian Rollback Report](../2026-12-08-raycast-local-debian-rollback/report.md) |
| Mac Package | Offline staging verified 292,382 entries, 150 packaged build files and 51 notices. [Mac Package Report](../2026-12-08-raycast-offline-mac-stage/report.md) |
| Mac Installer | Private, file-only installation, update and rollback passed. [Mac Installer Report](../2026-12-08-raycast-private-mac-replacement/report.md) |
| Mac Renderer | Headless Chromium verified 63 pixel observations across seven placements and eight palettes. Two captures matched. [Mac Renderer Report](../2026-12-08-raycast-release-renderer/report.md) |
| Mac Commands | 12 reviewed fixtures and three bundled commands passed in the inactive disposable app. Five sessions quit normally and all 861 observed processes retired. [Reviewed Commands](../2026-12-08-raycast-release-reviewed-mac-install/report.md) · [Bundled Commands](../2026-12-08-raycast-release-bundled-mac-install/report.md) · [Per-Command Index](commands.json) |

## Open Release Requirements

Hosted installation and rollback reports, Developer ID signing and Apple notarization, hands-on macOS and iPad checks, and live provider evidence remain open. The Linux results cover package installation and rollback. The Raycast compatibility claims cover the recorded Mac fixtures. [Compatibility Ledger](../launcher-current-clause-reconciliation/report.md)
