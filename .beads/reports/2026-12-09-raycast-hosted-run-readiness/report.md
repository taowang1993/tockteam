# Hosted TockLauncher Release Handoff

The next hosted acceptance run uses `TockLauncher Installed Evidence` on `codex/raycast-prior-deb-verification` at `0c51f1c4`. GitHub currently has no matching branch or commit. The workflow is active on the repository. [Workflow](https://github.com/taowang1993/tockteam/actions/workflows/tocklauncher-installed.yml) · [GitHub Readback](evidence/github-readback.json)

## Workflow Inputs

| Input | Value |
| --- | --- |
| `linux_prior_run_id` | `35337301769` |
| `bootstrap_linux_prior` | `false` |

The workflow accepted the original run’s identity and the full-run inputs. The current candidate passed local rollback with that run’s exact Debian file. The full hosted run collects macOS, Windows and Linux install reports. Check the report commit and confirm that Linux names prior run `35337301769` and Debian SHA-256 `d420127b0739812240dd5888626ae73ceecf4bfb2185ae30bdbed115050b66e1`. [Prior GitHub Run](https://github.com/taowang1993/tockteam/actions/runs/35337301769) · [Validated Inputs](evidence/workflow-readback.json) · [Local Rollback](/Users/taowang/Documents/Codex/2026-10-31/read/outputs/tocklauncher-linux-rollback-original-deb-0c51/report.md)

GitHub lists the prior artifact as available through December 17 at 18:58 Shanghai time. If it becomes unavailable, the prepared `codex/raycast-linux-baseline` branch at `8d528be3` can build a distinct replacement baseline with `bootstrap_linux_prior=true` and an empty prior run ID. Use the successful replacement run ID for the full verification. This updates the December 5 baseline instructions for candidate `0c51f1c4`. [Archive Status](evidence/github-readback.json) · [Baseline Check](evidence/workflow-readback.json)

Fresh hosted reports, Developer ID signing, notarization, and live acceptance remain pending. The tracker has 18 open items, including 13 live Mac or iPad checks.
