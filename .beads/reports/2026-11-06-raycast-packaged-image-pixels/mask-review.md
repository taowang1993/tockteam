# Packaged Image Scene Prelaunch Review

**Verdict:** Needs attention for mask-specific acceptance. I found no launch-authority, scope, or cleanup blocker. All three review references were applied: code simplification, security and hardening, and performance.

## Finding

1. **[P2] The rounded-mask assertion passes for an unmasked square.** In `scripts/raycast-image-proof-scene.mjs:216-218`, the rounded case checks a white center and a white point 10% from the corner. A plain white square passes both, so this run would not establish that `Image.Mask.RoundedRectangle` clips its corners. The circle check only requires one RGB channel at its corner to differ from white; an opaque wrong-color corner can pass. Compare clipped samples with a known adjacent page-background pixel, and include an outside point for the rounded mask. Otherwise, report mask-specific coverage as partial.

## Scope and verification

The concrete scope selects only `--image-only`, uses the pinned signed private app with two inactive app-scoped sessions, and limits the added server to a fixed PNG on `127.0.0.1`. It declares no installation, native load, global input, or external network. The worker/controller pins match the reviewed sources. I found no new secret exposure, unbounded payload work, or material performance issue.

The fixture exercises grid, list/action, detail, and picker images in dark and light themes. The expected colors and screenshot samples support those source, tint, and theme checks. The current mask predicates are the gap above. The reported focused checks (46/46) and type check (exit 0) were not rerun by this reviewer; no packaged app run had started at review time.
