# External Selection and Paste — Native Checks

The real Raycast SDK selected-text action and native external Paste both passed against separate temporary test applications. The selected-text fix retains the original focused field in an isolated helper before the launcher opens, then reads its current selected text only when the SDK requests it. There is no text cache, target fallback, or clipboard fallback.

## Selected Text

Source ea86c978 passed the exact Unicode selection comparison, SDK outcome and “External Selected Text Matched” status after the launcher took focus. Its command session retired. This is the successful first step of P8 (run 32176, exit 1; receipt 8a9aae), whose **overall result remains failed**: the receiver could not regain focus while being armed for Paste. Paste and clipboard mutation were not attempted in P8; normalAppExitVerified:false remains false. All 20 observed actors and original groups retired, and the temporary receiver was removed.

The earlier P7 failure (run 23840, exit 1; receipt 8c4a9c) is also retained: the fresh focused-element lookup returned Accessibility error -25212 after launcher focus, while the same fixed selection read succeeded before focus moved. All 24 actors and original groups retired. These failures were not rerun for cosmetic evidence.

## External Paste

The remaining fixed Paste case passed separately at source 268b9520 (P9 run 15118, exit 0; receipt 369b23). One public SDK Action.Paste session sent the fixed approved Unicode message through the production captured-process/PSN bridge. The receiver's actual document matched exactly, the SDK callback/outcome succeeded, and the launcher was hidden at native completion. There were zero selected-text actions or helper text reads in this continuation. Host and receiver exited normally; all 20 observed actors and original groups retired, the receiver app was removed, and protected files were unchanged. No SecurityAgent appeared.

The clipboard was replaced as approved. Its prior contents were neither saved nor restored; there was no independent post-run clipboard read.

## Validation and Evidence

The selected-field change passed 59 focused checks, then 18 final cancellation checks whose private stand-in confirmed receiving requests before abort. The Paste continuation passed 32 focused checks. TypeScript checks passed, and Root plus independent reviews using all three review references found 0 remaining material findings. The private first-party universal helper compile passed for arm64 and x86_64; the compile phase did not execute that helper or open an app. The later runtime attempts did execute the reviewed helper. No root build ran.

Seven raw receipts are archived byte-for-byte as gzip files under [receipts](2026-11-19-raycast-external-selection-paste/receipts/archive-manifest.json). The archive manifest distinguishes compressed hashes from original uncompressed hashes; every archive passed byte-exact decompression. The [proof](2026-11-19-raycast-external-selection-paste/proof.json) also pins the original approval, launch, terminal, compile and source-checkpoint records.

The existing [selection screenshot](2026-11-19-raycast-external-selection-paste/artifacts/owned-external-selection-dark.png) and [Paste screenshot](2026-11-19-raycast-external-selection-paste/artifacts/owned-external-paste-dark.png) show their matched rows. Both are 3024×1898 viewport captures for emulated 1512×949 CSS pixels at 2×, dark with no skin. Their headings and the receiver document are outside these screenshots. Native document readback is in the receipts. P8's capture recorder did not write a final proof.json because of its later failure; the original manager/terminal receipts establish its successful selection step.

## Scope

This is finite native evidence from exact selected Main factories, real SDK/Manager sessions, the production native helper/bridge, and separate signed temporary receivers. It does not establish the complete Main distribution, installed-product, arbitrary application, Finder, physical-keyboard, VoiceOver, human, other-OS, or full-goal acceptance. The old failed aggregates remain failed. The ledger adds only partial links for clauses 41/78/79/80/81; every previous status, total, anchor and scope is preserved. Full scope remains 37 groups, 131 clauses, exactly 3 exclusions and 6 adjacent controls; 11 broad families remain unfinished.
