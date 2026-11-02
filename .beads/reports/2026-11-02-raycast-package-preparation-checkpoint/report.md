# Packaging Preparation and Read-Only Inventory

The read-only candidate inventory helper passed **23 checks across three exact test files**, including a real private filesystem fixture. It captures previously unadmitted tree rows, hashes each file twice, verifies the original identities and complete post-read namespace, and returns frozen metadata. It never grants execution approval. The complete production and packaging tool graphs still need admission.

The current package manifest declares **ten** production dependencies. The saved release contract describes **seven** direct requirements and a **41-package subset**. The three additional root declarations are `mdast-util-from-markdown@2.0.3`, `mdast-util-gfm-table@2.0.0` and `micromark-extension-gfm-table@2.1.1`. The 41 entries are not used as a complete current dependency graph. This difference alone is not evidence of missing files or a product defect.

## Tested Inventory Component

`captureTreeInventory(ports, options)` uses the accepted Node filesystem ports and tree verifier. It requires an exact owner and normalized root; checks complete sorted directory names; limits entries to 300,000, depth to 64, paths to 4,096 UTF-8 bytes, names to 1,024 bytes, encoded records to 4 MiB and active directory names to 16 MiB; and rejects special modes and group/other write on regular files and directories. The file-byte ceiling is 1 TiB. An actual candidate run must add a smaller concrete byte budget and an external deadline.

The second full-file pass checks the first pass's original identities, then the verifier performs its post-read checks. Raw symlinks are recorded without following their targets. A complete snapshot does not establish containment, dependency closure, provenance or execution permission. The helper makes no total-heap-bound claim and trusted ports are not an atomic filesystem or same-user sandbox.

The genuine missing-capture RED `02181e` and GREEN `4ac92b` used the same 1,061-byte test and full identity. The final run `e79498` exited 0: **23/23**, no skips or cancellations. Its command, exact selectors, clean environment, input pins and complete output are in `launcher-package-capture-tree-aggregate-01.json`. Staged Node 24.20.0 used `--test --test-reporter=tap --test-concurrency=4 --test-timeout=30000` with:

- `/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-capture-tree-01.test.mjs`
- `/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-capture-tree-boundaries-01.test.mjs`
- `/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-capture-tree-real-io-01.test.mjs`

The real fixture captured five selected entries including a 65,539-byte file, an empty file and a literal link to an unselected sibling. The sibling target was never opened by the capture. Source identities remained unchanged; all seven registered fixture paths were removed. The retired fixture is not queried again.

The first 7,069-byte implementation draft kept validation collections alive across recursive frames after releasing their name budget. A standalone listing-validation scope corrected their lifetime before first execution. The inert draft is preserved. A boundary assertion was also corrected before execution to verify that the induced namespace change occurred after both payload reads.

## Static Inputs and Protocol

The source facts are independently checked against six pinned files. Their declarations include app identity, the ten dependencies, the contract subset, complete package build settings and resources, the existing helper's registry-enabled deployment, selected source/environment projections, and the absence of root lifecycle hooks. Historical pending-join flags inside old projections do not override the completed 18-file source join. No fresh full 3,117-file source-payload claim is made.

The six-phase protocol explicitly records **`launchEligible: false`**. It describes read-only toolchain admission, fresh owner/execution admission, authenticated copying, offline production input, a private directory app/ad hoc signature, and bounded static output admission. The whole phases are not implemented by this documentation checkpoint.

The pnpm 11 documentation supplies design context: offline installation fails when required stored packages are unavailable; frozen mode rejects manifest/lock mismatch; and scripts can be disabled. Deploy creates a portable dependency tree, while legacy mode changes its lock handling. These documented semantics do not prove the installed candidate's exact behavior. [pnpm 11 Install](https://pnpm.io/ja/11.x/cli/install), [pnpm 11 Deploy](https://pnpm.io/tr/11.x/cli/deploy).

The existing local metadata names pnpm 11.21.0, Electron 42.3.0 and electron-builder 26.15.3. The CommonJS pnpm shim exists and forwards to its declared ESM entry. The exact top-level package and named `dist` layouts were read through bounded EOF-sealed enumeration. Complete tool payloads, dependency resolution links, the Electron distribution and an offline production store have not been admitted. No complete tool-payload census or third-party tool execution occurred here.

## Review and Remaining Work

**Confirmed current findings: 0; remaining review findings: 0.** Root and an independent strong review applied simplification, security/hardening and performance references to the actual source, tests, saved run record, static facts and phase design. This checkpoint is verification tooling and data; no product TypeScript or UI changed, so no product build, typecheck or screenshot rerun was needed.

Task `tockteam-qwzg.10.5.12.11` remains in progress. Next are bounded read-only captures of exact tool package roots, complete dependency/link-edge admission, full-stage copy cost, an admitted private offline store, exact deployment invocation and lock validation, and the receipt-chained driver/static inspector. A separate fresh Root and strong-review GO is required before actual packaging after preparation.

No source/stage mutation, actual package owner/GO, dependency acquisition, builder import, signing, app/native/installed run or user-data change occurred. The full 37 groups, 131 clauses, three explicit exclusions and approved extras remain incomplete.
