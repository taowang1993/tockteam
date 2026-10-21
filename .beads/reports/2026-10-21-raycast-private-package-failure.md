# Private Mac Package Attempt

The uninstalled arm64 package check did not finish. No accepted app package exists, and the static ASAR/signature auditor was not run. The full compatibility goal remains unfinished.

Source checkpoint: `cdb7bdc6541543696864f0eb56e5b12ef32024f2`. Tinycast remains the documented behavior reference at revision `6fc6aa1b909ca24e3cd25e35c078a7c808ca34a9`, API baseline 2.0.3. No Tinycast runtime, artwork or implementation was imported.

## Confirmed Findings

Total: **1**, in the disposable verification harness. No product defect is established by this attempt.

1. **P2 — The package worker did not enforce its intended pnpm controls.** The worker supplied `npm_config_ignore_scripts`, `npm_config_offline` and related variables. The installed pnpm 11.21.0 general configuration parser uses `pnpm_config_`/`PNPM_CONFIG_`; selected npm compatibility variables are handled separately. The deployment log records 85 downloaded production packages in the private data root. Impact: the attempt could not establish offline operation or disabled lifecycle scripts. Affected path: `/tmp/raycast-private-package-supervisor-20261021-c.mjs`. Status: the current owned worker group was stopped and its observed tree was verified absent; no retry or package acceptance. A corrected configuration still needs a bounded private check before reuse.

## Preserved Inputs and Process Custody

The independent post-failure census passed all 692 source SHA-256 pins. All surviving selected inputs match their before records; the two missing selected inputs are recorded separately below. The complete original `dist` and `.stage` content, mode and link-target digests match the pre-attempt snapshot. The 206 prior output pins consist of 205 `dist` files plus `host.d.ts`. The staged Node remains SHA-256 `9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a`.

The staged runtime census covers 232,813 files, 40,739 directories and 18,831 links. Its symlink targets remain within the staged runtime. The disposable copy used copy-on-write where available and checked that its staged Node and manifest were not hard links to their original files.

The saved process receipt records the worker's `SIGTERM` terminal state, four observed package-tool processes and no remaining observed process or owned group. Those identifiers are retired. Subsequent checks read the receipt without fresh process probes. No product app was intentionally launched; no app package was installed, published or accepted. Because the intended lifecycle setting was ineffective, this attempt does not claim universal absence of dependency script execution.

The private root is retained at:

```text
/Users/taowang/projects/tockteam/.cache/raycast-private-package-20261021-c.noindex
```

## Unresolved Dependency Change

The checkout's `node_modules/.modules.yaml`, pnpm package and Electron/build-tool links are now absent. Both selected files existed and were pinned before launch. In this installed fixture, `.modules.yaml` contained JSON and was successfully parsed before the worker started; its extension alone does not establish a YAML parse failure. The other active TockTutor session confirmed it performed no repository or dependency operations after releasing the window. No unidentified dependency file has been restored, overwritten or removed.

The exact integrity-verified app-builder-lib 26.15.3 source shows `Packager.addPackagerEventHandlers()` awaits the workspace root. Its collector calls `pnpm --workspace-root exec pwd`, before `installAppDependencies()` applies the `npmRebuild: false` gate. The exact integrity-verified pnpm 11.21.0 source gives `verifyDepsBeforeRun` an `install` default; `exec` runs the dependency-status check, which can start `pnpm install`. This proves a mechanism that matches the observation. Exact attribution of the current dependency mutation remains an inference: no syscall trace or controlled reproduction was run. It is not counted as a second confirmed product bug.

Human approval was requested before repairing the dependency folder from the saved locked versions, with exact downloads where needed. That approval remains pending at this report checkpoint. Your supplied AGENTS.md instructions require permission before changing files whose ownership cannot be established.

## Verification and Limits

The source/build preservation command passed:

```sh
/Users/taowang/projects/tockteam/.stage/node-runtime/bin/node /tmp/raycast-private-package-failed-post-20261021-c.mjs
```

The package supervisor attempt failed and is not counted as a passing package check:

```sh
/Users/taowang/projects/tockteam/.stage/node-runtime/bin/node /tmp/raycast-private-package-supervisor-20261021-c.mjs
```

Earlier setup attempt A stopped before any package worker was spawned because the Electron tree checker compared a lexical package-manager symlink path with a resolved target. The corrected attempt canonicalized that root. A shell-based attempt B to generate the corrected script failed under macOS `sed`; the empty generated file performed no verification, even though the shell's trailing empty Node invocation returned zero. Neither setup error is a product finding or a package pass.

The prepared static auditor remains unexecuted. It was designed for exact copied payload, notices and bundle-file retention; a later stronger audit should also attest the full bundled build identities and explicitly validate the supplemental `@nodable/entities` notice. Those are suggestions for the unused verifier, not findings against an accepted package.

Real command execution, guarded Desktop/native behavior, installed smoke, real-provider sign-in/revocation/Keychain behavior and human acceptance remain open. No full root-suite, installed release or completed-goal claim is made.
