# TockLauncher Menu Focus and Screenshot Audit

January 2, 2027 · `tockteam-469u` · Reviewed through `92933284`

**4 confirmed findings.** One affected the launcher. Three affected the way we test it. All four have local fixes. The [verification record](proof.json) includes 13 comparisons before and after changes, source and image hashes, test results and separate release checks.

1. **Medium — The menu could hide which action was focused.** Clicking back into the search field in **Kaomoji Search** and reopening **Actions** with Command–K left **Paste in Active App** focused with no outline. Pressing Return could invoke it without a visible selection. The [menu item style](../../../plugins/skins/src/client/tailwind.css) now follows actual focus. With the earlier style, the same browser check failed on the first action. It now sees a solid two-pixel outline around that action, then around **Copy to Clipboard** after pressing Down Arrow. Neither command ran. Both appearances passed.
2. **Medium — Old capture commands could give misleading results.** The [Kaomoji](../../../scripts/trusted-raycast-kaomoji-electron-proof.mts) and [Can I Use](../../../scripts/trusted-raycast-can-i-use-electron-proof.mts) tools launched their own windows at the overlay size. During migration, calling the old files directly could also exit successfully without a screenshot. The [installed runner](../../../scripts/launcher-installed-smoke.mjs) now owns both scenes. [Extension Settings](../../../scripts/launcher-extension-settings-proof.mts) uses a guarded display session. [First use and preference navigation](../../../scripts/user-raycast-submenu-browser-proof.mjs) use the isolated browser. All five old standalone invocations now fail with directions to the appropriate runner. Local tests cover launch restrictions, file identity, the screenshot list and cleanup. Live Mac coverage is listed separately below.
3. **Low — A screenshot could move a menu away from its control.** Enlarging the capture area scrolled the **Can I Use** form back to the top. The **Brief Mode** menu stayed where it was. The [shared framing helper](../../../scripts/launcher-bundled-visual.mjs) now fixes the content size before resizing, then restores the layout even if a capture fails. The sample form stayed scrolled by 47 pixels before, during and after capture.
4. **Low — The collection test could time out on the wrong button.** The [Mac dropdown test](../../../tests/user-raycast-search-dropdown-runtime.test.ts) looked inside a row for **Open Default List Choices** after the primary button moved to the footer. It now selects the required row, waits for selection and checks the current enabled footer button. The previously failing case and all seven other cases in that file passed.

## Visual Review

I compared the [launcher reference](../../../.agents/uiux/tocklauncher/tocklauncher.html) with the production renderer using sample data. The 15 faces use the reference’s five-column arrangement. **Happy** stays selected while the lower-right menu shows which action Return will run. The menu stays above the footer. The **Brief Mode** list opens just above its control with **No** checked. The form is intentionally scrolled so its top icon is partly clipped.

Each image uses a 1512 × 949 viewport at 2×, a 750 × 475 launcher at (381, 237) and no custom skin. These are browser captures. The [earlier search audit](../2027-01-02-launcher-search-audit/report.md) covers copying a text selection and preserving a filtered command during language updates.

- [Kaomoji Search in Dark Mode](captures/kaomoji-actions-dark.png)
- [Kaomoji Search in Light Mode](captures/kaomoji-actions-light.png)
- [Brief Mode in Light Mode](captures/brief-light.png)

## Verification

- **Local tests.** At `92933284`, all 1,683 tests in 160 launcher files passed. The project and strict screenshot type checks passed. The root suite at `38e8cbcf` passed 8,066 and skipped 53 with zero failures. The 208 ordinary build outputs matched across both revisions. Later changes affected the verification tools, fixtures, tests and documentation.
- **Conditional tests.** Separate runs passed 350 tests with some overlap. They covered 41 of the 53 skipped cases on this Mac. Eight have earlier Linux results only. Four stayed outside this run, two unrelated handoff checks and two full Google Translate checks. The 77 Linear tests used a simulated provider. No account, inbox or permission changed.
- **Keyboard behavior.** In 676 rounds, the menu opened 338 times from the keyboard and 338 times from its button. The runner checked the selected result and filtered action across desktop language updates, with pauses from 20 milliseconds to 24.53 seconds. Return ran exactly the selected sample command in 542 rounds. Escape canceled 134 times. No unintended action fired. All 14 baseline **Actions** images matched the earlier captures byte for byte.
- **Mac package.** The ad hoc signature passed verification. All 150 packaged files matched. The inventory included 66 assets, notices and three child runtimes. The Mac was locked, so the test removed the build without opening the app.
- **Safety.** The installed capture tools check process ownership, display restrictions, expected files and page state. Redirected profile paths fail verification. Browser tests preserved the home directory, used a mock Keychain, observed no outside requests and retired the server, browser and socket. Results use simulated commands and leave the system clipboard alone.
- **Maintenance and performance.** The browser and installed checks share their existing runners. The focus fix is CSS only. No extra listener or background task runs in the launcher. The pauses in the keyboard checks are test inputs. No startup or rendering speedup is claimed.

## Outstanding Verification

The Mac locked before the signed Desktop could open. Verification of the installed **Actions**, **Kaomoji Search**, **Can I Use** and **Extension Settings** screens still requires an unlocked Mac and the extended display. The capture migration stays open until the native checks and cleanup pass.

The [earlier CI run](https://github.com/taowang1993/tockteam/actions/runs/53225416054) and [27 installation records](https://github.com/taowang1993/tockteam/actions/runs/53225453244) cover `4b68e9fd`. Both installation freshness and release validation correctly reject those records for the newer runtime. Package, version, coverage and UI checks passed locally. No release was approved or published.

## Reproduction

Use a disposable checkout with the repository’s staged Node runtime, dependencies and pinned Playwright CLI. After the build, the following commands exercise the shared checks. Review the captures and retire the temporary output after the run. The [verification record](proof.json) gives the full ordered file selection under `launcherSuite.command` and the conditional test inputs under `additionalTests`. Values in angle brackets identify private test resources.

```sh
nodePath=.stage/node-runtime/bin/node
"$nodePath" scripts/prepare-core-tests.mjs
"$nodePath" scripts/build.mjs
"$nodePath" node_modules/typescript/bin/tsc --noEmit --pretty false
"$nodePath" --test --test-concurrency=2 --test-reporter=tap tests/launcher-visual-proofs.test.ts tests/trusted-raycast-focus-proof-client.test.ts tests/launcher-control-styles.test.ts tests/trusted-raycast-renderer.test.ts
playwrightEntry=$(sed -n 's/^# cmd-shim-target=//p' "$HOME/Library/pnpm/bin/playwright-cli")
"$nodePath" scripts/user-raycast-submenu-browser-proof.mjs "$playwrightEntry" --first-use
"$nodePath" scripts/user-raycast-submenu-browser-proof.mjs "$playwrightEntry" --preference-keyboard
"$nodePath" scripts/user-raycast-submenu-browser-proof.mjs "$playwrightEntry" --actions
"$nodePath" scripts/user-raycast-submenu-browser-proof.mjs "$playwrightEntry" --actions-light
```
