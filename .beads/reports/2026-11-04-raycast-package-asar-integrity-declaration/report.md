# ASAR Integrity Declaration Normalizer

Pure preparation at `c2f9f650f678eca19b5f86e71d39b5f2847ef27a`. The normalizer accepts a bounded, consistent declaration and returns detached frozen metadata. These runs perform no filesystem or member-content I/O and establish no actual content integrity. Full Raycast work remains incomplete.

`normalizeAsarIntegrity({memberBytes, integrity})` accepts caller-authenticated normalized JSON records and ordinary arrays. The request has exactly two fields; the declaration has exactly `algorithm`, `hash`, `blockSize`, and `blocks`. SHA256 and primitive 64-character lowercase hexadecimal digests are required. Byte counters are safe integers; negative zero is rejected. Block size is a positive counter, with no allocation based on it and no imposed producer-default or reader-span limit.

The normalizer uses BigInt for `max(1, ceil(memberBytes / blockSize))` and checks the 1,024-block ceiling before iteration. It separately checks that the exact returned declaration serializes to at most 65,536 ASCII bytes before copying its output array. With block size one, 976 blocks serialize to 65,513 bytes; 977 and 1,024 exceed the serialized cap. The ordinary array must have the exact count and an own valid digest at each position.

Empty members require the known SHA256 of empty input globally and in their single block. One-block declarations require matching global and block digests. These checks establish declaration consistency relative to the supplied size; that size and the corresponding source bytes remain unverified. Multi-block global hashes are preserved without deriving them from block hashes. Source metadata stays unchanged; returned metadata and its copied, ordered block array are frozen.

The source facts record [the official Electron ASAR integrity writer](https://raw.githubusercontent.com/electron/asar/main/src/integrity.ts), including its four fields and empty-input behavior. This observation does not bind the current project's dependency version.

Validation preserved one genuine RED→GREEN cycle: the null stub failed the detached-declaration assertion (`dff33d`), then the same corrected 1,091-byte main passed (`b66745`). The 2,195-byte implementation remained unchanged for the first boundary run (`aca7b3`), which passed 5/5 with zero failures, skips, or cancellations. Six distinct passing cases span two successful child runs; no combined run is claimed. Cumulative genuine counts are 55 global and 42 current-private.

A pre-execution review corrected a test comparison that could hide source mutation. Root also replaced invalid-hex sentinels in the unexecuted Luna draft so the one-block mismatch check exercises digest equality. Those static corrections are not RED results. Preimages, syntax receipts, exact command configurations, saved tool returns, and reviews are retained. No completed test or producer was replayed for publication.

Root and the independent reviewer applied code simplification, security and hardening, and performance optimization; no material findings remain for this finite component. Runtime checks bind the fixed path, version, environment, and file identity, without claiming a fresh runtime binary body hash.

Actual member bytes, expected inventory, source provenance, dependency resolution, physical projection, missing-integrity policy, large headers, and the complete inspector remain open. Earlier preparation separately hashed ten selected package payload files; this pure component adds no package-content observations. Copy eligibility, package execution, actual package-owner approval, and full-goal completion remain false. The administrative goal state stays paused and the preparation issue stays in progress.
