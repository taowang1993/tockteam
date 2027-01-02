# TockLauncher Search and Actions Audit

January 2, 2027 · `tockteam-83xl` · Desktop source `ac4ff379`

**2 confirmed findings. Both are fixed locally.** The [verification record](checks.json) includes the source revision, test inputs, build hashes, browser observations and screenshot hashes.

1. **High — Return could run a different command.** In [the launcher renderer](../../../src/launcher.ts), opening **Actions**, filtering to **Copy Path** and receiving a Desktop language update could reset the menu. Pressing Return then opened the selected result. Both an unchanged language and a switch to Chinese reproduced this failure. Commit `ac4ff379` skips duplicate updates and relabels the results without replacing the open menu or its focused filter. The current menu keeps its language until dismissal. The next menu uses the new language. Both failing cases now pass. An additional test confirms the keyboard highlight survives and reopening uses **搜索操作**. The browser fixture recorded only the intended Copy action at this step.
2. **Medium — Copy could ignore selected search text.** The [search key handler](../../../src/launcher.ts) could run the result’s **Copy Path** shortcut instead of letting the field copy the selection. Commit `24806e4a` leaves ordinary Copy to the editor when the query has selected text. An insertion point alone preserves the result shortcut. [Regression tests](../../../tests/launcher-renderer-invocation.test.ts) first failed on all three simulated keyboard platforms, then passed on all three. The browser check selected `project`, verified the keystroke was uncancelled and saw zero dispatched result actions. It used a synthetic event and left the system clipboard untouched.

## Visual Review

Compared the **Results** and **Actions** examples in the [launcher reference](../../../.agents/uiux/tocklauncher/tocklauncher.html) with the [sample renderer](../../../scripts/launcher-actions-browser-scene.mjs). The compact highlighted row, footer shortcuts and lower-right menu keep the same arrangement. The added **Search Actions** field sits above the choices. Filtering to **Copy Path** leaves the selected **Project Review** row visible. The 750 × 475 launcher, 44-pixel footer and 42-pixel project rows fit without horizontal overflow or a clipped panel.

I inspected all seven states in each appearance, including the project list, project actions, date filter and color grid. The six images below isolate the affected controls. They show the original English menu before synchronization. The second opening checks the language change, focus, selected command and invocation through the live page. Both appearances used 1512 × 949 CSS pixels at 2×, no active skin and sample content at the local root route. The browser reported zero errors and zero external requests.

| State | Built-In Dark | Separate Light Check |
| --- | --- | --- |
| Selected Query | [Selected Text](captures/root-selection-dark.png) | [Selected Text](captures/root-selection-light.png) |
| Actions | [All Choices](captures/root-actions-dark.png) | [All Choices](captures/root-actions-light.png) |
| Filtered Actions | [Copy Path](captures/root-copy-dark.png) | [Copy Path](captures/root-copy-light.png) |

## Earlier Reviews

- **Search, transport and preferences** (`tockteam-niax`). The old focused log recorded 50 of 51 passes despite a higher count in the tracker. The current run directly passed [network folder persistence](../../../tests/launcher-settings-contract.test.ts), [network home search](../../../tests/launcher-file-search.test.ts) and [drive and share containment](../../../tests/launcher-file-search-scanners.test.ts). It also covered ranking, settings queues, bounded transport, cancellation and preferences. Windows path checks used fixtures on macOS.
- **Storage, language and cleanup** (`tockteam-nze7`). Both earlier child reviews are closed. The second recorded a real Electron French search check. The current suite rechecked external settings changes before adoption, safe provider log persistence, DuckDuckGo locales, malformed and interrupted OAuth callbacks, dot-prefixed paths, child cleanup retries and workflow failure reporting. The [previous signed Desktop review](../2027-01-02-launcher-signed-actions/report.md) covered the earlier build at `4b68e9fd`. The current results cover the historical repairs and the new source fixes separately.

## Verification and Scope

- **Simplicity.** Both changes are local to the existing renderer. The same shortcut matcher and action dispatcher remain in use.
- **Security.** The changed paths require no new permissions, network calls or clipboard access. Tests used an isolated browser profile, the mock Keychain and no live account. The browser, server, sockets and temporary builds were removed after verification.
- **Performance.** Identical language events skip the repaint. Real changes still update group names. An open filter keeps its existing DOM element. No timing improvement is claimed.
- **Coverage.** The baseline passed 425 checks. After the fixes, all 1,630 tests in 156 files passed with zero skips, cancellations or failures. The seven focused tests overlap this run. TypeScript passed. A clean build produced 208 files and its launcher source map matched the tested renderer.

The earlier [CI run](https://github.com/taowang1993/tockteam/actions/runs/53225416054), [27 installation checks](https://github.com/taowang1993/tockteam/actions/runs/53225453244) and signed Mac screenshots apply to `4b68e9fd`. GitHub received the two records commits through `7007766b`. The new fixes have local verification only. No release was published.

### Separate Work

The standalone [Kaomoji](../../../scripts/trusted-raycast-kaomoji-electron-proof.mts) and [Can I Use](../../../scripts/trusted-raycast-can-i-use-electron-proof.mts) screenshot tools still start Electron directly. Their migration to the guarded capture process remains open under `tockteam-469u`. I inspected these scripts without launching them. The current audit used the [isolated browser runner](../../../scripts/user-raycast-submenu-browser-proof.mjs). Final release acceptance remains separate.

## Reproduction

Run from the repository root with the staged Node runtime, dependencies and Playwright CLI available. Use a disposable source copy for the build. The initial failure checks used the first two filters before each fix. The final run also used the third filter.

```sh
nodePath=.stage/node-runtime/bin/node
"$nodePath" --test --test-name-pattern='Copy prefers selected search text' tests/launcher-renderer-invocation.test.ts
"$nodePath" --test --test-name-pattern='a language update' tests/launcher-renderer-invocation.test.ts
"$nodePath" --test --test-name-pattern='a language|Copy prefers selected|Actions filters' tests/launcher-renderer-invocation.test.ts
"$nodePath" node_modules/typescript/bin/tsc --noEmit --pretty false
"$nodePath" scripts/build.mjs
playwrightEntry=$(sed -n 's/^# cmd-shim-target=//p' "$HOME/Library/pnpm/bin/playwright-cli")
"$nodePath" scripts/user-raycast-submenu-browser-proof.mjs "$playwrightEntry" --actions
"$nodePath" scripts/user-raycast-submenu-browser-proof.mjs "$playwrightEntry" --actions-light
```

The browser runner writes evidence under its temporary root. Retain only reviewed screenshots and verification records, then remove its disposable output. To repeat the full file selection with the report in place, use the recorded paths in the order tested.

```sh
.stage/node-runtime/bin/node --input-type=module <<'NODE'
import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
const record = JSON.parse(readFileSync('.beads/reports/2027-01-02-launcher-search-audit/checks.json', 'utf8'))
const result = spawnSync(process.execPath, ['--test', '--test-concurrency=3', ...record.suite.files], { stdio: 'inherit' })
process.exitCode = result.status ?? 1
NODE
```
