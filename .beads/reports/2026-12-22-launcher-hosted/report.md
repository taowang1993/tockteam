# TockLauncher Installation Results

**All 27 required installation checks passed.** [CI](https://github.com/taowang1993/tockteam/actions/runs/50826136758) and [the installation run](https://github.com/taowang1993/tockteam/actions/runs/50833008344) passed on the first attempt at `647dd3af88a5b05fb228f92de2c290d888465e03`. The [catalog](../../../scripts/ueli/installed-evidence-catalog.json) at `febcef1b` references the original reports for TockTeam Desktop 0.1.14. The checks establish installation behavior. Distribution signing, notarization and publication remain unverified.

| Job | Checks | Installed Evidence |
| --- | ---: | --- |
| [macOS arm64](https://github.com/taowang1993/tockteam/actions/runs/50833008344/job/156884886293) | 12 | [Report](../../../scripts/ueli/evidence/installed-macos.json) |
| [Windows x64](https://github.com/taowang1993/tockteam/actions/runs/50833008344/job/156884887171) | 7 | [Report](../../../scripts/ueli/evidence/installed-windows.json) |
| [Linux x64](https://github.com/taowang1993/tockteam/actions/runs/50833008344/job/156884886867) | 8 | [Report](../../../scripts/ueli/evidence/installed-linux.json) |

## What the Tests Verified

- **macOS** used an ad-hoc signature. The second launch through Launch Services delivered the toggle and left one persistent app process. Reinstall restored the saved setting.
- **Windows** installed the portable archive, restored runtime links and recovered from a controlled validation failure. Windows Control Panel was unavailable on the runner. The test checked the administrator confirmation requirement without requesting elevation.
- **Linux** ran the AppImage and Debian installations. The Debian test forced a validation failure and reinstalled the package preserved by [run 49123122216](https://github.com/taowang1993/tockteam/actions/runs/49123122216). The recovered archive hash and architecture matched the earlier package. The runtime became ready with the saved value of 0.6. The test then purged the Debian installation. This recovery used a reinstall and was non-atomic.

All four package formats verified their notices and 66 launcher assets. Every report confirms removal of the temporary installation and shutdown of the process trees. macOS also removed its working directory. Windows and Linux kept working directories for upload. Both uploads passed. Their reports do not verify later removal of those directories by GitHub.

## Record Integrity

I verified the source revision, job results, SHA-256 digest of each downloaded ZIP and the unmodified report bytes. The [run records](runs.json) include GitHub artifact IDs, report hashes, cleanup results and test paths. The [earlier Mac check](../2026-12-21-launcher-installation/report.md) belongs to `96b42ad5` and remains separate.

In an isolated copy I changed ten report fields or structures one at a time and recomputed the corresponding hashes. The catalog rejected all ten, including a missed Mac toggle, a missing Windows archive hash and Linux recovery with a different application payload. I restored the original bytes after each case and checked all 27 records again.

## Local Verification

The first five test files passed 68 checks and skipped the optional Kaomoji runtime case. After the import, 30 files passed 265 checks with zero failures. The one skip on macOS tested an unsupported host. That case passed in both the [Linux](https://github.com/taowang1993/tockteam/actions/runs/50826136758/job/156861094475) and [Windows](https://github.com/taowang1993/tockteam/actions/runs/50826136758/job/156861094504) jobs. The local suites overlap. The [CI report](../2026-12-21-launcher-ci/report.md) lists the original failures, their fixes and the build comparison.

Run the evidence checks from the repository root with the tested commit available in local history. They read the saved reports without installing an app.

```sh
node scripts/ueli/installed-evidence.mjs
node scripts/ueli/installed-evidence.mjs --release
```

I used Node 24.20.0 with isolated build outputs and temporary directories for the focused tests.

```sh
node scripts/prepare-core-tests.mjs
node scripts/build.mjs
node scripts/ueli/check-package-feasibility.mjs
node node_modules/typescript/bin/tsc --noEmit --pretty false
node --test --test-concurrency=3 --test-reporter=tap tests/launcher-installed.test.ts tests/release-workflow.test.ts tests/trusted-raycast-kaomoji-runtime.test.ts tests/user-raycast-window-child.test.ts tests/user-raycast-selection-helper.test.ts
node --test --test-reporter=tap --test-concurrency=1 tests/launcher-installed.test.ts \
  tests/launcher-packaged.test.ts \
  tests/launcher-preload-bridge.test.ts \
  tests/release-workflow.test.ts \
  tests/installed-baseline-run.test.mjs \
  tests/ueli-package-feasibility.test.ts \
  tests/launcher-installed-first-use.test.ts \
  tests/install-mac.test.ts \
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
  tests/launcher-file-search-deadline.test.ts \
  tests/raycast-reviewed-installed-guards.test.ts \
  tests/trusted-raycast-installed-readiness.test.ts \
  tests/user-raycast-installed-inventory.test.ts
```

The installation records do not verify the separate extension command matrix, live provider sign-in or human interaction checks. No release was created.
