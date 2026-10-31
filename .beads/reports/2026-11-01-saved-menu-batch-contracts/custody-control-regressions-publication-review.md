# Saved-Menu Custody Regressions Publication Review

## Scope and pins

Reviewed the finite earlier checkpoint only. Inputs reviewed:

- Report: `work/saved-menu-custody-regressions-report.md`, SHA-256 `c6df4f9f643f1d4bca06b1cdab5f455b4a5031e8f99bbbd0ce2315e34d18949f`.
- Archiver: `work/archive-saved-menu-custody-regressions.mjs`, final SHA-256 `3d7bb9ffe825f792252b786e2d96b085086d387077065a6e5a36f35169c4e76a`.
- Inventory: `work/saved-menu-custody-controls-inventory-01.json`, SHA-256 `7510d6f16a9f802d9d50b3baa9b293697c8930bdad65d66a89d1e7ada1e87b58`.
- Parent GREEN manifest: SHA-256 `565d330e2abe758d754be0bbf87c07a5eaecd75bed308ea784127053ecd2269a`.
- Parent GREEN execution receipt: chunk `9a84db`, 9/9, SHA-256 `0daea26a049282162379ed435d5f4de9076e88102e1230b817aa4f483545ee70`, 4,879 bytes.

I applied all three review references: Code Simplification, Security and Hardening, and Performance Optimization. This is a pre-publication static review. I did not execute tests or the archiver, create the destination, query processes, or modify any file other than this new review note.

**Current confirmed findings: 0.** **Historical pre-publication finding: 1, resolved before archive execution.**

1. **[P2, resolved] The initial archiver candidate did not pin the GREEN execution receipt.** It checked the chunk, exit code, and TAP counts but accepted any receipt with those fields, so it did not bind the archived result to the reviewed bytes. The final script adds the literal expected receipt SHA-256 and 4,879-byte size to `readPinned()` at `archive-saved-menu-custody-regressions.mjs:16, 111`. I independently confirmed those values against the current saved receipt. The final script is not executed yet, so its full copy/archive behavior remains to be verified by the owning run.

## Report and archive checks

The report consistently limits itself to the pinned nine-test parent checkpoint. It distinguishes the pre-run harness-linking failure `6ffd21` from behavioral REDs, says the initial truncated output was preserved without reconstruction, describes only fake process/census/spawn/signal ports and small creator-receipted filesystem fixtures, and says the custody-child CLI was not launched. It records the unresolved outer drain and report-size blockers that applied at this checkpoint, and keeps the product pause, large comparison, native/app/GUI checks, and full-goal acceptance open. It does not incorporate the later cycle-03 or cycle-04 state, which is correct for this historical publication.

The inventory pins 7 roots, 73 files, and 359,391 bytes. The archiver binds the inventory and report hashes; validates each inventoried root against its frozen manifest and exact immediate file set; validates every frozen source hash and size; adds the 16 files from the specifically pinned cycle-02 GREEN root; checks the GREEN result receipt and 9/9 TAP counters; and snapshots/rechecks every source byte around copying. Its expected layout is 91 artifacts (73 inventory files + 16 GREEN files + report + inventory copy), plus `checks.json` and `SHA256SUMS`, for 93 files total.

The archive writer uses a new exclusive destination, canonical-path and destination identity checks, `wx` file creation, 0600 files, fsync, and post-copy hash/byte equality checks. Inputs are constrained to under 1 MiB total and archive paths reject absolute, empty, dot, parent, and backslash components. These checks are proportionate to a small evidence archive; the report makes no power-loss durability or hostile same-UID sandbox claim.

## Limits

The archived 9/9 result and this static review do not prove actual child custody, OS process cleanup, resource availability, native behavior, a large fixture, timing, or launch readiness. The archiver has not been executed, so no published copy or runtime archive verification is claimed here. All three review references were applied; no performance claim is made.
