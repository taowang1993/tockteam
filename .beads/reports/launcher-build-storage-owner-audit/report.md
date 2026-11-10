# Build Storage Verification Process Audit

The November 10 inventory parsed **1,687** source, script and test files at **3f26595d**. It found **100** literal group stops across **77** files, including **88** in tests. Ninety-six sites had same-file owned spawn or explicit registration evidence. Four test callbacks receive the exact registered child from the clipboard preparer. The separate platform-dependent **Can I Use** call gets its child from the same owned spawn helper. These counts describe source wiring. The inventory does not parse programs embedded in string templates or establish runtime cleanup. [Caller Inventory](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-build-storage-owner-audit.noindex-60R6K6/current-callers.json) · [Clipboard Preparer](/Users/taowang/projects/tockteam/src/user-raycast-clipboard-preparer.ts:64) · [Can I Use Spawn](/Users/taowang/projects/tockteam/tests/trusted-raycast-can-i-use-source.test.ts:82)

The inventory also flagged **191** direct retired-identifier assertions in **92** test files. Those are candidates for tracing or separate disposition under **.10.5.12.2.1**. No selectors were run from the inventory. The standard installed Electron first-use flow still needs a guarded launch with pre-entry placement. The earlier signed Build Storage run covers a separate installed storage scene. [Installed Storage Report](/Users/taowang/projects/tockteam/.beads/reports/launcher-current-build-storage-installed/report.md)

## Standard Installed First-Use Review

The review confirmed **two** findings. The review applied the simplification, security and performance references.

1. **P2**. After the startup focus checkpoint, the second renderer connection skipped the check that the loopback listener still belonged to the retained app. The verifier now reuses the existing ownership check immediately before the Playwright connection. The first-use harness regression failed on the prior source and passed with the new call. The existing behavioral regression exercises the underlying listener check against a foreign listener and a wildcard binding. The change adds one bounded ownership check per launch. [Verifier](/Users/taowang/projects/tockteam/scripts/launcher-installed-smoke.mjs:391) · [Failing Check](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-build-storage-owner-audit.noindex-60R6K6/standard-cdp-red.tap) · [Passing Check](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-build-storage-owner-audit.noindex-60R6K6/standard-cdp-green.tap)

2. **P2**. The SDK storage interruption fixture used a numeric group for its deliberate hard stop, then signaled and probed that group again after exit. Both cases now hard-stop the retained child at the original publication checkpoint, verify its exit signal and require retirement before removing the fixture root. The source check rejected all three direct process calls before the change. Both live cases preserved the legacy data and removed their private roots. All **44** focused checks and TypeScript passed. [Storage Fixture](/Users/taowang/projects/tockteam/tests/user-raycast-storage.test.ts:332) · [Failing Source Check](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-build-storage-owner-audit.noindex-60R6K6/interrupted-storage-red.tap) · [Passing Checks](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-build-storage-owner-audit.noindex-60R6K6/interrupted-storage-green.tap)

All **104** first-use and process-owner tests and TypeScript passed. The focused run used a private temporary directory and removed it after the test processes exited. [Focused Results](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-build-storage-owner-audit.noindex-60R6K6/standard-cdp-focused.tap) · [TypeScript Log](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-build-storage-owner-audit.noindex-60R6K6/standard-cdp-typecheck.log)

```sh
cd /Users/taowang/projects/tockteam
.stage/node-runtime/bin/node --test --test-concurrency=4 --test-timeout=45000 --test-reporter=tap \
  tests/launcher-guarded-process-cleanup.test.ts tests/launcher-installed-first-use.test.ts \
  tests/launcher-integration.test.ts tests/launcher-packaged.test.ts \
  tests/launcher-hidden-main-presentation.test.ts tests/trusted-raycast-focus-proof-client.test.ts \
  tests/user-raycast-process-ownership.test.ts tests/user-raycast-process-descendants.test.ts
.stage/node-runtime/bin/node node_modules/typescript/bin/tsc --noEmit --pretty false
```
