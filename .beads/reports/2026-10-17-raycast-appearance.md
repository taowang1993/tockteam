# Raycast Launch Appearance and Explicit Service Exclusions

## Status

Two finite slices are implemented:

- `tockteam-qwzg.8.2.10`: immutable `environment.appearance` and deprecated `environment.theme` from the existing launcher appearance owner.
- `tockteam-qwzg.8.4.3`: import-safe, explicitly unavailable AI, BrowserExtension and WindowManagement namespaces.

Goal `83d73689-0364-417f-818a-3d869ecd1bd6` remains active and incomplete. These checks do not establish full product Main composition, installed compatibility, remaining environment fields or any real native service.

## Behavior and Ownership

Main injects `launcherThemeProjector.get().mode`, the same existing projection supplied to TockLauncher. It does not consult or change system appearance, read a persisted skin independently, add a theme loader, or infer appearance from another app.

Manager calls the optional per-session provider once, validates its light/dark result, and passes only the captured primitive into the private child before command import. A running command retains that snapshot; a later launch captures the updated value. Missing data remains explicitly unavailable. The SDK validates own data before replacing providers, rejects inherited/accessor/invalid appearance metadata without invoking its getter, and preserves the previous valid configuration on failure.

All three command modes were exercised. No renderer authority, IPC operation, credential access, filesystem capability or native-mutation grant was added. No first-party layout or style changed in this slice.

The excluded service namespaces expose frozen own enumerable operations, so unused compiled imports do not fail with `undefined`. Every operation immediately throws a named **unavailable in TockTeam** reason. They do not implement proxies to Raycast or fabricate successful results. The official SDK's 149 AI model enum literals and WindowManagement desktop-type literals are inert data only, allowing module-time constant references without invoking a service.

The enum data came from the already retained official `@raycast/api@2.0.3` declaration, SHA-256 `1784c5f2adec5676e34d75950ebe25c12c4615df0d91a4ed596903a18bf4a2b3`. TypeScript parsed string-literal enum members; no SDK executable code, Tinycast implementation, network service or dependency was imported.

## Test-First and Review

Appearance public/provider/Main-binding checks first failed **0/3** for missing getters and injection. Excluded-service checks first failed **0/4** for absent namespaces. Both corrected source checks pass.

Total confirmed new review findings: **0**. The missing requested behaviors were feature gaps, not additional released-product bugs. Simplification, security/hardening and performance references were applied. Provider capture stays synchronous, so this does not introduce an awaited startup race; the helper accepts only the two primitive modes, and unavailable operations perform no work.

A runtime fixture initially had one extra closing parenthesis in its view/menu branch. That attempt passed no-view but failed three cases before command execution; it is not product RED or acceptance. The fixture now checks its CommonJS syntax before admission, and all three generated modes were independently parsed without executing them. Production code did not change to repair the fixture.

A separate `node --check` invocation on the TypeScript unavailable-service module parsed annotations as JavaScript and failed. Correct TypeScript no-emit and direct Node TypeScript import checks passed; the incorrect syntax-check command is not reported as success.

## Final Source Checks

**245/245**, actual exit **0**, no skips, comprising the prior 238 focused application/collection/Form/Detail/navigation/date/Open With tests plus the four excluded-service and three appearance tests.

```sh
NODE_DISABLE_COMPILE_CACHE=1 node --test --test-isolation=none --test-timeout=10000 tests/user-raycast-application-lookup-child.test.ts tests/user-raycast-application-lookup-manager.test.ts tests/user-raycast-application-lookup-contract.test.ts tests/user-raycast-applications.test.ts tests/user-raycast-native-applications.test.ts tests/user-raycast-native-applications-main.test.ts tests/user-raycast-open-with-api.test.ts tests/user-raycast-open-with-proof.test.ts tests/user-raycast-application-open-proof.test.ts tests/user-raycast-collection-renderer.test.ts tests/user-raycast-navigation-renderer.test.ts tests/user-raycast-detail-renderer.test.ts tests/trusted-raycast-effect-callback.test.ts tests/user-raycast-search-dropdown-api.test.ts tests/user-raycast-search-dropdown-renderer.test.ts tests/user-raycast-search-dropdown-build.test.ts tests/user-raycast-form-renderer.test.ts tests/user-raycast-pick-date-renderer.test.ts tests/user-raycast-unsupported-services.test.ts tests/user-raycast-appearance.test.ts
```

