# TockLauncher Code Review

January 2, 2027 · `tockteam-fbo9` · Mac arm64 · Node 24.20.0

The six gallery commits were pushed and the remote branch was verified at `f289af63`. This review covers the code from that point through `95b31696`. The fixes are local. No release was published.

## Confirmed Findings

**9 findings, all fixed and tested locally.** The first five concern behavior or data integrity. The remaining four cover speed, test reliability and maintenance.

1. **[P1] Concurrent extension commands could lose saved data.** In [user-raycast-storage.ts, line 66](../../../src/user-raycast-storage.ts#L66), two processes could read the same old snapshot and each report a successful save. Only the last change survived. A [shared writer](../../../src/user-raycast-storage-writer.ts#L38) now covers the entire read, change and write. It releases before notifying subscribers. A writer waits up to 500 ms, preserves a live or unknown owner and recovers an interrupted claim only after confirming the process is gone. The two-process reproduction, crash recovery, contention and retry tests passed. A separate six-process run retained all 240 cache and storage values.
2. **[P2] Parallel builds could erase another extension’s inputs.** The [build script, line 26](../../../scripts/trusted-raycast-build.mjs#L26) reused a folder named for the process and deleted it at startup. Building two different extensions together lost a source file. Each invocation now owns a unique directory. The overlapping build and repeat-build comparisons passed. All three bundled extensions also built in a disposable directory.
3. **[P2] A changed language or disabled provider could leave outdated results.** [Network search, line 731](../../../src/launcher-network-extensions.ts#L731) could accept a reply based on earlier settings. DeepL and web suggestions now check the original request settings before publishing results, actions or errors. Simulated replies reproduced both failures. All 57 network checks passed.
4. **[P2] A cancelled index refresh could stay marked as scanning.** [Core search, line 289](../../../src/launcher-core-search.ts#L289) now reports a scan only while its current controller is active. The cancelled-parent and overlapping-scan checks verified that an earlier error remains visible after cancellation and that a newer scan retains ownership.
5. **[P2] Failed notifications could break retries.** The [Toast handle, line 57](../../../src/user-raycast-toast.ts#L57) kept the visibility it requested after a provider rejected the request. It now restores the last valid state across overlapping failures, retaining newer successful presentations and dismissals. All 129 notification tests passed, including failure in either order. These tests exercise the extension API with controlled delivery receipts.
6. **[P3] Opening search did work for invisible results.** [Opening sections, line 124](../../../src/launcher-core-search.ts#L124) now skip unused sorts, keep pinned and recent items out of later groups and prepare each displayed row once. The 126 focused search and action tests passed. The median for a synthetic opening search dropped from 7.71 ms to 1.67 ms. This measures the search routine only.
7. **[P3] The offline Mac URL check rejected a normal temporary folder.** The [fixture, line 70](../../../tests/raycast-system-url-delivery-native.test.mjs#L70) compared the macOS `/var` alias with its resolved path. It now resolves the parent before creating the folder and checks ownership, permissions and identity before use and cleanup. The native test passed using simulated URL delivery.
8. **[P3] Gallery verification could fail after all 438 captures.** [The refresh script, line 56](../../../scripts/launcher-gallery/refresh.mjs#L56) assumed the browser checker was available until the final step. The missing-tool test now verifies the error occurs before creating a workspace. The normal run also passed.
9. **[P3] Dead state and brittle tests made maintenance harder.** Removed unused variables and helpers, including the [write-only tool identifier](../../../src/launcher.ts#L340) and [unused diagnostic decoding](../../../src/trusted-raycast-manager.ts#L312). The byte limit remains in force. The [workflow test](../../../tests/launcher-workflow-settings.test.ts#L45) now checks the actual key submitted to the save function. Two redundant test branches and three [native helper compiler warnings](../../../src/user-raycast-applications.m#L18) were also cleared. TypeScript, the focused tests and strict native compiler checks passed.

## Scope and Verification

I used the review guides on code simplification, security and hardening, and performance optimization, then checked the fixes against all three. The review combined source inspection, call tracing, a TypeScript syntax and branching scan across 1,593 implementation, tooling and test files, native compilation and automated tests. It covered search, actions, windows, IPC, settings, workflow editing, extensions, menus, network providers, storage, packaging and the visual review tools. The scan is broader than the manual inspection. It cannot establish that every possible path works.

- **7,530 passed, 0 failed, 52 skipped** across 983 test files. All 964 launcher, Raycast and Ueli test files were included, along with 19 files covering related integrations. Skips include platform-specific tests, runs requiring a separately managed Mac session, and optional artifacts or services. The totals count the final check of each file once. They exclude earlier reproductions, focused repeats and the gallery’s repeated sample runs.
- The repository’s [TypeScript check](../../../tsconfig.json) and `git diff --check` passed. All four native source files passed Clang with warnings treated as errors for arm64 and x86_64. Additional optional compiler flags still report implicit returns for optional values and unused declarations outside the launcher. Those flags are outside the normal project check.
- The [offline browser record](proof.json) covers 219 light and dark examples plus 15 previously captured native menu examples. All 840 referenced images decoded. The page, all 234 sample records and five review screenshots matched the pushed gallery byte for byte. See [search](added-dark.png), [Linear](linear-dark.png), [Mac menus](mac-dark.png), [permission previews](permissions-light.png) and [comparison](comparison-dark.png).
- The ordinary checkout contains an older generated Google Translate package. I left it intact and tested the current source with a new build in an isolated directory. The package check verified the archive, version information and notices. The Mac alias and file-mode tests passed under the normal Mac temporary folder. The Unix socket test used a short path to stay below the platform limit.

## Limits

The browser run used sample data and labeled previews of permission messages. No live account, system permission, real paste or external action was exercised. These results do not include a new signed Desktop session, installed checks on all three operating systems or GitHub CI for the local commits. The performance figures come from 35 measured empty searches after five warm-ups, with 20,000 synthetic rows and a 50-result limit. They exclude application launch, rendering and network time.

## Reproduction

Use zsh from the repository root with the staged runtime, repository dependencies and the existing Mac toolchain. Run the focused groups separately, with the normal Mac temporary directory available. The verification harness created a fresh temporary folder per group and checked that the group exited before deleting its own files.

```sh
export PATH="$PWD/.stage/node-runtime/bin:$HOME/Library/pnpm/bin:$PATH"
node_modules/.bin/tsc --noEmit
git diff --check f289af63..95b31696
node --test --test-concurrency=4 tests/launcher-{core-search,actions,provider-lifecycle,favorite*,fallback*,ipc*,command-alias*,extension-icons*,ranking*}.test.ts
node --test --test-concurrency=4 tests/launcher-network*.test.ts
node --test --test-concurrency=4 tests/user-raycast-toast*.test.ts
node --test --test-concurrency=4 tests/user-raycast-storage.test.ts
node --test --test-concurrency=4 tests/user-raycast-{storage,local-storage,form-persistence,command-metadata*,alert-choices-install,cache,durable-cache}.test.ts
node --test --test-concurrency=4 tests/launcher-{discovery-process,file-search*,local-extensions,workflow*,network-ui,settings-*,persistence}.test.ts tests/trusted-raycast-{manager,trust-view}.test.ts tests/user-raycast-catalog.test.ts
node --test --test-concurrency=4 tests/trusted-raycast-build.test.ts
node --test --test-concurrency=4 tests/user-raycast-{detail-images-renderer,svg-stroke-cap-native}.test.ts
node --test --test-concurrency=4 tests/user-raycast-{applications-build,application-helper,finder-access,finder-selection-native}.test.ts
node --test --test-concurrency=2 tests/*{launcher,raycast}*.test.mjs
TMPDIR=/private/tmp node --test --test-concurrency=4 tests/{desktop-caller-bridge,desktop-package-notices,desktop-preload-command,guarded-system,install-lock,keyboard-session-launch-contract,keyboard-session-stage-wait,nix-collect-deps,pi-web-rules,plugin,process-cleanup,release-workflow,right-panel-layout,search-index-consumer,settings-title-case,shadcn-migration,tailwind,tocktutor-gallery-palette-proof,tocktutor-installed-proof}.test.ts
```

The wider run used the repository’s Mac batches. The 941-file batch passed 7,041 checks and skipped 51. The 10 serial files passed 177. The package contract ran separately against fresh output and passed three. The 12 JavaScript files passed 181. The 19 integration files passed 128 and skipped one.

```sh
node --input-type=module <<'JS'
import { rootTestBatches } from './scripts/ci-root-tests.mjs'
import { execFileSync } from 'node:child_process'
const batches = rootTestBatches(process.platform, process.arch)
for (const { concurrency, files } of batches) {
  const selected = files.filter(name => /launcher|raycast|ueli|tinycast|linear/i.test(name)
    && name !== 'trusted-raycast-package-contract.test.ts')
  if (concurrency === 3) selected.push('user-raycast-detail-proof.test.ts', 'user-raycast-detail-markdown-proof.test.ts')
  execFileSync(process.execPath, ['--test', '--test-concurrency=' + concurrency,
    ...selected.map(name => 'tests/' + name)], { stdio: 'inherit' })
}
JS
```

For the package contract, build into a new temporary directory with `buildTrustedRaycast` from `scripts/trusted-raycast-build.mjs` for `google-translate`, `can-i-use` and `kaomoji-search`. Link the checkout’s `package.json`, `THIRD_PARTY_NOTICES.md`, `scripts` and `plugins` into that directory. Run `node --test "$repo/tests/trusted-raycast-package-contract.test.ts"` there, with `repo` set to the absolute checkout path.

The saved browser run used `TMPDIR=/private/tmp node scripts/launcher-gallery/refresh.mjs --report 2027-01-02-launcher-code-review`. The following browser check uses the same render and verification paths as the saved run, without creating a second report or replacing the approved gallery. Set `PLAYWRIGHT_PACKAGE` and `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` if the browser tools are installed separately.

```sh
TMPDIR=/private/tmp node scripts/launcher-gallery/refresh.mjs
```

## Verdict

**correct** for the locally verified changes. Release approval remains separate.
