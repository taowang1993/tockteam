# Fixed Stroke Coverage Checks

The approved macOS pixel check passes for all nine fixed shapes, independently repeated once. Separate fills on the finer binary grid match the independently joined references, and all 9,216 averaged output bytes match an independent sample count.

**Total confirmed current findings: 0.**

The ordinary antialiased approach inflates 40 edge pixels for a repeated rectangle and leaves an eight-pixel seam between adjoining triangles. The saved raw masks and per-shape comparisons show the difference. The finer mask is a sampled raster result; it does not promise exact Quartz antialiasing or prove curved stroke geometry.

Both Mac architectures compile; arm64 executes. All owned test processes and private folders retired. All three review references were applied. Product rendering and arcs admission remain unchanged.

Exact focused command (executed under the bounded wrapper in the proof):

```sh
TOCKTEAM_RAYCAST_FIXED_NATIVE_COVERAGE_MODE=run .stage/node-runtime/bin/node --test tests/user-raycast-svg-stroke-coverage-native.test.ts
```

The nine-shape characterization issue is complete. Curved stroke integration, final paint/opacity checks and the full compatibility goal remain open. The ledger retains 682 pins, 37 requirements and all 196 prior entries; it now has 197 entries, with both completion flags false.

Source checkpoint: e8ea2b1df7f4926aec9ddb489dac979a073188e1. Machine proof: .beads/reports/2026-10-21-raycast-svg-stroke-coverage-native.json (830303 bytes; SHA-256 36881b2fac86ca2d924446b4a15fd4f491791c3ff20f53fcc1da3624fee58f42); 27 embedded artifacts.
