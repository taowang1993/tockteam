# Bounded Native SVG Text Outlines

Source: `518cd809a3fa514e8b869bb1bc45912e63827f6e`. This closes only finite child `tockteam-qwzg.8.14.13.6.10.18`; full SVG text and the overall handoff goal remain open. Tinycast remains the behavior reference at the pinned2.0.3 baseline.

Normal Mac font matching was explicitly approved, including possible activation or download. Plain horizontal text now shares ordinary shape painting, gradients/strokes, bounds, clip and mask paths. Named-family misses can fall through to the next family. Text geometry preserves spacing without changing basic-shape geometry policy. The whole-catalog file scan was removed.

Verification: actual accepted-model/failed-Walk RED, missing-family RED, two spacing REDs and two unresolved-control REDs were observed before the corresponding changes. The regression pass had11tests; final guards were followed by2fresh tests (19exact synthetic geometry rows and22fixed native rows). Independent review ran3tests successfully. Typecheck passed, the native text fixture skips by default, and the full production bridge compiled for arm64/x86_64 on macOS12 without loading it (1169536bytes, SHA-256 `89b76bfc7f5e4d4ee9b2500a88d7e145c0d043524deab6fa2d3496a2f5b225e4`). Exact commands and raw results are embedded in the [proof](2026-10-21-raycast-svg-text-outlines.json).

`TOCKTEAM_RAYCAST_TEXT_RENDER_MODE=run .stage/node-runtime/bin/node --test tests/user-raycast-svg-text-outline-native.test.ts tests/user-raycast-svg-text-render-native.test.ts`

` .stage/node-runtime/bin/node node_modules/typescript/bin/tsc --noEmit`

The four panels below are private32px native bitmaps enlarged8times: A, separately placed AB, a cropped mixed-script shaping example, and clipped A. They are not application screenshots.

![Fixed Native Text Bitmaps](2026-10-21-raycast-svg-text-outlines.png)

There are0remaining confirmed findings in the reviewed14-path scope. Fixed issues:

1. **P2 — Text geometry lost letter spacing.** Impact: clips and object bounds differed from ordinary text. Paths: `src/user-raycast-menu-svg-{font,style,gradient,container,clip}.h`. Fixed with text-aware geometry and separate caches; two public exact-geometry REDs now pass, along with native clip/fill comparison.
2. **P2 — An absent named font prevented fallback.** Impact: otherwise valid optional text artwork was omitted. Path: `src/user-raycast-menu-svg-font-native.h`. Fixed with mandatory-family Mac descriptor matching; the real first-party fallback case now matches generic sans-serif.

The color-font trait guard conservatively rejects unsupported color ink even when a monochrome outline exists. No dedicated color-font binary fixture establishes all color-font formats. Ignoring incorrectly parented graphics/metadata under text is intentional SVG behavior and has a public regression; the proposed rejection was not applied.

Remaining scope: styled Tspan, non-alphabetic baselines, bidi controls/soft hyphens and color glyph rendering are unavailable. Later author-listed CSS family precedence for per-glyph fallback is unverified. Explicit counters do not bound opaque CoreText allocation/CPU. Most native frame equivalences are exact; the AB batched/separate-fill comparison permits one byte unit of Quartz rounding (seven alpha bytes differed, covered pixels remained210), with exact placement protected by synthetic paths.

Independent tests ran directly with Node and their own per-fixture cleanup; outer-wrapper input/custody receipts were not collected for that run. Parent bounded runs record their own pre/post hashes and one-time terminal custody checks. No stale identifiers were probed. All owned temporary roots were identity checked and removed.

No GUI, product module load, real command execution, root build/stage, installed smoke, user-profile/account/Keychain/clipboard/input work occurred. Real Mac app screenshots and a restart after the eventual build remain pending. The current full-goal audit still requires provider setup/presentation, the command matrix, two earlier behavior choices, notices/licenses, guarded Desktop, build/stage/installed and human acceptance.
