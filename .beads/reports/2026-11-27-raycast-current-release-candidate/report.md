# TockLauncher macOS Release Candidate

Candidate 6c2a1de1 includes the Raycast Open refusal fix and the macOS process cleanup fix. Two normal builds matched on all 208 outputs. The offline quick stage updated two files in the 292,383-entry runtime. Both staged files and all 150 packaged build members were read back from the ad-hoc-signed app. Its signature, 66 launcher assets, and retained notices passed verification.

The source archive passed 7,618 cases, reported two path-dependent failures, and skipped 49. Both failures passed using the matching test and gallery inputs in the repository checkout. All 36 admitted opt-in cases passed. The combined result is 7,656 passes and 13 skips, with three test files held outside this run.

The packaged worker passed the reviewed VS Code command with a private project history and controlled Open replies. The test captured one success and one refusal and retired the worker. The first fixture attempt sent the action before metadata was ready. The passing run waited for the completed application lookup. [Packaged VS Code Evidence](evidence/signed-open.json)

The current package is ready for disposable installed checks. Live editor launch, native command links and system effects, physical keyboard and VoiceOver, and provider acceptance remain open. The first failed build’s process-group retirement was unverified and its archive was retained. Subsequent monitored build, package and source runs verified retirement. [Evidence Index](proof.json)
