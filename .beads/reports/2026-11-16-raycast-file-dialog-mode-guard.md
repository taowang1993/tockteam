# Native File Dialog Mode Guard

The approved automatic timeout run stopped in its verifier before opening the file dialog. The verifier expected the wrong first-use flag. The app launched with the canonical flag and reached the fixed Check File Picker form. This is a verifier defect; the native timeout was not exercised.

Original run71295 is TERMINAL1/13c037 and its case1CtEUz/profilelyiXHs is consumed. Cleanup passed: 53 observed actor identities, no remaining owned actors or unmatched groups/markers, no SecurityAgent, no protected changes, original app/package bytes unchanged, and the temporary app removed. Original file-picker inputs were compared again without writes; sample ctime deltas: 0. Raw result SHA-256 f2d98151d4b52af25d997dd6f706126459ee0931fce788f36db2004759c47c79; path /Users/taowang/projects/tockteam/.cache/raycast-installed-proof.noindex-1CtEUz/transition.noindex/result.json. No native acceptance or prior successful manual receipt was changed. Never replay this case or re-query its retired process identities.

## Confirmed Finding

1. **P2 — Verifier and test fixture shared a misspelled launch flag.** The serialized observer required --tockteam-launcher-installed-first-use while the real launcher uses --tockteam-launcher-installed-first-use-smoke. The fixture repeated the typo, so the source tests missed it. Commit 4a64e7adc98982c1f2400b46704c8eda58969cb8 changes the exact guard value, imports the canonical flags in the fixture and uses the recorded real launch layout. A missing first-use flag still fails. Fixed at source and regression-test level; a fresh native retry remains unverified.

The updated fixture reproduced the exact runtime error (RED5042b2/exit1). After the one-line guard correction, 19 focused checks passed (303482/exit0); TypeScript no-emit and whitespace checks passed. Root and independent review applied all three review references and found0unresolved findings. No production compatibility, fixture command, native library, timeout or authority setting changed. The existing compiled observer remains byte-identical and does not need recompilation.

The JSON records the original failure, full cleanup facts, actual launched arguments, source comparison and verification commands. Full scope remains37groups/131clauses/3exclusions/6controls; native timeout, close/replacement and other outstanding acceptance gates remain open. The next step is a fresh file-only prepared case and the required immediate foreground approval.
