# Private Mac Package Verification — 23 October 2026

The private, uninstalled macOS arm64 directory package built, received an ad-hoc signature, and passed static contents and signature verification. This closes only the finite private-package task after independent evidence review. The full Tinycast-based macOS compatibility goal remains incomplete.

The package was built at `3988eceebfe16c015da5d5dd52e786480b0391b6`. The subsequent verifier-only change is saved at `f187bf98c16883300248c020ef407a453fed7cc4`; it changes no app payload and requires no rebuild of this artifact. No push occurred.

```text
/Users/taowang/projects/tockteam/.cache/raycast-private-package-20261023-a.noindex/output/mac-arm64/TockTeam Desktop.app
```

The machine-readable evidence contains the exact source pins, before/after inventories, logs, executed verifier scripts, process receipts, and static results:

```text
/Users/taowang/projects/tockteam/.beads/reports/2026-10-23-raycast-private-mac-package.json
```

## Confirmed Finding

Total confirmed new findings: **1**, fixed. No product-rendering finding follows from these static checks.

1. **P2 — The package verifier rejected TockTeam’s own logo.** `scripts/launcher-packaged-smoke.mjs` expected exactly the 65 pinned reference images, although `scripts/build.mjs` explicitly copies `assets/tockteam-logo.svg` into the same directory. A valid package therefore failed before launch. The fix explicitly adds and hashes the owned logo against its source, keeps the 65 reference hashes intact, and rejects unknown, missing, renamed, or changed assets. Commit `f187bf98` fixes this; one valid inert ASAR fixture and five rejection cases pass. The new `staticOnly` option skips bundled Node execution and returns `node.executed: false` without Node version or architecture evidence. Ordinary executable smoke behavior remains the default.

The earlier automatic dependency-install defect and its source fix are recorded separately in `2026-10-23-raycast-package-discovery-guard.md`. The successful package build now proves that this guarded window preserves the original dependencies; the historical October 21 mutation remains untraced at syscall level.

## Verified Contents

- ASAR: 36,056,660 bytes, 3,893 files, SHA-256 `ce01d3f2c78f831ae2c5f28da2fe274a48a650022dd63a73828df210ce27f686`.
- All 147 allowlisted first-party `dist` files match current output: 144 ordinary files and three separately checked native files. The native files retain their original hashes and universal arm64/x86_64 headers.
- All 65 reference asset hashes match, plus the owned logo. Source, built, and packaged logo SHA-256 is `c593fe5f67b9dfa41bc95370f025e2a7947d19954f2686a2526092f8e6400dfb`.
- Root license/notices match. The runtime notice inventory has 47 entries: 46 exact upstream files and one explicitly labeled supplemental notice.
- Three bundled extension archives, metadata, child programs, and resolution files match and remain ASAR-unpacked. Their descriptor and projection-source identities match. None was executed.
- All 26 selected staged copies and five extra-resource copies match; the DSH marker/version matches the saved source pin. Bundled Node retains SHA-256 `9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a` and an arm64 header.
- All 83 packaged production package name/version pairs match the locked installation, with 164 required dependency/peer relationships checked against their version ranges. The deployed input contains 85 packages. Exactly `supports-color@7.2.0` and its `has-flag@4.0.0` dependency are omitted: the packaged `debug` manifest marks the color enhancement optional, its source catches the missing import, and no remaining dependency edge requires either omitted package. This is an explicit optional omission, not an 85-package equality claim.
- `codesign --verify --deep --strict` returned zero; signature metadata identifies ad-hoc signing. The package is not notarized. Only `tockteam` and `tocktutor` URL schemes are registered; minimum macOS is 12.
- All 18,845 app symlinks resolve within the app. Extra-resource inspection is bounded and does not follow symlink cycles.

This does not compare every packaged DSH/runtime file against its original. The proof explicitly limits that comparison to the named pairs, manifests, headers, identities, and signatures.

## Verification and Custody

