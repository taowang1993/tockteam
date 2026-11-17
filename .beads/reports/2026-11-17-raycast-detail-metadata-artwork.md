# Raycast Detail Metadata Artwork

The signed private Desktop app displayed colored labels, tinted built-in icons and colored tags in both standalone Detail and the selected second-row Detail. The two exact screenshots were inspected. Finite acceptance covers only leaf `tockteam-qwzg.8.8.13`; clause21 and its parent retain broader acceptance gates.

The actual run used proof source `f62d5a55c44411c967e366eb092ef68c70cbc952` and the inherited signed package `b44a69e95adbfb2b5af17f22443b705f0b0f903e`; `wholeAppBuiltFromCurrentSource:false`. It ran at 17:34–17:35 Asia/Shanghai on November 17. Original session91049 returned exit0 before evidence inspection. The [proof](2026-11-17-raycast-detail-metadata-artwork/proof.json) pins raw result, source/package/fixture/renderer, screenshots and cleanup. No product code changed and no restart is required for this proof-tooling change.

Both views recorded red label text RGBA 255,0,0,255; blue icon tint RGBA 73,73,255,255 with decoded 24 × 24 assets displayed at 16 × 16; blue tag text RGBA 0,0,255,255 and background RGBA 0,0,255,41. The tag disables contrast adjustment; the icon uses the existing contrast treatment. These RGBA values are computed-style samples via a detached 1 × 1 canvas, not an onscreen pixel identity claim.

The captures are 1512 × 949 CSS pixels at 2×, producing 3024 × 1898 PNGs, dark/no skin. Geometry is emulated; native window fit, physical display visibility, keyboard focus, accessibility and human acceptance are not established. Both owned BrowserWindows were nonfocusable and shown inactive. Renderer errors and failed requests were empty, while raw Main output retains an unattributed `desktop:tocktutor-dispatch-next` sender-unavailable refusal; the run is not described as universally error free.

[Standalone Detail](2026-11-17-raycast-detail-metadata-artwork/packaged-detail-standalone-metadata-artwork-dark.png) · [Selected-Row Detail](2026-11-17-raycast-detail-metadata-artwork/packaged-detail-selected-metadata-artwork-dark.png)

All 47 observed actors retired, normal own-app quit returned 0, remaining/unowned/protected-change arrays were empty, no SecurityAgent appeared and the signed bundle/ASAR/native payload stayed unchanged. Original failed attempt 3856 remains failed: it counted both legitimate metadata images as unsafe Markdown. Its 56 actors retired and inputs stayed unchanged; it is not substituted as a passing proof.

## Confirmed Review Findings

Total confirmed findings: **2**, both fixed and verified. Root and independent review applied simplification, security and performance references; zero findings remain.

1. **[P2] The proof did not check the tag background hue.** `scripts/raycast-detail-proof-scene.mjs` could accept a translucent red or neutral background. The assertion now requires blue RGB dominance as well as partial alpha. Independent follow-up confirmed the fix; actual dark samples pass.
2. **[P2] The unsafe-markup counter included legitimate sibling metadata images.** The same script counted the entire Detail region and stopped the first run at 2 != 0. It now checks the unchanged forbidden selector inside the Markdown body. A genuine regression failed before the fix, then passed with two metadata images excluded and all eight injected forbidden body nodes/attributes counted; scripts remain inert. The actual retry passes.

Focused final verification: `./.stage/node-runtime/bin/node --test tests/raycast-detail-metadata-artwork-proof.test.ts` (2/2); the named packaged Detail direct-only admission test (1/1); `./.stage/node-runtime/bin/node node_modules/typescript/bin/tsc --noEmit` (exit 0); whitespace (exit 0). Exact commands and output hashes are pinned in the source checkpoint. Source commits 88f6e10a and f62d5a55 keep fixture/tooling work separate from the report.

Light/named themes, full image families and consumers, native color fidelity, installed/human acceptance and the remaining 13 broad families stay open. The original 37 groups, 131 clauses, exactly three exclusions and six controls are preserved. Only the two named PNGs and proof were published exclusively with proof.json last; all other raw captures remain private.
