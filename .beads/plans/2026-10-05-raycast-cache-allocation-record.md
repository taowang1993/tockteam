# Proposal: Keep the Cache Allocation Record’s File Identity Stable

## Status and Scope

**Design and isolated filesystem checks only. The native cache remains disabled.** On 2026-10-05 the owner selected **Plan the Stable Record (Recommended)**. This does not approve a production record format, source implementation, rollout, repair of user data, saving these changes, or full Cache acceptance.

This is a proposed amendment to the frozen fuller-Cache plan:

```text
/Users/taowang/projects/tockteam/.beads/plans/2026-10-04-raycast-fuller-cache.md
```

Its SHA-256 remains `35c3e85468737938abafec79a324ec2ee7df31f281ab75b10bfd3257946fb09e`. Do not edit its historical status or evidence. Fresh conditional implementation approval and the exact packaged-runtime safety checks are recorded separately in Beads.

Tracking: `tockteam-qwzg.8.2.8.6`. Native one-value implementation `.8.2.8.5` stays paused while this amendment is reviewed. Public controls `.8.2.8.4` passed 81 focused checks, but are uncommitted and do not enable a native backend. The larger-value integration test is assertion-level RED at the old storage limit, not an import/setup failure.

## The Unresolved Design Detail

An ordinary atomic replacement changes a file’s inode. An owned temporary filesystem experiment observed allocation-record inode `341376866` becoming `341376867` after fsync and rename. Therefore an old creation-identity receipt does not, by itself, prove ownership of the replacement. A filename, a plausible record, or a process ID must not substitute for durable ownership attribution.

This is an **unimplemented design concern**, not a confirmed SDK/product bug. The initial journal safety checks remain separate: the exact native recovery test removed its known journal, so production must retain the existing **Cache Needs Owner; no journal recreation/adoption** outcome.

Evidence:

```text
/tmp/tockteam-allocation-identity-rPppwr/receipt.json
```

## Proposed Stable File and Ownership Anchor

Keep the private filename `allocation.v1.json`, the 64 KiB allocation-record ceiling, the existing 64 KiB replacement-temporary reserve, and the 32 KiB root receipt ceiling. Do not change public Cache constants, directory authority, old data, SQLite/index layout, page/journal settings, or current/previous/work accounting.

On first approved explicit initialization, exclusively create the allocation file with `wx`, mode 0600 and exactly **65,536 content bytes**. Fsync the file and its namespace-independent root directory. Publish its actual device/inode, creation token, exact size and admitted root/ancestry in the bounded first-party root ownership receipt **before using its contents as allocation or cleanup proof**. Include the existing DB and native-journal creation identities in that same root receipt. No existing file is adopted or chmodded.

After publication, never rename over, truncate, grow, recreate or replace this allocation file automatically. Open only the fixed canonical path with no-follow admission and an external creation-identity anchor; verify regular-file status, link count one, mode/size, fd-versus-path identity and root/ancestry before and after use. Unknown, missing, linked, replaced, wrongly sized or externally changed identity is **Cache Needs Owner**. Keep data and the unexpected file intact. An unreceipted initialization window remains an owner-attribution failure.

The allocation record is only filesystem bookkeeping. SQLite remains the sole current/previous index and visible data-commit point. There is no custom mutation lock, index-publication journal, second database, background writer or user SQL.

## Exact Two-Copy Layout

The fixed file is a JSON array in a healthy state, but admission reads its two fixed ranges independently; a torn inactive range must not require parsing the whole file.

- Prefix: `[` plus newline, **2 bytes**.
- Copy A: **32,764 bytes**, starting at offset **2**.
- Separator: comma plus newline, **2 bytes**.
- Copy B: **32,764 bytes**, starting at offset **32,768**.
- Suffix: newline, `]`, newline, newline, **4 bytes**.
- Total: **65,536 bytes** exactly.

