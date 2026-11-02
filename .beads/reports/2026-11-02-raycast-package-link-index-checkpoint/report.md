# Compact Package Link Index Checkpoint

The compact index stores hashed link paths and detached literal targets. It exposes lookups only after the expected row count and ordered descriptor hash match. Premature lookup, duplicate rows, malformed input, digest mismatch, mutation after sealing and budget exhaustion all fail closed. The budget checks compact JSON pair bytes plus a fixed resolver reserve under 4 MiB; it is separate from total JavaScript heap usage.

Two genuine test-first cycles cover rejecting a partial namespace, then using a complete sealed index with the pure link resolver. The focused three-file run passed all 21 checks with no skips or cancellations. Three real private compressed-file cases confirm that source EOF, hash and successful close precede index sealing; incomplete EOF or source-close failure leaves lookups unavailable even after all expected rows arrive. The fresh fixtures were removed after the checks.

Independent review applied all three review references and found zero material issues. Root verified the saved source, test and review bindings. Literal targets remain data in the index: every link still needs the separate resolver's path and cycle checks before a copied tree can be accepted.

The actual 18,831-link graph has not yet been audited, and the actual encoded index size remains unmeasured. Next is a separately reviewed two-pass consumer of the authenticated saved inventory: build and seal the compact index, then resolve every saved link against that complete namespace. This avoids retaining the earlier 6,144,445-byte table of full paths and targets.

Task `tockteam-qwzg.10.5.12.11` remains in progress. No package owner, GO, full-stage copy, builder, dependency acquisition, signing, app, native or installed check occurred. Filesystem copying, complete destination hashing and inventory verification, offline package inputs and the guarded package protocol remain open. The full goal remains incomplete: 37 groups, 131 clauses, exactly three exclusions and the approved extra controls.
