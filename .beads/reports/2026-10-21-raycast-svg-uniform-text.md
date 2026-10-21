# Uniform SVG Text Spans

Source: `ec18d75edbddf359fdfac5ce71e5f673f2c4494f`. Finite child `tockteam-qwzg.8.14.13.6.10.19` is verified. The full handoff goal remains open; Tinycast is still the pinned behavior reference.

Matching Tspan descendants now share text shaping and painting while retaining whitespace, x/y list ownership and the declaring font's ex metric. Root opacity is applied once. Differently styled runs, added child effects, non-alphabetic baselines, control addressability and color-font ink remain unavailable.

Actual behavioral REDs preceded production edits. The final parent selection passed six test files:31exact synthetic outline cases,31native text cases,516Walker cases,67provider/integration cases,56position cases and41content cases. Independent review passed three overlapping files and applied all three review references. Typecheck passed. The universal Mac bridge compiled without loading (1169616bytes, SHA-256 `4cefa87395b77ac1ec90c39264ddace65c43d2901a4db2ce1f63698f223993e2`). The native text test skips by default. Commands, inputs, raw logs and terminal cleanup receipts are embedded in the [proof](2026-10-21-raycast-svg-uniform-text.json). Counts overlap and are not additive.

`TOCKTEAM_RAYCAST_TEXT_RENDER_MODE=run .stage/node-runtime/bin/node --test tests/user-raycast-svg-text-outline-native.test.ts tests/user-raycast-svg-text-render-native.test.ts tests/user-raycast-svg-walk-native.test.ts tests/user-raycast-svg-font-provider-native.test.ts tests/user-raycast-svg-text-position-native.test.ts tests/user-raycast-svg-text-content-native.test.ts`

`.stage/node-runtime/bin/node node_modules/typescript/bin/tsc --noEmit`

The panels show private32px native bitmaps at8x: uniform Tspan, a child ex coordinate, a child x override, and root opacity. They are not application screenshots.

![Uniform Text Bitmaps](2026-10-21-raycast-svg-uniform-text.png)

There are0remaining confirmed findings in the reviewed six-path scope. Fixed findings:

1. **P3 — A new clip test omitted its baseline offset.** Impact: correct clip mapping failed the test. Path: `tests/user-raycast-svg-text-outline-native.test.ts`. Fixed with `clipY:4`; fresh parent and independent selections pass. The original failed review remains archived.

All bounded runs recorded unchanged selected inputs and one terminal wrapper/root/group check. Fixture children/private roots were retired by their owned cleanup; no old identifiers were probed. No GUI, product module, root build/stage, installed smoke or account/profile/Keychain/clipboard/input effect occurred. Real app screenshots and a restart after an eventual approved build remain pending. The command matrix, Main provider setup, earlier behavior choices, notices/licenses, guarded Desktop, installed and human acceptance remain open.
