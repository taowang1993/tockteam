# Saved-Menu Drawing and Native Read Sizes

Both candidates missed their timing gates.

## Status-Button Drawing

The offscreen probe set the AppKit cell to single-line mode before the existing setters. All 28 eligible cases matched public button state and pixels at 1× and 2× in Aqua and Dark Aqua. Fourteen eligible cases drew visible content. Eight additional cases with line separators also matched in this fixture. Across eight balanced pairs of 64 draws, the median saving was **0.10 ms** and **1.10%**. Five pairs improved. The gate required 4 ms, 15% and six improving pairs. The process opened zero windows and created zero status items. Its process group retired. [Offscreen Results](offscreen.json) · [Timing Gate](offscreen-gate.json) · [Apple Cell API](https://developer.apple.com/documentation/appkit/nscell/usessinglelinemode)

## Checked Native Reads

Three staged Node variants used the same product reader and differed only in the native chunk size. All 54 timed passes matched the expected digests, manifests, icons and selections for 64 bundles. Each pass joined eight native groups and ran eight late revision checks. All three variants refused a deliberately mismatched revision. The near-limit roster hashed 1,057,301,312 bytes per pass. The verified 16,384-file fixture was removed. [Reader Comparison](read-chunks.json)

| Read Size | Near-Limit Median Saving | Near-Limit Pairs Improved | Mixed Median Saving | Compact Median Saving |
| --- | ---: | ---: | ---: | ---: |
| 1 MiB | 0.23 ms | 4 of 6 | −0.70 ms | −0.43 ms |
| 2 MiB | −0.93 ms | 0 of 6 | −1.16 ms | −0.03 ms |

The earlier signed profile recorded 45 status-item samples and 29 status-button drawing samples among 79 Running samples in the 137.04 ms later gap. Four samples contained the named text-or-symbol group. These stack counts overlap. The next timing pass can isolate status-item scene creation or measure the remaining cost of synchronous bundle planning. The full signed restore still needs a measured improvement that preserves all 64 wires, fresh file and receipt checks, and publication in the same turn. [Signed Profile](../launcher-saved-menu-fixed-window-profile/report.md) · [Verification](verification.json)
