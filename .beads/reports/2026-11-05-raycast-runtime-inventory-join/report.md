# Runtime Inventory Join Regression Evidence

The new pure incremental joiner validates paired logical entries and current-metadata witnesses, including directory close order and independent directory/global hashes. It keeps bounded counters, hash states and at most 18 directory frames. It performs no filesystem I/O and leaves literal links unresolved. This report covers its fixture verification; the complete saved runtime inventories have not yet been joined.

`createRuntimeInventoryJoiner({expected, limits?})` returns frozen `push`, `close` and `finish` operations. Entry indices, parents and UTF-16 sibling order must match. Close witnesses must match names-array, names-line, immediate-child metadata and summary hashes. `finish` requires exact counts, groups and all four aggregate hashes. Any failed operation makes the instance unusable.

| Phase | Tests | Passed | Failed | Assertion Failures |
| --- | ---: | ---: | ---: | ---: |
| RED, actual child status 1 | 8 | 0 | 8 | 8 |
| GREEN, actual child status 0 | 8 | 8 | 0 | 0 |

Actual RED was `e5582c`, followed by the Root-owned, preimage-guarded null-stub replacement `874231` and GREEN `2689c1`. Both runs used the same 22,047-byte test source, SHA-256 `882385c86f0783a407b39348ce52af71ab53c7ba7c86e3d7a16e7814ab0bd452`. The current implementation is 13,481 bytes, SHA-256 `f4c1fd0a45b16087b1f7844b89f65825b8d06de1bf6f71aeba858afb56fb7b2f`; the 73-byte null source and its historical identity remain preserved.

The fixture has 11 entries, six directory closes and three literal links: 17 logical events and 20 metadata events. It includes empty and nested directories, both runtime roots, Unicode names, relative and absolute link literals, and a 121,911,744-byte file size represented only as metadata. Its recursive oracle independently pins all directory and global hashes. Exact UTF-8 name bytes 28 pass and 27 fail; source-file sizes do not inherit the 65,536-byte metadata retention limit.

The eight groups cover complete folds, indices/tree order, each close-witness field, aggregate and JSON property-order disagreement, detached snapshots/frozen output, callback-free malformed/proxy/accessor rejection, tighter limits, and terminal/arity/completion behavior. Legacy 60 global and 47 private helper cases, four prior ancestor-guard cases and six prior row-normalizer cases were not rerun or merged into this eight-case count.

All native output was saved before semantic assertions as bounded JSON/base64 chunks. Root independently decoded canonical base64, checked offsets, and verified complete byte counts and chunk/whole hashes: RED stdout 9,814 bytes, GREEN stdout 1,951 bytes, stderr zero for both. The raw native bytes were preserved. Descendant quiescence is not independently attested.

Before the first test run, Root corrected the unexecuted mechanical fixture: a 12-byte link literal had a 13-byte declaration, logical-event counts omitted directory closes, some parent/order negatives would fail earlier unrelated checks, and the original summary literals required independent recalculation. Scope/test/syntax version 01 remain unchanged and unexecuted. Version 02 adds direct Unicode-byte, snapshot, aggregate, malformed-data and lifecycle checks before RED.

The first pure fixture calculation returned status 0, but its tool preview was truncated and could not be parsed as complete JSON. That partial return is preserved. The subsequent functional fixture materializer wrote the complete oracle needed by the new test. These calculations invoked no production module or tests and queried no original payload. Neither event is reported as a test failure.

Root and independent review covered code simplification, security and hardening, and performance optimization before the test step and after the new receipts. No material findings remain. The unchanged 6,015-byte row normalizer is a pinned dependency; source rows and identity values remain detached data expectations.

Actual runtime body hashes/copies, full-stream admission, alias resolution, effective builder selection, private assembly, package execution, package-owner approval and whole-goal completion remain false. The replacement app has not been built. The full 37 groups and 131 clauses, exactly three exclusions and approved extras remain incomplete; the 735.324 ms pause remains open.
