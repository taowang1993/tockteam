# TockLauncher CI Verification

**[All six CI jobs passed on December 21](https://github.com/taowang1993/tockteam/actions/runs/50826136758)** at `647dd3af88a5b05fb228f92de2c290d888465e03` on `codex/tocklauncher-installed-96b42ad5`. This was the first attempt at this commit. GitHub ran both previously failing tests and the selection cancellation test successfully on Linux and both Mac architectures.

The [December 20 run](https://github.com/taowang1993/tockteam/actions/runs/50643842308) tested `8b79b645`. Four of six jobs passed. The [Linux x64 job](https://github.com/taowang1993/tockteam/actions/runs/50643842308/job/156269875811) reported one failure. The [macOS arm64 job](https://github.com/taowang1993/tockteam/actions/runs/50643842308/job/156269875855) reported two. Windows x64, macOS x64, Nix and the runtime check passed.

## Findings

**Three confirmed findings.** The first two caused all three failures on GitHub. The third surfaced in a local run with the same parallelism. The changes in `62a98279` and `647dd3af` affect tests only. Application code, workflow settings and production deadlines are unchanged.

1. **Medium · Kaomoji preferences.** On Linux and Apple silicon, [the preferences test](../../../tests/trusted-raycast-kaomoji-runtime.test.ts#L390) could send Save Preferences while Open Extension Preferences was still active. The form was visible, but the [manager](../../../src/trusted-raycast-manager.ts#L275) was waiting for the first result and rejected the second request with `Translate action is busy`. Fixed and verified locally. The test now matches the completion by event ID and checks success for both actions. It still checks the saved values.
2. **Medium · Window close.** On Apple silicon, [the suspended caller test](../../../tests/user-raycast-window-child.test.ts#L117) could inspect the result immediately after the view changed. The child had already written its marker but the host could still be waiting for the separate completion message. Fixed and verified locally. The test waits for the original action's result, checks success and retains the checks on the updated view, marker and running child.
3. **Medium · Selection cancellation.** Under load, [the cancellation test](../../../tests/user-raycast-selection-helper.test.ts#L36) could stop waiting after three seconds while the child was still starting. It now requires the expected request to be recorded before it settles. Waiting ends if the request settles or the test stops. The real helper retains its five-second deadline. Fixed and verified locally.

## Reproduction

In disposable copies, delaying only the two child completion messages by 120 ms reproduced both original failures twice. The repaired tests passed two repetitions at 120 ms and another at 415 ms. Setting the completion result to failure caused both tests to reject it. Both tests passed six more times without these temporary changes.

The cancellation failure occurred with the original helper under load and twice with a 3.2-second startup delay. With the fix, both slower starts passed. Suppressing the request record or making the child exit early still failed the test. The original 1.2-second simulated startup delay is unchanged.

## Local Verification

On December 21, 2026, the Apple silicon CI command passed at `647dd3af88a5b05fb228f92de2c290d888465e03`. The 208 application build outputs matched the initial test branch byte for byte. These runs overlap and their counts should be read separately.

| Run | Pass | Skip | Fail |
| --- | ---: | ---: | ---: |
| Mac CI, 6 files run sequentially and 1,082 files run three at a time | 7,890 | 49 | 0 |
| Three changed files with Linux coverage options on macOS | 17 | 1 | 0 |
| Changed files and installation tests on local review commit `508b30dc` | 68 | 1 | 0 |
| Earlier grouped run at `62a98279`, all 1,109 root test files | 8,116 | 51 | 0 |

The grouped run also covered the staged runtime, native menus and graph contrast in eight appearances. Of the 51 skipped cases, 38 passed in separate runs with their fixtures enabled. The remaining 13 involve other platforms, a connected display, live network or audio services, or credentialed model calls.

The initial parallel run also hit a local setup problem. macOS rejected a 105-byte socket path created under the additional test folder. A shorter private directory resolved it without changing the file-picker test. The final run passed that case. All disposable test folders, build outputs and supervised processes were checked after teardown.

## Hosted Verification

The numbers below come from the final test summary in each core job. The jobs use overlapping suites and different platform selections. Earlier setup and portability tests are separate.

| Job | Passed | Skipped | Failed |
| --- | ---: | ---: | ---: |
| [Linux x64](https://github.com/taowang1993/tockteam/actions/runs/50826136758/job/156861094475) | 7,521 | 139 | 0 |
| [macOS arm64](https://github.com/taowang1993/tockteam/actions/runs/50826136758/job/156861094577) | 7,758 | 50 | 0 |
| [macOS x64](https://github.com/taowang1993/tockteam/actions/runs/50826136758/job/156861094260) | 7,741 | 50 | 0 |
| [Windows x64](https://github.com/taowang1993/tockteam/actions/runs/50826136758/job/156861094504) | 3,424 | 104 | 0 |

[Runtime smoke](https://github.com/taowang1993/tockteam/actions/runs/50826136758/job/156861093900) and [Nix package smoke](https://github.com/taowang1993/tockteam/actions/runs/50826136758/job/156861094787) also passed. The [tested workflow](https://github.com/taowang1993/tockteam/blob/647dd3af88a5b05fb228f92de2c290d888465e03/.github/workflows/ci.yml) specifies the commands for each job.

## Mac Build Comparison

Two clean Apple silicon builds at `647dd3af` and both quick refreshes matched across 260,296 entries. The comparison included each path, type, permission mode, link target and file digest in `dist`, `.stage/dsh-runtime` and `.stage/node-runtime`. All three inventories matched the [previous Mac comparison](../2026-12-21-raycast-mac-verification/report.md) with the same dependency layout.

Each run used copied project dependencies, Node 24.20.0 and pnpm 11.20.0. Preparation fetched public registry metadata for locked dependencies. Staging blocked outbound connections. After moving each runtime to another folder, all 251 command wrappers and 1,506 relative references resolved within it. DSH reported 0.1.2-rc.1 and js-yaml reported 4.3.2. The two temporary builds and their temporary registry data were removed. The comparison excludes distribution signing, notarization and installer bytes.

```sh
node scripts/build.mjs
node scripts/build-dsh.mjs
node scripts/stage-dsh.mjs
node scripts/stage-dsh.mjs --quick
```

## Installation Status

The [earlier local installation report](../2026-12-21-launcher-installation/report.md) still verifies 12 Mac checks for `96b42ad5`. The new revision differs from it in three test files. Both catalog checks rejected the same stale hosted source, `a6326d27`. No old results were relabeled.

After CI passed, [the installation workflow](https://github.com/taowang1993/tockteam/actions/runs/50833008344) started on the same commit with Linux baseline [49123122216](https://github.com/taowang1993/tockteam/actions/runs/49123122216) and `bootstrap_linux_prior=false`. The 27 installation records require the three platform reports from that workflow.

## Commands

Use Node 24.20.0 with the repository dependencies, recursive submodules and prepared TUI packages. The first command copies Node into a fresh runner folder. The Mac CI run used an empty compile cache and a short, private temporary directory.

```sh
node scripts/prepare-core-tests.mjs
node scripts/build.mjs
node node_modules/typescript/bin/tsc --noEmit --pretty false
node scripts/ci-root-tests.mjs
```

The focused check below was repeated six times against the test branch. The second command checks all three fixes together with the installation contract and release workflow on the local review branch.

```sh
node --test --test-reporter=tap --test-concurrency=2 \
  '--test-name-pattern=bundled Kaomoji preferences open and save|a suspended caller resumes' \
  tests/trusted-raycast-kaomoji-runtime.test.ts tests/user-raycast-window-child.test.ts
node --test --test-concurrency=3 --test-reporter=tap \
  tests/launcher-installed.test.ts tests/release-workflow.test.ts \
  tests/trusted-raycast-kaomoji-runtime.test.ts tests/user-raycast-selection-helper.test.ts \
  tests/user-raycast-window-child.test.ts
```

The coverage check on the Mac used the same reporter settings and file filters as the Linux job.

```sh
mkdir -p coverage
node --test --test-concurrency=4 --experimental-test-coverage \
  '--test-coverage-include=src/**/*.ts' \
  '--test-coverage-include=plugins/**/*.ts' \
  '--test-coverage-include=scripts/**/*.mjs' \
  '--test-coverage-include=scripts/**/*.ts' \
  '--test-coverage-exclude=tests/**' \
  '--test-coverage-exclude=**/node_modules/**' \
  '--test-coverage-exclude=**/dist/**' \
  '--test-coverage-exclude=**/vendor/**' \
  '--test-coverage-exclude=upstream/**' \
  '--test-coverage-exclude=**/release/**' \
  '--test-coverage-exclude=**/.stage/**' \
  '--test-coverage-exclude=plugins/tocktutor/**' \
  '--test-coverage-exclude=scripts/**/*tocktutor*.mjs' \
  --test-reporter lcov \
  --test-reporter-destination coverage/lcov.info \
  --test-reporter spec \
  --test-reporter-destination stdout \
  tests/trusted-raycast-kaomoji-runtime.test.ts \
  tests/user-raycast-selection-helper.test.ts \
  tests/user-raycast-window-child.test.ts
```
