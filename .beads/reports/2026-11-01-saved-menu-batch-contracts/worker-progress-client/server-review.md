# Worker Progress Server Review

## Scope and Evidence

Reviewed the frozen pure server at `work/saved-menu-worker-progress-cycle-02-green.noindex/saved-menu-worker-progress.mjs` (SHA-256 `9fcdec225ad6fca80fb6d9fb6618900d53b972def9a1d1750638e2819aac8cf6`), its test file (SHA-256 `18da6e4e2a31ff1bbf859e0d9d0305d0566d580bbb000fee6310ce9159aef4a6`), and the frozen scalar checkpoint encoder (SHA-256 `8e3e4a9bfcbd63e15bedec1e25c36da9c398d51824c54ff1a69b89591f3a8d2e`). I applied all three review references: simplification, security and hardening, and performance optimization.

The saved current gate is 15/15, exit 0, no skips, cancellations, or todos (`exec-result.json` SHA-256 `1aeb288da1ae4fab10572043d31b9777df2ab209cad35783617b56f4593b7f4b`, chunk `bfe394`). Its history preserves the genuine primary RED/GREEN (`ab0f48` 0/1 to `4f2659` 1/1) and expanded RED/GREEN (`6a9086` 1/15 to `bfe394` 15/15); these are separate runs. I read the saved receipts and source only; I did not execute the tests or import the module.

## Review

The module has a clear boundary: it accepts a bounded own-data request, verifies it against captured channel identity, invokes one trusted synchronous parent writer, validates that writer’s receipt against a freshly encoded checkpoint, and returns an immutable acknowledgment only after that check succeeds. It has no filesystem or process authority of its own.

The request validation is appropriately bounded and precedes persistence. Exact field sets, proxy/accessor rejection, normalized identity values, the contiguous 0–127 request sequence, stage and scalar metadata limits, reserved provenance keys, and the encoded 512 KiB ceiling are all checked before calling the writer. The request digest is over a canonical normalized representation, so reordered input properties yield the same hash. The four worker provenance fields are added by the server and cannot be supplied by the request.

State transitions are fail-closed: invalid input or persistence/receipt errors make the channel sticky-failed, duplicate/replayed sequences do not call the writer again, global checkpoint sequences must increase, and a reentrant call prevents the outer request from being acknowledged. The tests cover falsey writer failure preservation, invalid requests, identity mismatches, accessor/proxy hooks, receipt mismatches, reentrancy, captured configuration, and the 128-request limit. The checkpoint encoder is reused rather than duplicating serialization rules.

The performance cost is bounded: at most 128 requests, 44 user metadata fields, and a 512 KiB serialized checkpoint. The server performs a maximum-sequence encoding before persistence so an oversized record cannot be written, then re-encodes for receipt validation. That duplicates bounded work, but is justified by the pre-write size guard and does not claim a measured speed improvement.

**Current confirmed findings: 0. Product findings: 0.** I found no defect in the frozen server under its documented port contract.

## Integration Limits

`writeCheckpoint` is explicitly a trusted synchronous port. The current tests reject a `Promise.resolve(...)` value as an invalid receipt, but do not test a rejected Promise from an accidentally supplied async writer; the server does not observe arbitrary promise rejections. Keep the integration bound to the existing synchronous writer. Supporting async writers would require a separate ordinary-native-Promise observation and drain contract; do not pass arbitrary async callbacks here.

This evidence uses only in-memory protocol ports and synthetic PIDs. It does not execute a filesystem writer, worker client, IPC send/ack path, or actual child lifecycle. The future integration must bind the actual parent writer and prove that its acknowledgment follows the durable write. No worker, collector, process-custody, native-addon, resource, timing, full-builder, or launch acceptance is implied.
