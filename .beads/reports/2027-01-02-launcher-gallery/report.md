# TockLauncher Visual Review

January 2, 2027 · [Open the gallery](../../../.agents/uiux/tocklauncher/tocklauncher.html) · [Verification record](proof.json)

The December 18 page had 153 states. The refreshed page has **234 states in 19 sections**. Choose **Added States** for the 81 additions or **Changed States** to compare a selected appearance. A difference means that the screenshot bytes changed. It does not indicate a defect.

- **219 states** each have a light and a dark example. The capture uses the current renderer, settings components and dialogs with offline fixtures. It fixes sample dates and identifiers for stable comparisons.
- **15 Mac menus** retain their original capture dates and dimensions. Four also appear in **Linear**. The test records cover [shared icons](../2026-12-18-raycast-menu-icons/manifest.json), [menu actions](../2026-12-19-raycast-mac-menu-actions/result.json) and [the sample inbox](../2026-12-31-launcher-release-verification/installed-linear-samples.json).
- **Linear** has 53 examples covering all 14 commands. The nine read-only views use saved sample data from the offline worker. The form examples use the current offline command test. The confirmation examples decline changes. The menu screenshots use sample notifications.
- **Mac Permissions** contains five labeled previews with the launcher's wording for three Finder outcomes, selected text and paste. No system prompt opened and no permission changed.
- **Before & After** preserves all 153 December baselines and 151 earlier comparisons. Choose **Since Dec 18** or **Through Dec 18** to switch periods. Since December 18, 63 light and 36 dark images changed across 63 states. **Light & Dark** includes a state if either appearance changed.

The reference covers the [listed states](../../../scripts/launcher-gallery/catalog.json) and [recorded Mac menus](../../../scripts/launcher-gallery/native.json). It does not enumerate every extension, permission dialog, language, theme, data combination or transient frame. No account, clipboard, live service or native permission interface is needed to refresh it.

## Browser Checks

The local file opened offline in an isolated Chromium session. All 840 referenced PNGs decoded at their recorded sizes. The new full-screen captures used 1512 × 949 CSS pixels at 2×, with no skin. The browser checked search, section filters, both comparison periods, theme switching, keyboard navigation, focus recovery, zoom and narrow layouts down to 320 CSS pixels. All 16 focused checks and the TypeScript check passed. Two complete refreshes produced matching samples, including one that used only the images in the checkout. Reopening the file at its final path produced the same five screenshots as the staged review. No browser errors or remaining browser processes were recorded.

[Added States](added-dark.png) · [Linear](linear-dark.png) · [Mac Menus](mac-dark.png) · [Mac Permissions](permissions-light.png) · [Before & After](comparison-dark.png)

## Repeat the Refresh

Run from the repository root with Node 24, the project's installed dependencies, the prepared DSH runtime under `.stage/dsh-runtime`, Playwright, Chromium and `playwright-cli` on the path. The capture uses `PLAYWRIGHT_PACKAGE` for an external Playwright package.json and `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` for a specific headless Chromium executable when those tools are installed separately. The January 2 run used Playwright CLI 0.1.27 and Chromium 155.0.8059.12.

```sh
node scripts/launcher-gallery/refresh.mjs
```

By default the command builds a disposable gallery, verifies it in the browser, then removes it. To update the local page after verification, use `--write`. Add `--report YYYY-MM-DD-launcher-gallery` with a new dated folder name for a fresh proof. The gallery should have no uncommitted edits when starting a write. The refresh preserves the original files and switches the HTML only after verifying its references.

The first import used `--native-dir` with the 15 verified samples. Subsequent runs use the checked-in copies. The final run and focused checks used these commands.

```sh
env -u TOCKTEAM_LINEAR_GALLERY_FORMS TMPDIR=/private/tmp node scripts/launcher-gallery/refresh.mjs --report 2027-01-02-launcher-gallery --write
env -u TOCKTEAM_LINEAR_GALLERY_FORMS -u TOCKTEAM_LINEAR_OUTPUT -u TOCKTEAM_LINEAR_BROWSER_CLI node --test tests/launcher-gallery.test.ts tests/launcher-gallery-proof.test.mjs tests/user-raycast-linear-commands.test.ts
node_modules/.bin/tsc --noEmit
git diff --check
```

To add an example, update the corresponding scene and the [capture catalog](../../../scripts/launcher-gallery/catalog.json). Edit the [HTML template](../../../scripts/launcher-gallery/index.html) for page changes. The gallery test checks the generated page against this template and verifies the image files, including the previously archived screenshots.
