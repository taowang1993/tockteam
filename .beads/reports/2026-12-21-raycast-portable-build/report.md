# TockLauncher Mac Build Reproducibility

December 21, 2026 · `tockteam-qwzg.7.31` · [Comparison Record](results.json)

**Two clean stages from `0499511a` matched across 260,296 entries.** Both quick refreshes preserved every entry. DSH 0.1.2-rc.1 and js-yaml 4.3.2 reported their expected versions after the runtime moved into a folder with spaces and the original location was gone.

## Confirmed Findings

Two findings, both fixed.

1. **The runtime carried paths to the build machine.** The packaging filter included 251 pnpm commands with the original module search path. Two other files recorded the package store, pruning time or temporary assembly. All 253 differed between clean builds at `0106dc11`. Enabling pnpm’s symlink preference left 249 command scripts unchanged. [The staging fix](../../../scripts/stage-package-dependencies.mjs) keeps the generated interpreter selection and inherited `NODE_PATH`, computes paths relative to each script and omits the two installer records. It applies to full POSIX deployments. The Windows deployment path is unchanged.
2. **The packaged notice inventory exposed local paths.** It listed a build-machine path for each of 46 upstream licenses. [The build](../../../scripts/user-raycast-build.mjs) keeps those paths in memory for verification. It writes the original filename alongside the package name and version. All 46 files still matched the original bytes, and the supplemental notice for `@nodable/entities` retained its label. With the same dependency layout, the inventory was the sole changed file among 208 build outputs.

## Evidence

| Root | Files | Directories | Links | Clean Comparison | Quick Refresh |
| --- | ---: | ---: | ---: | --- | --- |
| `dist` | 208 | 17 | 0 | Identical | Identical |
| `.stage/dsh-runtime` | 202,840 | 35,519 | 15,265 | Identical | Identical |
| `.stage/node-runtime` | 5,250 | 1,193 | 4 | Identical | Identical |

The comparison includes each relative path, entry type, permission bits, byte length and SHA-256 for regular files, and exact link targets. It excludes timestamps, ownership, extended attributes and the three root directories themselves. Every link resolved within its own root. The staged copies contained no matching paths to the build or original checkout. The resource filter still picked all 251 commands. All passed shell syntax checks. All 1,506 module search paths resolved inside the relocated runtime.

A third clean build under a deeper path with spaces passed the independent verifier’s full 260,296-entry scan and both version commands. Its temporary folder and cached package metadata were removed.

The two comparison builds used separate source archives, copies of the same dependencies, private stores, the same pinned npm release and Node 24.20.0 on arm64 macOS. The installer used pnpm 11.20.0 with integrity checks, the existing lock verification record, and public package metadata cached before staging. It ran offline with outbound IP connections denied. The cache supplied 501 of 558 lock entries and 19,952 verified content objects. This establishes reproducibility for those inputs. It does not cover a fresh dependency resolution or a signed installer.

The earlier source tests linked to existing dependency folders. Using local copies instead changed 21 build outputs, so the clean comparison uses the same dependency layout on both sides. The relocation test used real version commands and a separate [module lookup fixture](../../../tests/stage-dsh.test.ts). It did not invoke each third-party command. All verification processes exited and the temporary trees were removed.

## Verification

The focused tests failed before each fix. Type checking and eight focused tests passed afterward with the pinned Google Translate archive supplied for the source inventory check.

```sh
node --test tests/stage-dsh.test.ts tests/user-raycast-build.test.ts
TRUSTED_RAYCAST_ARTIFACT_TAR="$PWD/plugins/trusted-raycast/vendor/google-translate.tar" node --test --test-concurrency=1 tests/desktop-package-notices.test.ts tests/stage-dsh.test.ts tests/trusted-raycast-package-contract.test.ts
node node_modules/typescript/bin/tsc --noEmit
node scripts/build.mjs
node scripts/build-dsh.mjs
node scripts/stage-dsh.mjs
node scripts/stage-dsh.mjs --quick
python3 -IB .beads/reports/2026-12-21-raycast-portable-build/verify.py
```

Run the build commands only in a disposable checkout with prepared dependencies. The [verifier](verify.py) checks the pinned sources and saved comparisons without building. Adding `--tree` followed by a prepared build directory also rehashes the three output roots. This is Mac staging evidence for [R02](../2026-12-21-raycast-acceptance-review/review.json). The final release still needs a coordinated revision, owned Desktop and installation evidence.
