# Saved-menu Custody Terminal Controls: Prepublication Review

Review date: 2026-11-01

## Scope and pins

Static review only; the archiver has not been executed. Inputs reviewed:

- Report `work/saved-menu-custody-terminal-report.md`, SHA-256 `a5cea6d1cdbc36540d585bf657237f297dbb4b6f4aef3ecf9b70c170cffa956f`.
- Archiver `work/archive-saved-menu-custody-terminal.mjs`, SHA-256 `8307450212ecf22904335e1cb4dc39afb6757abd845a19ce25665ab98501c7ef`.
- Inventory `work/saved-menu-custody-terminal-inventory-02.json`, SHA-256 `a512091cbacfea76a1a7811d9fd9a56b38fbd2e7cf4328d73b6a6c81c6c5788d`.
- Final controlled-source review addendum, SHA-256 `27f4dc28b18fed69d5ad1c575ed5f8e0f8d1fbce8271ef4e8727a52ce382ba00`.
- Current 23/23 receipt, SHA-256 `b43d5e745e0aa19e1605633770fe43095c3e93b2996b2bfb80a1cac72258e773`.

I applied the Code Simplification, Security and Hardening, and Performance Optimization review references. This review checks report accuracy, input/copy pinning, destination boundaries, and scope claims. It does not execute or publish the archive.

## Findings

**Confirmed findings: 0.** The report’s 23/23 result matches the saved receipt (15 parent cases plus 8 pure protocol cases). Its cleanup statement also matches the receipt: 15 fixture-cleanup diagnostics, all `removed:true`, with file counts totaling 201. The suite is clearly described as fake process/census/signal/resource/clock/progress control coverage with small real creator-owned filesystem fixtures; it does not claim an actual custody child or host process probe.

The report accurately distinguishes the saved report’s pre-save operational assessment from terminal completion acknowledgment. It preserves the prior late-removal, oversized-report, and result-save RED/GREEN history, notes the truncated cycle-04 stack output without treating it as a harness failure, and keeps actual-child, native, large-fixture, timing, launch, and full-goal acceptance unverified.

The archive arithmetic is consistent: 197 inventory files plus report, final review, and inventory copy produce 200 artifacts; checks and sums bring the expected file total to 202. The archiver pins the inventory, report, and final review; validates each inventory row and frozen-root file list; rechecks source bytes after copying; requires a new canonical destination; uses exclusive mode-0600 file creation with fsync and read-back hash checks; and verifies the exact archived file set before returning. The destination remains absent in this prepublication review.

## Operational limit

If an archive write fails after destination creation, the script intentionally does not remove the partial destination. Its next invocation will refuse the existing path, so recovery requires a separate inspection of that newly created archive directory. This is fail-closed and does not authorize deleting unknown contents; it is not a blocker for the reviewed scope.

This is metadata-only publication of controlled evidence. No archiver run, test rerun, process/resource query, child launch, application/native execution, or product edit was performed. The actual preparer, real custody child, external hash/resource admission, and later launch gates remain separate and unverified.
