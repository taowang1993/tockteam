# Saved-Menu Native Directory Enumeration

The checked restore reader compared the current JavaScript directory walk with descriptor-relative metadata reads and the Darwin bulk directory call. The prototypes checked the opened parent against its planned revision and checked the descriptor and path again before returning. The existing JavaScript sort and SHA-256 framing stayed in the read path. [Apple Kernel Manual](https://github.com/apple-oss-distributions/xnu/blob/main/bsd/man/man2/getattrlistbulk.2)

All 54 timed passes matched the expected bundle digests, manifests, icons and selections for 64 bundles. Separate parity passes matched every checked file plan, including its order and revision fields. Every measured pass joined eight native batches and ran eight late revision checks. Both native paths matched the filesystem tuples for Unicode, executable, directory and symlink cases. They refused an exceeded entry bound and a stale parent. Each restore-reader arm refused a symlink and an in-place edit with the original size and modification time. [Verification](verification.json) · [Timing Rows](result.json)

| Directory Walk | Near-Limit Median Saving | Near-Limit Pairs Improved | Mixed Median Saving | Compact Median Saving |
| --- | ---: | ---: | ---: | ---: |
| Descriptor-Relative | −0.70 ms | 1 of 6 | −0.61 ms | −0.28 ms |
| Bulk | 0.23 ms | 4 of 6 | 0.90 ms | 0.32 ms |

Both missed the near-limit gate of 8 ms and five improving pairs. The 16,384-file, 321-directory fixture matched its seal before removal. These measurements cover staged Node. The signed 64-menu restore still needs a measured improvement in AppKit scene or redraw work under the original publication and readback contract. [Timing Gate](gate.json) · [Signed AppKit Profile](../launcher-saved-menu-fixed-window-profile/report.md)
