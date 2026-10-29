# Authenticated Inactive Palette Checks

Authenticated packaged first-use checks can now navigate their own inactive palette while native effects remain denied. Ordinary runtime authority is unchanged. [The source proof](2026-10-29-raycast-inactive-palette-guard.json) records checkpoint `bfb38f99`, exact commands, RED/GREEN logs, and independent review.

Total confirmed findings: **1**, fixed at source/unit scope.

1. **P2 — The package-check mode rejected its own inactive command navigation.** The earlier cancellation fix correctly began passing currentness and abort ownership into Main’s shared foreground provider. That exposed its native-effect deny guard as also denying the already-authorized inactive palette show. A public check extracting the current Main provider failed before the correction. `src/main.ts` now permits this operation only for authenticated `installedFirstUse` plus inactive mode, retaining currentness, abort, busy-selection, and window checks. Unauthenticated or active native-denied modes still refuse. Preferences and cross-extension consent remain denied in this mode; no native-effect flag or protocol/shortcut guard changed.

All **130 affected checks pass**, and direct TypeScript no-emit exits zero. Independent static review found zero introduced findings. It also checked that the existing `beforeShow` callback clears origin/application/selection captures and returns under the deny flag, and that the controller calls `showInactive()` without app focus, `show()`, or `focus()`. The mocked checks do not replace live packaged focus evidence, which remains to run.

The preceding `e949d110` build and quick stage passed: 2,481 stable inputs, 205 outputs with 13 expected changes, all 292,383 stage entries unchanged, and the pinned Node unchanged. All 23 observed build/snapshot actors stopped. Those artifacts predate this Main correction and remain revision-bound; a new build is required before claiming current package evidence. No package app, native interaction fixture, CUA input, account operation, or system installation ran in this slice. Fresh native interaction approval remains pending; the full goal is incomplete.