Focused TypeScript **6.0.3**, **6 roots / 387 files / 0 diagnostics**, no emit. Roots include Main, SDK, child, Manager and both appearance test files. Scoped whitespace checks pass. The smaller public API/build regression suite also passed **9/9**.

Root `NODE_DISABLE_COMPILE_CACHE=1 pnpm run typecheck` still exits **2**, with the same **15 unrelated TockTutor/Graph diagnostics in six test files**. Nothing was repaired or waived outside scope.

```text
/var/folders/fv/18g6fp8n0xnbycsgy4zsj7f40000gn/T/tockteam-raycast-appearance-source.noindex-6TnO4J
```

No new React rendering code was added; no effective React Doctor feature-wide score is claimed. Its earlier zero-project result remains ineffective, not a substitute for these checks.

## Actual First-Party Child Checks

Command:

```sh
NODE_DISABLE_COMPILE_CACHE=1 node --test --test-isolation=none --test-timeout=30000 tests/user-raycast-appearance-runtime.test.ts
```

This command requires a separately authorized owned run; `TOCKTEAM_OWNED_CHECK_ROOT` is only a selector, never launch authority.

Accepted runtime: **4/4**, no skips. Actual job PID **13427** exited **0** before its log was inspected. View, no-view and menu modes verify import-time snapshots, ambient-env mutation resistance, unchanged running state and a changed next-launch snapshot. Missing appearance stays explicit, malformed provider data never spawns a command, and a later valid start recovers. Each command also imports all three excluded namespaces and calls all seven unavailable operations, confirming named denial through the actual built SDK/child path.

```text
/var/folders/fv/18g6fp8n0xnbycsgy4zsj7f40000gn/T/tockteam-raycast-appearance-v2.noindex-wJbzyh
```

- Owned ID `97017208-6d1a-4ee6-95b6-e605e8cba2c1`, root **13381**, worker **13387** in its verified child group, display **102**.
- Loaded runner `bc8306519f374e15840dcb9cef9a0cb30b51bb5a73fd9145c338b9890264642a`; private Node SHA-256 `9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a`.
- Original manifest/deadline and all **189** input pins were checked before authorization and the pins matched afterward. No actor or clock was renewed.
- Supported STOP returned **16** recorded processes, `remaining: []`. This is public-tool cleanup evidence, not fixture-close callbacks alone.

The failed fixture attempt remains terminal in `tockteam-raycast-appearance.noindex-ZINO39`, owner `c89ff5d0-ede1-4e2a-a6df-0a476deae3ab`, job **13145** exit **1**. Supported STOP recorded **10** processes, none remaining. Its 1/4 result is not substituted for the corrected 4/4.

Main's provider body was exercised through an AST-extracted finite adapter against the actual existing projector interface, not a full running product. The actual child used first-party provider values, not real system-theme changes. No application appearance setting was changed, and no screenshots are claimed for these data-only checks.

## Remaining Gates

Text size, complete capability availability/context/version handling, broader SDK behavior, native effects, final product/installed proof and human acceptance remain open. A real Raycast app version is not invented from the SDK or TockTeam version. Raycast URL takeover remains excluded.

The canonical Web guidance is now loaded. The app's shared CSS file has pre-existing externally owned edits; permission for one additive source-registration line was requested before touching it. No CSS edit or answer is inferred. The filter's follow-up Lucide/static-utility/theme coverage work remains separate from this data-only appearance slice.

No shared build/staging/generated outputs, Git index, commit/push, global tools/settings, real third-party command, account, credentials, Keychain, clipboard, active app or OS input was changed. The running Electron product has not been refreshed.
