# Full Linux Installation and Rollback Check

Commit `78e0404c` passed the repository’s full Linux installed smoke test. The run rebuilt the older 65-asset Debian package from source `655b25b5`. It exercised the current 66-asset AppImage payload and installed the current Debian package. Following the induced validation failure, the runner restored the older application archive byte for byte and read the saved setting back as `0.6`. The installed report checker passed. [Installed Report](installed-linux.json) · [Rollback Readback](verified-rollback.json)

## Corrections Verified

- The smoke test includes the package’s generated changelog in its Debian install command. This lets it verify the changelog’s checksum on runners that exclude other documentation. [Debian Package Manager Manual](https://manpages.debian.org/bookworm/dpkg/dpkg.1.en.html)
- An untouched profile can leave the saved value unset. The verifier sets it, closes the app, reinstalls the older package and checks the value after opening it again.

The two regression checks failed before these corrections. All 64 focused checks passed afterward. The older build first stopped before packaging because its temporary directories were missing. The retry used the completed dependency install and created those directories before building the same source. [Focused Tests](source-tests.tap) · [Older Package Build](built-prior.json)

## Release Status

The installed apps and their processes exited, the Debian package was purged, and the temporary working files, containers and Docker images were removed. This run used a local rebuild from the source of GitHub run `35337301769`. The hosted verification still needs to run with the archived Debian installer. [Cleanup Receipt](run.json) · [Archived Linux Build](https://github.com/taowang1993/tockteam/actions/runs/35337301769)

Eighteen acceptance items remain open, including 13 live Mac or iPad checks.
