# TockLauncher Compatibility Release Review

December 27, 2026 · Mac candidate `c206941f` · Installation evidence `08fb7903` · Final review `4e57e17a`

**Release remains open.** The signed Mac build reproduced 15 controlled command outcomes. Seven commands displayed views, two supplied menu items, three ran without a view and three stopped before startup completed. The Windows and Linux records cover installation only.

The [final review](../2026-12-27-launcher-review/report.md) recorded **zero new confirmed findings**. The owner accepted the [feature limits](../../../.agents/references/tocklauncher.md#bundled-trusted-compatibility-features) and [credits](../../../THIRD_PARTY_NOTICES.md#bundled-raycast-commands) for documentation. Release approval is separate.

## Command Results

The [command records](../2026-12-27-launcher-coverage/observations.json) identify each artifact by namespace, command and digest. The [candidate results](../2026-12-27-launcher-review/checks.json) confirm the same 15 cases in five sessions across four disposable installations. C01–C03 are bundled. C04–C15 use separately approved extension packages. Bundled Google Translate (C02) used `5445d02e`, which [replaced `7a27b1a7`](../2026-12-24-launcher-desktop/checks.json). The separately installed Translate commands (C05 and C11) used `2181b951`.

| Case | Command | Startup and Display | Action | Observed Result |
| --- | --- | --- | --- | --- |
| C01 | Can I Use | Opened Node.textContent details with 14 browser rows | Open in Browser | The test blocked the browser launch. Preferences persisted. |
| C02 | Google Translate | Opened Auto-Detect → French | Add Language Set | The French language set survived restart. |
| C03 | Kaomoji Search | Displayed Upside Down Lenny | Copy | The test blocked Copy. After restart the disabled command returned to setup. |
| C04 | Search Tabs | Displayed Fixture Tab | Create Quicklink | TockTeam does not support this Raycast service. |
| C05 | Translate | Displayed 你好 | Copy Translation | The command lacked permission to copy. |
| C06 | Kill Process | Displayed FixtureProcess | Reload | The sample list refreshed. No real process was terminated. |
| C07 | Search Recent Projects | Displayed Fixture Project | Copy Name | The command lacked permission to copy. |
| C08 | Services Menu Bar | Supplied a menu for a sample service | Start | The sample received one request. The launcher blocked the status message. |
| C09 | Pick Color | Started without a view | Request window closure | The launcher refused to close the window. |
| C10 | Create New Window | Started without a view | Request window closure | The launcher refused the close request. No Chrome window was verified. |
| C11 | Instant Translate Copy | Started without a view | Read selected text | The command lacked access to the selection. |
| C12 | Search Notion | Stopped before displaying a view | Request credentials | The launcher blocked access to Notion credentials. |
| C13 | Open Channel | Stopped before displaying a view | Request credentials | The launcher blocked access to Slack credentials. |
| C14 | Menu Bar Player | Stopped before supplying a menu | Request credentials | The launcher blocked access to Spotify credentials. |
| C15 | Menu Bar Color Picker | Supplied a color menu | Copy | The command requested `#3B82F6` and lacked permission to copy. |

For C08–C15 the test matched all 12 refused requests to their replies. These results show what the launcher displayed and how it handled controlled data. They establish no live translation, account sign-in or real service changes. All five sessions stopped and all four temporary installations were removed.

## Release Boundaries

- **Sign-in.** Keep Linear restricted. The [provider investigation](../2026-12-26-launcher-verification/decisions.json) left credential revocation unverified. No Raycast link handler may be taken over.
- **Compatibility.** Limit the claim to the measured Mac cases. Broader Tinycast parity and general Store compatibility remain unverified. The [separate icon observations](../2026-12-27-launcher-review/report.md#native-icon-observations) showed both icons. All three automated runs exited unsuccessfully. The confirmation was 32 pixels shorter than requested, and the live JavaScript menu events were unconfirmed.
- **Approval.** The release task depends on the sign-in and compatibility decisions. The scoped [Copy refusal](../2026-12-27-launcher-review/report.md#native-copy-refusal) and the earlier [keyboard decisions](../2026-12-27-launcher-coverage/report.md#shortcut-evidence-across-builds) retain their original limits. No release was tagged or published during this check.

## Verification

At `4e57e17a`, the version check for `v0.1.14`, 35 release and packaging tests, the package audit and seven review tests passed. The installation audit accepted 12 macOS, seven Windows and eight Linux records. Both original Git sources supplied the pinned commits for `dsh-TUI` and `dsh-auth` in fresh, anonymous fetches. The local replay matched all 807,040 pixels in the native confirmation against the saved review capture.

Run these checks from the repository root with the recorded commits available locally. The [capture replay](../2026-12-27-launcher-review/report.md#verification) also requires the private images.

```sh
node scripts/check-release-version.mjs --tag v0.1.14
node --test tests/release-version.test.ts tests/release-workflow.test.ts tests/ueli-package-feasibility.test.ts
node scripts/ueli/check-package-feasibility.mjs
node scripts/ueli/installed-evidence.mjs --release
python3 -IB .beads/reports/2026-12-27-launcher-review/verify.py
python3 -IB .beads/reports/2026-12-27-launcher-review/test_review.py
```
