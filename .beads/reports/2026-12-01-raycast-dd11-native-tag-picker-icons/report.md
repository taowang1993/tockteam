# Native File Icons in the Signed Tag Picker

The signed macOS application helper returned distinct 64 × 64 PNGs for a private test document and folder. The signed SDK worker and packaged Main lookup callback delivered both artwork variants to the Tag Picker. The worker output and browser markup contained neither fixture path.

The exact signed renderer displayed the light document and dark folder on both the selected tag and its row. All six pixel checks passed. Switching back to light restored both crops byte for byte. The open picker kept focus and the same selection throughout.

Both fixture identities and contents matched before cleanup. The browser, worker and native reader closed, all 7 observed processes retired, and the private profile and fixtures were removed.

The captures use headless Chromium at 1512 × 949 CSS pixels and 2× scale with simulated preload and window ownership. The live installed window and hands-on checks remain open.

[Light capture](light.png) · [Dark capture](dark.png) · [Observations](observations.json) · [Proof](proof.json)
