# Worker Progress Server

The private progress server now validates and persists a request through one synchronous parent port before returning its acknowledgement. The final pure gate passes **15/15**, with zero skips, cancellations, or todos. Independent review using all three references found **zero current defects and zero product defects**.

This checkpoint covers controlled in-memory ports. The actual filesystem writer, worker client, IPC transport, disconnect/drain behavior, comparison worker, and collector integration remain open.

## Request and Acknowledgement Contract

The server captures the expected owner digest, phase, child/parent identifiers, root identity, channel identifier, and parent directory. Requests must be plain own-data records with the exact field set and contiguous sequence 0–127. Proxy objects, accessors, nested values, invalid numbers, oversized strings, and reserved provenance fields are rejected before the writer is called.

Metadata allows 44 bounded scalar fields. The server adds four provenance fields that bind the request sequence, canonical request SHA-256, channel, and child identifier. It reserves room for the longest checkpoint sequence before writing; the final checkpoint remains within the existing 512 KiB encoder limit. Stages allow 73 characters plus the parent’s seven-character `worker-` prefix.

After the writer returns, the server checks the canonical parent-owned filename, increasing global checkpoint sequence, byte count, and SHA-256 against a fresh encoding of the requested checkpoint. It returns an immutable acknowledgement without exposing the file path. Reordered safe input fields produce the same request hash. Invalid input, writer failure—including the value `0`—or a bad receipt makes the channel fail closed. Reentrant requests cannot obtain an outer acknowledgement.

The writer is explicitly a trusted synchronous port. A resolved Promise used as a wrong receipt is refused; rejected asynchronous writers are unsupported and require separate observation/drain work. No asynchronous writer was exercised.

## Preserved Test History

| History | Actual Chunk | Result |
| --- | --- | --- |
| Initial unwired receiver | `ab0f48` | 0/1: acknowledged without calling the writer |
| First persistence slice | `4f2659` | 1/1 on the unchanged primary test |
| Boundary gate before hardening | `6a9086` | 1/15: fourteen intended guard failures |
| Hardened server | `bfe394` | 15/15 on the unchanged expanded test |

These are four separate executions: 32 historical checks, 17 passes, and 15 failures. No failed run was relabelled as passing. Before the first execution, the primary test’s port signature was corrected to match `writeCheckpoint(stage, metadata)`; the original unexecuted draft is retained.

The exact selectors use staged Node 24.20.0 and `--test --test-concurrency=4` in a minimal environment. Test sources, the scalar encoder, freezer, and evidence helper were copied into new private proof roots and independently checksummed before each execution. No completed proof was replayed for publication.

## Publication Evidence

The [inventory](inventory.json) records 41 files and 184,205 bytes, including 21 source files and 133,490 source-code bytes. The remaining files preserve frozen manifests, checksums, and actual tool returns. Root’s independent metadata verifier (`6bbab1`, exit 0) checked every full file identity/hash, exact root set, source-copy link, and all twelve byte-for-byte joins to the [original API documents](origin/original-api.json).

The [origin verification](origin/verification.json) contains the actual verifier return. The [server review](reviews/server-review.md) states the port precondition and integration limits. Saved execution receipts still require external origin authentication; archived hashes alone are not process-custody or runtime authority.

Product source `e78fb59d` and compatibility ledger `09957d93` remain unchanged. No large fixture, real native addon, host-resource adapter, benchmark measurement, app, account, or installed-app check ran. The 735.324 ms saved-menu pause and the full 37-group / 131-clause / exactly-three-exclusion goal plus approved extras remain incomplete.
