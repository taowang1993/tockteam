# Inline SVG Image Colors

Passive SVG artwork now resolves the nine SDK `raycast-*` color names from the selected image palette. Confirmation dialogs use their captured theme; Grid artwork follows the live launcher theme and skin. This advances the pinned appearance behavior, while **full ImageLike, actual guarded Desktop, installed-app and handoff acceptance remain incomplete**.

## Resulting Behavior

The existing color parser and TockTeam 3:1 contrast policy now live in a pure color module. The Host wrapper owns theme/skin lookup; the browser receives no Host, filesystem, asset-reader or built-in-artwork dependency. Both produce the same frozen nine-token palette from the mode, primary/secondary text colors and opaque overlay background. Existing raw/dynamic tint, null, alpha, ASCII-case and canonical RGBA behavior remains covered. This is TockTeam's stated contrast policy, not Raycast's unpublished pixel algorithm or a claim of complete CSS Color support.

Substitution changes only `color`, `fill`, `stroke` and `stop-color` paint values, including those properties in an inline style. Local URL fallback paints and CSS priority are preserved. IDs, href/local gradient references, text, font names, geometry and unrelated attributes stay literal. Unknown color names are not manufactured. A palette accepts exactly the nine known names with canonical RGBA bytes, snapshots descriptors without reading getters, and freezes its copy.

The child still sends theme-neutral bounded passive SVG data. Node and browser independently retain the existing XML/resource/geometry/depth/node limits. The browser validates an isolated XML document, never inserts that SVG into the UI, clones it for a selected palette, and emits bounded base64 image data before any CSS mask assignment. Node confirmation preparation uses the same paint substitution during canonical serialization. Invalid palettes cannot supply URLs or CSS declarations.

The browser keeps one current palette per document and at most one resolved palette per prepared source. Its key follows the launcher theme owner's root inline properties and skin metadata; `applyLauncherTheme()` writes those properties synchronously. A palette-only change repaints the selected fallback rather than restarting its failed primary. A light/dark variant change starts that variant's primary. Fresh image identities, generation/session/connection checks and disposal fences reject late errors. Keyboard focus stays on the same row. Malformed live palette data produces bounded image feedback; a fresh valid render recovers.

All eight current theme/skin combinations are source/JSDOM checked. Actual approved first-party commands exercise both asset and inline SVG through the child and Host, then consume their real Grid properties. A startup confirmation resolves its selected fallback through the existing pipe, preserves neutral child data, and uses the captured palette in its document. Gradient/style tokens are colored while IDs, local references and literal titles survive. No new third-party extension was executed.

The existing `color@4.2.3` dependency is reused, without an installation or lockfile change. Exact packaged licenses are retained for `color@4.2.3`, `color-convert@2.0.1`, `color-string@1.9.1`, `color-name@1.1.4`, `simple-swizzle@0.2.4` and `is-arrayish@0.3.4`. Root notices include their full texts with normalized Markdown line endings. Private copied license files retain upstream bytes and versioned filenames. XML/Lucide notices and the artwork inventory remain intact; the private child does not import the color runtime.

## Confirmed Findings and Fixes

**Confirmed development/source findings: 2. Both are fixed.** Planned missing palette support, test setup and remaining native gates are not counted as bugs. No installed-app failure is claimed.

1. **P2 — A malformed live palette escaped the image failure path.** Impact: a theme update could raise an uncaught MutationObserver exception and leave the previous image instead of bounded feedback. Affected path: `src/user-raycast-grid-image-renderer.ts`. Status: palette-triggered repaint and fallback preparation use the existing failure channel and invalidate stale request events. The behavioral RED recorded a window error; GREEN verifies no uncaught error, visible failure and recovery on a valid new render. Logs: `/tmp/tockteam-raycast-svg-palette-grid-error-red.log` and `-green.log`.
2. **P2 — Accepted CSS paint forms were left unresolved.** Impact: uppercase/mixed-case local `URL(...)` fallbacks and inline `!important` retained invalid `raycast-*` paint names. Affected path: `src/user-raycast-svg-palette.ts`. Status: independently reproduced, then fixed with case-insensitive local URL function matching and style-only CSS priority preservation. The fix does not admit external URLs. Regression covers `url`/`URL`/`Url` and both priority spellings. Logs: `/tmp/tockteam-raycast-svg-palette-css-forms-red.log` and `-green.log`.

The color extraction was a behavior-preserving refactor: its existing five tests passed before extraction, then the pure core and wrapper passed seven. An agent's standalone test-file compiler invocation lacked the repository Node declarations; the actual repository no-emit compiler subsequently passed. That setup invocation is not a source finding or a waived check.

## Verification

Source commits: `2842605b` (pure color/SVG foundation), `6125af9d` (CSS paint forms), `b0f00ee9` (retained runtime notices), `53161809` (captured/live palette presentation).

Root final focused selection: **152/152**, exit 0, `/tmp/tockteam-raycast-svg-palette-final-focused-root.log`. Direct compiler: exit 0, `/tmp/tockteam-raycast-svg-palette-final-typecheck-root.log`. Real child selection: **8/8**, `/tmp/tockteam-raycast-svg-palette-child-proof.log`. Notice test: **1/1**, `/tmp/tockteam-raycast-svg-palette-notices-green.log`. Counts overlap and are not additive.

