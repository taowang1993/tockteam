# Shared Image Fallback Pixel Check

Headless Chromium rendered the seven TockLauncher image consumers using the 78aa9a81 source renderer, CSS read from the signed app archive, and view packets from four first-party commands in its signed extension runtime. Each consumer rendered the blue PNG in light mode, the red Checkmark when the dark asset was missing, and the original light pixels on return to light. All 21 checks passed. [Evidence](proof.json)

The verifier compared actual browser pixels at 1512 × 949 CSS pixels with a 2× device scale. Each sampled corner matched the backing. The corners painted when the circle was disabled in the isolated fixture. Dark stroke samples allow one device pixel in either axis. Each restored light crop matched its initial pixel hash. [Form in Light Mode](images/shared-image-form-initial.png) · [Form in Dark Mode](images/shared-image-form-fallback.png)

The browser fixture uses a regenerated PNG with valid checksums. Earlier attempts and their process receipts are retained. The browser, its temporary profile, and the four test extension processes were cleaned up. Native rendering and live accessibility remain open under the full compatibility goal.
