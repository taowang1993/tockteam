# Saved-Menu Fixture Observer: Rotations and Removal

The private observer now records root mode normalization, owned directory moves, replacement of an owned published file, and recursive/forced removal. The unchanged rotation test went from the intended **0/1** refusal to **1/1**; the final combined gate passed **9/9**, without failures, skips, cancellations, or todos. This pins implementation **1c327cea**. Directory reuse is a later, separate checkpoint; full setup and the 37-group / 131-clause goal remain open.

## Behavior and Evidence

Before moving or removing data, the observer traverses recorded child sets and verifies each known entry, parent listing, file identity, bytes, and hash. It refuses affected subtrees with open descriptors. Directory moves require an absent destination; file publication may replace an already witnessed file. After rename it verifies the old path is absent and moved inode/content identities match, then transfers only those nodes and updates parent records and counters. The moved root's ctime may change; descendant metadata remains exact.

Native recursive rm bypasses JavaScript leaf wrappers, so validation happens before the native call. Only after normal return and absence checks are the selected known records removed. Unknown targets or children refuse the operation. Force removal of an absent path preserves native no-op behavior. Root removal belongs to the outer owner after restoration.

The positive test moves a nested directory, overwrites the known published file, removes the prior tree, removes a missing temporary path, and removes the published file. It verifies 11 original undefined returns, retained inodes, counters, event hashes, quiet post-restoration reads, and exact restoration of all 16 selected bindings. Three files and two directories are created and removed inside the test; the final receipt is an empty root.

The separate removal boundary creates a known file and a test-owned unobserved empty nested directory. Its complete independent receipt is sealed before refusal. The observer refuses recursive removal, preserving the directory and the 39-byte file. Independent test cleanup uses that earlier receipt after restoration, without granting ownership to the observer.

Exact staged Node 24.20.0 / arm64 / ABI 137 selectors ran with a clean environment, preserved HOME, no preloads, and `--test --test-concurrency=4`:

- RED e6cb98: 0/1 at the previous implementation's unsupported root chmod, before file creation.
- GREEN 26f75a: 1/1 using the same corrected test, 6c91cde0.
- Final e1f3d7: 9/9 including the prior source and descriptor checks and the removal boundary.

These separate histories total eleven results: ten passed and one intended failure. External checksum preflights passed 10, 10, and 15 pins. All eleven fixture roots were removed, with 163 bytes reported at outer cleanup. That count excludes files already removed inside the positive rotation sequence.

The independent inventory contains 33 files / 320,474 bytes. Root verifier e9bc1c checked complete identities, exact root sets, frozen/source hashes, all nine original API-return byte joins, and all eleven path absences. The origin record preserves its source and actual result; saved evidence alone does not authenticate execution origin.

## Review and Limits

Current findings: **0**. Product findings: **0**. Root and independent review applied Code Simplification, Security and Hardening, and Performance Optimization. Three private test-draft issues were fixed before execution: a nonexistent restoration assertion; retaining an obsolete cleanup receipt after known creation; and reading a missing leaf when the fallback receipt described an empty root. Original drafts remain preserved. The source-boundary test's rename title was corrected; its assertions did not change.

This checkpoint does not verify cross-parent moves, recursive mkdir, expected EEXIST reuse, asynchronous APIs, FileHandles, public setup, full fixtures, actor custody, native addons, host resources, or performance. The synchronous verification rereads affected bytes and is removed before timing. Product source e78fb59dd37f3c8fab007af59a57cff6dcfd633f and ledger 09957d93 (277 entries / 1,057 pins, full flags false) remain unchanged.
