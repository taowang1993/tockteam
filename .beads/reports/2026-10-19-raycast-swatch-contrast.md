# Live Grid Swatch Contrast and Modern Colors

Grid color swatches now use the existing shared automatic-contrast policy and repaint in place when the launcher theme or skin changes. Modern literal color conversions also reach Grid image tint and confirmation artwork through the shared pure color core. **Full Color/ImageLike, native pixel, guarded Desktop, signed/installed and handoff acceptance remain incomplete.**

## Resulting Behavior

Public raw and dynamic swatches default to automatic contrast. Omitted, explicit undefined and null adjustment select true; explicit false preserves the original native CSS notation. Existing primitive packets without the new flag retain their old native rendering. A supplied light or dark side stands in for the missing side for public Grid swatches and Grid image tint. The private wire still contains two complete literal variants and a Boolean adjustment flag; Host and browser reject orphan flags and mixed image/swatch packets.

Dynamic color data is copied from plain enumerable data descriptors without reading getters. Symbols, custom prototypes, unknown fields, malformed strings and invalid adjustment values are rejected. The browser independently admits the projection and validates both native variants before displaying an opt-out swatch. The one existing owned secondary-text variable remains a semantic alias; arbitrary CSS variables, resources and declarations gain no authority.

The existing document theme cache and observer supply the current launcher colors. A repaint keeps the swatch node and keyboard focus. Session, connection and disposal checks fence stale work. Bad live theme data produces the existing bounded color error; a fresh valid render recovers without clearing unrelated action feedback. No new observer, native effect or dependency was added.

