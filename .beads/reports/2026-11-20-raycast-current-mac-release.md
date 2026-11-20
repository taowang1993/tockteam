# Current Mac Release Verification

This report ties the accepted source gate, reproducible build, static package, verified copy, and two finite packaged-Main checks to product source HEAD 6f6d359f45be8876dc6f5ba6a8cb0dff32e1f8b5. It is a partial, qualified evidence set; it does not complete the broader release goal.

## Source and Build

The .7.3.6 source gate accepted 1,070 of 1,073 default root TypeScript files. It recorded 7,487 tests: 7,438 passed, 49 skipped, and 0 failed. The same three held tests remain held: tests/trusted-raycast-native-effects.test.ts, tests/user-raycast-menu-build.test.ts, and tests/tocktutor-graph-validation-contrast.test.ts. Its original outer exit code 1 is preserved; separate root-retirement evidence closes the original group and private fixture root.

The five .7.3.7 build phases each recorded outer and inner exit code 0 with original groups and temporaries retired. The build reproduced 208 output files across 226 dist entries. The complete staged runtime had 292,383 entries; the accepted diff has only these three files:

- .stage/dsh-runtime/node_modules/@tockteam/desktop/dist/client.js.map
- .stage/dsh-runtime/node_modules/@tockteam/skins/dist/client.js
- .stage/dsh-runtime/node_modules/@tockteam/trusted-raycast/dist/runtime.js

No staged entries were removed. Root and independent reviews found no remaining material issues. The original build receipt retains its earlier pending-review marker; that raw receipt is preserved.

## Static Package and Signature Verification

The static package under .cache/raycast-private-mac-package.noindex-q6ou9m is pinned to the same source and has bundle SHA-256 23d99ac98073e9792e2a37fdc94624bc33c63ca190787c8fd6b4c6d2a7a0af96 (233,158 files, 41,012 directories, 18,845 symlinks, 3,102,447,300 bytes). Packaging did not launch or install the source app. It is ad hoc and not notarized; the later UI checks launched disposable copies. Its original outer exit code 1 remains in the receipt; a separate identity-bound retirement receipt preserves that failure, confirms the original group retired, and records zero deleted files.

A separate copy has the same bundle hash. /usr/bin/codesign --verify --deep --strict returned 0 for that copy. The copy receipt marks copyOnly:true, buildPerformed:false, and newSigningPerformed:false; copy preparation did not launch or install an app.

## Command Preferences

The guarded packaged Main check exercised both openExtensionPreferences and openCommandPreferences, saved the two preference values, acknowledged a sibling refusal, preserved the peer, and observed three naturally retired command children. The single app copy was private and disposable; the check reports no system installation or global input. The worker passed, and its UI report records checks and cleanup as passed. The original outer exit code 1 remains explicit; the supplemental certificate retires the original group and removes two empty temporary directories, deleting no files.

## Initial Install, Reinstall, Rollback, and Reopen

The common packaged-Main run covered initial install, same-artifact reinstall, forced final-validation rollback recovery, and reopen with metadata preserved and no command auto-run. Both app sessions report clean quit; the accepted shutdown helper verified both, while populated normalExit fields are absent. The check observed 277 outer actors and 115 app actors, with all original groups retired.

Two ABI 6 native constructors were loaded and immediately closed unused; neither session created a visible menu or posted global input. Four Main IPC diagnostics remain in the captured reports, so this report does not claim clean or error-free Main logs. The original outer exit code 1 remains explicit; a supplemental certificate removes two empty temporary directories and deletes no files.

## Preserved Preflight Refusal

An earlier preferences preflight refused the q6 package receipt because signatureVerified was absent (undefined, while the guard expected true). It launched no app. Its failure and separate cleanup are retained as a failed attempt; the later successful preferences check uses the separately copied, signature-verified receipt and does not promote the refusal to a pass.

## Screenshots and Raw Receipts

The eight screenshots are byte-identical copies of Root-inspected captures. Each is 3024 × 1898 pixels, representing emulated 1512 × 949 CSS pixels at 2×, dark with no skin. They support the UI flow shown in the captures and do not establish physical display geometry.

- [Command Preferences Before Save](2026-11-20-raycast-current-mac-release/artifacts/packaged-command-preferences-before-save.png)
- [Command Preferences Saved](2026-11-20-raycast-current-mac-release/artifacts/packaged-command-preferences-saved.png)
- [Command-Level Preferences Before Save](2026-11-20-raycast-current-mac-release/artifacts/packaged-command-preferences-command-before-save.png)
- [Command-Level Preferences Saved](2026-11-20-raycast-current-mac-release/artifacts/packaged-command-preferences-command-saved.png)
- [Packaged Command Inputs](2026-11-20-raycast-current-mac-release/artifacts/packaged-command-inputs.png)
- [Packaged Actions Open](2026-11-20-raycast-current-mac-release/artifacts/packaged-actions-open.png)
- [Packaged Command Handoff](2026-11-20-raycast-current-mac-release/artifacts/packaged-command-handoff.png)
- [Packaged Command Reopened](2026-11-20-raycast-current-mac-release/artifacts/packaged-command-reopened.png)

The [archive manifest](2026-11-20-raycast-current-mac-release/receipts/archive-manifest.json) lists 48 compressed raw receipts. Every archive round-tripped byte-exactly. The [proof](2026-11-20-raycast-current-mac-release/proof.json) pins the source, build, package, copy, UI reports, cleanup certificates, screenshots, and owner/plan/harness provenance.

## Scope

The product source remains HEAD 6f6d359f45be8876dc6f5ba6a8cb0dff32e1f8b5; this evidence-only update records the product-source pin separately from its publication. The broader scope remains 37 groups, 131 clauses, exactly 3 exclusions, and 6 adjacent controls, with 11 broad families unfinished. This evidence supports only partial links for clauses 67, 88, 91, 92, 116, 128, 129, and 130; existing statuses, totals, anchors, and scope remain unchanged.

No whole-goal, system-install, notarization, physical geometry, VoiceOver, or human-acceptance claim is made. Publication sequencing is recorded separately from these measured results.
