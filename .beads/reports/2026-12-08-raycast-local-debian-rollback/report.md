# Local Debian Rollback Verification

An isolated Linux x64 container built Debian packages from the prepared baseline 8d528be3 and release f0703077. Both carried version 0.1.14 and 66 launcher assets. Their Debian files and application archives had distinct SHA-256 hashes.

Debian’s slim-container defaults omitted the package changelog during the first install. The next attempt included it and reached the launcher. The final check also used the app’s effective default when the private profile had no saved fuzziness setting. Both retries used the same Debian packages.

The repository recovery routine installed the baseline, installed and ran the candidate, then restored the baseline after a deliberate validation failure. Debian package file verification passed after each installation. The recovered application archive exactly matched the original baseline, and the private Search Fuzziness setting remained 0.6 through both transitions.

All three installed app processes and their groups stopped. The package was purged, its private test profile was removed, and the container and disposable source exports were removed.

The hosted release gate still requires a successful baseline workflow run and a full install run that consumes its published Debian artifact. Apple signing and the live Mac, iPad, and Linear checks remain open.
