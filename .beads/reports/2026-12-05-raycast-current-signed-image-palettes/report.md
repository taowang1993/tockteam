# Current Signed Image Palette Check

The exact macOS arm64 renderer from signed build 1bcea8cf displayed views from four first-party commands using its bundled SDK and worker. Seven placements passed in the light and dark palettes for Default, Navy, Jade and Ember. The check covered a List item, an Action, a Grid item, a Detail label and tag, a Form Dropdown, and a Form Tag Picker. [Pixel Results](palette-result.json)

All 63 pixel observations passed. The light PNG, dark Checkmark fallback, tint, and circle clipping rendered at 1512 × 949 CSS pixels and a 2× scale. The seven Default Light crops matched after returning to the default palette. The Detail tag held focus through all nine observations. The two sample screenshots matched the previous signed build byte for byte. [Ember Dark Detail](../2026-11-30-raycast-signed-image-palettes/images/signed-image-detail-ember-dark.png) · [Jade Light Form](../2026-11-30-raycast-signed-image-palettes/images/signed-image-form-jade-light.png)

The first fixture worker timed out. An observed repeat and an unchanged repeat both passed. The first browser command stopped on a missing module in the private source export. The corrected run passed. All owned workers and the browser retired, and cleanup removed the browser profile and temporary directories. The cause of the original worker timeout remains unknown. [Process Readback](evidence/process-readback.json)

The fixture supplied the palette tokens directly. The app’s Settings path, native rendering, broader artwork fidelity, and hands-on accessibility still need verification. [Verification](proof.json)
