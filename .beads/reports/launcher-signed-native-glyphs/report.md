# Native Glyph Shapes in the Signed Mac App

Signed product `7a68bb6a` drew three named SF Symbols with the packaged native addon. The verifier at `d607a833` ran through the existing private Desktop proof, with the sandboxed Launcher renderer decoding the output. The package seal, ASAR and native addon matched before and after the two inactive sessions. Menu ABI 6 and both drawing ABIs remained intact. [Run Verification](verification.json)

| Requested Glyph | Center Pixel | White Coverage Within Glyph Bounds | Output |
| --- | --- | ---: | --- |
| `circle` | Slate | 16.07% | [Hollow Circle](native-output-glyph-circle.png) |
| `circle.fill` | White | 75.21% | [Filled Circle](native-output-glyph-circle-fill.png) |
| `square.fill` | White | 97.93% | [Filled Square](native-output-glyph-square-fill.png) |

All three original 80 × 80 PNGs were inspected. The white coverage measures solid near-white pixels inside the glyph's own bounds. The square's fill and the hollow circle's center distinguish them from the solid circle. The read-only controls substituted the actual solid-circle measurements for each of the other two names. Both substitutions were rejected. [Pixel Measurements](glyph-measurements.json) · [Substitution Controls](glyph-substitution-controls.json)

The same run checked 18 star tints, the three artwork images, the malformed decode and missing-symbol refusals, and recovery at the eight-job limit. All 43 admitted jobs settled. Both sessions quit cleanly, all 16,270 protected files matched, all 89 observed process identities retired, and both run roots were removed. Each session retained a missing-handler message and a dispatcher sender-unavailable message in its Main log. The Launcher page and request error lists were empty. [Retirement](retirement.json)

The new shape case first failed because the previous verifier admitted only the artwork and star-tint rows. After the update, 120 focused verifier checks, 25 symbol catalog and adapter checks, TypeScript and strict native syntax for arm64 and x86_64 passed. The existing system catalog, filtering and fallback results and the earlier private editor captures complete the symbol catalog and bounded rendering work items. The broader artwork lifecycle, including cancellation during pending native work and direct environment teardown, remains open under `.10.3.3.3`. [Catalog Checkpoint](../2026-10-30-raycast-symbol-catalog.md) · [Signed Icon Editor](../2026-11-07-raycast-icon-editor-refresh/report.md)
