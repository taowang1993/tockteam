# Focus After an Action Disappears

When a focused action disappeared from a submenu without search, focus returned to the page body and Escape could no longer reach the submenu. The launcher now focuses Back in that case. It preserves focus on the same action when that action survives, and uses search when the submenu has a search field. The old action remains inactive after replacement. [Proof](proof.json)

The regression failed on the original source. All 53 focused tests passed after the change, including the first-party worker and production CSS checks. The first TypeScript run exposed a missing checked-in test dependency in the disposable source copy. The complete retry passed TypeScript and retired all ten observed processes. The private scratch directories were removed. [Regression](evidence/red.tap.gz) · [Final Checks](evidence/verified.tap.gz)

The signed c6c4b2d3 build predates this source fix. The current package and live acceptance gates remain open.
