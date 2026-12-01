# Focus After an Action Disappears

When a focused action disappeared from a submenu without search, focus returned to the page body and Escape could no longer reach the submenu. The launcher now focuses Back in that case. It preserves focus on the same action when that action survives, and uses search when the submenu has a search field. The old action remains inactive after replacement. [Proof](proof.json)

The regression failed on the original source. All 53 focused tests passed after the change, including the first-party worker and production CSS checks. The first TypeScript run exposed a missing checked-in test dependency in the disposable source copy. The complete retry passed TypeScript and retired all ten observed processes. The private scratch directories were removed. [Regression](evidence/red.tap.gz) · [Final Checks](evidence/verified.tap.gz)

Two production builds of 29422c83 matched all 208 outputs. The private ad hoc signed app contains the new launcher script and source map. Only the action panel source changed in the map. All 3,896 archive members, the stylesheet and the strict app signature passed readback. All 65 observed processes retired and the run scratch directory was removed. [Signed Build Proof](signed-build-proof.json)

In headless Chromium, the exact signed c6c4b2d3 renderer lost focus to the page body after the first-party extension worker replaced the selected submenu action. The exact signed 29422c83 renderer focused Back and Escape returned to More Tools. The test used an emulated 1512 × 949 viewport at 2×, the bundled Node and SDK, and a fixture preload bridge. Each variant ran one submenu callback and refused the detached action. Both browsers and workers retired and the test profiles were removed. [Signed Browser Evidence](signed-browser-proof.json)

The first 29422c83 worker attempt timed out before the browser opened. Its processes retired and its empty scratch directory was removed. The corrected-only retry passed.

## Inactive Mac Check

All 15 controlled scenarios passed in four disposable installs of signed 29422c83. The installed copy used a private app identity with its URL claim removed. The reviewed Main and extension worker files matched the previous package. Five app sessions quit normally, all 815 observed processes retired, and the test app and four profiles were removed. The default link handlers matched throughout. [Installed Mac Evidence](installed-mac-proof.json)

Five captures matched the preceding run byte for byte. The Google Translate and Kaomoji captures changed. The Kaomoji capture retained the expected clipboard refusal. The VS Code fixture retained its known application lookup warning.

The last full source run is recorded at c6c4b2d3. Physical keyboard and live integration checks, Developer ID signing, and notarization remain open.

## Installed Submenu Replacement

The signed 29422c83 archive ran a first-party Detail command in a disposable Mac installation. The command opened **More Tools** without a search field and waited for **Original Action** to gain focus. When the extension worker replaced that row, focus moved to **Back**. Escape returned focus to **More Tools** in the open Actions panel. A click on the detached row produced zero original callbacks. The replacement action ran once after reopening the submenu.

The first attempt looked for the parent dialog’s accessible name after the submenu had taken its own name. It stopped before releasing the replacement. The second attempt followed the same panel through both names and passed. The first attempt retired 193 observed processes. The second quit normally and retired 189. Both temporary installs, their profiles, and the detached test bundle were removed. Both default link handlers matched through the runs.

The two Default Dark captures use an emulated 1512 × 949 viewport at 2×. Focus assertions read the renderer of the inactive app. Physical key routing, native Calendar and hands-on acceptance remain open. [Installed Submenu Evidence](installed-submenu-focus-proof.json)
