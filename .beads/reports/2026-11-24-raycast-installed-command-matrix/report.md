# Installed Raycast Extension Commands

Signed c0dd8e5f ran all three bundled commands and twelve selected commands from nine local extension builds. Five app sessions exited normally. No test window had focus at the recorded start or end of any session.

| Command | Installed Result |
| --- | --- |
| Google Translate | French was still in the language set after reopening. |
| Kaomoji Search | Search worked, the controlled copy request was refused, and the disabled state survived restart. |
| Can I Use | The command displayed 14 detail rows, retained its query and preferences, and reported the controlled browser refusal. |
| google-chrome/search-tab | The view displayed Fixture Tab. |
| translate/translate | The view displayed 你好. |
| kill-process/index | The view displayed FixtureProcess. |
| visual-studio-code/index | The view displayed Fixture Project. |
| google-chrome/new-window | The command reached its guarded window action and reported the refusal. |
| color-picker/pick-color | The command reached its guarded window action and reported the refusal. |
| translate/instant-translate-copy | The command reported that selected text was unavailable in this session. |
| slack/search | The command reported that the test owner had no account credentials. |
| notion/search-page | The command reported that the test owner had no account credentials. |
| spotify-player/nowPlayingMenuBar | The command reported that the test owner had no account credentials. |
| brew/services-menu | The services menu handled the controlled fixture action. |
| color-picker/menu-bar | The menu displayed the saved color #3B82F6 and reported the copy refusal. |

The launcher used four disposable installations and its signed macOS arm64 package. The first installation was reopened to check saved state. 318 process observations were recorded across the four runs. Each test copy and its backups were removed. Seven screenshots captured the three bundled commands and the four fixture views. [Results and process records](proof.json)

One early attempt stopped at the cache-directory check before any app or extension started. The corrected test runner used the original installation helper. The empty directory from the first attempt was removed. [Original error](evidence/earlier-setup-error.log) · [Cleanup](evidence/earlier-setup-cleanup.json)

Each app session logged one unavailable Desktop IPC sender. The guarded session also logged three failed action invocations. The renderer recorded zero errors or failed requests. All eight bundled worker identities matched. Two OS samples showed only the process name (node), and the worker records contain their full commands. [Guarded session](evidence/guards-result.json) · [Bundled sessions](evidence/bundled-result.json)

The harness passed all 133 regression cases and TypeScript. The initial compiler run was missing a fixture dependency in the private source copy. Restoring the archived dependency cleared the diagnostic. [Regression tests](evidence/harness-regression.tap) · [TypeScript](evidence/typecheck.json)

The checks used controlled data and effects. Native actions, physical keyboard and spoken VoiceOver, and the live provider sample retain their separate acceptance criteria.
