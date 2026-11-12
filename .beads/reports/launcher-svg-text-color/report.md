# SVG Text Color Glyphs

Source commit: `606f8ebba8a5ef0c5e7963769ea17bd40d4d5ec4`. This completes the bounded color-glyph source and fixed native-artwork checkpoint on top of basic pipeline `42c7259b09449b0ca29264b59431635c2697f8a5`. Full text, SVG, SDK, packaged/native-menu and human acceptance remain open.

The renderer preserves intrinsic palette colors while supplying SVG solid or gradient foreground paint. Source fill/stroke opacity applies once; gradient-stop alpha affects the foreground brush. Color text uses its actual font, glyph placement and ink bounds. Clip paths receive raw glyph alpha; luminance masks retain RGBA colors. The shaper does not allocate a bitmap. Fixed 32px gradient/coverage surfaces are reserved before drawing.

## Validation

- 19 distinct checks passed, zero skips: 117 synthetic vectors, 192 native cases (177 SVG cases, 11 CoreText A references and 4 color references), plus 17 related checks across 16 files. The 117-vector outline pass came from a cohort whose native compilation failed; the later native pass is its explicit replacement, not promotion of that failed cohort.
- Full TypeScript noEmit passed with empty output. The full production bridge compiled for arm64 and x86_64/macOS 12, 1448384 bytes, SHA-256 `2359d4879d27c6b49db49ca316c5453c5fc404cf5a72a67bd4111ef6f9201e28`; it was never loaded and its private root was removed.
- Raw-alpha clipping and sRGB luminance-mask alpha each differ by zero pixels from the direct CoreText palette reference. A 916-byte wholly first-party COLRv0/CPAL font verifies solid/gradient foreground colors, source and stop opacity, scaling and rotation against independent rectangle controls. Its registration exists only in the private reader process and is explicitly removed.
- Root and independent review applied simplification, security and performance references: zero remaining material findings. All observed verification actors and private runtime roots retired. The final protection check preserved 16,903 tracked files, 207 outputs and 5 selected staged-runtime files.

## Confirmed Findings Since the Basic Checkpoint (3, Fixed)

1. **P2 — Empty color-font base bounds discarded visible ink.** CoreText reported zero monochrome bounds for a valid COLRv0 base while direct drawing painted both color layers. The Host skipped that glyph. `src/user-raycast-menu-svg-text-native.h` now reads a bounded, validated layer directory and unions actual layer metrics from the same font. The genuine admitted-font RED followed an exact independent rectangle reference; the native gate now passes.
2. **P2 — Palette opacity metadata split an equivalent vector union.** Equal resolved RGBA brushes were painted separately, increasing overlapping opacity. `src/user-raycast-menu-svg-gradient.h` now compares resolved vector brushes independently of native palette opacity. The corrected equal-RGBA RED and 117-vector data pass verify the fix.
3. **P2 — A COLRv1 replacement could inherit legacy bounds.** The new fallback initially accepted version 1 but consulted only legacy layer records. `src/user-raycast-menu-svg-text-native.h` now validates its version-1 glyph directory and refuses an overridden glyph before native drawing. The public font-table fault-injection RED/GREEN verifies this guard; it does not establish actual CoreText COLRv1 rendering. The precedence rule is documented in the [OpenType COLR specification](https://learn.microsoft.com/en-us/typography/opentype/spec/colr).

## Preserved Failed Attempts

The first rotation comparison used the wrong bitmap-row mapping; corrected mapping passes with exact rotated pixels. The first opacity-union fixture compared quantized rgba alpha with unquantized stop opacity; it was not the intended RED. Initial custom fonts lacked the provider's required space coverage and had an inconsistent layer bearing, so those Host failures are fixture failures. Version 3 corrects both. The initial ColorBounds compilation omitted explicit initialization of its Owned member; it is retained as a compile setup failure. Verification JSON binds all original receipts without copying their pixel payloads.

## Native Pixel Preview

![Native color fixtures](/Users/taowang/projects/tockteam/.beads/reports/launcher-svg-text-color/native-color-preview.png)

Read left to right: emoji palette, raw-alpha clip, luminance mask; gradient foreground font, translucent foreground font, rotated foreground font. These are enlarged actual 32px native fixtures, not a Desktop screenshot. The signed application has not been rebuilt with this source batch.

## Scope

Original 37 groups, 131 clauses, exactly 3 exclusions and 6 controls remain unchanged. Thirteen broad families remain open. Soft-hyphen and other text limits, broader font/renderer behavior, package integration, providers, physical input, VoiceOver and human checks retain their existing gates. No generic failed-walk image fallback, new runtime authority, account/Keychain action, system font installation or compatibility exclusion was added.
