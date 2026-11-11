# Cooperative Saved-Menu Byte Reads

Source **37ab9b34047e5b676f02591fa10f72419267a129** lets Desktop continue processing events while the second fresh native bundle read finishes. Every bundle byte is still hashed for each restore. File and directory revisions, selection, trust, saved menu state, captured catalog ownership, currentness and live-menu deduplication remain in the final synchronous admission and publication turn. Readiness grants no authority. Older native bridges retain their synchronous path.

One controller admits one pending native group at a time. A replacement restore drains the preceding group before starting another. Closing invalidates publication; the outstanding read remains owned until it joins. Native readiness counts finished worker lanes with an atomic value; `finish()` still joins and checks successful completion. Both the finish function and an extracted readiness function retain the native owner until disposal.

The public Desktop heartbeat regression failed on the old path with `false !== true`, then passed. Seven further cases cover edits during the wait, replaced catalog receipts, disablement, latest saved state, close, replacement and malformed readiness. Parent review removed a hardcoded revision verdict from one test and replaced a fixed-turn wait with an explicit discovery signal. All **153 focused checks** and TypeScript passed. Independent and parent review applied the simplification, security and performance references with **zero confirmed findings** in the six changed files.

The actual universal native module compiled for **arm64 and x86_64** and passed strict ad-hoc signature verification. Seven real-reader checks verified digest and metadata parity, cooperative waiting, one-use admission, a late same-size edit, cancellation cleanup, consumed callbacks and an extracted readiness callback surviving collection of its finish function. Its **33,744,896-byte** fixture was verified and removed. No Electron app, image decoding, pasteboard, global input or account was involved in those checks.

## Maximum Reader Component Comparison

The same compiled native bridge read **64 distinct 16 MiB bundles**, with **8,192 files** and **1 GiB** of fresh bytes per pass. The only comparison variable was synchronous versus cooperative read orchestration. Baseline, candidate, candidate, baseline all matched the expected digests and metadata. All eight native batches were initially pending on every pass.

| Run | Reader | Wall Time | Longest Gap | Process CPU |
| --- | --- | ---: | ---: | ---: |
| 1 | Synchronous | 139.73 ms | 143.47 ms | 1,044.70 ms |
| 2 | Cooperative | 165.85 ms | 21.55 ms | 1,169.42 ms |
| 3 | Cooperative | 166.71 ms | 21.90 ms | 1,187.72 ms |
| 4 | Synchronous | 159.80 ms | 162.99 ms | 1,151.15 ms |

Paired median gap savings were **131.50 ms**. Both pairs improved. The median process CPU ratio was **1.07558**, within the preset **1.15** cap. Median wall time increased from **149.77 ms to 166.28 ms**. This is a responsiveness improvement in the native file-reader component. It does not establish the full AppKit restore result. The exact fixture and its **129 directories** were verified and removed; all **73 resource checks** passed.

The [component receipt](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-cooperative-menu-reads.noindex-PPMVET/maximum-reader-comparison.json) preserves the gate, pairs, resource readings and cleanup. The [verification index](/Users/taowang/projects/tockteam/.beads/reports/launcher-cooperative-saved-menu-reads/verification.json) pins the source checks, native results, build and package.

## Compiled and Signed Candidate

The Main compiler reproduced the previous signed Main exactly, then compiled the four changed TypeScript sources within the same **1,073-input** graph. New Main is **4,495,825 bytes**, SHA-256 `af90c1d5358f11aafa49090b8e4fb5f553370c1b0ba0978426eb2215cb90a15a`. The signed universal menu module is **1,336,608 bytes**, SHA-256 `3b2385202f515399f8e65308a50c12912b5b86831b310ad3db7a0d977a7c3b98`.

The [signed package](/Users/taowang/projects/tockteam/.cache/raycast-private-mac-package.noindex-tem4G1/result.json), SHA-256 `16f9774ec8ead1787eb5eb3c7b2618b6197e6afb4a5c13b298cee175f5b10e3c`, passed deep, strict verification. Only packed Main and the unpacked menu module changed among **3,896 archive members**. The **3,894 others**, corrected notice, native File Picker and sidecar payloads matched the prior package. Its bundle seal is `fe323ca46705c0b66551f73ea0a8b864c1ab7ab9ac3b813216105ce1f06edb10`. All compiler and signing handles are terminal. This package has not been launched or installed.

Full acceptance remains open under **.8.13.8.1.9**. Next run the existing full **64-menu** signed Mac comparison with the same roster, eight late-revision batches and **500 ms** observation window. The prepared measurement wrapper now preserves `finish.ready()` and supports the new preparation method; it still needs the final package and source bindings before launch. No new Desktop or installed acceptance is claimed. The original **37 groups, 131 clauses, three exclusions and six adjacent controls** remain intact, and the whole goal remains incomplete.

```sh
.stage/node-runtime/bin/node --test --test-concurrency=4 --test-reporter=tap --test-timeout=45000 tests/user-raycast-owned-directory.test.ts tests/user-raycast-desktop-menus.test.ts tests/user-raycast-catalog.test.ts tests/user-raycast-install.test.ts tests/user-raycast-menu-state.test.ts tests/user-raycast-desktop-menu.test.ts
.stage/node-runtime/bin/node node_modules/typescript/bin/tsc --noEmit --pretty false --incremental false
```
