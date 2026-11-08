# Saved-Menu Button Title and Image Comparison

The capture used source revision 13775f99be94f80df9f2259670b68d75679b2899 and signed product dbc9f6dd1ba45156c52df7b807d08d6aaca6a182. The native probe used source revision 5c5d55e09ee5a436019829b0093f63cb93e24345 with matched baseline source bytes. Sixteen passes ran in one app session on the private signed copy. The app stayed unfocused at the ready and post-restore checkpoints, then exited with code 0.

The four blocks use a Williams order. Each arm occupies every position once, and each ordered pair appears once within a block.

| Block | Arm Order |
| --- | --- |
| 1 | control → title-only → blank → image-only |
| 2 | title-only → image-only → control → blank |
| 3 | image-only → blank → title-only → control |
| 4 | blank → control → image-only → title-only |

Each pass published 64 status items using the exact compact restore payloads. All payloads matched and all items closed in every pass. The 1,024 native readbacks matched the expected fields and the prior full-content control. Click, tracking, open, and send callbacks remained at zero.

The live observation was anchored to publication for 500 ms with 8 ms sample steps. Observed elapsed time ranged from 500.09 to 505.44 ms. Main CPU counters started before publication and ran through the observation window.

## Pass Results

| Pass | Block | Arm | Publication (ms) | First Tick (ms) | Largest Gap Through Window (ms) | Main CPU Through Window (ms) | Largest Later Gap (ms) |
| ---: | ---: | --- | ---: | ---: | ---: | ---: | ---: |
| 1 | 1 | control | 113.72 | 102.89 | 216.61 | 391.31 | 63.38 |
| 2 | 1 | title-only | 119.60 | 132.45 | 252.05 | 342.66 | 20.81 |
| 3 | 1 | blank | 87.89 | 87.53 | 175.42 | 315.62 | 16.66 |
| 4 | 1 | image-only | 89.80 | 112.48 | 202.28 | 351.73 | 41.99 |
| 5 | 2 | title-only | 93.97 | 92.96 | 186.92 | 347.97 | 24.98 |
| 6 | 2 | image-only | 92.93 | 110.06 | 202.98 | 361.11 | 46.51 |
| 7 | 2 | control | 97.03 | 95.18 | 192.21 | 262.24 | 88.70 |
| 8 | 2 | blank | 95.16 | 13.96 | 109.12 | 322.95 | 37.63 |
| 9 | 3 | image-only | 85.80 | 29.47 | 115.27 | 343.39 | 83.61 |
| 10 | 3 | blank | 121.25 | 86.25 | 207.50 | 370.30 | 24.93 |
| 11 | 3 | title-only | 124.40 | 173.45 | 297.85 | 395.81 | 28.79 |
| 12 | 3 | control | 96.53 | 230.44 | 326.98 | 424.08 | 23.66 |
| 13 | 4 | blank | 87.68 | 156.93 | 244.61 | 347.07 | 21.11 |
| 14 | 4 | control | 92.82 | 14.25 | 293.04 | 402.79 | 293.04 |
| 15 | 4 | image-only | 126.69 | 52.87 | 179.55 | 156.15 | 12.90 |
| 16 | 4 | title-only | 104.54 | 156.15 | 260.69 | 388.85 | 31.36 |

The largest later gap was 293.04 ms on pass 14, after a first tick at 14.25 ms.

## Block Contrasts

Each contrast is first arm minus second arm. Positive values mean the first arm had a larger gap or used more Main CPU.

| Factor | Contrast | Gap Median and Range (ms), First Arm Higher | Main CPU Median and Range (ms), First Arm Higher |
| --- | --- | ---: | ---: |
| Title Without Image | title-only minus blank | +77.22 (+16.08 to +90.34), 4/4 | +26.27 (+25.02 to +41.79), 4/4 |
| Title With Image | control minus image-only | +63.90 (-10.77 to +211.71), 3/4 | +60.13 (-98.88 to +246.64), 3/4 |
| Image Without Title | image-only minus blank | -19.10 (-92.23 to +93.86), 2/4 | +4.60 (-190.91 to +38.16), 2/4 |
| Image With Title | control minus title-only | +17.21 (-35.44 to +32.34), 3/4 | +21.11 (-85.73 to +48.64), 3/4 |
| Full Versus Blank | control minus blank | +65.76 (+41.19 to +119.47), 4/4 | +54.76 (-60.72 to +75.68), 3/4 |

With no image, title-only had larger gaps and Main CPU in all four blocks than blank. With image, control had larger values than image-only in three of four blocks. Image effects varied across blocks. Full control had a larger gap than blank in all four blocks and higher Main CPU in three.

## Verification And Limits

The one signed session had zero focused windows after restore. The app and supervisor reached terminal success. The protected-files list contained 15,807 records and matched SHA-256 14034f641cfa1890779cfc56deb3d981675691a8846028bcb1c0f91672c36592. Its 3,689,270 bytes were verified and represented by a compact pin record.

All four private run roots were removed after the evidence hashes matched. Full roster acceptance and a content-preserving improvement remain open. [Retirement](evidence/retirement.json)

## Evidence

The evidence directory contains the pinned app and supervisor receipts, scope and verification receipts, module record and files, inventory, probe build receipt, native source diff, generated source, and baseline source. Native addon binaries and the protected-files list were verified and remain outside this archive.
