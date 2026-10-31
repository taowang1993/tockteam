# Current Compatibility Package Path Inventory

Read-only static inventory, 2026-11-01. No product module was imported or executed; no package/build/app/native/process probe was run. Hashes below are SHA-256 of inspected files. Line numbers refer to the current checkout or the named saved version.

## Package-capable runner and outer tools

| Role | Path | SHA-256 | Phase handling / landmarks |
|---|---|---|---|
| Actual private ad-hoc package runner | /Users/taowang/projects/tockteam/scripts/raycast-private-mac-package.mjs | 69462c25ea4ca4af3db48c0e710dec48b59d4a233a3081883aba3fc867e79752 | Direct-invocation guarded at line 89. One sequential package flow (45–86), not named before/build/after phases: creates an owned private cache root, copies stage, prepares input, builds the macOS dir target, statically inspects the package, runs codesign verification, fingerprints the app, and writes result.json. Result says built true, launched false, installed false (line 85). |
| Historical outer phase driver with a package phase | /Users/taowang/projects/tockteam/.beads/reports/2026-10-30-raycast-menu-snapshot-mac-build/raycast-build-menu-snapshot-20261030.mjs | 0983af0b169025a1b899b2ffef448572027dea7c62f16a7b02c4484372a2d3b3 | Modes before, build1/build2, stage, after, package (lines 33–85). Package mode invokes the runner at line 60, then validates and saves a receipt. Historical only: fixed old roots at lines 6, 10–11 and expected HEAD 2a431c53bad265363fb6fae7272794ead3a17e41 at line 12. |
| Historical downstream desktop supervisor | /Users/taowang/projects/tockteam/.beads/reports/2026-10-30-raycast-menu-snapshot-mac-build/raycast-menu-snapshot-desktop-supervisor-20261030.mjs | cf754c6a509abad0b33f22ea5ebb9fcb8c13fbe6e357018ed12b0a03d4963216 | A single desktop proof phase, not package creation. Requires owner-supplied package result/build receipt/producer receipt and validates pins (lines 102–131), then invokes the desktop proof with --package-proof (line 132). It launches an app and was not run. It pins HOME to /Users/taowang at line 107. |
| Historical package reconciler | /Users/taowang/projects/tockteam/.beads/reports/2026-10-30-raycast-menu-snapshot-mac-build/reconcile-menu-snapshot-package-20261030.mjs | 82a2c998bd16a70d563a8c1ac5b37c73af3aa7d32dd78f4e7bd0a828f3201e3f | Post-run static reconciler/self-test, not a package launcher. Fixed old package root and expected HEAD at lines 11–12. |
| Current compatibility CPU driver | /Users/taowang/Documents/Codex/2026-10-31/read/work/current-compatibility-build-v2-driver.mjs | 1752a596c057350b8ef426f29844d2cd289c523109b53c4cdc285f97f831286c | Only before/build/after are admitted (lines 159–160; phase branches 178–213). No package phase or package-script call. Identical bytes are archived in .beads/reports/2026-10-31-raycast-compatibility-build-ledger-fence/tools/v2/. |
| Current compatibility CPU supervisor | /Users/taowang/Documents/Codex/2026-10-31/read/work/current-compatibility-build-v2-supervisor.mjs | dc8d292ffb47ff7876075839513647d7635342e24bba15112a92174fb02e88dc | Only before/build/after phases admitted at lines 13–14; supervises CPU build only. Identical bytes are archived beside the v2 driver. |
| Controls CPU build driver | /Users/taowang/projects/tockteam/.beads/reports/2026-10-31-raycast-controls-mac-build/controls-build-driver.mjs | 0f2bb1742f0c94e989a8253ec61bddcc8942f080edcf2309d15cb2fc8e147cfb | before/build/after build evidence only. |
| Controls CPU build supervisor | /Users/taowang/projects/tockteam/.beads/reports/2026-10-31-raycast-controls-mac-build/controls-build-supervisor.mjs | 77c6eb9d98b63bca8c2170a6dd5d280f5c05706e4d516df8087aedd43593fb04 | before/build/after supervision only. No package phase. |

