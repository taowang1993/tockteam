# Bounded Production Payload Capture Guards

The first-party capture guard now checks one selected package root against its original identity, saved namespace digest and counts, and original manifest identity and hash. It caps shared hash bytes, port calls, metadata widths, and cooperative elapsed time across roots. It rejects internal links and preserves the first failure.

Two meaningful test cycles are preserved: the missing guard failed its positive check before implementation and then passed; five checks exposed a failed-state bug and then passed after the correction. The final private profile passed 23 checks across three explicit Node test files, with zero skipped or cancelled checks. Independent review and Root review applied all three review references and found zero remaining helper-local issues.

There was one confirmed tooling finding, fixed before any production payload read:

1. **P2 — A falsy thrown value could lose the first failure.** The initial guard used the thrown value as its failure marker. Throws of `undefined`, `null`, `false`, zero, or an empty string could permit another capture attempt or replace the original failure. A separate failed-state flag now retains the original value and blocks later calls. The same five checks failed before the four-byte correction and passed afterward.

The current source adds a comment spelling out the caller's authority contract. Its exported function is byte-identical to the source used by the 23-check profile; the tested predecessor and the exact comment change are preserved. No tests were replayed for that comment or this publication.

The caller must authenticate each index, root, identity, manifest hash, and namespace as one tuple from the accepted saved rows, bind the absolute filesystem base and original parents, and provide the external hard watchdog and observed terminal status. This helper uses trusted synchronous ports. It does not establish an atomic filesystem view, source provenance, execution authority, dependency resolution, or production closure.

The private checks exercise synthetic filesystem ports. No selected package payload was read by this work. The separate 84-root runner and its caller binding remain a distinct preparation slice; actual payload capture still requires a fresh, complete Root and strong scope review. Packaging preparation, the saved 735.324 ms pause, and the full Raycast objective remain incomplete.
