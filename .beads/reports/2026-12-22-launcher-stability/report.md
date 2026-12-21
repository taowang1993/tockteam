# Overnight CI Stability

December 22, 2026 · [Test Records](checks.json) · [CI Verification](../2026-12-21-launcher-ci/report.md) · [Installation Results](../2026-12-22-launcher-hosted/report.md)

**All 42 executions passed.** I ran three regression tests in seven rounds on the Mac. Each round used a fresh copy of [`647dd3af`](https://github.com/taowang1993/tockteam/commit/647dd3af88a5b05fb228f92de2c290d888465e03) and included one run at normal speed and one with delays. There were no skips or timeouts.

## Timing Checks

| Start (UTC+8) | Added Completion Delay (ms) | Simulated Startup (ms) | Normal | Delayed |
| --- | ---: | ---: | ---: | ---: |
| 01:20:17 | 120 | 3,200 | 3/3 | 3/3 |
| 02:27:11 | 240 | 2,700 | 3/3 | 3/3 |
| 03:28:21 | 415 | 3,150 | 3/3 | 3/3 |
| 04:33:59 | 225 | 3,050 | 3/3 | 3/3 |
| 05:39:31 | 320 | 2,600 | 3/3 | 3/3 |
| 06:44:15 | 180 | 3,250 | 3/3 | 3/3 |
| 07:48:38 | 415 | 3,200 | 3/3 | 3/3 |

For the delayed runs, a timer held the child process completion message after the Kaomoji preferences and window close events. The selection cancellation test used the listed startup time in place of its normal 1,200 ms. The preferences and window tests waited for their own command results. The cancellation test checked that the original process stopped and could no longer publish a selection. The production deadline stayed unchanged. All adjustments were confined to disposable copies. The run records include file and log hashes. Each copy was removed after testing.

## Skipped Tests

The original local Mac run still has **7,890 passes and 49 skips**. I matched 47 of those skipped test names to passing results at the same revision.

- **39** passed in separate Mac runs. One sent a fixed greeting to Google Translate and verified the translation and the handling of a closed view. It used no account and disabled native actions.
- **8** passed in the [Linux job](https://github.com/taowang1993/tockteam/actions/runs/50826136758/job/156861094475). Six cover Trash, one covers the custom browser and one covers an unsupported file picker mode.
- **2** remain untested. One needs credentials and two live model tasks. The other plays audio on the Mac.

## Reproduction

Use the [CI setup](../2026-12-21-launcher-ci/report.md#commands) with Node 24.20.0. The first command runs the unmodified timing tests. The optional second command contacts the translation service. The [source review](../2026-12-22-launcher-source/report.md) lists the other test groups.

```sh
node --test --test-reporter=tap --test-concurrency=3 '--test-name-pattern=^(bundled Kaomoji preferences open and save through the reviewed child|a suspended caller resumes its view action after the close acknowledgement and provider finish|a cancelled selection capture retires the original child and cannot publish a late target)$' tests/trusted-raycast-kaomoji-runtime.test.ts tests/user-raycast-window-child.test.ts tests/user-raycast-selection-helper.test.ts
TRUSTED_RAYCAST_ARTIFACT_TAR="$PWD/plugins/trusted-raycast/vendor/google-translate.tar" node --test --test-concurrency=1 --test-reporter=tap '--test-name-pattern=^configured unchanged component translates interactive input and revokes owner$' tests/trusted-raycast-manager.test.ts
```
