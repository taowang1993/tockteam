# Worker Progress Acknowledgements

The private progress protocol now keeps worker continuation behind a checked parent acknowledgement and completed send callback. The combined gate passes **37/37 focused checks**: 15 server checks, 20 client checks, and two checks using the real local checkpoint writer and reader. Independent client and writer reviews apply all three review references and report **zero current findings and zero product findings**.

Real IPC delivery, the comparison worker, collector integration, deadlines, and the larger comparison remain open. This checkpoint creates no comparison worker and makes no performance or full-goal claim.

## Verified Behavior

The server accepts exact own-data envelopes bound to captured owner, phase, process identifiers, root identity, channel, and contiguous request sequence. It rejects proxy/accessor hooks and malformed or oversized metadata before persistence. It reserves four provenance fields, keeps the existing 512 KiB checkpoint bound, and checks the writer’s canonical filename, increasing sequence, bytes, and SHA-256 before returning an immutable acknowledgement.

The client reserves its pending request before calling the send port. Success requires a valid saved acknowledgement, successful callback, and valid boolean send return. A synchronous acknowledgement/callback followed by a send throw remains a failure; `false` backpressure is accepted. Acknowledgements must match the request and freshly encoded checkpoint bytes. Native failure values, including `0`, are preserved.

Abort and disconnect fail the request while retaining a pending send until its callback settles. One terminal drain promise seals further requests and waits for retirement. A late callback failure is retained with the earlier stop reason. If the callback never arrives, the outer supervisor must enforce its deadline and preserve uncertain state.

Ports remain trusted and synchronous: the parent writer returns a receipt, and the callback-style send port returns a boolean. Promise-returning ports are unsupported.

## Real Writer and Cleanup Evidence

The successful filesystem case uses the original synchronous writer (`438c1f48`) and bounded reader (`cacea59a`). Two checkpoints are read back and their JSON, sequence, byte count, and hash checked before client completion. The client remains pending after save and acknowledgement until the controlled send callback is released.

The failure case replaces a known owner file through witnessed creation and rename, then confirms that the already-created writer refuses before creating a checkpoint. The original error remains correlated with the client failure. Cleanup uses the complete receipt captured before that failed call.

Both cases use the proven mutation observer and original fixture receipt/removal helper. They restore all 16 selected filesystem bindings, reach zero tracked resources, and recheck the exact prior receipt before removing each private fixture. Across the writer-only and combined gates, all four fixture paths are independently absent and 2,522 fixture bytes were removed. Send callbacks in these checks are controlled in-memory ports.

## Preserved History

| History | Actual Chunk | Tests / Pass / Fail |
| --- | --- | --- |
| Client before remote acknowledgement | `c9383f` | 1 / 0 / 1 |
| First acknowledgement slice | `dfdb2e` | 1 / 1 / 0 |
| Initial lifecycle boundary run | `b47bbb` | 19 / 4 / 15 |
| Corrected boundary harness, same implementation | `030cce` | 19 / 4 / 15 |
| First strict client | `d9d1ee` | 19 / 19 / 0 |
| Disconnect-retirement regression | `a1bc6d` | 20 / 19 / 1 |
| Corrected client | `328e5e` | 20 / 20 / 0 |
| Real local writer cases | `c38e84` | 2 / 2 / 0 |
| Combined gate | `2e607f` | 37 / 37 / 0 |

The nine histories total 138 checks, 106 passes, and 32 failures. The first lifecycle boundary run also contains an unhandled-rejection warning from a test that assumed a refused request could not return work. That run is preserved unchanged. The corrected harness observes an unexpectedly returned native Promise before asserting refusal; the same implementation still fails the intended 15 guards, without the warning.

A pre-execution primary-test draft used the wrong owner field and omitted the parent directory; its original bytes are retained. The [client review](client-review.md) records one confirmed historical P2 implementation issue: disconnect previously retired a pending callback too early. Its new failing regression and unchanged-test passing result are both preserved. The [writer review](writer-review.md) records the real-writer scope and limits.

## Publication and Remaining Work

The [compressed evidence](proof.json.gz) and [index](proof-index.json) preserve the exact histories, modular inventories, original API records, source copies, and tools. Root’s read-only verifier (`0ce36a`, exit 0) checks all 115 inventoried inputs / 813,634 bytes, full file identities, exact proof-root sets, frozen source links, all 29 byte-for-byte joins to original tool returns, and the four fixture absences. [Origin verification](origin-verification.json) preserves that actual result.

Run `node verify-evidence.mjs` in this report directory to check the saved archive. It executes no evidence and does not authenticate external execution origin or current filesystem custody. The [publication review](publication-review.md) records the final packaging assessment. A pre-terminal packer receipt flag is insufficient; publication also requires the actual successful packer return.

Product source `e78fb59d` and compatibility ledger `09957d93` remain unchanged. No full source builder, large fixture, native hash addon, benchmark/resource adapter, app, account, or installed-app check ran. The 735.324 ms saved-menu pause and full 37-group / 131-clause / exactly-three-exclusion objective plus approved extras remain incomplete.
