# Read-Only URL Evidence Publication Review

**Review references:** Code Simplification, Security and Hardening, and Performance Optimization.

**Current confirmed findings:** 0. **Product findings:** 0.

## Reviewed Inputs

- [Report](/Users/taowang/projects/tockteam/.beads/reports/2026-11-01-raycast-comparison-readonly-url/report.md) — SHA-256 `fc1be80c32200c79d027536ebccbbcd16cbe76edee8dc46933a912e7ec5a3b13`
- [Evidence manifest](/Users/taowang/projects/tockteam/.beads/reports/2026-11-01-raycast-comparison-readonly-url/evidence.json) — `65e7706cd6ccf5c775d4504c5f34ae094995c2fccd6d281740a2172b19b17189`
- [Operations record](/Users/taowang/projects/tockteam/.beads/reports/2026-11-01-raycast-comparison-readonly-url/operations.json) — `7bb527ec56fb4ec1a94e2539891bbd317cab11604890f75de39c17383114afb4`
- [Audit program](/Users/taowang/projects/tockteam/.beads/reports/2026-11-01-raycast-comparison-readonly-url/audit-program.txt) — `4fe95ef437f1a55f09ee59045572c79957d5daa095df391fcf516a769310afdf`
- [Module-format preflight program](/Users/taowang/projects/tockteam/.beads/reports/2026-11-01-raycast-comparison-readonly-url/module-format-preflight-program.txt) — `23741fc00952b871c5442e913d362f7cd9da330fa71eb595033f63e1faecbb9a`
- [SHA256SUMS](/Users/taowang/projects/tockteam/.beads/reports/2026-11-01-raycast-comparison-readonly-url/SHA256SUMS) — `02767e4954b37325bb3d9791d647c7576b88c7e0423d879b67350c61e748860b`
- [Sibling publication checks](/Users/taowang/projects/tockteam/.beads/reports/2026-11-01-raycast-comparison-readonly-url-checks.json) — 255,359 bytes, SHA-256 `9e4ff196860316cf7aa1a4eb19bcde41310146932bf5b38504d933229e2b2f95`

## Publication Consistency

The saved publisher return `79c316` has exit code 0 and reports 84 files: 82 artifact entries, plus `evidence.json` and `SHA256SUMS`. The checksum manifest contains 83 entries, and the saved external-check return `bf20d7` reports all 83 as OK. The evidence and checks JSON hashes and byte counts agree with the publisher return. The checks JSON also binds all 84 report files, including the ignored review file.

The source-audit return `bc2e6f` agrees with the report: 70 proof leaves, 12 original API-return joins, 42 current source originals, 131 source files and 401 literal edges, 92 runtime-or-mixed reachable paths, and 46 package files across 14 aliases and 12 roots. It reports three recorded tests total: one pass and two failures, categorized as one controlled behavior failure and one fixture-setup failure. The checked inventory and module-format records keep source text, package metadata, and module scope separate; neither claims complete runtime closure.

The single known whitespace exception is preserved as recorded: `proof/saved-menu-comparison-harness-ipc-cycle-01-green.noindex/saved-menu-comparison-harness-ipc-fixture.mjs` has a blank final line at line 246. Its published digest is `3f48a13e7926896a7b70044794b677990bcb5dbd79e5ee8e5c973b3486bc2593`. Keep its bytes unchanged during any later staging or export.

## Historical Results And Corrections

The actual IPC attempt `7c0b14` is correctly labeled a fixture-setup failure. Node's ESM source reader supplied a file URL that the witness's string-only read guard rejected. The saved postflight reports that no public harness or package module was invoked; cleanup and the expected owned-path absences are recorded separately.

The controlled test `2be721` is the genuine RED and `214880` is the GREEN for that same one-test controlled seam. Those results establish the read-only file-URL normalization behavior under fake filesystem ports. They do not establish successful real ESM-loader integration or a public-harness run.

One publication-preflight incident is resolved and is not a current finding: initial checks creation `d68baf` failed before writes because Git ignored `result-review.md` under the `result-*` pattern. The corrected checks record states that the exact file was included explicitly; its content and identity are present in the 84-file membership. It must be force-added when the repository report is staged. The two preserved preparation SyntaxErrors occurred before evaluation and are recorded separately; they are not additional producer failures.

## Limits

The current source checkpoint is head `7e2c1e3ccb6014f7ec0077a9606f316eaf97664d`; product source `e78fb59dd37f3c8fab007af59a57cff6dcfd633f` and ledger `09957d93a0020a88510b35d7518394b6290d77fea6c99e8d938bfa92aa3e1257` are recorded unchanged. All seven assessment controls and the full-goal flag remain false.

The evidence establishes byte and metadata consistency for the saved files and records. It does not independently authenticate operation origin, prove live custody or cleanup authority, or establish complete runtime closure. The public harness, real ESM loader URL realm, application behavior, native addon, host-resource sampling, and performance comparison remain unverified. No performance claim is made. This publication review grants no further launch approval.
