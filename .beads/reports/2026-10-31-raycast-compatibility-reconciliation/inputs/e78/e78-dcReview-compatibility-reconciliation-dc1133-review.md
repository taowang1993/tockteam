# dc1133 Reconciliation Assembly Review

## Scope and pins

Read-only review of the completed work-only reconciliation data and its assembler. This evaluates preserved data, source-pin ancestry, semantic-path provenance, output flags, and the retained v1–v11 attempt logs. It is not product acceptance.

- Generator: `/Users/taowang/Documents/Codex/2026-10-31/read/work/assemble-compatibility-reconciliation-dc1133.mjs`, SHA-256 `171e01b620a5cf8ead1b0260d849d9cf51e0b7e02729aed76e9aec483c726359`.
- Output directory: `/Users/taowang/Documents/Codex/2026-10-31/read/work/compatibility-reconciliation-dc1133`.
- Assembly manifest: SHA-256 `8fb09c1dd6ee4cc5a4cf1ff6132602f8ba4698579598520ad222ad67f4bab2c6`.
- `current-source-pins.json`: `9c08e2cbc40a137dfccb4252b98749c195693dbb5beae3a7d73bcd748fdf231f`.
- `compatibility-ledger.json`: `f4ad53f7e2e07f9596b799fd2d0cd6a2d587d525bbec938aa34fd9d9e268d019`.
- `member-evidence.json`: `8088daaa0fe9412fcfbef910b750781b67f1bdd0f055e96ba2c012be950850f5`.
- `semantic-path-map.json`: `b3355123b200989c4d019315e15b76cfca71ff00dbf926cf4a8691f9b5c5e66d`.

The manifest binds source head `dc1133acd778262b7b20acbce3fe7632a114991e`, evidence head `7de4978b14d4ae6063224973a86471bff5fb29a9`, and the original baseline `46463044b552bffca25803f39b0f391f91db3a82`. Its prior source-union input is pinned to the 63b1 index (`63b1f274df79cb8f02b318a4bf55c293550cc6cd`); that index identifies the original baseline separately. The 15809826 delta and dc1133 overlay are also hash-pinned inputs.

## Independent read-only checks

The assembly manifest's **15/15 input pins**, **58/58 report pins**, and **4/4 data-output pins** matched their current bytes. The four output files match v11's recorded lengths and hashes; the manifest itself matches the v11 log hash above. The semantic path map's review and feature-report references all resolve to pinned inputs or report pins, and all 99 mapped paths are in the current source-pin set.

The 1,057 source pins equal the deduplicated union of 796 prior-index paths, 385 paths in the frozen 15809826 delta, and four dc1133 overlay paths. All 1,057 `priorPin` values match the prior index's `currentSha256` for its 796 paths; 261 newly introduced paths correctly have no prior pin. I independently checked the pinned dc1133 Git blobs: **1,057/1,057 matched** the output pins. At review time, only **1,055/1,057 live worktree files** matched those historical pins: `plugins/skins/src/client/tailwind.css` and `tests/launcher-control-styles.test.ts` differed. Root confirmed those are its separately owned style-rule changes. I did not inspect or modify their changed contents. Therefore this remains a valid **dc1133 historical snapshot**, not an index of the later worktree; any newer reconciliation should use a separate overlay/version.

Historical data checks passed:

- The old ledger's **271 verification entries** retain identical values. The output ledger has 273 total verification keys because it adds two separately named reconciliation/control entries.
- All **37 requirements**, **three explicit exceptions**, and **six invariants** equal the pinned old ledger values.
- All **131 member records** and all **510 historical evidence objects** are unchanged. The refreshed **510 current evidence rows** retain the same unique IDs and exact historical object for each row.
- Current evidence contains **809 assertion locations**, recomputed from the saved rows.
- The source/script map has **99 paths: 38 modified and 61 added**. Its family counts sum to 61: process 2, owned-temporary 1, aliases 4, saved text 3, retirement 1, visibility 9, icons 14, shortcuts 13, and storage 14.

The path map expressly says it records provenance/review references, **not coverage or acceptance**. The evidence-candidate file is hash-pinned as an input but is not promoted into semantic proof by the assembler. The output keeps `semanticProof`, root-selection membership, source-index completion, requirement-audit completion, semantic acceptance, full acceptance, current build, native acceptance, installed acceptance, human acceptance, and goal completion false. Root/package evidence remains marked not run/not built for the current source.

## Assembly attempt logs

I read the retained initial log and v2–v11 logs. They are not interchangeable: v8/v9 are successful intermediate assemblies, v11 is the final output represented by the current files, and the intervening failures remain preserved.

