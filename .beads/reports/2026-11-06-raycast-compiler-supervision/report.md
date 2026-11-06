# Compiler Supervision and Fresh CPU Build

The CPU build at `0d7fa867` passed with both product fixes included. Its retained tool returned exit 0, all cleanup checks passed, and the final output tree matches the producer’s metadata. The historical session 47491 is retired and must never be queried or replayed.

The supervision change keeps the existing custody and signal rules. An uncertain descendant remains ineligible for signals while a valid retained root runs. After that root closes, cleanup can wait passively for up to 65 seconds; acceptance and temporary removal still require no remaining, unresolved, or unknown-group actors. A changed live-root identity or SecurityAgent observation fails the run. The supervisor now retains its first uncertain or failing process sample.

The earlier CPU02 failure remains failed, with its original cleanup flag false. Its initial failing sample was not saved, so its final orphan rows do not establish the first trigger. All 70 partial output files and the separate host declaration were preserved in a private archive before the fresh build. The archive’s 71 files and 11 directories were verified again afterward. Its 24 MB payload remains private; this report includes its inventory and integrity records.

The checks include 14 TAP tests and four separate source-bound archive cases. Real first-party fixtures cover a transient parent and an orphan that drains after its root closes. The original failing results and unchanged-test passing results are retained. Final review also corrected immediate SecurityAgent propagation during passive drain and the missing post-build archive check.

The build preserved 3,117 inherited source files (236,391,744 bytes) and all 292,383 stage entries before and after compilation. The host declaration is checked separately. The final output has 207 files and 18 directories, totaling 66,657,989 bytes. Five bodies differ from the older CPU baseline: Main and Launcher JS/maps and the native menu addon. The addon matches the previously accepted native-app hash `154cf98d…047610`. The two maps contain the exact current Main and icon-grid source.

A separate fresh app input has now been assembled and verified: 216 files, 22 directories, one pinned dependency alias, and 66,973,027 bytes. Its four JS/map differences from the accepted native-app template contain the two fixes. Packaging and runtime verification of that fresh input remain pending; the older signed app is unchanged.

The raw assembly manifest records the earlier private evidence copy and its file identities. Its index and copied evidence remain unchanged. This report supersedes the wording of the private draft report. The final publication checksum file covers the published files.

This finite result does not close the two product bugs, the native image matrix, installed/provider/human acceptance, the 735.324 ms pause, or the full 37-group/131-clause objective with its three exclusions and approved extras.
