# Archived Debian Installer for Rollback

The Debian installer from GitHub run `35337301769` is preserved locally. The 414,186,044-byte package matches the SHA-256 recorded when GitHub run `35339263744` reinstalled it. Its control metadata identifies `tockteam-desktop` version `0.1.14` for `amd64`. [Original Hosted Run](https://github.com/taowang1993/tockteam/actions/runs/35337301769) · [Later Hosted Rollback](https://github.com/taowang1993/tockteam/actions/runs/35339263744) · [Package Readback](evidence/archive-package-readback.json)

The original report passed the checker from its source revision. It records 65 verified assets for each Linux format. The current workflow’s baseline checker also accepted the original run’s successful dispatch and workflow identity. [Hosted Report](evidence/tockteam-installed-launcher-smoke-35337301769.json) · [Checker Results](evidence/historic-report-readback.json)

The archived installer’s embedded `app.asar` matches the locally rebuilt package’s application archive byte for byte. The earlier local rollback with that rebuilt package restored the saved setting to `0.6`. The Debian files have different hashes. The downloaded installer was inspected as data. [Earlier Local Rollback](/Users/taowang/Documents/Codex/2026-10-31/read/outputs/tocklauncher-full-linux-rollback-78e0404c/report.md)

The full ZIP transfer timed out. The retry retrieved the Debian member and two reports through byte ranges from GitHub’s storage. The installer matched the independently published SHA-256 and the ZIP member checksum. Cleanup removed the partial ZIP, the transfer pieces and the temporary application archive. [Transfer Result](evidence/recovered-deb.json) · [Cleanup and Retained Path](evidence/custody.json)

A fresh hosted run on `0c51f1c4` is still required. Eighteen items remain open, including 13 live Mac or iPad checks.
