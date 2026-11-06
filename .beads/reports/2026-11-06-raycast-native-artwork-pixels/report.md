# Native Menu Artwork Pixels

The native menu compositor now preserves sRGB PNG and tint colors. An actual offscreen run passed 15 vectors, each drawn Aqua → DarkAqua → Aqua (45 draws). The new test is opt-in; its default invocation skips native execution.

Confirmed findings: **2, both fixed**.

1. **P2 — Native artwork colors shifted.** `src/user-raycast-menu-native.mm` composed custom artwork into calibrated RGB. A canonical red PNG [240,16,32] became [240,35,33]; explicit red/blue tints shifted too. The same PNGs drawn directly by AppKit retained their exact colors. Retagging the empty destination bitmap as sRGB before creating its graphics context fixes the color conversion without changing the source bytes or expected colors.
2. **P2 — The new fixture mislabeled bitmap rows.** Its upper/lower sample names assumed raw backing-row order matched AppKit coordinates. A separate unflipped AppKit image painted the logical upper half red and lower half blue; this proved the row inversion. The fixture mapping was corrected and its independent coordinate assertions now pass in all three appearances. Product orientation code was unchanged.

The failing old-source controls, first color-fixed run, coordinate calibration and final pass are preserved verbatim. The final fixture adds the coordinate control; it is not byte-identical to the earlier 14-vector test. Its original PNG/tint and clockwise-orientation expectations remain unchanged.

Validation used the staged Node v24.20.0 runner:
```sh
TOCKTEAM_RAYCAST_ARTWORK_PIXELS_MODE=run /Users/taowang/projects/tockteam/.stage/node-runtime/bin/node --test --test-concurrency=4 --test-timeout=180000 tests/user-raycast-menu-artwork-pixels-native.test.ts
/Users/taowang/projects/tockteam/.stage/node-runtime/bin/node node_modules/typescript/bin/tsc --noEmit --pretty false
```

Final native exit0; TypeScript exit0; default test exit0 with one skip. The native fixture compiled a universal arm64/x86_64 executable from three uniquely delimited, hash-pinned production source ranges. It validated real PNG/JPEG/GIF decoding, simple SVG, source/fallback choice, explicit tint, dynamic label color, circle/rounded masks and orientation1/6. JPEG/GIF assertions prove decode and painting, rather than universal exact-color fidelity. The orientation6 descriptor is synthetic; this does not re-prove Host EXIF extraction.

Every run's retained compiler/reader groups retired, and its private root was removed after identity checks. There were no windows, menus, status items or application activation. Root and independent reviews applied the simplification, security and performance perspectives; final review found no material issue. No timing improvement is claimed.

This is source-component evidence for original image records110–111. Browser decoding/consumer composition, a rebuilt packaged addon, actual native menu presentation and human acceptance remain open. The earlier signed app and generated dist/stage were unchanged; they do not yet contain this native fix. The original 37 groups/131 clauses/exactly3 exclusions plus extras remain unfinished.

See `proof.json` for source/test identities, raw-receipt references and bounded frame summaries. Empty stdout/stderr files referenced by the receipts remain at their recorded WORK paths; they are not redundantly copied here.
