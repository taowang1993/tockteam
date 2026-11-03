# Production Payload Session Preparation

The new session joins the 84 selected payload roots to the accepted source, census, and original-parent records before creating filesystem ports. It excludes the saved js-yaml root at index 9 and derives each request's index, absolute base, root identity, manifest identity and hash, and namespace from the same original row. The 14 saved-data checks passed.

The orchestration path now has a private fixture that retains real saved-file identity and hash checks while supplying four trusted callbacks for source identities, capture, ports, and time. The current profile passed 13 checks across three explicit Node test files, with zero skipped or cancelled checks. It exercises 84 synthetic captures, final identity checks, early pin refusal, callback refusal, drift, deadlines, and both 20,000-call limits. The synthetic records establish orchestration behavior; the selected package payloads remain unread.

Three confirmed tooling findings were corrected before any selected payload query:

1. **P2 — The operational runner lacked execution coverage.** The original 14-check profile exercised only the pure plan join. A safe failing fixture stub, the same passing positive fixture, and the 13-check profile now cover the runner and its deferred guards. The one-argument production path and full worker/caller scope still need their separate review.

2. **P2 — A rejected thenable clock was not drained.** An ordinary clock callback returning a rejected promise caused an unhandled rejection. The new regression failed for that reason, then passed after the clock result was routed through the existing synchronous-result guard. The six-byte correction and prior source are preserved.

3. **P3 — Three review receipt identities were recorded incorrectly.** Follow-up review 02 carried incorrect inode and time fields for the clock failure, success, and change receipts. Root verified that the underlying files and hashes were unchanged. Review 03 corrects those fields; Root independently checked all ten referenced files and confirmed that the review's conclusions and limitations are identical. Review 02 and the raw receipts remain preserved. The cause of the recording error is unknown.

Root and independent review applied all three review references and found zero current issues in the tested preparation scope. The earlier review's coverage finding and the recording correction remain part of the evidence history.

The configured per-stage bounds are 2,000,000 capture port calls, 32,184,736 payload hash bytes, 60 seconds of cooperative elapsed time, 20,000 original-identity checks, 20,000 captured-identity postchecks, and 4 MiB of flat record JSON. Retained inputs and individual rows remain capped at 65,536 bytes. The proposed worker and independent caller would hash 64,369,472 payload bytes combined. These are static bounds and private checks, not an actual payload performance measurement or a total-heap guarantee.

Actual reads require a frozen one-argument worker and independent caller, their exact pins and output paths, hard supervision, observed terminal status, post-write guards, and fresh Root plus strong scope and launch review. No worker, caller, launch packet, package owner, package operation, signing, application, native, account, or installed action is admitted by this checkpoint. Source provenance, atomic snapshot, Node resolution, production closure, full packaging preparation, the saved 735.324 ms pause, and the full Raycast objective remain open.