| Attempt log | SHA-256 | Recorded outcome |
|---|---|---|
| `compatibility-reconciliation-dc1133-assembly.log` (v1) | `43ac0b4921ab1332e16066c108ddf92400513bafae1f6f381b7a93c7ae3613ad` | Earlier exclusive-output-path guard rejected an already existing path. |
| `compatibility-reconciliation-dc1133-assembly-v2.log` | `60dcd9b5458ac7268f3626f60b2d3e43e62e677d3853b70e49bb7f0e06ded89d` | Missing relative old-ledger path from the invocation context. |
| `compatibility-reconciliation-dc1133-assembly-v3.log` | `2539ec9667a4a2fcffa3eb8bb3aa56047a410f958c605cf390cb91abf4352562` | Anchor-record comparison failed. |
| `compatibility-reconciliation-dc1133-assembly-v4.log` | `a93c2e328ba47b23c0868b4141bb1a0d3f21e50d067a08e6459f76a235a59264` | `spawnSync` rejected the incorrect `buffer` encoding option. |
| `compatibility-reconciliation-dc1133-assembly-v5.log` | `c799465f5b65e677d24f703e52d992feafc56c2fd0eae0544ac27924df7a1c33` | Modified `scripts/tocktutor-main-display-proof.mjs` lacked a named review mapping. |
| `compatibility-reconciliation-dc1133-assembly-v6.log` | `872886da9e4a06bbff5b6802616c89591bf972eb8368ee4c5872d3fd5ce1352f` | A referenced controls build report was not in the report-pin set. |
| `compatibility-reconciliation-dc1133-assembly-v7.log` | `47f089e1ac45b00df951aeecfc4b21b429b2b067781f4f99d10089aad4f4432a` | Undefined `assertionLocations` identifier. |
| `compatibility-reconciliation-dc1133-assembly-v8.log` | `a117fd903f8ada82467af76a59d81c2aa3421e5c613e560e0d563543227f2cad` | Successful intermediate assembly; its output hashes are superseded. |
| `compatibility-reconciliation-dc1133-assembly-v9.log` | `fb8a6dc3bdd47807cb18b36e83f7cc96feedfbb4539d8cbd33988c2370f1a77e` | Successful intermediate assembly; its output hashes are superseded. |
| `compatibility-reconciliation-dc1133-assembly-v10.log` | `98d8ec3e5ef22923546e3789cb64b9f09b2088df73884fcf6ed5d6ffafb7d437` | Existing ledger output failed the expected prior-scratch hash guard. |
| `compatibility-reconciliation-dc1133-assembly-v11.log` | `6a27e579f31d5a2eadce343c3c6cb7899dbf8c38b50e99ccd38397ebb59364d9` | Final success record; its counts and output hashes match the files reviewed here. |

## Findings and limits

**P3 — assembler does not accept its own final output on a rerun (non-blocking for this verified snapshot).** `previousOwnedOutputHashes` still lists the v9 ledger/member/manifest hashes. The final v11 ledger, member-evidence, and assembly-manifest hashes differ. A later invocation against this output directory would rewrite the identical current-source-pins file, then reject the v11 ledger at the prior-output guard. The in-run v11 readback checks establish the present output bytes, so this does not invalidate the saved assembly; it is a reproducibility/maintenance limitation. A future rerunnable assembler should recognize its own final hashes or use a new versioned output directory, while preserving this snapshot.

**Current-tree divergence (not an assembly defect):** the two root-owned CSS/style-test paths listed above no longer match the dc1133 source pin. This review confirms their historical Git blob pins but does not assess the later change or claim that dc1133 represents the current worktree.

No other confirmed data-loss or mapping finding was identified. The artifact preserves the requested historical counts and leaves candidate metadata distinct from proof. This is a finite data audit; parent semantic reconciliation, product behavior, and all final acceptance remain open.

## Review perspectives and verification boundary

- **Simplification:** the assembler uses explicit pinned inputs, a deduplicated union, fail-closed source/review classification, and separate source provenance versus evidence records. Its output guard is intentionally conservative; the stale final-output hash set is the P3 limitation above.
- **Security and hardening:** input artifacts and reports are hash-pinned, repository paths are checked for symlinks before source reads, source bytes are matched to Git blobs, and the output directory is private work data. No untrusted network payload or user profile is read by this assembler.
- **Performance:** the source inputs are bounded at 1,057 paths and Git blob reads are batched. No product hot path is involved and the assembly makes no performance claim; no product benchmark is applicable.

All three review references were applied: code simplification, security and hardening, and performance optimization. I ran no assembler, product test, build, typecheck, `/bin/ps`, app/native selector, or process/PID query. Verification was limited to read-only Node parsing/hash/structure checks and Git `cat-file` reads against the pinned historical commit.
