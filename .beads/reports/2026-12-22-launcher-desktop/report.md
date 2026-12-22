# TockLauncher Desktop Checks

December 22, 2026 · Local revision `88786886` · [Screenshots](review.html) · [Test Results](checks.json) · [Offline Verification](verify.py)

**The launcher stayed usable after canceling a quit with invalid settings.** Two independent Desktop runs completed. The test made a new invalid edit before checking **Discard and Quit**. Each run closed three app instances normally, delivered two additional launch requests and left no owned process or test profile.

## Confirmed Findings

Five findings were fixed. Three affected the product and two affected the test.

1. **High · Quitting could leave the app open with its services unavailable.** In `src/main.ts`, shutdown had already removed the launcher and settings handlers when unsaved changes blocked the window from closing. The workbench now resolves a quit request before teardown. In [the confirmation dialog](quit-settings.png), **Keep Editing** kept the exact invalid text and both services responded. Escape then offered **Discard and Leave**. On a separate draft, **Discard and Quit** exited normally. The tests cover rejection of an out-of-date approval. Fixed in `29012cea` with `src/launcher-settings-draft-boundary.tsx`, `src/launcher-window-contract.ts` and `src/launcher-i18n.ts`.
2. **Medium · A new search could run the wrong action.** The generic **Search Files** result reused the same ID across queries in `src/launcher-contract.ts` and `src/launcher-file-search.ts`. It [kept the highlight](search-before.png) when **Quick Formatter** became the top match. Changing the query now [selects the new top result](search-after.png). The test also covers the selection on a same-query refresh. Fixed in `bb157253`.
3. **Medium · Old Desktop checks could miss the intended controls.** The route and control assumptions in `scripts/launcher-electron-smoke.mjs` had drifted from [onboarding](startup.png), Settings and the launcher. The test now waits for the visible view and active dialog controls, checks both quit choices and exercises reset. Both runs passed with the revised script in `88786886`.
4. **Medium · The Desktop test could wait on a closed page.** Pending and subsequent requests in `scripts/launcher-electron-smoke.mjs` now fail when a connection closes. The regression in `tests/launcher-integration.test.ts` failed first and then passed with `88786886`.
5. **Low · Theme changes could leave the wrong command icons.** In `src/launcher.ts`, visible icons in the results and footer now update in place. I checked [Navy](navy.png) and [Light](light.png) with **Quit TockTeam** selected. The tests cover compact and detailed layouts. Fixed in `34884efc`.

## Scope and Limits

The screenshots show the actual development windows in an isolated profile on a secondary display. Each image is 3024 × 1898 pixels from a 1512 × 949 CSS viewport at 2×. The default is dark with no active skin. The separate Navy and Light images use the indicated appearances. The earlier search image is an intermediate build that includes the icon fix. Each capture had a visible document and no recorded page errors. I inspected all six. The repeat kept the startup check and omitted the extra scene captures.

The supervised runs staged `2b940000` with the 13 changed paths. The test validated the 12 product and test files, installed the smoke script with the isolation hooks and compared all 208 distribution files with a build from `88786886`. The app used a mock keychain and clipboard, a test shortcut and an isolated profile. No app window had focus at the 86 recorded checkpoints. The harness requested quit through the browser connection. It intercepted the native restart request and started the same executable on the same temporary profile. That checks the replacement session and data reset. Native OS relaunch and physical menu input remain separate.

The six development batches include 22 attempts. Twenty were diagnostic attempts, including an early check against a control that was still animating and a supervisor that counted the two toggle helpers as app exits. Only the two fully observed runs were accepted. All 22 attempts have cleanup records. The separate signed installation check, platform support and final release decision are outside this Desktop test.

## Verification

Five targeted invocations first reproduced seven failing assertions. After the fixes, the focused suite passed 231 tests. TypeScript passed. The full local CI command ran 1,109 files, with 7,899 passing tests, 49 skipped and zero failures. Focused and preflight runs overlap the full suite and are counted separately.

[Exact commands and exit statuses](checks.json) are recorded under `regressions` and `tests`. The Desktop command used an isolated launch wrapper. Avoid running that command directly in a normal profile. To check the saved evidence from the repository root without opening the app, run

```sh
python3 -IB .beads/reports/2026-12-22-launcher-desktop/verify.py
```