Each copy is a canonical JSON envelope followed by ASCII-space padding. Envelope fields are a fixed format version, cache ID, safe-integer sequence, a bounded filesystem-only body, and SHA-256 of the canonical version/cache ID/sequence/body bytes. The checksum detects incomplete/corrupt publication; **it does not prove ownership**, which comes from the separate creation-identity anchor. Validate the framing bytes, schema, ranges, checksum, cache ID and all body fields. Do not parse padded bytes as arbitrary commands or accept extra fields.

The body contains at most one candidate, at most 64 cleanup identities, and the bounded directory-creation facts needed for that candidate. It may contain the current data-generation/operation ID and phase to reconcile with SQLite. It contains no cached value, full metadata snapshot, original key/namespace text, credentials, process authority or full duplicated paths. Derive paths from admitted directory-slot/hash/blob IDs. Every record must fit **32,764 bytes including its envelope**, not merely the earlier 64 KiB aggregate allowance. Reject an oversized record before any corresponding filesystem action.

Initialization writes two identical valid sequence-zero empty copies before publishing the ownership anchor. Subsequent writes update only the inactive/lower-sequence copy, padded to its full fixed range, using positional writes to the same admitted fd and fsync. Publish a sequence exactly one greater than the highest admitted sequence. Never wrap, use a wall clock, or rewrite history at `Number.MAX_SAFE_INTEGER`.

Read both copies and use the highest valid sequence. Equal sequences are acceptable only for identical canonical records; conflicting ties require owner review. If one copy is invalid and the other valid, the valid copy is only a read-only recovery/investigation candidate after validating its schema, ownership, operation and actual filesystem facts. **Do not automatically overwrite the damaged range, publish another record, unlink a file or upgrade a get to writable access. Return Needs Owner before those actions until a separately approved exclusive repair establishes the damage’s origin.** A checksum cannot distinguish an interrupted first-party write from unexpected external content modification. If both are invalid, stop. Never treat arbitrary bytes as an empty receipt or reconstruct it from filenames.

## Filesystem Action Order and Failure Outcomes

All publication and filesystem actions still occur inside the one existing native `BEGIN IMMEDIATE` write transaction; this record is not a second lock.

1. Admit the stable record’s external identity and both copies. Reconcile its body against the committed SQLite data generation/operation and actual files.
2. Durably publish intent before creating directories or a candidate. Missing intended allocations are not silently invented. An existing intended file without its actual creation identity remains unproved and is preserved.
3. Exclusively create the empty candidate, then publish/fsync its actual identity **before nonempty payload writing**. Only after that succeeds write/fsync the exact JSON-string payload and directory.
4. Publish/fsync cleanup identities before unlinking any proven work-only file. Keep that cleanup proof in every later body for the same operation, including candidate updates.
5. Commit current/previous references and the data-operation ID in SQLite. Finalize the record only after known commit. Post-commit finalization failure is `committed: true`; do not report a rollback or suppress the committed callbacks.

An incomplete inactive-copy write can leave the previous valid copy. That is not permission to repair the invalid range or ignore new files: preserve the damaged bytes and check actual file existence and identities against the retained receipt. The stable-identity proposal reduces normal replacement ambiguity; it does not promise automatic repair of every torn copy or arbitrary-crash availability. A file created between intent and identity publication is still **Needs Owner**, even if its UUID matches intent. A candidate with a durable matching creation identity but incomplete payload may be owned work, never a returned cache value; reconciliation must separately prove its permitted phase, actual byte bounds and lack of current/previous references. Once committed, exact payload length/checksum/string decoding is mandatory.

Keep the original SQL-COMMIT indeterminate-outcome rules. A checksummed record does not prove whether SQLite committed. Only admitted native recovery and the data-generation/operation ID establish that outcome. No callback replay after restart.

## Concurrent Reads Are Not a Snapshot of This File

Two checked copies prevent returning a torn JSON record; they do not make the filesystem record and SQLite a joint atomic snapshot. A reader could sample a valid older copy while a cooperating writer advances another copy or creates a file.

