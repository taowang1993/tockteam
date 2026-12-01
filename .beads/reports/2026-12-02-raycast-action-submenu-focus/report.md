# Focus After an Action Disappears

When a focused action disappeared from a submenu without search, focus returned to the page body and Escape could no longer reach the submenu. The launcher now focuses Back in that case. It preserves focus on the same action when that action survives, and uses search when the submenu has a search field. The old action remains inactive after replacement. [Proof](proof.json)

The regression failed on the original source. All 53 focused tests passed after the change, including the first-party worker and production CSS checks. The first TypeScript run exposed a missing checked-in test dependency in the disposable source copy. The complete retry passed TypeScript and retired all ten observed processes. The private scratch directories were removed. [Regression](evidence/red.tap.gz) · [Final Checks](evidence/verified.tap.gz)

Two production builds of 29422c83 matched all 208 outputs. The private ad hoc signed app contains the new launcher script and source map. Only the action panel source changed in the map. All 3,896 archive members, the stylesheet and the strict app signature passed readback. All 65 observed processes retired and the run scratch directory was removed. [Signed Build Proof](signed-build-proof.json)

The rebuilt app remains unopened. Installed acceptance, physical input and Developer ID signing remain open.
