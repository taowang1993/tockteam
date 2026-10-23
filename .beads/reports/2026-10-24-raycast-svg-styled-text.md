# Styled SVG Text Spans

Source `3bb12de407068fc9cd8b5cef3d7e17a3ae096680` completes finite child `tockteam-qwzg.8.14.13.6.10.20`. The full Tinycast-based macOS compatibility goal remains incomplete.

Tspan can now change font family, size, weight and letter spacing under uniform fill paint. Each positioned chunk uses one attributed CoreText line, preserving shaping across spans and applying text-anchor to its total advance. Equivalent styles merge. Whitespace, source ownership, supplementary Unicode characters, declaring-font coordinates, clip bounds and root opacity retain their shared paths.

Public Host-walker checks failed for the missing behavior before production edits. The final six-file selection passed: 40 exact synthetic outline rows, 40 native text rows, 516 Walker rows, 67 provider/integration rows, 56 position rows and 41 content rows. Counts overlap. Both architectures compiled; native execution was arm64. Typecheck passed. Native pairs have identical coverage; batched versus separate fills differ by one alpha unit in 4/7/2/7 bytes for size/weight/family/spacing. The existing Quartz rounding allowance of one was reused; synthetic geometry remains exact. The [proof](2026-10-24-raycast-svg-styled-text.json) embeds all eight run logs, terminal cleanup receipts, source hashes and comparison results. Pre-edit WIP inputs were not separately archived.

Verification commands, executed through the bounded owned-process runner:

```sh
TOCKTEAM_RAYCAST_TEXT_RENDER_MODE=run .stage/node-runtime/bin/node --test tests/user-raycast-svg-text-outline-native.test.ts tests/user-raycast-svg-text-render-native.test.ts tests/user-raycast-svg-walk-native.test.ts tests/user-raycast-svg-font-provider-native.test.ts tests/user-raycast-svg-text-position-native.test.ts tests/user-raycast-svg-text-content-native.test.ts
.stage/node-runtime/bin/node node_modules/typescript/bin/tsc --noEmit --pretty false
```

Total confirmed review findings: **0**. Parent applied all three review references to the complete four-path diff and relevant boundaries. Luna supplied the initial eight native fixture rows; parent verified them, added natural-run and edge coverage, and performed final acceptance. Resource reservations, font/run/glyph/path limits, scalar boundaries, paint/effect restrictions and retained native font ownership remain enforced.

Top row: Tspan; bottom row: separate-text references. Left to right: size, weight, family and spacing. These are private 32px native bitmaps enlarged 8×, not application screenshots.

![Styled Text Bitmaps](2026-10-24-raycast-svg-styled-text.png)

Changed-font strokes, mixed zero/nonzero sizes in one chunk, child paint/effects, non-alphabetic baselines, control-character addressability and color-font ink remain unsupported. CoreText internal work and ordinary font fallback remain opaque to the logical counters. No NSApp/menu, product-module load, GUI, root build/stage, package, installed smoke, third-party command or user profile/account/Keychain/clipboard/input effect ran. All owned verification trees and disposable roots stopped. Current staged and packaged outputs predate this source; restart Electron after a later approved rebuild. Real commands, providers, native/system behavior, earlier behavior decisions, notices/licenses and human/full acceptance remain open.
