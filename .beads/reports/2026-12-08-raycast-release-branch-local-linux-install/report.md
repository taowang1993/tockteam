# Linux Installed Verification on the Release Branch

The exact local release source f0703077 passed its installed smoke and report checker in an isolated Linux x64 container. The AppImage and Debian packages each verified 66 launcher assets, notices, the approved 56-operation preload contract, and the renderer security checks. Debian setting restoration and purge passed. All observed app process trees stopped, and the installer and source copies were removed.

A merge preview against local main found one conflict in the release workflow tests. Selecting the verified candidate’s test file produced the exact tested release tree in a private Git index.

The local Linux result includes install, reinstall and cleanup. The rollback field remains workflow-required until the hosted run can use a preserved prior Debian package. Hosted reports for the release branch, Apple signing and notarization, and human Mac and iPad verification remain open.