Finding: current compatibility tools in chat work are build-only. The only found outer package-phase driver is the historical October 30 driver, pinned to an older HEAD and fixed evidence paths. The package runner exists separately, but I found no current-HEAD package outer driver/supervisor in the inspected chat work or versioned reports. The historical desktop supervisor consumes package receipts and launches the app; it is not package creation.

## Package script call graph

scripts/raycast-private-mac-package.mjs imports from scripts/launcher-packaged-smoke.mjs at line 9:
- currentTarget, definition line 689
- createPackageInput, definition line 729
- packagedBuilderConfig, definition line 703
- inspectPackage, definition line 976
- findPackagedExecutable, definition line 772

It imports fingerprintMacBundle from scripts/raycast-private-bundle.mjs at line 10, definition line 7. This helper performs no top-level traversal; when called at package-script line 84 it recursively reads the private app, checks canonical path/ownership/link containment, and hashes files and modes (bundle lines 7–34).

Package-script call sequence: private work root and copied stage lines 51–62; input preparation lines 66–74; electron-builder load/build lines 75–77; static inspection line 78; executable lookup lines 79–81; codesign verification line 82; bundle fingerprint line 84; result write line 85. inspectPackage receives staticOnly:true; it skips optional bundled-Node execution at launcher-packaged-smoke line 1008. This is a code-path reading only, not evidence of a package run.

Import graph (static):
- raycast-private-mac-package.mjs
  - launcher-packaged-smoke.mjs
    - process-cleanup.mjs
    - trusted-raycast-can-i-use-installed-proof.mjs
      - trusted-raycast-descriptors.ts
      - trusted-raycast-paths.ts -> trusted-raycast-descriptors.ts
    - launcher-security.ts -> launcher-window-contract.ts (type-only)
    - path-identity.mjs
    - trusted-raycast-focus-proof-client.ts
      - plugins/shared/guarded-system.ts
      - launcher-focus-proof.ts (type-only message import)
    - launcher-proof-mode.ts
  - raycast-private-bundle.mjs

Selected transitive module hashes:
- scripts/process-cleanup.mjs — b3c0e97351034918a0efa502ea3e508af34f2b19f5b0254c13a3e4d4ced4edaa
- scripts/trusted-raycast-can-i-use-installed-proof.mjs — 31591d4e79531ee3f280fd576cc2c181ee0949157d72ab6457533358a2fa4594
- scripts/path-identity.mjs — 23947905e6d1b4cece50b9a0bd3d7cefa2f9b85eb713862fc1a5cf60f710945e
- scripts/trusted-raycast-focus-proof-client.ts — 270311ef3d68a3292491d26ea9f4bbd08e5c5d0b90fbf07a2692ccfc9203d8e1
- plugins/shared/guarded-system.ts — 11b53c34b5db593b8497ada5978021890d3a417615f55e966fa7eb4d76c312c0
- src/launcher-security.ts — d2ed6631ca93070759dd1a5f8306a102233531da3a253af88af4cda82d3c59e2
- src/launcher-proof-mode.ts — 65b4f88eef2bccff81c8401ca8d6d097e01e57764d7e1ee9a82ed349decf084d
- src/trusted-raycast-descriptors.ts — 0cfd4354fa0bc95dc97321f3021bd11ba50f3dd304842879e23a0915d8868f0e
- src/trusted-raycast-paths.ts — f5b4685c5313c88796c7d63638db4eec68314fc7043ea2a8df4a7b5aded9d3e8
- scripts/launcher-packaged-smoke.mjs — 8acef3d3a7886b8ecce0a9d24b31f923de64d53785dbf3548d76f8bd841fd080
- scripts/raycast-private-bundle.mjs — 49fac1aa4adf26b052da5223a720491e11366fdf9ca2c2ad0e03a3c2032208c9

## Import-time effects and HOME handling

Importing launcher-packaged-smoke.mjs is not inert: it reads package.json, the desktop release contract, and src/main.ts; checks source strings; and loads Electron’s package.json using createRequire (lines 23–35). It statically imports electron-builder at line 13; internal import-time behavior of that third-party package is unknown. It conditionally resolves Windows Git at line 95, which can invoke where.exe on Windows. The package runner’s macOS/arm64 check occurs inside its main after imports have evaluated. launcher-packaged-smoke’s own main runs only if that module is the direct process entry and the packaged-smoke flag is present (lines 1401–1412); importing it from raycast-private-mac-package does not satisfy that guard.

