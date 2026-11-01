# Saved Menu Worker Progress Parent-Port Publication Review

## Scope and Pins

I reviewed the final metadata archiver, its actual pack and post-pack returns, the report, the saved inspector result, the corrected packing review, and the pinned helper and portable verifier. I applied the code-simplification, security-and-hardening, and performance review references. I did not run the archiver or portable verifier, rerun tests, query processes, or enter the preserved failed-run directories.

- Archiver: [archive-saved-menu-worker-progress-parent-port-evidence.mjs](/Users/taowang/Documents/Codex/2026-10-31/read/work/archive-saved-menu-worker-progress-parent-port-evidence.mjs) — SHA-256 `acbc16b9405da3feeec26562a4983b3abf9b08f5414bc2e69005319743236820`
- Packing review: [saved-menu-worker-progress-parent-port-packing-review.md](/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-worker-progress-parent-port-packing-review.md) — SHA-256 `23070f5b68846e97c172213d3cd926f98da96ac38cceab1895a9938e16a1a487`
- Report: [saved-menu-worker-progress-parent-port-report-02.md](/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-worker-progress-parent-port-report-02.md) — SHA-256 `1a86b61bf47faf53d3bac5c9e9c264f3ee6f92876de918ab6c7d89c58973d0cc`
- Corrected inspector result: [saved-menu-worker-progress-parent-port-inventory-exec-result-02.json](/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-worker-progress-parent-port-inventory-exec-result-02.json) — SHA-256 `92b2380d6070954f696757e7fa8c0d129bff95cc46e458be31d33edb56ec4421`
- Portable verifier: [verify-saved-menu-worker-progress-parent-port-evidence-02.mjs](/Users/taowang/Documents/Codex/2026-10-31/read/work/verify-saved-menu-worker-progress-parent-port-evidence-02.mjs) — SHA-256 `9a52f53db67c171d0dd1046d9a059b149f42d93329ad9d578e324145ec85dd18`
- Config: [saved-menu-worker-progress-parent-port-pack-config-01.json](/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-worker-progress-parent-port-pack-config-01.json) — SHA-256 `c17186e678918539ef8278352c521c0d0bf2a7e2467f03edb000e1b1cbafb98a`
- Packer: [pack-saved-menu-fixture-mutation-witness-async-evidence.mjs](/Users/taowang/Documents/Codex/2026-10-31/read/work/pack-saved-menu-fixture-mutation-witness-async-evidence.mjs) — SHA-256 `0ea552568deb7286029117cdfdc561661152feb4256788cca50e2bc38903d50b`

## Source and Saved-Return Agreement

The config creator’s saved return (`9afef1`, exit 0) records 233 input files plus its own config entry, 234 packed files, and 2,588,405 source bytes. The pack preflight (`d83f25`, exit 0) pins that config, the packer and Node runtime, confirms both output paths were absent, and records that tests were not invoked.

The actual packer return (`a75bca`, exit 0; no session) reports 234 files, 3,720,635 raw bytes, and an 848,643-byte gzip with SHA-256 `c71bbd6e677e3e2590379b609d4e0e0ff0f756d3cfe6f324a8a7916d210e52ef`. The saved index binds those values, the config hash, and packer hash. The post-pack inspector return (`14c19b`, exit 0; no session) independently rechecks the 191 base files and 35 original API-return joins and matches the packer return, index, and gzip. The archiver also checks the receipt’s config pin against the expected config SHA. The archive’s embedded portable verifier will check the packed config against that receipt when run. The post-pack result records `portableVerifierExecuted:false`; the portable verifier has not yet been run for this bundle.

The archiver checks the actual packer and post-pack returns against the index and each other before creating the report directory. It pins its own bytes from the launch hash and argv review hash, pins and rechecks the helper before and after its dynamic import, binds the fixed repository HEAD and clean status, and writes only the exact 12 declared copies plus `checks.json` and `SHA256SUMS`. Copies use exclusive creation, are changed to mode 0600, fsynced, and read back; final leaf-set, hashes, directory identities, and the allowed Git paths are checked. Failure leaves partial output in place for inspection; the archiver does not remove or retry it. The two historical preserved directories are checked only by shallow identity and excluded from the removed-path list; their contents are not read. These checks assume the controlled single-writer window; they do not claim isolation from concurrent hostile same-UID changes.

## Findings and Verdict

1. **[P2] Bind the unconfirmed actor to its preserved directories — fixed before the current pack.** The earlier inspector did not require the failed actor’s temporary path, the preservation event, and the two pinned preserved directories to refer to one another or to be excluded from removal claims. The corrected inspector now checks those exact relationships, and the actual saved inspection and post-pack return agree. This was an evidence-tooling issue, not a producer RED or product finding.

- **Current confirmed findings: 0. Product findings: 0.**
- **Finite publication verdict: GO for one invocation of this bounded 14-file archiver and a standard checksum pass.** The actual packer already exited 0 and the post-pack inspection matched its return. After publication, the included portable verifier may be run only against the report copies; record its actual terminal result separately. Do not treat the index’s `checksPassed` field or the post-pack inspection as a substitute for that portable run.

The published scope remains the finite parent progress-port and first-party Node IPC checkpoint. The saved evidence records 134 historical tests (89 pass, 45 fail), the final 61/61 gate, seven confirmed historical child closes and one unconfirmed close, 16 absent paths, and two preserved directories without cleanup authority. It does not establish comparison-worker integration, a native addon, GUI or installed-app behavior, host-resource behavior, performance, or full-goal completion. The full goal remains open.
