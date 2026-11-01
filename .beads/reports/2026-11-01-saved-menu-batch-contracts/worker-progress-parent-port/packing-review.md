# Saved Menu Worker Progress Parent-Port Packing Review

## Scope and Pins

I reviewed the corrected read-only inspector, its pure assessment, the report and inventory, the portable verifier, config template, and generic packer. I applied all three review references: code simplification, security and hardening, and performance. I did not execute these sources, rerun tests, query processes, or enter the two preserved failed-run directories.

- Inspector: [inspect-saved-menu-worker-progress-parent-port-evidence.mjs](/Users/taowang/Documents/Codex/2026-10-31/read/work/inspect-saved-menu-worker-progress-parent-port-evidence.mjs) — SHA-256 `116572629c320fce5e67c87516cfccf1c3558296b904981bedb768dcfa6bffa2`
- Pure assessment: [saved-menu-worker-progress-parent-port-assessment-02.mjs](/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-worker-progress-parent-port-assessment-02.mjs) — SHA-256 `39749d840c37e36b6ea7073254478353f7c6af53cf8bc96e26467dfca4d35a6b`
- Portable verifier: [verify-saved-menu-worker-progress-parent-port-evidence-02.mjs](/Users/taowang/Documents/Codex/2026-10-31/read/work/verify-saved-menu-worker-progress-parent-port-evidence-02.mjs) — SHA-256 `9a52f53db67c171d0dd1046d9a059b149f42d93329ad9d578e324145ec85dd18`
- Config template: [saved-menu-worker-progress-parent-port-config-creator-template-02.mjs](/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-worker-progress-parent-port-config-creator-template-02.mjs) — SHA-256 `83ffd6a08daa77242f003ad3fee6e5addf2136534d68f95f315f0cdcb4471efc`
- Generic packer: [pack-saved-menu-fixture-mutation-witness-async-evidence.mjs](/Users/taowang/Documents/Codex/2026-10-31/read/work/pack-saved-menu-fixture-mutation-witness-async-evidence.mjs) — SHA-256 `0ea552568deb7286029117cdfdc561661152feb4256788cca50e2bc38903d50b`
- Report and catalog: [saved-menu-worker-progress-parent-port-report-02.md](/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-worker-progress-parent-port-report-02.md), SHA-256 `1a86b61bf47faf53d3bac5c9e9c264f3ee6f92876de918ab6c7d89c58973d0cc`; [saved-menu-worker-progress-parent-port-catalog-02.json](/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-worker-progress-parent-port-catalog-02.json), SHA-256 `de77c7c0219689231bdefacbc1a8f350430ace518946d85c500f1f2685f426c6`.

The actual corrected inspector return is [saved-menu-worker-progress-parent-port-inventory-exec-result-02.json](/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-worker-progress-parent-port-inventory-exec-result-02.json), SHA-256 `92b2380d6070954f696757e7fa8c0d129bff95cc46e458be31d33edb56ec4421` (chunk `380ac3`, exit 0). The inventory index is [index.json](/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-worker-progress-parent-port-inventory-01/index.json), SHA-256 `e9a7736e5f4e77b22546750a8f1ba2b4042b15927c9bca9040ee6bee2843d940`.

## Inspector Correction

The previously reported inspector P2 is fixed. In the `ipc-failed` case, the assessment now binds the unconfirmed actor to its pinned TMP directory, requires `temporaryRemoved:false`, zero acknowledgement sends, and a rejected parent drain, then matches the preserved fixture event and identity to the other pinned directory. It also rejects either preserved path if it appears in removed-path results or cleanup events ([inspector lines 147–190](/Users/taowang/Documents/Codex/2026-10-31/read/work/inspect-saved-menu-worker-progress-parent-port-evidence.mjs:147)). The saved inspector result agrees: 191 base files, 35 byte-exact original API-return joins, 16 absent paths, and two preserved directories. It reports seven confirmed historical child closes and one unconfirmed close; it does not authorize cleanup.

The report and inline assessment agree on 134 historical tests (89 pass, 45 fail) and the final composed 61/61 gate. The report keeps the two unconfirmed directories outside cleanup authority and distinguishes the earlier inspector misclassification of ACKs from producer REDs.

## Portable Verifier and Packer

The portable verifier is data-only: it bounds report files and decompression, checks canonical JSON and exact archive membership, validates hashes and identity fields, runs the extracted assessment over stored data, and treats `originPath` as inert text. It checks the separately retained terminal packer return and requires exit 0 plus returned file-count, byte-count, digest, and scope agreement; the index’s `checksPassed` field is not accepted as execution authority ([verifier lines 246–343](/Users/taowang/Documents/Codex/2026-10-31/read/work/verify-saved-menu-worker-progress-parent-port-evidence-02.mjs:246)). External authentication of the original tool returns and current filesystem custody remain separate requirements.

The template checks the inspector and each supplemental input against fixed hashes, enforces the expected supplement-name set, pins the work directory, and writes the config exclusively with mode 0600, fsync, close-error retention, and readback checks. The intended set is 191 base records, 42 supplements, and the config’s own non-circular path entry: 234 packed files. `CONFIG_INPUT_LITERAL` is still a template placeholder; no concrete config has been generated.

The packer caps input count, per-file and aggregate bytes, raw JSON, and compressed output; it streams bounded reads, pins file and directory identities, rechecks all inputs before and after writing, and uses exclusive outputs with fsync and readback. A failed run preserves any partial output instead of deleting or retrying it ([packer lines 8–10, 40–75, 83–125, 136–218](/Users/taowang/Documents/Codex/2026-10-31/read/work/pack-saved-menu-fixture-mutation-witness-async-evidence.mjs:8)). The portable verifier and this packer were not run for this parent-port bundle; the config is not yet materialized.

## Findings and Verdict

1. **[P2] Bind the unconfirmed actor to preserved paths — fixed before the corrected inspector run.** The earlier inspector could accept preserved-directory pins without proving they were the unconfirmed actor’s TMP and fixture or ruling out a removal claim. The current exact path, event, identity, and no-removal checks close that evidence-tooling gap. The corrected saved inspection exited 0. This was not a producer RED or product finding.

- **Current confirmed findings: 0. Product findings: 0.**
- **Finite packaging verdict: conditional GO for one bounded packer run** after the config placeholder is rendered into the exact 234-entry set, the rendered config and all inputs are freshly pinned, and the output paths are confirmed absent. Acceptance must use the actual terminal packer return, then the portable verifier result; its `checksPassed` metadata alone is insufficient. Preserve any partial outputs on failure.

This review does not approve comparison-worker integration, a native addon, a GUI or installed app, host-resource behavior, performance claims, or full-goal completion. The portable checker is not yet executed, so archive verification remains pending.
