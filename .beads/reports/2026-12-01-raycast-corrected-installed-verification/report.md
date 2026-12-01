# Corrected TockLauncher Mac Verification

Revision `d9fd4fd5c9e60ed2be4061e4c44aca1a4e7b7d0c` passed all 15 controlled installed scenarios. The extra Tag Picker check verified automatic dark artwork, explicit source priority, and focus retention across dark, light, and dark. The apps quit normally 6 times. All 1058 observed processes retired. The temporary copy and 5 private profiles were removed, and both default link handler identities matched.

Controlled scope uses a detached application identity, the exact corrected archive, disposable profiles, and app-scoped input. Physical interaction, native macOS permission/behavior, live provider acceptance, and normal release signing remain open.

| Command | Observed Result |
| --- | --- |
| `can-i-use` | Queried the controlled catalogue. The browser request was refused. |
| `google-translate` | Added a language set and reopened it from persisted settings. |
| `kaomoji-search` | Searched the catalogue. The copy request was refused. |
| `google-chrome/search-tab` | Rendered the fixture tab through the selected command. |
| `google-translate/translate` | Rendered the fixture translation through the selected command. |
| `kill-process/index` | Rendered the fixture process through the selected command. |
| `visual-studio-code-recent-projects/index` | Rendered the fixture project. The scoped app metadata lookup limitation is recorded in the run. |
| `brew/services-menu` | Projected the controlled service menu. The fixture start succeeded and the HUD request was refused. |
| `color-picker/pick-color` | Refused window closing before the command could open the system color picker. |
| `google-chrome/new-window` | Refused window closing and HUD presentation during the new-window command. |
| `google-translate/instant-translate-copy` | Refused selected-text access and HUD presentation before the command could copy a translation. |
| `notion/search-page` | Refused the OAuth credential request. |
| `slack/search` | Refused the OAuth credential request. |
| `spotify-player/nowPlayingMenuBar` | Refused the OAuth credential request. |
| `color-picker/menu-bar` | Projected the saved test color and verified the owned action. |

The source and ad hoc package checks are recorded in 56fdbfdd. Historical live evidence retains its original revision. The earlier Linear capacity refusal is separate from this matrix.
