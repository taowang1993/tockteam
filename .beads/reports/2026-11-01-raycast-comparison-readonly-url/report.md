# Read-Only File URL Fix

The setup witness now accepts genuine native file URLs on its read-only open path. The unchanged controlled test reproduces the original rejection and passes with the narrow correction. Actual public-harness setup remains unverified.

## Preserved Results

| Attempt | Result | Verified Boundary |
| --- | --- | --- |
| Actual IPC setup 7c0b14 | One fixture setup failure | Node's ESM source reader passed a file URL into the witness's string-path guard. The child exited 9 without a forced signal, before any public harness, package module, row or ACK. Its known zero-byte child tree, 264-byte parent fixture and private TMP were removed. |
| Controlled baseline 2be721 | Genuine RED, one behavior failure | The extracted read-only open rejected the file URL before fake native open. The existing string read and tracked close passed. Fake maps were cleared before the failure oracle. |
| Controlled correction 214880 | GREEN, one test passed | All five accepted reads and tracked closes passed; the original missing-file error retained identity; invalid URLs, write flags and wx URLs reached no fake native open; custom getters, coercion and proxy traps remained unused. |

The three executions contain three tests: one pass and two failures, comprising one behavior failure and one fixture setup failure. They establish one completed controlled RED/GREEN cycle. The first root's intended-Green filename records its original launch intent; its saved result remains a failed setup attempt.

The independent read-only audit bc2e6f matched all 70 proof leaves, twelve original tool-return byte joins, 42 unique current source originals, current source/package pins, module-format context and all three expected actual directory absences. It recognized exactly two historical witness-original rows as intentionally superseded by Root's recorded correction. All frozen historical copies remain intact. No producer was rerun.

## Source Correction

Current witness: 0c32e76a61e4e78c7bba04100d76387e8ce82397a769a32eff694289478e25a2, 42,312 bytes. Pure helper: dd780a195871f072a9798b6785b2c6f0a161b8c737e03bced288e895a8f6d30b, 839 bytes. Controlled test: 593361a4bdf171d02677ea0f44e5913cfb6f1d1a0d24a6a1d165bd9cd0a014e8, unchanged between RED and GREEN.

The witness delta is one helper import and one normalization call after live() in the read-only branch. The wx branch is byte-identical. Strings retain their existing behavior. For a non-string, the helper requires a native URL prototype, rejects proxies, borrows the native href getter, converts with fileURLToPath and requires an exact pathToFileURL round trip. Canonical path, root membership, open flags, native descriptor registration and tracked close checks remain in the witness.

The test compiles only the exact extracted pathWithin, cookie, closeKnown, open and close bodies with fake filesystem ports. It imports the pure helper for GREEN, without importing the witness or installing its hooks. Its fake paths and descriptor 71 are data only. This verifies the tested open/close seam; the actual ESM loader URL realm and full live setup still need their own check. All-three-perspective result review reports zero current source findings at this boundary and zero product findings.

## Dependency and Preparation Records

The refreshed source inventory contains 131 files and 401 literal edges, with 92 runtime-or-mixed reachable paths. Root independently checked all bytes and full identities, including 129 unchanged prior rows and identities. It also rechecked the separate 46 package files, fourteen alias targets and twelve package roots. The compact checked-v2 JSON stays inside the unchanged 64 KiB artifact-copy bound. Prior 130-file records retain their historical 8608 witness pin.

Package records still preserve the earlier agent-reported three nonrecursive directory listings. No package-origin authentication or general runtime-closure claim is made. The source audit evaluated no listed source or package modules; the pure helper had already been imported by the separate controlled test.

Earlier child, test, contract and freezer drafts are preserved as inert text. The child drain-status correction, diagnostic/pin preparation and Red-only name guard all preceded their relevant executions. Two additional preparation scripts failed parsing because of duplicate declarations before any evaluation or filesystem effect; their original errors and corrected results remain in operations.json. These preparation events do not add behavioral REDs.

## Scope and Next Step

This checkpoint uses repository head 7e2c1e3ccb6014f7ec0077a9606f316eaf97664d. Product source e78fb59dd37f3c8fab007af59a57cff6dcfd633f and ledger 09957d93a0020a88510b35d7518394b6290d77fea6c99e8d938bfa92aa3e1257 remain unchanged. No application build, installation, profile, account, Keychain, native addon, host resource sampling or benchmark was used.

Next, freeze the corrected witness/helper and refreshed source pins at the new evidence commit, complete a fresh source/caller/launch review, then attempt the unchanged b2844d0 primary once. The consumed actual launch approval is not reused. The owner-refusal selector remains unexecuted and requires refreshed pins and its own concrete review.

All seven assessment controls remain false. The comparison evidence task, parent driver, 735.324 ms issue and full 37-group/131-clause goal with exactly three exclusions and approved extras remain open. Archived code is data only. Saved hashes establish byte consistency, not operation-origin authentication, live custody or cleanup authority.
