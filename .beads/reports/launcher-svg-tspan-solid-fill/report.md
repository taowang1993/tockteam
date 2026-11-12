# SVG Text Span Solid Fills

Source commit `b50e5d58923a538f84e4c553279679937d37eb6c` renders differently filled Tspans through the existing native SVG walker. A single attributed CoreText line retains chunk alignment and kerning; bounded glyph ownership selects each source span's solid fill/currentColor/fill-opacity. Each positioned chunk finishes its fills and uniform stroke in order. Aggregate geometry still supplies root bounds, clips, masks, and opacity.

Verification: 15 distinct checks passed (2 core tests containing 56 supplied-data vectors and 52 native bitmap vectors, plus 13 related checks), with no skips. Full TypeScript no-emit/nonincremental check and complete arm64+x86_64/macOS12 native bridge compilation passed. The native module was never loaded; temporary test/compiler roots were removed. 16,877 tracked files,207 outputs and5 staged files stayed unchanged during the checks. Original RED and intermediate failed fixture attempts remain in the private raw stage.

The native Hoefler Text control produces one fi glyph within one text node and two across a Tspan. The AV pixel silhouette matches the unsplit line within one rounding unit. Exact supplied-data checks cover colors, whole-chunk anchoring, malformed glyph ranges, UTF-16 ownership and whole-text clipping. Overlapping positioned native chunks match separate text elements with normal fill/stroke order.

The preview shows the rejected transparent frame on the left and the actual fixed native frame on the right, enlarged8× over a checkerboard. It is a32px first-party bitmap fixture, not a Desktop screenshot.

![Native Fill Preview](native-fill-preview.png)

All three review references were applied by Root and the independent reviewer. Confirmed findings:1 test finding, fixed;0 product findings and0 remaining findings.

1. **P2 — Non-discriminating ligature fixture.** The original generic-serif control produced two glyphs for both plain and split fi, leaving the boundary behavior unproved. Affected path: tests/user-raycast-svg-text-render-native.test.ts. Fixed with a named Hoefler Text control that actually produces one glyph versus two; final native assertions pass.

Differing gradient paints, nonuniform stroke/effects, color glyphs and unresolved bidi/baselines remain source work. This closes only .8.14.13.6.10.22 at its source/native-fixture scope. The signed app needs the later batch rebuild; broader SVG, SDK, native/human and full-goal acceptance stay open. Normative rules: [SVG2 text fonts and glyphs](https://www.w3.org/TR/SVG2/text.html#FontsGlyphs), [text rendering order](https://www.w3.org/TR/SVG2/text.html#TextRenderingOrder).
