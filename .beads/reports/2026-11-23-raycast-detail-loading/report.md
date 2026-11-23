# Loading Progress in Extension Details

An extension that updates existing Markdown now shows a progress bar above the content. When an empty Detail starts loading, it also displays “Loading…”. Changing the selected result retires its progress bar. Actions remain available while the extension is loading.

The earlier renderer put “Loading…” below populated Markdown and exposed no progress bar. The production renderer from `0ec1988e` exposes an indeterminate progress bar named **Loading Detail** to Chromium’s accessibility tree. The selected item’s bar measured 4 CSS pixels high. The standalone Detail’s bar measured 4 CSS pixels high.

| View | Dark and Light Mode | When Loading Ends |
| --- | --- | --- |
| Selected list item | The bar appears above the selected item’s Markdown. | The old bar disappears when loading ends or selection changes. |
| Standalone Detail | The bar appears above the existing Markdown. | The renderer tests verify that the bar and empty-state hint disappear. |

The comparison opened a controlled command from the launcher results in headless Chromium. Each phase used the signed 39cc launcher HTML and the corresponding production JavaScript and CSS. The two captures show the selected item in the built-in theme at 1512 × 949 CSS pixels and 2× scale. [Dark capture](screenshots/detail-dark.png) · [Light capture](screenshots/detail-light.png)

Three regression cases failed on the previous renderer. All 177 related tests then passed, including 28 Detail renderer cases and the SDK child tests. TypeScript checked 1,636 project files with zero diagnostics. The first broader run passed 176 tests and hit a missing dependency link in the private source copy. The same suite passed after linking the installed skin dependencies.

The public API declarations in @raycast/api 2.0.3 specify the loading bar. Tinycast at `6fc6aa1b` supplied the empty-Markdown behavior. Native VoiceOver speech and installed acceptance have separate open checks. The page events here came from a controlled bridge. [Machine-readable results](proof.json)