The implementation must check the selected record’s sequence/checksum again after inventory/ref validation, under its bounded SQLite read transaction. A changing publication returns a defined bounded contention outcome, not stale success, guessed adoption or an unbounded retry loop. An unreceipted creation window and an actual foreign identity remain owner-attribution outcomes. Do not claim that every concurrent read succeeds or that 250 ms is an aggregate call deadline.

The prototype below cannot prove this whole cross-process/index/file rule; it remains a native integration gate.

## Cleanup-Proof Retention Needs a Separate Review

The old plan allows sequential batches of up to 64 cleanup identities within one write transaction. Simply overwriting a record with the next batch loses the earlier batch’s proof if SQL later rolls back. Two copies do not solve an arbitrary number of batches, and their contents must not become an unbounded history.

**Proposed restriction, not yet approved:** retain at most one cumulative batch of 64 cleanup identities per native transaction, together with its candidate/directory facts, in every later publication for that operation. If another cleanup batch is needed, complete a cleanup-only metadata transaction that prunes only those proven work records, keeps current/previous/data-generation/recency/masks unchanged, settles its receipt, and returns an explicit retryable work-reserve outcome before allocating a candidate. A later explicit call may clean the next batch. This changes the retry/error policy and needs owner approval and native fault tests; do not silently implement it.

Alternatives require a concrete bounded proof that earlier batch provenance survives rollback without a custom index journal, persistent process lock or larger receipt budget. Until one is accepted, this is a design blocker, not permission to drop missing registry rows or recreate deleted files.

## Budgets and Compatibility Claims

The existing 64 KiB allocation-file and 64 KiB temporary reserve remain ceilings. The proposed writer uses no replacement temporary after anchoring. Unused reserve is not available to payloads or another metadata file. The original aggregate peak is an upper bound, not a newly measured footprint or a quota on all support data.

Worst-case 64-cleanup-plus-candidate/directory metadata must be encoded by the prototype and fit one 32,764-byte copy. Reject overflow before unlink/allocation; do not lower checksums/identities, duplicate unbounded paths, split an operation across unsupported copies, or call the 64 KiB total sufficient.

Root receipt additions must separately fit 32 KiB with the maximum allowed ancestor/path lengths. The native DB must still fit its logical and physical ceilings. No static getter, source check or receipt prototype establishes installed/native/release/full SDK acceptance.

## Verification and Approval Gates

Use an isolated first-party filesystem prototype and the exact packaged Node, with no SQLite import, third-party/provider execution, user data, GUI, account, credential or Keychain effect. Required checks:

- Initialization and repeated updates retain the externally anchored inode, mode, link count and exact 64 KiB size.
- Both normal copies decode/checksum; a torn inactive copy retains a valid older copy; conflicting equal sequences and both-invalid records fail closed.
- Symlink/replacement/wrong-size files are rejected and their exact bytes/identities are preserved.
- Maximum bounded record, oversize admission and safe-integer exhaustion are checked before writes.
- Interrupted intent/identity/payload publication never invents file ownership from names; checksum validity is not presented as ownership proof.
- All filesystem effects stay inside temporary fixtures; all launched roots/descendants stop, with exact commands and hashes recorded.

Then review the amendment, resolve cleanup-proof retention and the reader consistency rule, and obtain approval for the exact amended format/error policy **before production source or native-cache enabling**. Actual native two-process locks, interrupted payload/cleanup, recovery/get races, C/P/W invariants and whole-call latency remain later required checks.

## Review and Evidence Status

**Confirmed implemented-product findings: 0.** Design concerns and unverified checks above are separate and are not counted as SDK findings. Initial inode-change discriminator is observed; the two-copy proposal and its native integration are not yet accepted. Initial isolated prototype passed 9 checks on exact Node 24.20.0, with the largest tested bounded record 26,251 bytes. Its review exposed automatic overwrite of a damaged inactive copy; an assertion-level no-repair RED was recorded before fixing the prototype. Fresh final results and the ranked design review are recorded separately; do not turn them into broad acceptance.