Palette feature REDs show raw pseudo-colors retained in canonical SVG, missing captured document colors and missing live Grid colors: `/tmp/tockteam-raycast-svg-palette-red.log`, `-document-red.log` and `-grid-red.log`. Source/DOM GREENs and the later 152-check selection cover these paths. The separate notice inventory failed before retention, then passed after it.

The isolated Grid image helper's minified browser bundle grows from **8,861 to 38,345 bytes** (**+29,484 bytes**), with **3 to 14 inputs** and no externals. The new graph includes the reused pure color runtime but excludes Host theme/skin modules, filesystem, asset readers and the artwork table. This is a measured helper-bundle delta, not whole-launcher or native timing evidence. Graph receipt: `/tmp/tockteam-raycast-svg-palette-browser-graph.json`. Exact API and alert-preload boundary tests remain in the focused/broader selection.

Independent review applied the review skill and all three references: simplification, security/hardening and performance. It reviewed `29628a7a..53161809` (18 paths), independently reproduced finding 2, and passed **58/58** after its fix. **Zero confirmed source findings remain.** Its final log, exact file hashes and cleanup receipt are `/tmp/tockteam-raycast-palette-menu-review-final-03.log`, `.sha256` and `.json`. Root verified every reviewed hash against both current bytes and commit `53161809ce6e2f91fae5bb10dbaa7280c6deeaf0`, tree `1d428c0cbc5e8c2258999429292c7719df0bf64c`.

The final broader run passed **1,843**, with **27 skipped**, **1,870 total**, **zero failed or cancelled**, exit 0, across **210 files**. Log: `/tmp/tockteam-raycast-svg-palette-broader.log`. The manifest `/tmp/tockteam-raycast-svg-palette-broader-manifest.json` records the selection, counts, hashes and captured root group 58759/wrapper 58758. All 210 selected file hashes still match. These counts overlap the focused and independent checks.

The compatibility ledger now has **210 matching unique source pins and 37 unique requirement groups**. Both Goal completion and full requirement-audit completion remain false. Source/tree verification is recorded in `/tmp/tockteam-raycast-svg-palette-source-audit.json`. Only `tockteam-qwzg.8.16` closes at its stated source/DOM/first-party-child acceptance scope; its parents and actual visual/native/installed acceptance remain open.

The cumulative available-record audit checked **486 logs, 22,268 distinct diagnostic groups, 29 captured root groups, 26 wrappers and 38 worker PIDs**: all recorded process checks returned `ESRCH`. All **35 recorded temporary API roots** are absent. Receipt: `/tmp/tockteam-raycast-svg-palette-cleanup.json`. This includes both independent palette review runs and the terminal broader run. Unrecorded outer focused/review wrappers, the historical unavailable 107-group audit and the earlier uncaptured package-manager setup incident remain excluded from captured-root/tree proof. No Electron app, browser or application server was launched for this checkpoint.

Exact root focused checks:

```sh
NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node --test --test-concurrency=4 --test-timeout=90000 \
  tests/user-raycast-{builtin-images,emoji-images,owned-glyphs,build,svg,image-color,image-browser-palette,image-tint,grid-content,grid-images}.test.ts \
  tests/user-raycast-alert-{artwork,artwork-channel,image-document,document,desktop,session,runtime,main}.test.ts
NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node node_modules/typescript/bin/tsc --noEmit
git diff --check
```

The broader selection used the existing disposable non-browser runner `/tmp/tockteam-raycast-toast-independent-broader-run.mjs`, with prefix `tockteam-raycast-svg-palette-broader`; it runs the direct Node test command over `tests/user-raycast-*.test.ts` and the five retained trusted-RayCast contract files. The manifest records its exact 210-file selection. No second broader run was needed after the stable reviewed source.

## Remaining Acceptance

The pinned SDK declares deprecated `Color.Brown` as a namespace `Color.Dynamic`, separate from its nine enum literals. Its exact runtime tuple remains unestablished in the retained inert SDK reference and official public documentation; this checkpoint does not invent one or declare the requirement excepted. Full color formats, Grid custom tint/swatch adjustment, remote and Finder file-icon sources, rich collection/Detail/actions/picker image presentation and full SDK/type fidelity remain open.

Actual SVG/emoji/font/fallback pixels, accessibility and native focus/keyboard behavior, exact screenshot geometry, Electron/signed-package loading, final coordinated build/stage, one permitted installed smoke and human acceptance remain unverified. This chat exposes no supported extended-display guard. No raw launch, user-app attachment, fresh display-inventory/refusal claim or screenshot was made.

The full 37-group requirement audit and remaining handoff work stay open in the compatibility ledger. The installed app was not updated. Restart Electron after a later verified build/install. This continuation used direct Node/compiler commands, first-party offline children, simulated views and isolated fixture packaging. It did not run a package-manager wrapper or repeat the earlier uncaptured dependency-setup incident. No product build/stage/install, worktree, push, actual native/account/clipboard/OS-input or Keychain operation was performed here.
