# Signed TockLauncher Installed Command Preflight

The signed `78aa9a81` build passed the preflight for all 15 commands across four installed test scenes. The package signature, archive, bundle, packaged Main, and three bundled workers matched. The preflight also verified 142 files across nine reviewed extension builds, the command modes for 12 reviewed commands, and the saved test inputs. [Package and fixture results](evidence/package-and-fixtures.json)

The three focused tests reproduced the package rejection before the harness update. All 133 harness tests and TypeScript passed after it. The first file check had an incorrect Playwright import and the first TypeScript check missed a tracked source file in the private copy. Both corrected checks passed, and the failed checks’ temporary directories were removed. [Before the fix](evidence/prior-rejection.tap.gz) · [Harness results](evidence/harness.tap) · [Verification and cleanup](evidence/verification.json)

Of 4,280 archive entries, 4,277 matched the signed `0a3fbf12` build. The three changes were the launcher renderer bundle, its source map, and the notice inventory. Of 293,015 physical app entries, 293,010 matched. The main executable bytes before the code signature also matched. [Signed file comparison](evidence/signed-delta.json)

The most recent completed installed matrix is `c0dd8e5f`, which passed 15 commands across four installations with five normal quits and 318 process exits (`62d9557e`). The current preflight did not launch or install the app or run any extensions. Installed execution on signed `78aa9a81` remains open.
