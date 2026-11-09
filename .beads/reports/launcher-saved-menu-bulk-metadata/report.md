# Saved-Menu Metadata Comparison

The existing restore regression requires the complete roster to be visible in the same turn as the first final batch read. A microtask queued in that read observes all ten items in the success case and zero after a late file edit. Yielding between those reads would change that contract. [Restore Test](/Users/taowang/projects/tockteam/tests/user-raycast-desktop-menus.test.ts:383)

A private command-line probe compared the current absolute-path `lstat` checks with `fstatat` on a verified parent directory and `getattrlistbulk` on the same parent directory. Each arm compared file type, device, inode, mode, size and nanosecond modification and change times against the same recorded files. The descriptor-based arms also checked the directory identity before and after. The Apple kernel manual describes the directory-descriptor API and its symlink behavior. [Apple Kernel Manual](https://github.com/apple-oss-distributions/xnu/blob/main/bsd/man/man2/getattrlistbulk.2)

| Shape | Workers | Path Check Median (ms) | Relative Check Paired Savings (ms) | Bulk Check Paired Savings (ms) |
| --- | ---: | ---: | ---: | ---: |
| Flat | 1 | 7.310 | 1.381 | 3.023 |
| Flat | 4 | 3.367 | -0.157 | 0.601 |
| Nested | 1 | 7.392 | 0.629 | 2.028 |
| Nested | 4 | 3.429 | -0.754 | 0.140 |

Each shape had 64 current bundles with 8,128 checked files. Each arm ran once per block over six balanced blocks. All 72 timed passes matched the expected identities, including executable modes and Unicode file names. The inventory of 16,384 synthetic files and 387 directories matched after the run and the owned fixture was removed. The probe measured metadata checks on a warmed fixture. AppKit publication, content hashing and native bridge conversion were outside the measurement. [Verification](verification.json)

The four-worker bulk savings were under 1 ms in both shapes, and the relative checks were slower. The current late revision check stays in use. The signed measurements still leave the 64-menu pause open. [Signed Timing Comparison](../launcher-saved-menu-signed-full-comparison/report.md)
