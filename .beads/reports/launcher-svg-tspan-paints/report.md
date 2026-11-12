# SVG Text Span Paints

Source `59bed3b64c1cff13fe8e96af6735ca6225b14259` routes each text span's supported fill/stroke through the existing paint resolver and stroke preparation path. Cached source-node contexts retain font-relative metrics and the active use-shadow reference scope. Every gradient uses the full text object's bounds. Each positioned chunk completes its fills before its strokes; equal contiguous paints/metrics coalesce to preserve translucent stroke unions.

Verification:15distinct checks passed,0skip:2core tests contain66supplied-data vectors and64actual native bitmap cases, plus13related checks. Full TypeScript no-emit/nonincremental and complete universalarm64+x86_64/macOS12 native bridge compilation passed. The product module was never loaded; compiler/test groups stopped and temporary roots were removed.16,880tracked files,207outputs and5staged files stayed unchanged during checks.

Native reference frames cover per-span linear fill/stroke gradients, currentColor and widths, dash/cap/non-scaling metrics, translucent unions and overlapping uniform positioned chunks. Supplied data checks exact whole-text gradient matrices/stops and a Tspan reference resolving inside the active use shadow rather than the inherited outside fill scope. The preview shows two actual32px frames enlarged8x: different stroke colors/widths left, gradient fill right. It is a fixture preview, not a Desktop screenshot.

![Native Paint Preview](native-paint-preview.png)

Root and the independent reviewer applied all three review references. Confirmed findings:2, both fixed;0remaining.

1. **P2 — Uncharged vector duplication.** Affected path:src/user-raycast-menu-svg-walk.h. Groups and final shapes could duplicate gradient/dash arrays beyond the shared work allowance. Fixed with stable cache pointers, selected-paint copies charged before allocation, comparison accounting and nonthrowing plan moves. Genuine public budget RED-to-GREEN and an independent same-owner chunk-copy boundary pass.
2. **P2 — Inert stroke work during fills.** Affected path:src/user-raycast-menu-svg-walk.h. Fill-only passes copied/scanned unused dash metrics. Fixed with neutral metrics and none-stroke comparison handling. The final admitted256-entry control passes. The original512-token probe was discarded by the Host parser and failed only on incidental width metadata; it remains preserved and is explicitly not behavioral RED.

Per-span opacity/clip/mask/transforms, anchor/baseline variation, color glyphs and unresolved bidi remain genuine source work. This closes only .8.14.13.6.10.23 at source/native-fixture scope. The signed app still needs the later batch rebuild and Electron restart; native/menu/installed/human/full-goal acceptance stay open. Central clause ledger unchanged. Normative reference:[SVG2 Text](https://www.w3.org/TR/SVG2/text.html), sections11.2and11.9.
