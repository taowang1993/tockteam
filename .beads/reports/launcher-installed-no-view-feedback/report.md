# Command Completion Feedback in Extension Settings

One disposable **Applications** copy of signed **0ca45865** ran the same first-party foreground command twice through Search. The first run left **Command Complete** visible in Search. Opening **Local Extensions** cleared it and focused **Back to Search**. On the second run, Settings opened while the command child was still running. Completion removed the feedback without moving Settings focus. Both returns to Search preserved the search text and restored focus. [Installed Verification](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-no-view-feedback-retry.noindex-DnojDH/accepted-no-view-feedback/verification.json) · [Search Capture](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-no-view-feedback-retry.noindex-DnojDH/accepted-no-view-feedback/packaged-no-view-feedback-search.png) · [Settings After Late Completion](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-no-view-feedback-retry.noindex-DnojDH/accepted-no-view-feedback/packaged-no-view-feedback-late-settings.png)

## One Confirmed Finding

1. **P2**. In signed **1d592062**, **Command Complete** from a completed foreground command occupied about half the window above Extension Settings. It remained visible for more than two minutes. The Launcher now dismisses the settled feedback when opening Settings, or on exact command settlement if Settings opened during the run. The mounted checks also verified that a live Toast accepted its exact action after navigation, waited for its callback, and cleared only on matching retirement. The installed fixture exercised the passive completion surface. [Original Capture](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-scheduled-refresh-controls.noindex-4jBLhC/accepted-no-view-scheduler/packaged-no-view-scheduler-cancelled.png) · [Renderer](/Users/taowang/projects/tockteam/src/user-raycast-renderer.ts) · [Mounted Regression Tests](/Users/taowang/projects/tockteam/tests/launcher-installed-command-renderer.test.ts)

The four mounted regressions failed against the previous signed Launcher renderer. All **168** focused checks and TypeScript passed for **0ca45865**. The first installed replay passed completion before navigation. Its second attempt clicked Local Extensions before the Launcher acknowledged startup and timed out waiting for Settings. Proof-only **866d709f** waits for the actual startup acknowledgment and checks that the second child remains alive as Settings opens. The corrected run reused the same signed product. One prelaunch attempt was refused by the free-memory floor and the run proceeded after three later readings passed. [Baseline Failures](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-no-view-feedback-settings.noindex-Ily8sX/signed-baseline-red.tap) · [Focused Results](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-no-view-feedback-settings.noindex-Ily8sX/focused.tap) · [Partial Replay](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-no-view-feedback-settings.noindex-Ily8sX/first-feedback-case/verification.json) · [Resource Readings](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-no-view-feedback-retry.noindex-DnojDH/postflight-resources.json)

The private package changed **two** Launcher archive entries and matched **3,894** unchanged files, including Main and the native addons. An APFS clone replaced a copy that exceeded its time limit. The package passed deep, strict ad-hoc signature verification. The accepted app and supervisor exited normally. Both command children and all **162** observed process identities retired, **16,421** protected files and **1,376** profile entries matched, and both temporary roots were removed. All three captures are **3024 × 1898** device pixels in Default Dark. [Signed Package](/Users/taowang/projects/tockteam/.cache/raycast-private-mac-package.noindex-r3Uu4f/result.json) · [Retirement](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-no-view-feedback-retry.noindex-DnojDH/accepted-no-view-feedback/retirement.json)

This closes **tockteam-qwzg.8.2.25**. Clause **70** records supporting installed evidence for owned completion. Clause **69** records the narrower mounted Toast result. The wider SDK, native and hands-on gates remain open. [Current Clause Ledger](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-no-view-feedback-retry.noindex-DnojDH/current-clause-reconciliation-with-installed-no-view-feedback.json)

## Focused Verification

```sh
cd /Users/taowang/projects/tockteam
env -i HOME=/Users/taowang PATH=/usr/bin:/bin LANG=C LC_ALL=C NODE_DISABLE_COMPILE_CACHE=1 JITI_FS_CACHE=false \
  TMPDIR=/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-no-view-feedback-settings.noindex-Ily8sX/tmp \
  /Users/taowang/projects/tockteam/.stage/node-runtime/bin/node --test --test-concurrency=4 --test-timeout=45000 --test-reporter=tap \
  tests/launcher-installed-command-renderer.test.ts tests/launcher-refresh-now-renderer.test.ts \
  tests/user-raycast-toast-retirement-renderer.test.ts tests/user-raycast-toast-expiry-renderer.test.ts \
  tests/user-raycast-toast-renderer.test.ts tests/user-raycast-command-metadata-renderer.test.ts \
  tests/user-raycast-refresh-settings-renderer.test.ts tests/launcher-ipc-owned-frame-lifecycle.test.ts \
  tests/raycast-packaged-desktop-proof.test.ts
env -i HOME=/Users/taowang PATH=/usr/bin:/bin LANG=C LC_ALL=C NODE_DISABLE_COMPILE_CACHE=1 JITI_FS_CACHE=false \
  TMPDIR=/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-no-view-feedback-settings.noindex-Ily8sX/tmp \
  /Users/taowang/projects/tockteam/.stage/node-runtime/bin/node node_modules/typescript/bin/tsc --noEmit --pretty false
```
