# TockLauncher Command Checks on macOS

December 22, 2026 · [Source](https://github.com/taowang1993/tockteam/commit/2b940000fbb506518c98934fecd8a3e1dceb3fe0) · [Check Data](checks.json) · [Verification Script](verify.py)

**All 15 command checks met their defined outcomes on the ad hoc signed Apple silicon build.** A check passes when the expected action succeeds on sample data or the app refuses it for the documented reason. These checks establish behavior under controlled conditions. They do not establish live account access or permission to control other applications.

The [inventory](../2026-12-21-raycast-acceptance-review/review.json) counts the bundled and reviewed versions of Google Translate separately. All three bundled commands and all 12 reviewed commands were matched by name, origin and digest. The archive SHA-256 was `3a654f8876668fe6737acd52d172795b79a7af5affdb456e1f535e08f7090809`. The later icon and File Search fixes need separate Desktop evidence.

## Installed Results

| Check | Command | Observed Result |
| --- | --- | --- |
| C01 | [Can I Use](packaged-bundled-can-i-use.png) | Displayed 14 browser rows and retained preferences. Opening a browser was refused. |
| C02 | [Google Translate](packaged-bundled-google-translate.png) | Saved the French language set and restored it after restart. |
| C03 | [Kaomoji Search](packaged-bundled-kaomoji.png) | Refused clipboard access. Disabling the command returned it to setup on restart. |
| C04 | [Chrome Tabs](reviewed-google-chrome.png) | Listed Fixture Tab. [Create Quicklink](action-google-chrome.png) reported that this service is unavailable. |
| C05 | [Translate](reviewed-google-translate.png) | Showed the sample translation 你好. [Copy Translation](action-google-translate.png) was refused. |
| C06 | [Kill Process](reviewed-kill-process.png) | [Reload](action-kill-process.png) read the sample process list a second time. No process was killed. |
| C07 | [VS Code Recent Projects](reviewed-visual-studio-code-recent-projects.png) | Listed Fixture Project. [Copy Name](action-visual-studio-code-recent-projects.png) was refused. See the lookup warning below. |
| C08 | Homebrew Services | One menu action started the simulated service once. The HUD request was refused and the menu closed. |
| C09 | Pick Color | Refused the request to close a window. |
| C10 | Chrome New Window | Refused the request to close a window. |
| C11 | Instant Translate and Copy | Refused access to selected text. |
| C12 | Notion Search | Refused the credentials request. |
| C13 | Slack Search | Refused the credentials request. |
| C14 | Spotify Now Playing | Refused the credentials request. |
| C15 | Color Picker Menu | Matched the saved sample color, refused Copy and closed the menu. |

## What the Screenshots Show

I inspected all 11 captures. The browser measured a 1512 × 949 viewport at 2×, producing 3024 × 1898 PNGs on the dark theme with no active skin. No window took focus at the recorded checkpoints. The five successful app sessions had no page or console errors during interaction. Each session reported a single `ERR_INCOMPLETE_CHUNKED_ENCODING` as the server shut down. The [installed smoke test](../../../scripts/launcher-installed-smoke.mjs) allows this error at shutdown.

Both VS Code images show “Failed to fetch latest data” and “Application lookup is no longer current”. The test profile blocks live application discovery. A separate probe confirmed that three guarded lookups reached no native provider. The matched project came from the fixture. Translate also shows “Selection Unavailable” while displaying the supplied translation. These observations leave live discovery and selection outside the claim.

## Isolation and Cleanup

The four successful groups used temporary installations 1, 8, 9 and 10. Six attempts at the reviewed command views stopped during setup. The test harness initially blocked access needed for its disposable cache. I adjusted access to the owned directory and verified that reads and writes to a sibling stayed blocked. The product permissions stayed unchanged.

All ten copies and temporary profiles were removed. No tracked child process remained. The report retains captures, command outcomes, driver and package hashes, and shutdown results. Run the following command from the repository root to check these files against the inventory.

```sh
python3 -IB .beads/reports/2026-12-22-launcher-commands/verify.py
```
