# Signed Cross-Surface Image Shapes

The private signed macOS **c99eb1f7** app rendered Circle and Rounded Rectangle masks with appearance-specific tint in five places. The first-party command used the same decoded white PNG for all 20 icons. Default Dark painted blue **#2AA0E7** and Default Light painted pink **#E0307C**. [App Receipt](app.json) · [Verification](verification.json)

## Captures

| Surface | Default Dark | Default Light |
| --- | --- | --- |
| List Rows, Accessories and Actions | [Capture](captures/packaged-image-shapes-dark-list-actions.png) | [Capture](captures/packaged-image-shapes-light-list-actions.png) |
| Detail Metadata | [Capture](captures/packaged-image-shapes-dark-detail-metadata.png) | [Capture](captures/packaged-image-shapes-light-detail-metadata.png) |
| Form Dropdown Options | [Capture](captures/packaged-image-shapes-dark-form-picker.png) | [Capture](captures/packaged-image-shapes-light-form-picker.png) |

Chromium decoded six original **3024 × 1898** PNGs at an emulated **1512 × 949** CSS viewport and 2× device scale. The check used four points per icon. The center and retained rounded top edge matched the tint within two levels per channel. The clipped corners and the Circle top edge stayed closer to the sampled adjacent backdrop than to the tint, allowing for antialiasing at 16 and 20 CSS pixels. All six captures were inspected. The signed app loaded the owned loopback tile on entry and on return, with eight HTTP 200 responses. [App Receipt](app.json)

## Run and Scope

The first host check stopped before launch after only one of three required consecutive readings at or above 8.5 GiB. A later observation established sustained headroom, and the retry cleared the same gate. Both app sessions passed and shut down cleanly. The supervisor passed. The outer wrapper exited 1 because it expected the exit field from the saved-menu route. The read-only replay used this route’s recorded clean-quit and placement fields and completed the remaining checks. [Verification](verification.json)

All four outer bundle seals matched. All 16,225 protected files matched, all 106 observed process identities retired, and both run directories were removed. [Retirement](retirement.json)

This extends the image ledger at positions 110 and 111 with signed evidence for these source and appearance cases. Actual Finder FileIcon rendering, the remaining skin and source combinations, native presentation and human acceptance stay open. The full 37-group, 131-clause scope remains in progress.
