# Bulk Setup Cache Policy: Concrete Design

This proposes source implementation and focused tests in new private files only. It does not approve fixture integration, another native call, resource sampling or a large experiment. The original witness, fs hooks, recipe, owner, reader and hash module remain unchanged.

## Scope and Source Facts

Use a fixed threshold of1,048,576 bytes and an optional trusted synchronous setter. Target only regular files already attributable to this witness's fixture creator. Timed comparators retain ordinary policy after setup hooks restore and every setup descriptor/handle/pending operation retires.

The frozen recipe produces130 giant Buffer writes: each bundle is16,773,120 bytes, including a131,072-byte manifest,23,740-byte icon,124 JavaScript files of70 bytes and one JavaScript file of16,609,628 bytes. Per-file small metadata caps and seeded shapes are bound in the source audit; a1MiB general menu-state cap is not proof every possible menu is small. The admitted recipe seeds small fixed records. No actual full fixture is asserted.

The mechanical audit's binary readFileSync interpretation is corrected: default/no-encoding Buffer reads use Node24.20 fs.openSync/readSync/closeSync and are covered by synchronized exported bindings. Explicit UTF-8 fast paths and promise APIs with internal opens require separate exclusion. Witness contents() uses captured native opens and needs an explicit seam.

Actual access-mode result9bec21b1 establishes accepted commands on a writer opened with wx and a reader opened with O_RDONLY|O_NOFOLLOW|O_NONBLOCK. It used8192 bytes and zero compilation; it proves neither large-file cache behavior nor a performance effect.

## Private Constructor and Ledger

Copy the witness into a new private module. Add optional applyBulkNoCache(fd, expectedDev, expectedIno), validated as a non-proxy ordinary synchronous function; undefined retains disabled behavior. Fix the threshold in source. Do not load an addon at import or add a second fixture/comparison runtime.

Add a bounded policy ledger and separate policySnapshot() method. Preserve the existing snapshot() schema, event(), mutationEvents, eventSha256, receipt epochs and ownership maps. Use counters and a running digest rather than retaining payloads or an unbounded event list. Record accepted command returns precisely; an exception with absent status fields means unknown, never false or rollback. No policy ledger record becomes cleanup or command authority.

A local policy helper accepts only a retained FD record plus creator identity. It compares current fstat device/inode/UID with creator lineage, requires a regular current-UID file, exact0600 permissions and nlink1, and compares current FD metadata with the operation's selected metadata before invoking the setter with primitive BigInts. Current path/FD self-stats alone cannot establish creator ownership. Descriptor policy is applied once per FD lifetime and has no payload cache.

## Exact Seams

1. Path writeFileSync wrapper: preserve original receiver and arguments. When enabled, reject a string at or above the threshold before the original call. Large admitted Buffers retain their exact arguments; carry planned byte length in the existing write frame. Smaller writes use the existing path unchanged.

2. Writable open hook: perform existing exclusive open, descriptor registration, fstat and empty-content acknowledgment/node add. Mark the frame's native open as observed, then apply policy for a large planned Buffer before returning the FD to Node. No nonempty data has transferred. If policy fails, close this unreturned descriptor through closeKnown before rethrowing the same policy error; aggregate only a close failure, retaining its record when closure is uncertain. Node's own finally cannot close an FD that its open expression never received.

3. Numeric-FD writeFileSync wrapper: after existing descriptorNode checks and byte bounds, apply policy for large data before invoking the original write. The FD has already been returned to its caller, so do not seize its close authority. Preserve the existing caller finally path and error identity.

4. Internal contents() verification: keep its existing open, fstat/full-byte hash checks and finally close. For large reads, obtain creator lineage from the tracked node or an explicit internal proof for a known moved file. Add an internal optional creator argument and pass move.identity from planRename.finish; this proof takes precedence over an old destination node during overwrite. Match device/inode/UID to that creator, then set policy inside the existing try before readSync. Size/timestamps can legitimately differ after an observed write/rename; the original selected-metadata and expected-byte/hash checks still run unchanged. Refuse a large read with no creator proof.

5. Hooked readonly open: retain the known node selected before native open. After registering the returned FD, compare its full identity to that node before policy. Apply only for a known owned bulk regular file. If it fails before FD return, use the same close-and-rethrow rule as writable open. Outside paths, small files and directory descriptors never reach the setter.

6. Promise paths: reject a known bulk readonly target in promises.open BEFORE nativePromises.open. Reject bulk FileHandle.writeFile BEFORE trackAsync/original invocation. Leave admitted small metadata paths and their exact original native Promises unchanged. Do not install policy in a fulfilled observer: observer errors do not reject the original Promise and unwrapped handle reads could proceed.

## Closed Call-Graph Boundary

This private prototype is not a universal Node filesystem mediator. Its admitted full-recipe source graph uses Buffer path reads, explicit synchronous bulk readers/writers and small metadata FileHandles. It must exclude reachable bulk fs.readFile/fs.promises.readFile/writeFile, encoded UTF-8 path reads, streams, blobs and unhooked handle data methods before launching the profile. A changed or unproved source closure is a refusal before fixture I/O. Do not claim runtime rejection of arbitrary hidden Node APIs that have no installed guard.

Runtime guards above cover the exposed bulk string-write, hooked bulk promise-open and bulk FileHandle-write paths. A later full-owner integration requires an exact source/hash/callsite admission check for the remaining excluded APIs. This design approval alone cannot authorize that integration or use of an incomplete admission map.

## Failures, Restoration and Test Contract

Never clear or weaken the original failed-witness state. Close only an unreturned FD that this hook just opened; borrowed FDs/handles stay with their original caller, and internal contents() uses its existing finally. If a failed witness cannot issue an ownership-valid receipt, preserve the partial fixture and report it. Do not invent close-all/adoption/final-scan cleanup authority.

Before sealAndRestore succeeds, all policy-bearing FDs must be closed under the existing zero-resource gate. Finalize policy observations without changing the mutation epoch. After restoration, ordinary reads/captures leave policy counters unchanged. Cleanup after timed comparison stays outside the setup treatment and retains its original full-byte verification; any memory consequences remain part of the experiment's limits.

Focused prototype tests must first fail with the original witness, then exercise the new copy with a pure recording setter: policy before bulk path/FD writes and internal/receipt/canonical reads; correct creator proof across rename/overwrite; no callback for small/outside/directory data; no mutation-epoch advance on reads; original returns/Promises/normal errors; rejected bulk string/promise paths before I/O; setter failure before open return closes exactly the retained FD; borrowed-FD failure leaves caller close; callback/close failure ordering; restoration and partial-preserve behavior. Reuse existing fixture tests/custody patterns, never replay old producers.

A separately reviewed tiny native scope is required before using the actual setter on bulk data. A separately reviewed changed-treatment experiment is required before any full setup/comparison. All resource floors, recipe/state/bytes, original checked reader and file-mode module instance, eight-job/136MiB/four-thread bounds and uninterrupted final authentication/publication remain mandatory.

Root requests independent all-three-reference design review for SOURCE PROTOTYPE ONLY. No implementation or effects have occurred for this proposed witness copy.
