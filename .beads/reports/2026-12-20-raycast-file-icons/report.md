# Mac File Icons in TockLauncher

December 20, 2026 · `4f396b99` · [Review 60 screenshots](review.html) · [Measurements](proof.json)

**All 186 visible icons appeared in the correct place.** The Mac supplied the icons for a temporary text file and an empty folder. The launcher showed the correct icon through light and dark appearances, two masks, and the original untinted colors.

## Confirmed Findings

Zero additional product defects. Across the 60 screenshots, I saw no missing icon, unintended overlap or stale image after the appearance changed. I excluded 12 icons behind the open list filter from the visible count.

## How to Read the Gallery

- **Original Colors** shows the text file in light mode and the folder in dark mode.
- **Circular Crop** uses the same sources with a blue or mint tint.
- **Rounded Corners** reverses the file and folder. A circular or rounded mask preserves the transparent part of an icon, including the tab of a folder and the folded corner of a document.

Each group covers ten launcher views in both appearances. Use **Grid** or **Empty Grid** for the largest icons. In **Grid Filter** and **List Filter**, the typed **Mile** and the selection **Milestone** remained in place while the images loaded.

## What Ran

The [Mac helper](../../../src/user-raycast-applications.m) matched the binary from the final regression build. It obtained the icons from AppKit using `NSWorkspace`. I checked each 64 × 64 PNG directly and again through the [application reader](../../../src/user-raycast-applications.ts). Three isolated commands imported the public extension SDK. Each issued two lookups for 13 image locations. No image request reached the local HTTP servers. The file paths stayed out of the resulting view data.

The browser replayed each command’s four frames in the launcher. Across all 240 frames, 150 showed a loading state and 90 showed the image. Every sequence ended with the expected image. The active control and the rendered image elements survived the appearance changes. Each view visited eight combinations of light or dark appearance and skin before returning to its initial image measurements. The saved screenshots use no skin, at 1512 × 949 CSS pixels and 2× scale.

For each visible icon I sampled a three-by-three grid and compared it with the same area after hiding only the image layers. The check follows the [Finder artwork comparison](../../../scripts/raycast-owned-finder-artwork-proof-scene.mjs). A point counted as changed when the sum of absolute channel differences reached 24. Each icon changed at least four points. In total, 1,642 of 1,674 points changed. The gallery shows the original screenshots.

The first capture exceeded the sampler’s 32-point limit. The repeat used batches of at most 27 points with the same nine positions per icon. The browser, helper and three command processes stopped. Cleanup removed the disposable binaries, profiles, test installations and sample files.

These checks use real Mac icon data in an offscreen renderer. They leave Finder selections, permissions and the installed app unchanged. They do not cover a signed end-to-end launch or files in a user’s own folders.

## Verify the Evidence

From the repository root, this command checks the recorded source, image hashes, gallery entries, frame totals and paired sample counts.

```sh
python3 -IB .beads/reports/2026-12-20-raycast-file-icons/verify.py
```
