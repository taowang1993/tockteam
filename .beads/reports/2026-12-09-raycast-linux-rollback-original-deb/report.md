# Linux Rollback With the Original Debian Installer

The current release candidate `0c51f1c4` passed the AppImage and Debian installed smoke tests in a disposable Linux x64 container. Both formats verified all 66 launcher assets and their notices. All 16 package checks passed. [Installed Report](evidence/installed.json)

After a controlled validation failure, TockLauncher reinstalled the original Debian archive from GitHub run `35337301769`. The installed `app.asar` matched that archive byte for byte. Reopening the app restored the saved setting `searchEngine.fuzziness` to `0.6`. The verifier also passed the new package’s reinstall, package purge and process cleanup checks. [Rollback Readback](evidence/verified-rollback.json) · [Prior GitHub Run](https://github.com/taowang1993/tockteam/actions/runs/35337301769)

The first run stopped at Electron’s ten-minute download timeout before the installer tests began. The retry reused the container’s build dependencies and served the official Electron archive and checksums over container-local loopback. The archive matched Electron’s published SHA-256. The standard builder verified it and completed the same install checks. [First Failure](evidence/first-installed-diagnostics.json) · [Electron Download Verification](evidence/electron-source-verified.json) · [Mirror Readback](evidence/electron-mirror-requests.jsonl)

Cleanup stopped the test processes and removed the installation, test container, temporary image and downloaded build inputs. The original Debian archive remains available for rollback. [Cleanup Receipt](evidence/cleanup.json)

Fresh hosted release verification remains pending. Eighteen items remain open, including 13 live Mac or iPad checks.
