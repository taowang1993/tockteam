# Compiled Packaging Control Paths

The second bounded source read passed: ten additional compiled files, 142,534 bytes and ten closed full-range reads. Seven previously observed files were checked only for metadata; their bodies were not reread. Four new directory identities were captured after ten known directories, for fourteen directory records.

The combined source evidence supports a specific candidate for an unsigned Mac build:

- Use an exact standalone JSON configuration path with extends:null. The explicit path bypasses project build/config discovery; executable configuration and dynamic hooks remain excluded.
- Bind exactly Mac, arm64 and dir. This still stages and builds the app directory.
- Set nodeGypRebuild:false and npmRebuild:false. Module collection is a separate path that still needs to be bound.
- Set mac.identity:null and forceCodeSigning:false. In the observed Mac sign call, the helper returns before Keychain lookup. Mac signApp nevertheless returns true, so the base class can emit afterSign; that hook and all other user hooks must be absent.
- Supply a sealed local Electron42.3.0 distribution and disable alternate FFmpeg, custom download hooks and fuse changes.
- Set top-level publish:'never' and configuration publish:null. The Darwin publishing listener returns before update metadata work for the dir target's empty distributable-target list.

Windows modules remain eagerly imported through the public index and internal index cycles. The Squirrel package require is inside its target branch, so rejecting that target avoids the observed branch; this does not establish a Windows-free dependency closure. The one saved optional edge279 remains unavailable.

These are source-backed conditions for a future private build. No packaging tool module was executed, and no final input, configuration, copied destination or package owner has been admitted. Mac application creation/icon helpers, the collector/package-manager path, published-artifact correspondence, complete private tool exports and exact Electron custody remain open. Copy budgets, lifecycle supervision and full package inspection follow those prerequisites.

Root read all eighteen owned compiled-code copies from both cohorts. An independent reviewer checked the new receipts and ten new copies, then joined six explicitly supplied prior copies. Both applied code simplification, security and hardening, and performance optimization. The observer ran once after review; its source is spent for context, publication, post-review and new-head replay.

The unchanged reader retains at most65,536 bytes per file. There were no new tests or product-code changes; packaging-helper counts remain60 global and47 private. Both source elapsed values were sampled at result assembly before final result-file writing and directory sync. Earlier wording about finalization must not imply those final writes were included. Neither elapsed value is a benchmark.

The [previous tool checkpoint](/Users/taowang/Documents/Codex/2026-10-31/read/outputs/launcher-package-compiled-tool-contract-816405c6/report.md) contains the first ten-file observation and public metadata. This checkpoint preserves the next ten-file observation and the joined conditional design.

The private-package prerequisite issue remains in progress. Policy, provenance, complete closure, tool execution, copy/package/owner admission and whole-goal completion remain false. The saved735.324ms pause and actual app/installed acceptance remain open.
