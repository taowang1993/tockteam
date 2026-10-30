# Menu Snapshot Build and Desktop Check

October 30, 2026

This report covers the product source checkpoint `46463044b552bffca25803f39b0f391f91db3a82`, executed from clean `HEAD` `2a431c53bad265363fb6fae7272794ead3a17e41`.

## Build

The build sealed 2,489 inputs and produced 205 `dist` files. Compared with the pre-build snapshot, only `dist/main.js` and `dist/main.js.map` changed. The 292,383-entry `.stage` tree remained unchanged. The build and its process cleanup passed.

## Private Package

The private package creator produced an ad-hoc signed Mac app with `built: true`, `launched: false`, `installed: false`, and `notarized: false`. Its bundle fingerprint is `9f0bc96cd159bcf15b150a8eee48adbd8e129286183fe6ea372a3c21de5caf5f` (233,155 files, 41,012 directories, 18,845 symlinks, 3,100,618,786 bytes).

The outer package wrapper exited 1 because it compared all 223 build `dist` entries with the filtered npm `app-input/dist`. Static reconciliation found the expected npm projection: 161 entries and 154 files selected by the 20 `package.json` `files` patterns, plus `dist/main.js`, `dist/preload.cjs`, and `dist/splash.html`. The resulting projection matched exactly. The ASAR contained 147 verified files, with 70 physical unpacked files. Reconciliation matched the private staged runtime to current `.stage` and verified the explicit resource mappings. A separate read-only inventory confirmed mapped source/destination bytes and modes, including the executable mode of `bin/tockteam`.

One source-verified zero-byte marker, `.stage/node-runtime/lib/node_modules/pnpm/dist/node_modules/undici/lib/llhttp/.gitkeep`, was omitted by the packaging copy route. This is the only runtime-tree difference; no broad omission rule was used. Installed local packaging dependencies were not fully sealed at package time, so reproducible or independent dependency provenance is unproven. Static reconciliation validates this existing artifact; it does not change the failed wrapper result.

## Guarded Desktop Attempt

The disposable-installed first-party check created four unpublished screenshots, two native-load records, and two window-placement records. Both native records report ABI 6, a closed controller, no visible menu, and no global input. The app windows were launched inactive and their placement records show them closed. The consumer did not write a final result, so this run is partial; it does not establish completed app-copy removal or profile preservation.

The outer guard recorded `SecurityAgent appeared during proof`, then the child closed with `SIGKILL`. The supervisor did not record a matching process identity, timestamp, or cause. The user reported seeing no prompt. Treat this as an environmental guard interruption; it is not a confirmed product defect. The guard observed 141 actors, and post-interruption census found no remaining owned actors or marker matches. Its before/after input seals were identical across 5,230 entries at the same `HEAD`.

The original guard receipt has `cleanupPassed: false` because its private temporary root contained an empty `jiti` directory. A separate identity-checked receipt records removal of that directory and its empty root, with zero files deleted. The original failed receipt remains unchanged.

## Findings and Completion

Total confirmed findings: **2**: one existing product issue and one verification-tool defect. New confirmed product defects: **0**.

1. **P2 — Existing performance issue remains open.** The prior uninstrumented maximum pause for restoring 64 saved menus is 735.324 ms, improved from 3,222.951 ms. This build and interrupted Desktop attempt add no new performance finding and do not close the issue.

2. **P2 — The one-time package wrapper asserted an unfiltered dist tree.** Path: `raycast-build-menu-snapshot-20261030.mjs`. The assertion rejects the intended npm projection after package creation. Its failed result is retained; separate read-only reconciliation validates the existing artifact. The original driver remains unsuitable for reuse until corrected.

No new confirmed product defects arose from these package or Desktop results. The compatibility record retains 37 groups and 131 clauses; full completion and `requirementAuditComplete` remain false. Native popup behavior, physical input, human acceptance, and full goal completion remain unverified.

## Evidence

- Build snapshots: `.cache/raycast-build-menu-snapshot-20261030.noindex/{before,build1,after}.json`.
- Original package-wrapper failure: `.cache/raycast-build-menu-snapshot-20261030.noindex/package-result.json`.
- Static package reconciliation: `.cache/raycast-build-menu-snapshot-20261030.noindex/package-reconciliation.json` (SHA-256 `231e2af41c54a3d6ea204ee98fc8db0e8760336a912aa25d0254aeeda7ddb0b1`).
- Private package creator result: `.cache/raycast-private-mac-package.noindex-FmYNHg/result.json`.
- Desktop guard receipt: `.cache/raycast-menu-snapshot-desktop.noindex-qtTLSe/desktop-supervisor-result.json`.
- Post-interruption verification: `.cache/raycast-menu-snapshot-desktop.noindex-qtTLSe/post-interruption-verification.json`.
- Existing performance status: `.beads/reports/2026-10-30-raycast-menu-full-io-diagnostic/report.md`.

The proof and raw receipts in this directory preserve both original failures and separate follow-up verification. The compressed full after-build snapshot and before-dist rows reconstruct the exact before snapshot. Final app-copy removal and profile preservation are unverified; no further app-copy or profile cleanup was attempted by this publisher. The security-service cause is unknown, and no automatic app rerun was made.

[Proof](proof.json). The four PNGs are partial failed-run evidence, not accepted canonical captures. Full native, fidelity, provider, release and human gates remain open.

The current compatibility checkpoint is [compatibility-ledger.json](compatibility-ledger.json), a new version with the prior ledger hash recorded. The preceding central ledger remains unchanged. Parent and independent review applied all three review references; no additional app run was made for this publication.
