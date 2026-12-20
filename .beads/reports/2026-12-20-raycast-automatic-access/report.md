# Automatic Access Check for Mac Selected Text and Paste

December 20, 2026 · `tockteam-qwzg.8.33` and `tockteam-qwzg.8.35` · `716b8a2a`

**The automatic check worked. The live read and paste remain unverified.** From 11:29:43 to 11:34:35 (UTC+08:00), the same installed app checked both operations 14 times. Both returned false each time. **Run Check** stayed closed. No test document opened, no selected text was read and the clipboard was unchanged.

## Why the Test Stopped

Every check coincided with a macOS Accessibility signature mismatch for TockTeam Desktop. Across 30 log entries, the saved requirement began with `8ad4301f` and the installed app’s signature hash began with `7d2fad02`. The saved value matches the [previous refusal](../2026-12-20-raycast-accessibility-recheck/report.md). The 14 helper processes made 28 recorded Accessibility requests. All were attributed to the test app and denied. The [run record](proof.json) includes the times, signature values and results.

The [Paste check](../../../src/user-raycast-paste-native.h) first requires Accessibility. With that check false, the result cannot establish whether event posting alone would have been allowed. The reason macOS retained the older requirement remains unknown. Zero new product defects were confirmed.

## How the Check Works

The [installed test](../../../scripts/raycast-owned-external-effects-proof.mjs) verifies the identity of the running app, calls its [selection helper](../../../src/user-raycast-applications.m) without a target and checks Paste access in the app’s main process. It offers **Run Check** only after both succeed. It checks both again after the operator chooses **Run Check**. A refusal, cancellation, timeout, unexpected reply or different process prevents the test from proceeding. The driver never changes permissions.

On the first startup, recording window placement under Documents triggered an unrelated macOS prompt. The app stopped before checking access. The revised driver keeps logs in its private temporary profile and archives the records after the app exits. The repeat reached the permission check without another Documents prompt. Keep the same installation in place from the operator’s Accessibility decision through the live check.

## Verification and Cleanup

Type checking and 204 focused tests across 28 files passed. The driver passed nine tests, seven pause checks, eight simulated permission scenarios and a regression check for log placement. The exact full test command is in [proof.json](proof.json). The focused check for the permission decision was

```sh
.stage/node-runtime/bin/node --test tests/raycast-owned-external-access.test.ts
```

Both local ad hoc builds matched across all 208 compiled files. Signature verification covered the app, both architectures of the selection helper and the Apple silicon slice of the Paste bridge. The Intel slice of the bridge lacked an independent signature. This Mac ran the Apple silicon build. Neither build was notarized or published.

The first app was removed after macOS released its file handles. Finder recreated its folder metadata during the second cleanup. After verifying ownership and checking for open files and running processes again, the cleanup removed that metadata and the two unused receivers. Both builds, all eight private directories and all test processes were gone at final verification.
