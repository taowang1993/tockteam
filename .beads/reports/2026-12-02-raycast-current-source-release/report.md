# Current TockLauncher Release Evidence

The macOS arm64 candidate 29422c83 has 7,687 passing source cases, 11 skips and three held test files. The private default run recorded 7,647 passes and two checkout-dependent failures. Both rechecks passed after verifying 120 inputs. All 38 approved opt-in cases passed, including the five-minute idle check. [Source Results](proof.json) · [Additional Checks](opt-in-proof.json)

The disposable source copy matched all 20,227 tracked files before and after the tests. Its signer was initially unpatched. Both corrected files match the earlier frozen-install verification, and the symlink regression passed. The submenu focus and keyed Form remount regressions also passed. [Source Readback](evidence/staged-source-readback.json)

Both builds matched across 208 outputs. The 3,896 archive members, strict ad hoc signature, 51 notice and provenance paths, 50 signature resource hashes and 277 Lucide modules passed verification. The notice inventory matches the build after substituting its temporary source root. [Signed Package and Submenu Check](../2026-12-02-raycast-action-submenu-focus/report.md) · [Signed Notices](evidence/signed-notices-audit.json)

All 15 controlled command scenarios passed across four inactive disposable installations. Five app sessions quit normally and all 815 observed processes retired. The app and four profiles were removed. Default link handlers matched throughout. The guarded VS Code fixture displayed an application lookup refusal. [Per-Command Results](command-outcomes.json)

The current signed SDK and private test project reproduced the guard’s refusal with zero native reads. The ordinary fixture route read one test app and returned the expected project path to the test callback. Lookup after owner close was refused. [Recent Projects Qualification](../2026-12-02-raycast-29422-vscode-private-projects/report.md)

All 629 Tinycast references map to 510 anchors across 217 files. Every cited line stayed at the same coordinate and retained its verified text, including the five previously reviewed replacements. All 250 cited cases passed. [Current Coordinates](evidence/current-citation-readback.json) · [Cited Cases](evidence/current-cited-tests.json)

Developer ID signing, notarization, live Mac and provider integration, and hands-on release acceptance remain open.
