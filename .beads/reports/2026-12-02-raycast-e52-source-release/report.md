# Current TockLauncher Release Evidence

The macOS arm64 candidate e52fc640 passed 7,687 source cases, with 11 skips and three held files. The isolated default run recorded 7,647 passes and two checkout-dependent failures. Both rechecks passed after 120 inputs matched. All 38 approved opt-in cases passed, including the five-minute idle check. [Source Results](proof.json) · [Opt-in Results](opt-in-proof.json)

Both builds matched across all 208 outputs and TypeScript passed. The staging command preserved 292,380 entries and refreshed two files. Both refreshed files match the signed app, the detached verification package and the unopened iPad copy. The disposable build checkout was removed. [Build Evidence](evidence/build.json) · [Staging Readback](evidence/stage-continuity.json)

The package passed strict ad hoc signature verification and readback of 3,896 archive files. The notice audit matched all 51 paths and 50 signature resource hashes. It reread all 46 upstream license bodies and 277 Lucide modules and checked the supplemental notice. [Signed Notices](evidence/signed-notices.json)

All 15 controlled command scenarios passed across four inactive disposable installations. Five sessions quit normally, all 842 observed processes retired and the four test profiles were removed. Both default link handlers matched throughout. The VS Code fixture retained its known application lookup warning. Four captures matched their earlier bytes and the three changed captures were inspected. [Per-Command Results](command-outcomes.json) · [Installed Cleanup](evidence/installed-cleanup.json)

All 629 Tinycast references map to 510 anchors across 217 files. Their coordinates and verified text carry forward, including the five reviewed replacements. All 250 cited cases passed on e52fc640. [Coordinates](evidence/citation-coordinates.json) · [Cited Cases](evidence/cited-source-cases.json)

The first source staging check compared the cloned files with the target revision too early. The corrected check reused the intact clone. The notice audit needed corrections to its file count, license lookup and seal parser import. The installed report reader also needed a path correction after the successful run. The original test results and recovery records are preserved.

Physical Mac and iPad interaction, live provider integration, Developer ID signing, notarization and final human acceptance remain open. The prepared iPad copy retains the earlier timed date and accepted VoiceOver result. [iPad Check](../2026-12-02-raycast-e52-ipad-readiness/report.md)
