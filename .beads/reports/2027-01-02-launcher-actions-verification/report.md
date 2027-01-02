# TockLauncher Actions

**Both remaining UI findings passed local verification on January 2, 2027.** These checks used the launcher renderer at `8abdd63d` with sample data in an isolated browser. The [earlier native Mac check](../2027-01-02-launcher-native-verification/report.md) covers a previous build. This run did not install, sign or release a Desktop app.

[Original audit](../2027-01-01-launcher-ui-audit/report.md) · [Previous five fixes](../2027-01-01-launcher-ui-verification/report.md) · [Design reference](../../../.agents/uiux/tocklauncher/tocklauncher.html) · [Recorded checks](evidence.json)

## Two Confirmed Findings

1. **Medium · Search Actions.** The launcher previously ignored typing in Actions, and extension menus placed their filter at the bottom. Opening Actions now focuses the same top field in both places. Typing `copy` found **Copy Path** for **Project Review**. Typing `date` found **Set Due Date** for **Mobile Navigation** and opened its picker. Escape backed out of the picker, cleared the filter and closed the menu in separate steps. The same project stayed selected. Copying selected filter text no longer invokes the command assigned to ⌘C.
2. **Medium · List and Grid Actions.** Each project row previously showed its own buttons. All four sample rows now show the project details with no inline action buttons. The footer names the selection, offers the primary action and opens **Actions** for the rest. Choosing **Show Color Details** from Grid targeted **Jade**. Regression tests also covered older lists and delayed updates that reorder or remove a command before it runs.

## Screenshots

The images show the production launcher interface with simulated projects and colors. Each original PNG is 3024 × 1898 pixels. The window measures 750 × 475 CSS pixels at 2× scale. Project rows are 42 pixels high and the footer is 44 pixels high.

| State | Dark | Light |
| --- | --- | --- |
| Main Search · All Actions | [Dark](captures/root-actions-dark.png) | [Light](captures/root-actions-light.png) |
| Main Search · Copy Path | [Dark](captures/root-copy-dark.png) | [Light](captures/root-copy-light.png) |
| List · Mobile Navigation | [Dark](captures/projects-dark.png) | [Light](captures/projects-light.png) |
| List · Project Actions | [Dark](captures/project-actions-dark.png) | [Light](captures/project-actions-light.png) |
| List · Set Due Date | [Dark](captures/project-date-dark.png) | [Light](captures/project-date-light.png) |
| Grid · Jade | [Dark](captures/grid-dark.png) | [Light](captures/grid-light.png) |

![Project Actions with Search Actions above the choices and Mobile Navigation in the footer](captures/project-actions-dark.png)

## Verification

The combined local run passed **937 tests** with no failures or skips. It included 921 interface and integration tests, three packaging checks and 13 confirmation and command checks. TypeScript and syntax checks passed. Both browser runs completed with no reported errors or external requests. The test bridge recorded only the three expected actions in each run. The browser processes, profiles and local servers were removed or stopped.

The initial tests reproduced the missing filter, the extension filter below its list, repeated row buttons, the small list icon, a lost queued action and the ⌘C conflict. The broader run also caught missing actions in older projections and assertions that still targeted the old layout. All passed after the fixes. An early screenshot repeated the first quadrant. The capture script now discards the initial frame.

### Reproduction

Run from the repository root in zsh. The browser check requires the local Playwright CLI and Edge. It uses a disposable browser profile and mock Keychain. No account or live extension is needed.

```zsh
.stage/node-runtime/bin/node --test --test-name-pattern='Actions filters' tests/launcher-renderer-invocation.test.ts

.stage/node-runtime/bin/node --test --test-name-pattern='opens current actions' tests/user-raycast-action-panel-renderer.test.ts

.stage/node-runtime/bin/node --test --test-name-pattern='selected item.*primary action in the footer' tests/user-raycast-action-panel-renderer.test.ts

.stage/node-runtime/bin/node --test tests/user-raycast-list-images.test.ts

.stage/node-runtime/bin/node --test --test-name-pattern='queued action when a new primary' tests/user-raycast-collection-renderer.test.ts

typeset -U specs
specs=(tests/{launcher*renderer*,user-raycast*renderer*,trusted-raycast-renderer,raycast-collection-choices-proof,raycast-collection-empty-view-proof,user-raycast-list-images,user-raycast-action-style-proof,launcher-control-styles,launcher-local-tools,launcher-command-shortcut-dialog,launcher-network-ui,tailwind,launcher-integration,trusted-raycast-focus-proof-client}.test.ts tests/user-raycast-{action-*,collection-renderer,grid-accessory-renderer,list-accessory-renderer,list-images,submenu-*}.test.ts)
.stage/node-runtime/bin/node --test --test-concurrency=5 "${specs[@]}"

.stage/node-runtime/bin/node --test --test-name-pattern='packaged collection (grid accepts|viewport requires)|packaged command visibility prepares' tests/raycast-packaged-desktop-proof.test.ts

.stage/node-runtime/bin/node --test tests/user-raycast-{alert-choice,alert-owner,root-refresh-actions,root-refresh-now-actions}.test.ts

.stage/node-runtime/bin/node node_modules/typescript/bin/tsc --noEmit --pretty false

for file in scripts/{build,launcher-electron-smoke,launcher-actions-browser-scene,raycast-background-refresh-proof-scene,raycast-collection-choices-proof-scene,raycast-collection-grid-proof-scene,raycast-collection-viewport-proof-scene,raycast-command-visibility-proof-scene,raycast-extension-actions-proof-scene,raycast-search-fallbacks-proof-scene,user-raycast-submenu-browser-proof}.mjs; do
  .stage/node-runtime/bin/node --check "$file" || exit 1
done

playwrightEntry=$(sed -n 's/^# cmd-shim-target=//p' "$HOME/Library/pnpm/bin/playwright-cli")
.stage/node-runtime/bin/node scripts/user-raycast-submenu-browser-proof.mjs "$playwrightEntry" --actions
.stage/node-runtime/bin/node scripts/user-raycast-submenu-browser-proof.mjs "$playwrightEntry" --actions-light

git diff --check cc2ae1d4
```