The approved repair restored the exact build tools first; its separate recovery report preserves that evidence. The private package used a private copied stage, local Electron 42.3.0, pnpm 11.21.0, disabled dependency lifecycle scripts/rebuilds/automatic exec installs, preserved `HOME`, disabled certificate discovery, explicit ad-hoc signing, and publishing disabled. The private deploy refreshed public registry metadata and reused all 85 package archives with zero archive downloads.

The build’s 2,435 selected original inputs, complete `dist`, complete `.stage`, complete original Electron tree, and 18 original dependency trees were identical before and after packaging. After the new 19-test selection and static audit, another complete digest check preserved those output/tool/dependency trees; 2,433 old selected inputs remained unchanged, with exactly the two approved verifier implementation/declaration changes and one new inert test.

Actual RED `brand-red-a` failed on `66 !== 65` before bundled runtime execution. `brand-green-a` passed asset checks but exposed an inert fixture unpack-pattern mistake; this is not a source GREEN. Corrected `brand-green-b` passed 1/1. Final `brand-final-a` passed **19/19**, zero failed/skipped, and `brand-noemit-a` returned zero.

Exact final focused command:

```sh
.stage/node-runtime/bin/node /tmp/raycast-recovery-run-20261023-a.mjs brand-final-a /Users/taowang/projects/tockteam/.stage/node-runtime/bin/node --test --test-name-pattern 'packaged Mac verifier|Mac package discovery|packaging restores|package metadata|native product surfaces|package contract|programmatic electron-builder|packaged builder|packaged smoke is actual|packaged dependency|launched smoke environments|packaged smoke creates every disposable|extra-resource inspection|package smoke is hermetic' tests/launcher-packaged-brand.test.ts tests/launcher-package-dependencies.test.ts tests/launcher-packaged.test.ts tests/launcher-installed.test.ts
.stage/node-runtime/bin/node /tmp/raycast-recovery-run-20261023-a.mjs brand-noemit-a /Users/taowang/projects/tockteam/.stage/node-runtime/bin/node node_modules/typescript/bin/tsc --noEmit
```

The selected `launcher-installed.test.ts` cases inspect environment/resource behavior only; they do not run an installed-app smoke. The phase names above are historical receipt identities and must not be reused with the create-once runner.

The package worker, static inspection tools, focused tests, and final preservation check have terminal receipts showing their owned groups/observed descendants stopped. Their process IDs are retired; no later liveness probes were made. No Electron app, bundled Node, native module/helper, extension command, real account, Keychain operation, installed-app mutation, or global input action ran.

Private attempt A stopped because its fresh offline cache lacked public metadata. Static attempt B reproduced the asset verifier bug. Static C rejected an overstrict ad hoc 85-package equality assumption; D verified required closure and the explicit optional omissions, then passed. These failed attempts and their stopped-process evidence are preserved; they are not counted as additional product bugs.

## Review and Remaining Acceptance

Parent review applied all three required references: code simplification, security/hardening, and performance. The relevant boundary is package bytes becoming verification evidence: unknown or changed assets must fail, and static inspection must not execute packaged code. No material introduced source findings remain after the focused checks.

Independent source/static asset review passed at `f187bf98` with zero remaining findings. The peer reproduced the original failure against the actual signed ASAR, accepted all 66 assets with the fix, and rejected six in-memory cases (extra, missing owned, renamed owned, missing reference, wrong owned bytes, wrong reference bytes). Archive bytes, 886 peer output pins, source inputs, and Node stayed unchanged; owned process receipts are terminal. The parent read the probe/loaders and validated its receipt hashes and before/after comparisons. Receipt SHA-256: `60260f82f0ff6f727bf1aa72567a4dcc8c43c39ad1fd2fde7dbe7b3696108afb`; its contents and scoped checks are embedded in the durable JSON proof.

The full goal still requires guarded real-Mac/installed/native behavior, real-provider registration and sign-in, the remaining approved real command matrix, outstanding behavior choices, and human visual acceptance. The supported extended-display guard is unavailable in this thread; this package proof does not bypass it. Windows and Linux remain outside the user’s current macOS focus. The installed app remains unchanged, so restarting the old installed copy would not show this private package.
