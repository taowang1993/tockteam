# SVG Presentation Normalization

Source: `b217d682f7501c9358d0abb69e261f0aab07ab02`. Beads: `tockteam-qwzg.8.14.13.3`; parent SVG issue remains open. All25 admitted presentation fields now become bounded typed paint, stroke, clip/mask, color and font data. Attributes precede inline declarations; valid later declarations and important priority apply, while invalid overrides preserve earlier valid values. CSS-wide tokens, relative lengths, group opacity and family identity remain explicit for the drawing consumer.

One bounded quote/parenthesis-aware splitter now serves Host/browser source admission, palette rewriting and style normalization. It preserves semicolons and color-like text inside quoted font names. Existing source/resource restrictions remain. Font semantics follow [CSS Fonts4](https://www.w3.org/TR/css-fonts-4/#font-family-prop), [custom identifiers](https://www.w3.org/TR/css-values-4/#custom-idents) and [cascade tokens](https://www.w3.org/TR/css-cascade-5/#revert-layer). Case-insensitive literal units extend the earlier value checkpoint.

Public RED/GREEN covered priorities, bounds, stroke/reference/text values, font identity, uppercase units, quoted declarations and the existing owned emoji SVG. Final broader check: **89/89 passed**, no skips/failures; final noEmit **exit0**. Independent reviews A/B/C passed14/21/23 at their respective checkpoints; counts overlap. C reviewed final11 changed paths and found0 open findings. Parent applied all three required review references.

**Total confirmed findings:5, all fixed before commit;0 open.**

1. **P2** — Quoted semicolons rejected valid admitted font data or split color-like text inside a literal font name. Affected: `src/user-raycast-svg-content.ts`, `src/user-raycast-svg-palette.ts`, `src/user-raycast-svg-style.ts`. Fixed; shared splitter, Host and JSDOM regression, independent A→B→C.

2. **P2** — Initial string-only family output lost the difference between quoted literal serif and the generic serif family. Affected: `src/user-raycast-svg-font-values.ts`. Fixed; tagged literal/generic entries, behavioral RED/GREEN.

3. **P2** — Misclassifying emoji as a generic token rejected the existing owned Apple Color Emoji / Segoe UI Emoji fallback chain. Affected: `src/user-raycast-svg-font-values.ts`. Fixed; actual owned emoji SVG and literal-list RED/GREEN, independent C.

4. **P3** — Initial font parser rejected valid tabs between unquoted family-name words. Affected: `src/user-raycast-svg-font-values.ts`. Fixed; helper GreenA failure and GreenB regression.

5. **P3** — Dynamic-import catch in initial test scaffolding failed noEmit and could conceal import failures. Affected: `tests/user-raycast-svg-font-values.test.ts`. Fixed; static imports; final noEmit0.

The initial helper expectation `XLarge` was corrected to `X-Large`; this was a fixture mistake, excluded from findings and behavioral RED. Exact final commands:

```sh
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-svg-style-regression-20261020-c --test --test-concurrency=2 --test-timeout=90000 tests/user-raycast-svg.test.ts tests/user-raycast-svg-document.test.ts tests/user-raycast-svg-path.test.ts tests/user-raycast-svg-geometry.test.ts tests/user-raycast-svg-color.test.ts tests/user-raycast-svg-values.test.ts tests/user-raycast-svg-font-values.test.ts tests/user-raycast-svg-style.test.ts tests/user-raycast-svg-declarations.test.ts tests/user-raycast-image-browser-palette.test.ts tests/user-raycast-image-color.test.ts tests/user-raycast-image-tint.test.ts tests/user-raycast-menu-artwork.test.ts tests/user-raycast-grid-content.test.ts tests/user-raycast-grid-images.test.ts tests/user-raycast-image-resource-fallback-core.test.ts
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-svg-style-types-20261020-d node_modules/typescript/bin/tsc --noEmit --pretty false
/Users/taowang/projects/tockteam/.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-svg-style-independent-20261020-c --test --test-concurrency=2 --test-timeout=90000 tests/user-raycast-svg-declarations.test.ts tests/user-raycast-svg-style.test.ts tests/user-raycast-svg-font-values.test.ts tests/user-raycast-svg-values.test.ts tests/user-raycast-image-browser-palette.test.ts
```

The JSON proof pins11 changed files, imported helpers,24 parent/helper run artifact sets, historical A/B and final C review receipts. All **597 current ledger pins** match. Once-only parent custody checked72 exact wrapper/root/group identities stopped; reviewer C checked its own two identities stopped. The broader selection includes a real first-party Grid child and temporary runtime builds, with fixture-owned cleanup, plus JSDOM. It is not purely in-process verification. No historical process probes were repeated.

Unverified: complete scene/reference expansion, inheritance/layout, native schema/admission/drawing/pixels/fonts, real browser screenshots, Electron/signed/installed/human acceptance and remaining compatibility scope. No supported extended-display guard tool was available; no display inventory or GUI launch occurred. No new dependency/runtime, third-party extension execution, native/account/Keychain/clipboard/OS-input effect, installed/profile change, worktree or push occurred. Screenshot evidence remains pending. After a later approved build/install, restart Electron to see completed UX changes; the installed app is unchanged.
