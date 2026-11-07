# Product Saved Menu Batch Verification

Product source `9c38d0639ac0783494433061fd7fb2b5fe2d9416` uses bounded native batches for the final saved-menu reads on macOS. Each native call handles at most eight installations with up to four in-process lanes, one 256 KiB scratch buffer per lane and one open payload file per lane. It joins all workers before returning. SHA-256 byte order and owner-execute framing match existing approvals. Manifest and icon bytes come from the same authenticated reads. The normal single-bundle reader remains the discovery path and supports older valid bridges without the batch export.

The controller keeps all buttons private until verification succeeds. It rechecks file and directory revisions across the full roster after the last group returns, then reads the selection, trust and saved state and checks catalog ownership. Final publication remains in the same turn. The native bridge retains ABI 6 and exposes the reader only through the macOS Desktop Main path.

## Checked Results

- Four focused regressions passed. They cover same-turn publication of two real installations, refusal of one failed entry, an in-place edit after a read and an earlier file edited while a later group completes. The last case first failed against the group-local implementation and prompted the roster-wide check.
- All 124 tests across six focused files passed. TypeScript and the staged whitespace check passed. Independent review applied the three code review references and reported no remaining material findings.
- The actual universal Mac bridge compiled for arm64 and x86_64. A staged arm64 Node run loaded that binary and verified 13 cases, including exact digest and metadata parity, safe bridge fallback, native read refusals, limits, and two real native groups of eight and two. The compiled bridge and its verified bytes remain in the private build root for packaging. The benchmark fixture was verified and removed.
- The exact current Desktop Main compiled with the normal release flags and pinned esbuild. Artifact inspection verified the changed source modules in its dependency graph, including the batch reader and Main loader. The resulting Main, source map and dependency graph are retained in the private build root.

## Direct Reader Timing

Six alternating rounds verified eight distinct warmed bundles with 1,016 approved files totaling 126 MiB. Median verified-reader time fell from **56.31 ms to 22.06 ms**, including the roster-wide file recheck. Every pair was faster. The slowest batch took **23.45 ms**. The ratio 0.392 passed the preset ratio at most 0.60 and maximum 50 ms gates.

The production bridge and reader timing excludes catalog trust, saved menu state and native button publication. The signed Electron baseline remains 727.82 ms of final work with 64 native updates and closes. [Signed Electron Baseline](/Users/taowang/Documents/Codex/2026-10-31/read/outputs/launcher-saved-menu-electron-roster-3e3d36ed/report.md)

## Build Receipts

The first universal build succeeded and left four empty compiler directories. The first proof stopped at its stricter output-layout assertion. The revised proof checked the retained binary and all four empty directories and reused the original compilation. The first Main build also succeeded before artifact inspection hit its 1 MiB dependency-graph cap. Inspection used the measured 1,586,462-byte graph, verified its contents and reused the same Main output. Both first-run receipts are preserved.

Next, package these exact Main and native outputs in a fresh private app, sign and seal it, and rerun the representative Electron restore and teardown. Keep the performance task and whole compatibility acceptance open until their verification completes.
