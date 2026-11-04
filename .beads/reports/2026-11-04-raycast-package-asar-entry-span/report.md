# Pure ASAR Entry-Span Planner

A 2,034-byte pure helper now plans a packed ASAR entry's byte span with checked arithmetic. It is preparation code and does not read or verify an archive. Source base is `32386f0829e52fdeca39d1ed20c3d3f855de44b2`; product `0745183c`, CPU source `c707508c` and evidence `b31718ba` remain unchanged.

The helper accepts caller-authenticated normalized JSON/scalars. It validates safe byte counters, a uint32 header size, canonical decimal offset strings and an explicit read mode. It rejects directory, link and unpacked entries. Start and end arithmetic uses `BigInt`; the resulting range must fit both the archive and safe-number bounds.

Retained mode caps entry bytes at 65,536. Streamed-hash mode returns a fixed 65,536-byte chunk declaration; it performs no streaming or hashing. The returned flat plan is frozen. This function does not sanitize arbitrary JavaScript objects, enforce aggregate read budgets, parse header names, or establish file identity or provenance.

## Verification

One genuine RED-to-GREEN cycle used the same 782-byte main test: `2fb5d1` failed the missing span behavior, then `e4d884` passed after the implementation. Six boundary checks then passed on the same final module. They cover malformed offsets and counters, header limits, file-kind rejection, exact EOF, safe-integer edges, retained/streaming limits, frozen output and preserved input data. Verification consists of those one-case and six-case passing child runs; no combined-run receipt is claimed.

The boundary wrapper expected a failure based on an incorrect trailing-newline concern. The child actually passed all six checks; the wrapper stopped on its expected-status assertion after saving the raw result. Root verified that saved status/TAP and the module, test and runtime pins in `392d25`, without rerunning the checks or changing the implementation. The raw `RED02` phase label records intent only and is not RED evidence.

A display error after the boundary-file writer completed was recovered from the already-saved writer return and pin. The writer was not repeated. These expectation and display errors do not add a genuine cycle. Counts are now 49 global and 36 current-private.

Strong review applied simplification, security and hardening, and performance perspectives to the code, tests and passing-evidence admission, with zero material findings. All child/tool handles are terminal and retired. Raw results, the stub preimage, syntax receipt and failure history are preserved.

## Remaining Scope

The next proposed primitive will read only a pinned file range with bounded buffers, a finite per-call budget, repeated file/parent identity checks and span-only hashing. Header parsing, entry uniqueness, aggregate policy, source/tool custody, current asset verification, application copy and package-owner admission remain unfinished.

Beads `tockteam-qwzg.10.5.12.11` remains in progress for preparation. Full Raycast 37 groups and 131 clauses, exactly three exclusions and approved extras remain incomplete. All whole inventory, selection, resolution, projection, provenance, copy, package, owner and full-goal flags remain false. No package owner, acquisition, product build, signing, app, native, GUI or installed action occurred. Retained-file caps remain 65,536 bytes. No completed test or producer was replayed for publication.
