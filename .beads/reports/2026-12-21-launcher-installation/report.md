# TockLauncher Installation Checks

December 21, 2026 · TockTeam Desktop 0.1.14 · Source `96b42ad5c2237ea561ef53be39f5053559d55535`

**12 of 27 checks passed locally.** All 12 macOS checks used the same installed app. The other 15 require native Windows and Linux runs. The [release catalog](../../../scripts/ueli/installed-evidence-catalog.json) still names `a6326d27`. Replace the three hosted reports together after GitHub Actions verifies the same source on every platform.

| Checks | Platform | Result for This Source |
| --- | --- | --- |
| I01–I12 | macOS arm64 | 12 local passes, hosted run pending |
| I13–I19 | Windows x64 | 7 pending, including portable installation and reinstall |
| I20–I27 | Linux x64 | 8 pending, including Debian rollback and AppImage |

## macOS Results

The [original report](../../../scripts/ueli/evidence/installed-macos-local-96b42ad5.json) has SHA-256 `b22cbac99ac1a9786c05c93ddfdf89ddd46b99e5333451eba138b39feaa79053`. The [verifier](verify.mjs) checks its exact bytes, the tested source and the 12 applicable records. It leaves the 15 pending rows empty in memory. It also checks that those rows prevent release approval.

- The package had the expected identity, resources, 66 assets, notices, bounded vendor scan and ad hoc signature.
- The workbench and launcher opened with the expected session isolation and 56 expected launcher API keys. Search returned the Base64 conversion action. The app reported 24 providers.
- The settings check changed search sensitivity from 0.5 to 0.6 and back. Reinstalling preserved a separate saved value of 0.6. A deliberately failed update restored the previous application archive with its hash unchanged.
- A second launch through macOS Launch Services toggled the launcher and left one persistent app process. The permission request from the renderer was denied as expected.
- The smoke test took 12 minutes 15 seconds. The wrapper verified that all 88 observed processes had exited and removed the app, backup, profile and build directory. This was an internal test with ad hoc signing. Distribution signing and notarization remain unverified.

## Verification

**242 automated tests passed, one skipped, zero failed.** The platform tests used an isolated copy of all 208 build outputs from the installation run. The final eight test files ran at `2aae4585`, which changed only tests and a historical fixture. The unsupported-host file picker case skips on macOS. Installation results are counted separately.

The full catalog check rejected seven altered reports even after recalculating their hashes. The changes covered failed rollback, a missed launcher toggle, two persistent processes, incomplete removal, missing permission proof, a missing asset and a changed launcher interface. The standalone report checker accepts a missed toggle. The catalog's `macOS:shortcut-second-instance` check catches it, so both checks are needed.

The import rehearsal reproduced all 27 records from [the December 13 run](https://github.com/taowang1993/tockteam/actions/runs/49123122216) byte for byte. It rejected a different source commit, the wrong prior Linux run and evidence from outside this branch's history. The hosted run should use `linux_prior_run_id=49123122216` and `bootstrap_linux_prior=false`. GitHub lists March 13, 2027 as the expiration date for the earlier Debian package.

## Commands

The local run used Node 24.20.0 and pnpm 11.21.0. These commands use repository-relative paths. The build and installed smoke ran in private directories with isolated data and a temporary installation root under a `.noindex` directory.

```sh
pnpm -C plugins/tocktutor install --frozen-lockfile
pnpm run build:tocktutor
pnpm run build
node scripts/ueli/check-package-feasibility.mjs
node scripts/launcher-installed-smoke.mjs --tockteam-launcher-installed-smoke
node scripts/check-installed-report.mjs "$TOCKTEAM_INSTALLED_SMOKE_REPORT"
```

The following checks read the saved evidence on macOS without launching the app.

```sh
node .beads/reports/2026-12-21-launcher-installation/verify.mjs
node scripts/check-installed-report.mjs scripts/ueli/evidence/installed-macos-local-96b42ad5.json
```

The two release checks still exit with status 1 because the hosted reports predate changes to the application.

```sh
node scripts/ueli/installed-evidence.mjs
node scripts/ueli/installed-evidence.mjs --release
```

The test commands below also require the build outputs.

```sh
node --test --test-reporter=tap --test-concurrency=1 \
  tests/launcher-installed.test.ts \
  tests/launcher-packaged.test.ts \
  tests/launcher-preload-bridge.test.ts \
  tests/release-workflow.test.ts \
  tests/installed-baseline-run.test.mjs \
  tests/ueli-package-feasibility.test.ts \
  tests/launcher-installed-first-use.test.ts \
  tests/install-mac.test.ts
node --test --test-reporter=tap --test-concurrency=1 \
  tests/launcher-packaged-brand.test.ts \
  tests/launcher-package-dependencies.test.ts \
  tests/launcher-provider-lifecycle.test.ts \
  tests/launcher-provider-settings-selection.test.ts \
  tests/launcher-security.test.ts \
  tests/launcher-file-search-assets.test.ts \
  tests/launcher-file-search.test.ts \
  tests/launcher-terminal-process.test.ts \
  tests/launcher-terminal-assets.test.ts \
  tests/launcher-terminal.test.ts \
  tests/install-lock.test.ts \
  tests/release-version.test.ts \
  tests/desktop-package-notices.test.ts \
  tests/permissions.test.ts \
  tests/owned-process-windows-proof.test.ts \
  tests/launcher-settings-contract.test.ts \
  tests/launcher-settings-operations.test.ts \
  tests/launcher-settings-write-queue.test.ts \
  tests/launcher-file-search-deadline.test.ts
node node_modules/typescript/bin/tsc --noEmit --pretty false
```
