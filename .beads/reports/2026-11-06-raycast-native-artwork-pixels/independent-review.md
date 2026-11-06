# Native Artwork Pixel Review

## Findings

0 material findings.

The two-line sRGB retag in `src/user-raycast-menu-native.mm` is applied to the empty bitmap before drawing. The direct-color controls and 15-vector, 45-draw run support the fix: the source and tint colors remain stable, and the independent coordinate marker validates the corrected upper/lower backing-row mapping while retaining the orientation expectation.

The test keeps validation and resource bounds around the extracted production helpers. Its opt-in native harness is isolated to an owned temporary root, reports bounded pixel summaries, and uses owned child cleanup. The small bitmap retag adds negligible bounded work; no simplification or performance issue warrants a change.

## Evidence and limits

The reviewed test is `tests/user-raycast-menu-artwork-pixels-native.test.ts` (SHA-256 `873f6a839a7f7097e87ad03d1385c79c54174e8b56aa06b09a6551945acdfb76`). The terminal native receipt `launcher-native-artwork-pixels-srgb-02.json` records 15 vectors and 45 draws passing, with child groups retired and its private root removed.

This verifies the extracted production artwork helpers in an offscreen native harness. It does not verify the installed addon, an actual menu or status item, browser rendering, or human-visible presentation. The orientation-6 case uses a synthetic descriptor override on PNG data; it does not establish Host EXIF extraction behavior. JPEG and GIF coverage is limited to the included fixtures, and this run makes no WebP compatibility claim.