No top-level HOME rewrite was found in the package script/imported helper source:
- Package script captures and validates existing HOME at lines 48–49 and checks it remains unchanged at line 73; parent HOME is not reassigned.
- createPackageInput calls runPnpm using a disposableRoot (launcher-packaged-smoke line 744). run/runPnpm lines 662–679 invoke pnpm through staged Node with smokeEnvironment. That child environment uses HOME/USERPROFILE and XDG paths below the package work root, and private TMP/TEMP/TMPDIR and trusted PATH (lines 177–215).
- Package script sets ELECTRON_BUILDER_CACHE and ELECTRON_CACHE below its private work root (lines 63–64), without changing HOME. It temporarily sets PNPM_CONFIG_OFFLINE=false around input preparation and restores the previous value (lines 67–70).
- The separate packaged-smoke launch path supports a disposable HOME and a specific preserveHome route in resolvePackagedLaunchEnvironment (lines 220–246); the package script does not call launchPackaged.

## Historical package mismatch and reconciler findings

The October 30 package-mode driver compares private app-input/dist against the complete built dist at line 75, after its package script call. The reconciler records the original wrapper/package attempt failed, while cleanup succeeded (lines 239–260). Its later reconciliation code models manifest.files as a projection rather than assuming app-input/dist equals full dist:
- npm patterns and mandatory main/preload/splash projection: lines 141–151
- shipped-files projection and ASAR file/unpack checks: lines 153–195
- extraResources validation and exact runtime trees: lines 196–225
- three pinned electron-builder policy files: platformPackager.js SHA 70cfafee4176a4931ee839159f2b6f9c3a15a20e32c520a7c43cbe17e57697bd; fileMatcher.js SHA fb3f2039238d502a84eb1a465c77e14115d79c64d0069a30dc6cd65409e28c10; builder-util fs.js SHA 69c433388691bb4dde009f5d50f9650aeaa600ce4d8340c971ac3de98d6afa51 (lines 201–209)
- it identifies exactly one source-verified zero-byte .gitkeep omitted by builder-util’s copy walk, and narrowly excludes only that marker while comparing the remaining runtime tree (lines 210–218, 255–256).

These are historical reuse findings only. They do not establish compatibility with current sources or current local package-builder bytes.

## Boundaries and unknowns

- Static inventory only: no current package readiness, package run, source cleanliness at later invocation, app/installed/native/visual acceptance, or safety of running the historical driver against current HEAD is claimed.
- The private package script has not been adapted here to a current CPU-build owner receipt.
- Third-party electron-builder import-time behavior and the actual package/network behavior of pnpm deploy were not executed or verified.
- No saved/fake PID or actor was queried/adopted; no process census, signal, package, build, application, or native command was run.

Root additionally identified the builder copy-policy inputs to pin for a future package operation. The reconciler’s historical pins are builder-util fs.js SHA 69c433388691bb4dde009f5d50f9650aeaa600ce4d8340c971ac3de98d6afa51, fileMatcher.js SHA fb3f2039238d502a84eb1a465c77e14115d79c64d0069a30dc6cd65409e28c10, and platformPackager.js SHA 70cfafee4176a4931ee839159f2b6f9c3a15a20e32c520a7c43cbe17e57697bd. In the current installed tree, builder-util/out/fs.js line 125 enables hard links on non-Windows when USE_HARD_LINKS=true or VITEST is present; this file’s SHA is 69c433388691bb4dde009f5d50f9650aeaa600ce4d8340c971ac3de98d6afa51. Root reports the planned package environment will set USE_HARD_LINKS=false and remove VITEST; that planned environment was not executed here. Current app-builder-lib ElectronFramework.js line 190–192 explicitly sets DO_NOT_USE_HARD_LINKS for custom Electron distribution copies; SHA 4c3c4657a77736c3c81f074d70ead251d2e99d4fab1f81ad23c3d96bb1daefa0. Root plans to freeze/compare the full .stage tree and local Electron input tree. No full installed dependency-tree provenance is claimed.
