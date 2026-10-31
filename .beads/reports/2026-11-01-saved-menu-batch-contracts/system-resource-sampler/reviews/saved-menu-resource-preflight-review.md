# Read-Only Resource Preflight Review

## Result

**Confirmed findings: 0. Conditional GO for the single read-only preflight only.** Run it only from the externally frozen four-file directory after Root verifies the full frozen manifest/source hashes and uses the stated minimal environment. This is not approval for a driver, large fixture, native code, benchmark, or launch.

## Reviewed source and verification

- Preflight: `work/saved-menu-system-resource-preflight.mjs`, SHA-256 `ff87c0c20fd374401feafea828fbaacedcc079d0c46f801f9289c234da34c00d`.
- Sampler: `work/saved-menu-snapshot-system-sampler.mjs`, SHA-256 `57bdccd26cb6b3ec37e1dbaaffd32b1b29c728f3d26686a3e21005587478e4ed`.
- Resource policy: SHA-256 `c759518647650f56ae9c4b13ce83b891f4b638848a6d9391e481eda0ed244f28`.
- Promise observer: SHA-256 `c46de9f7f3c8c72fc5bf7999fa32d2b000ec97aa133ffaa37304a8903f8c255d`.
- Root’s syntax-only receipt `13ee05` is exit 0. The CLI has not been run; I did not call resource APIs, inspect the target directory, or execute tests.

## Boundary review

The CLI checks Node executable path, Node/V8/module ABI, architecture, platform, empty `execArgv`, and the absence of `NODE_OPTIONS`, `NODE_PATH`, `ELECTRON_RUN_AS_NODE`, `NODE_V8_COVERAGE`, and `NODE_COMPILE_CACHE`; it requires `NODE_DISABLE_COMPILE_CACHE=1`. Those checks address startup preloads and coverage/cache write settings, but they cannot undo startup effects. The actual invocation must therefore use the planned `/usr/bin/env -i` minimal environment, preserve the caller’s `HOME` without overriding it, and set only the fixed `PATH`, locale, and compile-cache-disable value.

The exact four-name manifest is checked before imports; each listed regular non-symlink source file is size/hash checked before dynamic imports, after imports, and after sampling. Root must independently pin the manifest and those source bytes before execution because the manifest is not self-authenticated by the CLI. The remaining imported modules are the reviewed sampler, resource policy, and Promise observer.

The operation is bounded to one synchronous reader call. It samples the fixed existing repository `.cache`, retains each query failure in the sample, lets the existing resource guard create one refusal record, emits bounded JSON, and exits 2 on refusal without retrying. It creates no directories, files, child processes, native modules, or fixtures. A successful run emits bounded JSON on stdout; an assertion failure aborts before the report and may produce Node’s stderr diagnostic. The directory checks use `lstat`/`realpath` and compare dev/inode/UID/mode before and after. That is useful endpoint evidence, not a continuous race proof or same-UID sandbox. The report’s `directoryIdentityUnchanged` means the two observed pins matched.

The resource and deadline contracts remain narrowly scoped. The resource policy applies the recorded memory/RSS/disk floors to one sample; a refusal is a diagnostic result, not authorization to proceed. No actual driver or later workspace path is bound here.

## Remaining gates

The preflight still needs Root’s external full-SHA and frozen-manifest verification and the exact minimal-environment launch. It establishes only one real read-only sample if that invocation succeeds. It does not establish sampling cadence, repeated-sample behavior, realpath/device provenance for a future output location, driver lifetime, deadline enforcement, actor custody, cleanup, large-fixture feasibility, performance, addon behavior, or launch readiness. No speedup or full-goal completion claim follows.

## Review references

Applied all three review references: code simplification, security and hardening, and performance optimization. The preflight reuses the existing scalar guard and reader with a fixed, fail-closed boundary; its host calls are read-only and limited to one pass. No performance conclusion is supported.
