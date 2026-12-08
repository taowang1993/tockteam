# TockLauncher Release Source Verification



The exact local release source f0703077 passed 7,706 test cases across 1,085 admitted files, including 38 approved opt-ins. Eleven cases skipped and three test files were held.

The isolated default run recorded 2 checkout-dependent failures. The named controls passed separately against 120 matching inputs in the unchanged checkout.

An earlier parallel attempt stalled in a submenu fixture and recorded three additional cleanup failures. A separate run passed all nine submenu cases. The first monitor reported a census timeout. A fresh process snapshot verified retirement of all its observed actors before the two temporary directories were removed.

The first checkout recheck stopped at a stale supervisor fingerprint. Both subsequent controls used a supervisor whose bytes match the release commit.

Two new builds each produced the same 208 files. Compared with the retained signed package, three outputs each changed one byte in the KaTeX version label. The notice inventory matched after accounting for the source path.

The local Linux install evidence still applies to this source. The local Debian baseline and release records agree on the package, settings and renderer contracts. Hosted rollback, the installed matrix, Apple signing and live acceptance remain open.
