# Comparison Fixture Cache-Control Review

The descriptor-cache shortcut is **NO-GO for fixture integration or another full setup/comparison**. Root accepts this finite source-research result after independent review. It does not reject every possible future adapter and does not authorize implementation, compilation, descriptor policy calls, resource sampling or another setup run.

## What the Saved Failure Establishes

The comparison driver is composed. All thirteen existing child work items are closed, including the unsuccessful full-setup attempt. The spent setup attempt stopped on resource row 84: free memory was 465,174,528 bytes against the unchanged 536,870,912-byte floor. It produced no complete fixture, native load, comparison or timing rows. The saved counters do not identify file caching, an allocation leak or unrelated activity as the cause. The original failed resident test and this distinct failed setup remain failed; neither is permission for a retry.

Accepted diagnosis: [report](/Users/taowang/Documents/Codex/2026-10-31/read/outputs/launcher-comparison-memory-diagnosis-33e26cc3/report.md), SHA-256 `1e9b7759a72b596ca3c1214e4a9588b64e71af8d1a4d70e4f4ff09eed032a89c`.

## Source Findings

Apple exposes `F_NOCACHE` as a descriptor operation, separate from the file-wide `F_GLOBAL_NOCACHE`. A successful setter would establish an API call on one owned descriptor, not prove cold physical reads or the memory-refusal cause. [Apple fcntl manual](https://developer.apple.com/library/archive/documentation/System/Conceptual/ManPages_iPhoneOS/man2/fcntl.2.html), [Apple header](https://github.com/apple-oss-distributions/xnu/blob/main/bsd/sys/fcntl.h#L269-L291).

The staged Node v24.20.0 Darwin metadata exposes neither `O_DIRECT` nor public `fs.fcntlSync`. libuv maps its direct-I/O flag to zero when the platform has no matching flag; its ordinary open does not add Apple's cache command. A JavaScript open flag alone is therefore not an established route. An additional native adapter would be a new implementation boundary. [Node/libuv flags](https://github.com/nodejs/node/blob/v24.20.0/deps/uv/include/uv/unix.h#L378-L396), [Node/libuv open](https://github.com/nodejs/node/blob/v24.20.0/deps/uv/src/unix/fs.c#L338-L357).

A wrapper around exported `fs.open` cannot cover every Node path API. Callback/promise `readFile` and UTF-8 `readFileSync` can open through internal bindings. An explicitly configured FD or FileHandle can be reused, but blanket coverage cannot be inferred. [Node fs source](https://github.com/nodejs/node/blob/v24.20.0/lib/fs.js#L341-L475), [Node promise source](https://github.com/nodejs/node/blob/v24.20.0/lib/internal/fs/promises.js#L1876-L1887).

| Local Path | Descriptor Opportunity | Current Coverage Limit |
| --- | --- | --- |
| Canonical checked reader, lines 29–52 | Explicit synchronous FD before data reads | Preserve original reader, flags, identity checks and fresh full-byte authentication |
| Storage/command-state atomic writes | Explicit exclusive temp FD before write and sync | Policy failure needs owned close and existing partial-receipt behavior |
| Persistence, lines 181–210 and 250–280 | Explicit promise FileHandle before read/write | Observer must preserve original promise, result, error and pending-handle custody |
| Mutation witness, lines 148–175 | Internal FD for content verification | Calls captured native functions outside exported hooks |
| Recipe, lines 119–143 | Path-based writes and binary reads | Node fast paths must be accounted for; an exported-open wrapper is insufficient as a general claim |
| Fixture owner, lines 156–159 | Seals the mutation receipt and restores hooks | Setup observation ends before timed comparisons |
| Comparison harness | Same fixture, three rotating implementations | No descriptor telemetry or cache-policy treatment is currently implemented |

The three cases are `current-node`, `batched-node` and `batched-native-four`. Their configured schedule is one parity pass and three timed rotations each. No full comparison was reached. The source map distinguishes the historical owner pin `80c080ed…` from the accepted/current `c3f65f2a…`; the old source-input snapshot is not a current owner pin.

## Decision and Next Boundary

Do not insert a flag into the existing observer and describe the fixture or comparators as covered. Preserve the original source, recipe, hash addon, eight-job/136 MiB/four-joined-thread bounds, all resource floors, and the uninterrupted fresh-authentication/publication interval.

A future proposal must first choose its exact treatment: setup-only or setup plus all three comparisons. It must map every reachable data-open path; define the before-I/O ownership check; retain an FD/handle when setting or closing fails; preserve asynchronous return/error semantics and partial cleanup; and account for cache warmth and equal comparator overhead. An isolated adapter would need a separate bounded functional scope and implementation/launch review before any native compilation or call. Its functional success alone would not justify a large setup replay or establish a performance gain.

The historical 735.324 ms Node event-loop gap, saved-menu pause, full native matrix and full 37-group/131-clause objective with exactly three exclusions and approved extras remain open. Product and private driver source were unchanged. No fixture, policy call, compiler, addon load, resource sample, app or benchmark was run for this review.

## Review Inputs

- Research scope: `descriptor-cache-policy-research-scope-01.json`, 4,855 bytes, SHA-256 `daa1c9bcc095dda23be3bc304d1f2d67778337786504511729655a61e4ae419c`.
- Corrected FD inventory: `descriptor-cache-policy-fd-inventory-01.json`, 9,811 bytes, SHA-256 `81d0daec1020d965ceceae2a098c85e675701119fd7c3527605f031cc7acd99c`.
- Exact witness/recipe/owner excerpts: `descriptor-cache-policy-source-map-01.json`, 20,679 bytes, SHA-256 `61dc56f87eeda323c9a5595665c2c46c0ecc8750a2fe5b2968668a072058758d`.
- Independent all-three-reference review: `descriptor-cache-policy-independent-review-01.json`, 3,134 bytes, SHA-256 `29a94470dcf24934c73f16e43ea9aada9351be1697156610b8695076ec95eb64`. Its report-accuracy finding is resolved here by distinguishing finite closed tasks from successful execution and identifying the comparison schedule as configured.
- Root applied simplification, security/hardening and performance review, checked those corrections and accepted the finite NO-GO. No implementation or launch approval follows.
