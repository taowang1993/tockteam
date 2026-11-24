# Common Shortcuts in Installed Extension Menus

Kaomoji Search and Google Translate displayed five shortcuts in the installed Mac app at signed build `0a3fbf12`. Each enabled action had a visible key label and the corresponding accessibility attribute. The extension processes matched the signed command builds. [Observed rows](evidence/menu-rows.json)

| Menu | Action | Visible Shortcut | Accessibility Attribute |
| --- | --- | --- | --- |
| Kaomoji Search | Pin to Favorites | ⌘ ⇧ P | `Meta+Shift+P` |
| Google Translate | Go to Previous Language Set | ⌘ ⇧ ARROWUP | `Meta+Shift+ARROWUP` |
| Google Translate | Go to Next Language Set | ⌘ ⇧ ARROWDOWN | `Meta+Shift+ARROWDOWN` |
| Language Sets | Add New Language Set… | ⌘ N | `Meta+N` |
| Language Sets | Remove All | ⌘ ⇧ BACKSPACE | `Meta+Shift+BACKSPACE` |

Kaomoji Search showed **Pin to Favorites** for **Upside Down Lenny**. Google Translate showed the two navigation shortcuts with an empty query, and its language manager showed **Add New Language Set…** and **Remove All**. The check opened each Actions menu and read the labels without invoking its actions. The three captures used an emulated 1512 × 949 viewport at 2×. [Kaomoji Search](images/packaged-bundled-kaomoji-pin-shortcut.png) · [Google Translate](images/packaged-bundled-translate-navigation-shortcuts.png) · [Language Sets](images/packaged-bundled-translate-manager-shortcuts.png)

The earlier signed-runtime check verified all six original mutable shortcut values in all three bundled workers. Copy on a translated result, physical keyboard delivery and spoken VoiceOver remain unverified in this installed menu check. [Signed runtime results](evidence/signed-shortcut-values.json)

Both command processes exited after returning to launcher search. Both app sessions quit normally. All 297 processes the supervisor observed retired, and cleanup removed the test app and its private profile. [Cleanup](evidence/cleanup.json)
