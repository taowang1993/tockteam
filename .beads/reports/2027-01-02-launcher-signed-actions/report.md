# TockLauncher Actions on Mac · January 2, 2027

**All 23 UI checks passed** on a fresh Apple silicon build of [4b68e9fd](https://github.com/taowang1993/tockteam/commit/4b68e9fd6ef41d955d5c1da414ba770234adce10). Both previously reported issues are fixed in the installed launcher. The review found **0 new product issues**.

[Design reference](../../../.agents/uiux/tocklauncher/tocklauncher.html) · [Earlier browser checks](../2027-01-02-launcher-actions-verification/report.md) · [Measurements and file hashes](checks.json)

## Two Verified Fixes

1. **Medium · Search Actions.** In [main search](../../../src/launcher.ts) and [extension menus](../../../src/user-raycast-action-panel.ts), typing now filters the choices from the same [top field](../../../src/launcher-action-panel.ts). Both menus showed **No Results** for a missing command. The long menu had 22 choices. Moving down changed the highlight, and typing `ndl` found **Needle Beyond Sixteen**. Typing `date` for **Mobile Navigation** found **Set Due Date**. Return opened the date picker. Three Escape presses closed the picker, cleared the filter and dismissed the menu with the same project selected.
2. **Medium · List and Grid Actions.** [List and Grid](../../../src/user-raycast-renderer.ts) now show the selected item's primary action in the footer. All four project rows kept their details without repeating buttons. The footer offered **Open Project** for **Mobile Navigation** and **Copy Color** for **Jade**. Filtering by `details` and invoking **Show Color Details** updated Jade. On a tile with only a shared command, the previous tile's primary action disappeared.

## Screenshots

The gallery shows the installed app with sample data. Each image centers the 750 × 475 launcher in a 1512 × 949 CSS pixel viewport at 2×, producing a 3024 × 1898 PNG. The dark images use the built-in theme without a skin. The light images are separate checks.

| State | Dark | Light |
| --- | --- | --- |
| Main Search · Actions | [Dark](captures/root.png) | [Light](captures/root-light.png) |
| List · Mobile Navigation | [Dark](captures/projects.png) | [Light](captures/projects-light.png) |
| List · Open Project | [Dark](captures/project-actions.png) | [Light](captures/project-actions-light.png) |
| Grid · Jade | [Dark](captures/colors.png) | [Light](captures/colors-light.png) |
| Extension · Action Catalog | [Dark](captures/list.png) | [Light](captures/list-light.png) |
| Extension · Needle Beyond Sixteen | [Dark](captures/filtered.png) | [Light](captures/filtered-light.png) |
| Grid · Item and Shared Commands | [Dark](captures/grid-menu.png) | [Light](captures/grid-menu-light.png) |

Other dark checks cover [Set Due Date](captures/project-date.png), [Show Color Details](captures/color-details.png), **No Results** in [main search](captures/root-empty.png) and [extensions](captures/empty.png), [Peer Catalog](captures/peer.png), [Grid Action Tile](captures/grid.png), [Grid Global Tile](captures/grid-global.png) and [detail actions](captures/detail-scope.png). The generic grid uses black test images. The project and color samples show the intended visual treatment.

![Search Actions above the available commands for Mobile Navigation](captures/project-actions.png)

## Verification Details

- [CI](https://github.com/taowang1993/tockteam/actions/runs/53225416054) passed six of six jobs. [Installation checks](https://github.com/taowang1993/tockteam/actions/runs/53225453244) passed all 27 cases on the same commit. Both runs succeeded on the first attempt.
- The [installation records](../../../scripts/ueli/installed-evidence-catalog.json) cover 12 macOS, seven Windows and eight Linux checks. Each downloaded archive matched GitHub's digest. The evidence validator accepted all 27 current records and 11 focused tests passed. The Windows runner lacked Control Panel, so the test checked that elevation requires confirmation and left the command unexecuted. Linux rollback used the [previous package](https://github.com/taowang1993/tockteam/actions/runs/53140654310).
- TockTeam Desktop 0.1.14 passed strict code signature verification with an ad hoc signature for internal testing. All 150 packaged build files matched their compiled originals. All 66 launcher assets, notices and the embedded Node runtime were verified. No release was published.
- Playwright connected only to the test app on the extended display. The [installed test](../../../scripts/launcher-installed-smoke.mjs) used an isolated profile and an [offline sample](../../../scripts/raycast-extension-actions-proof-scene.mjs) with project and color examples from the [browser checks](../../../scripts/launcher-actions-browser-scene.mjs). The app stayed in the background. No live account, system clipboard or physical keyboard input was needed.
- Each of the 23 states was checked in the actual window at 2×. The 22 framed captures above repeated those checks with the same launcher dimensions. The 22-choice menu was measured only at native window size to test scrolling. The record includes its native screenshot hash. The date screenshot shows the filter result immediately before the picker opened.
- Two preliminary passes stopped because the test measured the wrong viewport and then tried to measure a list hidden by **No Results**. The final pass verified the original window first and measured the visible empty state. The signed app stayed unchanged.
- No page or console errors occurred during interaction. One incomplete network response was logged as the app closed, which the [shutdown check](../../../scripts/launcher-installed-smoke.mjs#L74) explicitly permits. No test processes survived. The temporary installations, profiles and disposable build were removed.

## Local Evidence Checks

```zsh
.stage/node-runtime/bin/node scripts/ueli/installed-evidence.mjs --release
.stage/node-runtime/bin/node --test --test-concurrency=2 --test-name-pattern='installed evidence|installed report|tagged releases require verified evidence' tests/launcher-installed.test.ts tests/release-workflow.test.ts
```
