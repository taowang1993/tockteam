# Installed Report Checker Follow-Up — 23 October 2026

The installed-report checker now accepts the current 66-image inventory and the actual launcher security policy. Independent review found zero material issues in the fixes. This is source and inert-report verification; current installed-app acceptance remains open.

The source fixes are saved in `ec25380614383e840ccf670514f72bc93b30ae34` and `27572c70cc0c50f609e2dde17e551fe4f926f8ef`. The owning peer released its documentation/index window at `bfabe7ff39a146e6440d3b8588ecf0f8ed584041` with clean status. This follow-up changes documentation only, so no new behavioral test was added.

## Confirmed Findings

Total confirmed defects addressed by this follow-up: **2**, both fixed. The brand count is the same finding already recorded for the package verifier; its second consumer is not counted as a third defect. There are **0** remaining introduced findings from independent review.

1. **P2 — A valid branded inventory failed installed-report validation.** `scripts/check-installed-report.mjs` still required 65 images after the package verifier was corrected to check 65 pinned reference images plus TockTeam’s owned logo. Correct initial-install and reinstall reports containing 66 therefore failed. The checker now requires exactly 66; 65 and 67 are rejected at both stages. The corresponding tests and immutable historical-catalog handling were updated. Fixed by `ec253806`; regression and command-line checks pass.

2. **P2 — The checker rejected the actual current security policy.** `scripts/check-installed-report.mjs` duplicated an old policy that omitted the local/data font directive already present in `src/launcher-security.ts`. Correct current renderer evidence failed its exact-policy comparison. The checker now reuses the authoritative `LAUNCHER_CSP`; stale and weakened policies still fail. `scripts/check-installed-report.d.mts`, `scripts/ueli/installed-evidence.mjs`, and the owning test define the trusted historical exception. Fixed by `27572c70`; regression, type, command-line, and independent trust checks pass. The app’s runtime policy did not change in this follow-up.

## Verification and Trust Boundary

The owner recorded **45/45** focused tests, root type checking, and seven actual report-checker command-line cases. These are synthetic/private reports and ordinary first-party Node verification, not an installed-app smoke. The seven cases accept current evidence and reject counts 65/67, stale/weakened policies, body-supplied policy overrides, and an exact historical report presented to the current command-line checker.

Independent parent verification passed three selected installed-report/catalog/freshness tests, root type checking, and nine additional metadata/body-forgery cases across the three historical report formats. All three mandatory review references were applied. Source pins, peer logs, terminal process receipts, before/after inventories, and the probe were read and checked. The broader 45-test run and seven CLI cases were reviewed as owner evidence; their counts are not added to the independent selection.

The historical catalog exception requires the exact known producer commit, expected platform, hard-coded platform digest, declared catalog digest, and actual report-byte digest. Unknown digests and wrong commits receive current policy and fail. The current CLI creates its own strict expectations; report JSON cannot choose weaker validation. Historical catalog validity remains separate from unchanged Git freshness enforcement. The old reports are valid historical evidence and are not fresh evidence for today’s runtime.

Exact independent commands (historical unique receipt identities; use fresh phase names for another run):

```sh
.stage/node-runtime/bin/node /tmp/raycast-recovery-run-20261023-a.mjs installed-contract-review-a /Users/taowang/projects/tockteam/.stage/node-runtime/bin/node --test --test-name-pattern 'installed evidence catalog owns|installed evidence freshness|installed report validation' tests/launcher-installed.test.ts
.stage/node-runtime/bin/node /tmp/raycast-recovery-run-20261023-a.mjs installed-contract-noemit-a /Users/taowang/projects/tockteam/.stage/node-runtime/bin/node node_modules/typescript/bin/tsc --noEmit
.stage/node-runtime/bin/node /tmp/raycast-recovery-run-20261023-a.mjs installed-contract-trust-a /Users/taowang/projects/tockteam/.stage/node-runtime/bin/node /tmp/raycast-installed-contract-trust-review-20261023-a.mjs
```

## Durable Evidence and Scope

The independent receipt is preserved byte-for-byte at:

```text
/Users/taowang/projects/tockteam/.beads/reports/tocktutor-installed-report-independent-review.json
```

SHA-256: `31ae793c8ec9502b01bd1aa7fad276999cd6b64667ecf202fa6f72ffcfc4b79b`.

The aggregate and static acceptance reports retain the original/current ASAR checks, report regressions, CLI cases, source coverage, and limitations:

```text
/Users/taowang/projects/tockteam/.beads/reports/tocktutor-package-and-installed-review.json
/Users/taowang/projects/tockteam/.beads/reports/tocktutor-static-package-acceptance.json
```

Their SHA-256 values are `d01cdf9811ace5198775712f3ffecb81a276ce82a096b7d4929d5cdd66d28f82` and `8c54dbff1a63afbfd78ff02c6eabe6dbcc0de1fa9722d0a4e3058a0ddecfc2fa` respectively. Every finding proof digest linked by the aggregate was checked during this qualification.

The original private Mac package proof remains sealed at SHA-256 `85bedc491b6e13da1e2014a48abc21637df70e26a8a5b8a62d6c1efd2b2bcb7c`; its Markdown companion is unchanged. The app ASAR remains `ce01d3f2c78f831ae2c5f28da2fe274a48a650022dd63a73828df210ce27f686`. All 206 root output pins and the previously verified 697 Raycast source pins matched during independent review; the owner subsequently rechecked the root hashes/modes/exact set and 680 nested output hashes. The four verifier/test pins now extend the Raycast ledger to 701; its 37 requirement groups and both incomplete acceptance flags remain intact.

No product rebuild, restage, dependency install, app/native/helper/extension execution, account/Keychain operation, installed-app change, or push was performed for this qualification. Guarded real-Mac/installed/native, provider, command, outstanding behavior choices, and human visual acceptance remain open. This report grants no current installed, release, Windows/Linux runtime, or whole-goal acceptance.