The independent literal parser covers the currently admitted keyword/hexadecimal, RGB/RGBA, HSL/HSLA, HWB, Lab/LCH and OKLab/OKLCH families, including supported percentage axes, hue units, alpha and missing components. It follows the numeric, whitespace and conversion definitions in the pinned [9 October 2026 CSS Color 4 draft](https://www.w3.org/TR/2026/CRD-css-color-4-20261009/). HSL and HWB retain valid out-of-reference-range components through conversion; Lab/OKLab lightness and nonnegative polar chroma use their defined bounds. Final colors use clipped sRGB bytes under TockTeam's existing 3:1 policy. This is not CSS perceptual gamut mapping or Raycast's unpublished pixel algorithm. Resource expressions, relative colors, calc(), color() and arithmetic overflow remain outside this closed grammar. No Tinycast implementation or artwork was copied.

## Confirmed Findings

**Total confirmed findings: 5, all fixed; 0 unresolved.** Three were introduced while developing this slice; two were inherited contract/parser gaps. The missing feature and unavailable GUI checks are not counted as bugs.

1. **P2 — Fixed, introduced: premature HSL/HWB clamping.** In `src/user-raycast-css-color.ts`, early bounds changed valid colors such as `hsl(0 150% 25%)` and `hwb(0 50% 150%)`. Conversion now preserves the required components and clips at the final sRGB boundary. Eight direct normative vectors cover this, because the test-only converter shares the early-clamping defect. RED logs: `/tmp/tockteam-raycast-swatch-modern-hsl-red.log` and `/tmp/tockteam-raycast-swatch-modern-hwb-red.log`; final focused and broader runs pass.
2. **P2 — Fixed, introduced: permissive CSS token spelling.** In `src/user-raycast-css-color.ts` and `src/user-raycast-image-color.ts`, a trailing decimal point and JavaScript's broader Unicode trimming admitted malformed colors. Strict numeric spelling and ASCII CSS whitespace now reject them, including NBSP inside and around a function. RED: `/tmp/tockteam-raycast-swatch-modern-lexical-red.log`; final malformed-input coverage passes.
3. **P3 — Fixed, introduced: multiline functional fallback.** An initial function matcher in `src/user-raycast-css-color.ts` missed newlines, allowing the permissive old parser to handle malformed RGB. The function matcher covers the full bounded body, and `src/user-raycast-image-color.ts` permits fallback only for closed hex/keyword forms. RED: `/tmp/tockteam-raycast-swatch-modern-newline-red.log`; valid multiline RGB and malformed comma/newline cases pass final coverage.
4. **P3 — Fixed, inherited: malformed legacy RGB accepted.** The prior Color 4 runtime path in `src/user-raycast-image-color.ts` accepted `rgb(1, 2 3)`. The new strict comma/space grammar rejects it before canonicalization. RED: `/tmp/tockteam-raycast-swatch-modern-red.log`; final core and broader checks pass.
5. **P3 — Fixed, inherited: explicit undefined rejected by types.** The color types in `src/user-raycast-image-color.ts` and `src/user-raycast-alert-contract.ts` omitted the SDK's explicit undefined adjustment value under exact optional-property checking, although runtime normalization already handled it. The type unions now match the pinned SDK contract. RED: `/tmp/tockteam-raycast-swatch-optional-type-red.log`; final direct repository compiler exits 0.

## Verification

Source commits: `7c70f277`, `815c71ea`, `b29081ae` and `01c96d38`. Ten source/test paths differ from `b3e80200`; no dependency, lockfile, launcher or native source changed.

Root final focused selection: **164/164 passed**, exit 0, in `/tmp/tockteam-raycast-swatch-final-focused-root.log`. Direct repository compiler: **exit 0**, in `/tmp/tockteam-raycast-swatch-final-typecheck.log`. The modern core has four tests: a fixed 38-sample reference corpus, eight endpoint checks, eight direct HSL/HWB range vectors, and strict invalid-input cases. RGB reference agreement allows one byte; alpha must match exactly. The test-only oracle is the already installed `@asamuzakjp/css-color@5.1.11` reached through workbench jsdom. It is not a product dependency or an authoritative substitute for the specification.

The Grid DOM file passes **29/29**, including all eight current theme/skin palettes, every admitted family, default/true/null/false/transparent colors, one-sided variants, packet/descriptor abuse, focus/node retention, disposal, error ownership and recovery. The actual offline first-party child/Host file passes **2/2** and now sends **21 items**: the previous 17 image/tint cases plus four swatches. Actual received props reach the browser helpers, checking canonical Host color, live same-node repaint and native modern-color opt-out. Item count is not test count.

Independent review applied the review skill and all three mandatory references: simplification, security/hardening and performance. It reviewed all ten paths at `01c96d38ea415ca8d972331bee87ebcee7e791a7`, tree `413e2d476728edbfe6cbf2eceac12f6c50c10906`, found the first two issues above and verified their fixes. Its final focused run passes **42/42**, exit 0. Root checked its ten hashes against current bytes and the reviewed Git tree. Evidence: `/tmp/tockteam-raycast-css-color-grid-review-final-2.log`, `/tmp/tockteam-raycast-css-color-grid-review-final-2-hashes.txt`, `/tmp/tockteam-raycast-css-color-grid-review-final-2-cleanup.json` and `/tmp/tockteam-raycast-swatch-independent-review.json`. It reviewed root's compiler result; it did not independently rerun the compiler. An earlier 37-test review run passed, but its shell wrapper failed while recording IDs; that outer wrapper remains excluded from captured-root proof. Its recorded fixture stopped.

Final broader selection: **1,855 passed, 27 skipped, 1,882 total, zero failed or cancelled**, exit 0, over **211 files**. Log: `/tmp/tockteam-raycast-swatch-final-broader.log`; exact prelaunch hash selection: `/tmp/tockteam-raycast-swatch-final-broader-manifest.json`. The captured root group/wrapper were **68849/68845**. The manifest still matches. Focused, independent and broader counts overlap and are not additive.

The minified browser Grid image helper grows from **39,349 to 42,415 bytes**, **+3,066 bytes**, with **14 to 15 inputs**. The isolated Raycast view grows from **195,558 to 198,890 bytes**, **+3,332 bytes**, with **1,638 to 1,640 inputs**. Both have zero externals. These before/after checks use identical esbuild options and `write: false`; the service stops in finally. They measure these entry bundles, not the whole launcher or native responsiveness. Receipt: `/tmp/tockteam-raycast-swatch-browser-graph.json`.

The private first-party API retains **18 inputs and five existing externals**, excluding the color runtime and test converter. Its compiled hash is `8ead4277a86633a297ffd75f1e51e0f5240831664ca1e15628a51316b0a0b2a4`. Existing Color runtime notices remain retained; broader packaging/build-contract tests pass. The ledger now has **213 matching source pins and 37 unique requirement groups**. Source/hash audit: `/tmp/tockteam-raycast-swatch-source-audit.json`. Only `tockteam-qwzg.8.18` closes at its bounded source/DOM/offline-child scope; parent and full Goal/audit flags remain open/false.

Cleanup checked **523 logs**, **24,524 cumulative diagnostic group IDs**, **39 captured root groups, 34 wrappers and 47 worker PIDs**. All **861 current-run diagnostic groups** and all captured roots/wrappers/workers are stopped; all **38 recorded temporary API roots** are absent. **18 historical numeric group IDs have since been reused**: their prior owned processes had already returned ESRCH, none is a surviving current verification fixture; inspection found later processes, including system services and short-lived inspection wrappers. They were not signaled. Thus this report does not claim every historical numeric ID is currently absent. Evidence: `/tmp/tockteam-raycast-swatch-cleanup.json` and its linked group inspection/history receipts.

Unrecorded outer focused/review wrappers, the historical unavailable 107-group audit and the earlier uncaptured package-manager setup incident remain excluded from captured-root/tree proof. A test authoring theme-state leak and an underflow expectation were corrected; neither is a product finding. No Electron app, browser or application server was launched for this checkpoint.

Exact root checks:

```sh
NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node --test --test-concurrency=4 --test-timeout=90000 \
  tests/user-raycast-{builtin-images,emoji-images,owned-glyphs,build,svg,image-color,image-color-modern,image-browser-palette,image-tint,grid-content,grid-images}.test.ts \
  tests/user-raycast-alert-{artwork,artwork-channel,image-document,document,desktop,session,runtime,main}.test.ts
NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node node_modules/typescript/bin/tsc --noEmit
git diff --check
```

The broader run reuses the existing direct-Node selection runner through `/tmp/tockteam-raycast-swatch-broader-run.mjs`, adding a before-launch hash manifest. It selects `tests/user-raycast-*.test.ts` plus the five retained trusted-Raycast contract files. No package-manager wrapper was used in this continuation.

## Remaining Acceptance

Full Color formats and deprecated Color.Brown, remote/Finder file icons, other collection/accessory/Detail/action/picker ImageLike and markdown-image behavior remain open, alongside the rest of the 37-group handoff. Canonical byte clipping and DOM focus checks do not establish native color/gamut/pixel, keyboard, accessibility, signed-package, installed-app or human acceptance.

This chat has no supported extended-display guard. No raw browser/Electron launch, user-app attachment, new display inventory/refusal claim or screenshot was made. Coordinated product build/stage and the permitted installed smoke remain open. The installed app was not changed; restart Electron after a later verified build/install.

This continuation used direct Node/compiler checks and authorized private first-party fixture packaging. It performed no product build/stage/install, worktree, push, actual native/account/clipboard/OS-input or Keychain operation. The full Goal and requirement-audit completion flags remain false.
