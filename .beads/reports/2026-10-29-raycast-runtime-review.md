# Reviewed Outputs for Controlled Runtime Tests

Nine exact build outputs are ready for a separate execution decision. They cover the12 selected commands below. Linear is not included because its output exceeds the current file and size limits. The [build proof](2026-10-29-raycast-reviewed-builds.json) records every admitted file, hash and executable mode; its SHA-256 is `2e409e9e12e6f853a5140a3f4e0064ce6cc93204fec59b626d61c7f5b0beaa2b`.

| Extension | Selected Commands | Exact Output Digest |
| --- | --- | --- |
| Google Translate | `translate`, `instant-translate-copy` | `2181b951f0d49c5dbe6a85de1c9ff9cf4289283af164297f34220b7bd227a741` |
| Color Picker | `menu-bar`, `pick-color` | `d9dee6bcdbb193e3fb39e59ec95809144ab7d10807e84705b53601d898a3739b` |
| Google Chrome | `new-window`, `search-tab` | `b2a32e2b69572073bc90e1ed3e49150acf33deb831d347d24ede20313724bf3e` |
| Spotify | `nowPlayingMenuBar` | `51ae737c409d945286569c645f576c22772c94d6a54d5e8e95e7ee8b4cb8088b` |
| Slack | `search` | `cac5dcfc7d78eabbe9847c696e98c4b267e2b7cadbece761532655d85f89dc01` |
| Notion | `search-page` | `1af1978a203d122b99715aec0e948f66be826e21957a95fd210fd7b86febb7f4` |
| Brew | `services-menu` | `6d4768d0ceb3f796c5463c13b6c5cbf6475d86369434a556504a1c4a2679cdba` |
| VS Code Recent Projects | `index` | `f4b8de470c514db051f641b862d55b2fbc8d739d496f3b7c869822843e7423c2` |
| Kill Process | `index` | `8faaf91b81f3d5734481fdf97b082bcebe40867bc04d18a1138b1b9c3924223f` |

These extensions run as trusted local programs with this Mac account’s file, network and process access. A separate process and disposable profile are not an OS sandbox. Building them did not authorize running them.

The proposed approval covers these exact outputs in disposable test profiles, with test data and controlled effects. It permits loading the selected commands and checking their start, display, actions, errors and cleanup. Each output must match its digest immediately before use. Commands with first-start effects must have those effects controlled before loading; an uncontrolled path remains unrun and is reported honestly. Other declared commands bundled with the same extension are outside this test selection.

The source review found effects that can happen immediately on launch, before a button is clicked:

- Instant Translate reads selected text, contacts a translation service and copies the result. Translate can read selected text when its automatic-input setting is enabled.
- Pick Color starts a native screen-color sampler. Chrome’s New Window opens and activates Chrome; Search Tabs reads open tab titles and addresses and may query favicons.
- Spotify, Slack and Notion may begin account authorization or account-data requests on opening. Notion also updates its extension-owned recent-page history.
- Brew reads the services list and may change its bundled helper’s executable permission. VS Code reads recent-project files and optional Git branch names. Kill Process reads and refreshes the process list; its kill actions are separate.
- Color Picker’s menu initially reads its extension-owned color history. Picking and copying are later actions.

The controlled test plan uses private profiles and test inputs. It does not authorize real account sign-ins, reading the user’s browser tabs or recent projects, opening their apps, changing their clipboard, sampling the screen, killing processes, changing services, Keychain access, global input or updating the installed app. Existing fake-only command fixtures prove TockTeam’s lanes; they do not already control these exact third-party entrypoints. Those controls must be established before dependent execution. Real provider and native-effect acceptance therefore remain separate even after a controlled runtime approval.

This review is a proposed execution scope, not a claim that the commands have booted or are compatible. The [agreed plan](../plans/2026-09-29-user-installable-raycast-compatibility.md) requires “Explicit approval” before “command execution.” No new execution approval is recorded here.
