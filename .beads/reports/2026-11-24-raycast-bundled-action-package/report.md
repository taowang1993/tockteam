# Signed Mac Package for Bundled Action Ordering

The private macOS arm64 build of TockLauncher 0.1.14 contains the action-ordering fix from `0a3fbf12`. The packaged Kaomoji Search, Google Translate and Can I Use workers each matched their separately compiled output, including their build manifests. [Package verification](evidence/package-binding.json)

Two builds produced 208 byte-identical outputs. All 150 packaged build files matched the accepted build. Compared with `a8a7f128`, seven packaged files changed. Six belong to the three workers and one is the license inventory, where the build directory paths changed. All 47 license bodies and the launcher source map kept their previous bytes. [Build comparison](evidence/normal-builds.json)

The first verifier reported an error after signing when it imported the function that records the app bundle contents. A separate read of the same app verified its deep signature, all 66 required assets and the packed build files, then recorded the bundle digest. Both groups of observed processes exited. [First verifier](evidence/first-verifier.log) · [Verified package](evidence/macos-package.json)

This check covers the ad-hoc signed app on disk. The 17 consecutive Copy actions were verified separately using a test clipboard. [Source regression](../2026-11-24-raycast-bundled-action-order/report.md)
