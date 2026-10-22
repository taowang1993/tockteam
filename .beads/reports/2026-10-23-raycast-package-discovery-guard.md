# Package Discovery Guard

At source commit f3009f80, temporary package-manager discovery disables pnpm automatic dependency installs in both child environments and the programmatic wrapper. The wrapper restores caller settings after success or failure. Explicit install commands remain available.

Confirmed findings: **1**, fixed at source.

1. **P2 — A folder lookup could initiate dependency installation.** Pinned electron-builder discovers the workspace through pnpm exec. A disposable first-party fixture reproduced an actual install: a folder lookup added pnpm metadata and a local dependency to an existing dependency directory. The guard forces both recognized pnpm environment spellings to false and restores prior values afterward. Affected path: scripts/launcher-packaged-smoke.mjs. Fix status: committed; final11 focused checks and root noEmit passed. Private package verification remains pending.

The tests use only owned first-party fixture data with offline operation and lifecycle scripts disabled. The fixture is removed only after owned-child cleanup succeeds; a cleanup failure retains it. No product app, native product module or extension was run. Initial setup/bootstrap/type-declaration errors are preserved separately and are not counted as behavioral RED.

Exact final verification commands:

```sh
.stage/node-runtime/bin/node /tmp/raycast-recovery-run-20261023-a.mjs guard-final-b /Users/taowang/projects/tockteam/.stage/node-runtime/bin/node --test --test-name-pattern 'Mac package discovery|packaging restores|package metadata|native product surfaces|package contract|programmatic electron-builder|packaged builder|packaged smoke is actual|packaged dependency|launched smoke environments|packaged smoke creates every disposable' tests/launcher-package-dependencies.test.ts tests/launcher-packaged.test.ts tests/launcher-installed.test.ts
.stage/node-runtime/bin/node /tmp/raycast-recovery-run-20261023-a.mjs guard-noemit-final /Users/taowang/projects/tockteam/.stage/node-runtime/bin/node /Users/taowang/projects/tockteam/node_modules/typescript/bin/tsc --noEmit
```

These are focused Node tests, including inert environment cases selected from the installed-smoke test file. They are not an installed-app smoke. The complete compatibility goal remains unfinished.
