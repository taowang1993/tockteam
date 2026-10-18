# Owned Raycast Command Launch Inputs

## Scope

`tockteam-qwzg.8.10` implements the private selected-command argument/context path through the existing Manager and child. This is **not** `launchCommand`, a scheduler, an input UI, a full Main integration or installed acceptance. Existing callers without inputs retain their no-argument user-initiated behavior. A declared required argument now blocks execution when missing, rather than importing the command with an empty argument object.

Changed implementation owners: `src/user-raycast-launch.ts`, `src/user-raycast-manager.ts`, `src/user-raycast-child.ts`, and the environment snapshot/getter in `src/trusted-raycast-compat-api.ts`. No installer, IPC/preload/renderer, profile, native-effect, shared CSS, package or generated product file was changed in this slice. Existing accumulated source edits were preserved.

## Behavior

- Manager reads declarations from its **approved private snapshot**, captures the caller's inputs synchronously, and validates before archive extraction, support-directory creation or child execution. An unapproved live-source manifest edit cannot remove the selected command's declarations.
- The child independently revalidates the private launch data against its copied manifest **before importing** the command. A single bounded JSON environment member carries data, not executable callbacks or renderer authority.
- Every declared argument is supplied, with **`""` for an unfilled optional argument**. Text/password values retain exact whitespace/Unicode; blank required values block launch. Unknown names/types, invalid dropdown values, malformed declarations and invalid Unicode are refused without echoing argument values.
- Command arguments and launch props are frozen. Explicit JSON `launchContext` is deeply copied/frozen; the deprecated `environment.launchContext` exposes the same data through its own stable snapshot. Missing context/fallback/drafts are not invented. Malformed context metadata cannot invoke its accessors or replace the active capability.
- Views remain **`userInitiated`** even when given a background request. No-view/menu commands preserve an explicit **`background`** type, with matching environment/props. This carries launch metadata only; it grants no scheduling or native authority.
- Explicit `fallbackText`, including an empty string, reaches props unchanged. **Search prefill and fallback entry UI are not implemented by this leaf.** Draft values remain outside this private input contract.

## Bounds and Reference

These are private handling bounds, not claims of unlimited official API acceptance: **16 KiB UTF-8 per argument/fallback**, **32 KiB encoded JSON context**, **512 context nodes**, **16 nested levels**, **256 dropdown choices**, and **64 KiB encoded total launch props**. Budget accounting includes keys, punctuation, escapes and Unicode, and fails without truncation. Context must be a plain/null-prototype record with JSON-only descendants. Sparse/custom-property arrays, non-enumerable data, symbols, functions, class instances, accessors, custom serialization and cycles are refused. Prototype-like keys stay ordinary own data.

The public SDK declaration pin remains **2.0.3**, SHA `1784c5f2adec5676e34d75950ebe25c12c4615df0d91a4ed596903a18bf4a2b3`: `LaunchProps`/`LaunchType` around 6521–6563 and deprecated environment context around 2700. Tinycast behavior remains independently referenced at `6fc6aa1b909ca24e3cd25e35c078a7c808ca34a9`, doc SHA `e7ffaf9168d5f3f4f0085ae94d3e58ae7385a03349ec1d42af7c91dffff44aab`; documented empty strings, view/background distinction, context and fallback semantics are preserved within the stated slice.

The **three-argument** limit, ASCII name grammar and text/password/dropdown names were checked against the current public inert schema `https://www.raycast.com/schemas/extension.json`, saved with SHA **`b069d6e4c761d39942464582f0289f14b3b0022fe721553449de9f528f6ad25a`**. That schema is supplementary and unversioned, not a separately proved 2.0.3 manifest-version pin. No third-party skill/runtime/source was installed or executed.

## Test-First Evidence

Actual first-party child RED: **0/1**, actual job exit **1**. The command received exactly `{launchType:"userInitiated",arguments:{}}` and import-time context was missing; the fixture itself imported and ran normally, so this was a product-boundary failure, not setup/syntax failure.

```text
/var/folders/fv/18g6fp8n0xnbycsgy4zsj7f40000gn/T/tockteam-launch-input-red.noindex-IPWKwW
```

RED owner **`db58e35a-80cc-4655-8209-0c56e551fba7`**, root/worker/job **33124 / 33129 / 33196**, original deadline **2026-10-17T07:11:47.468Z**; **204** inputs unchanged. Supported STOP recorded **9**, **`remaining: []`**.

A separate direct public environment test also failed **0/1** with `undefined` instead of the supplied context before implementation.

```text
/var/folders/fv/18g6fp8n0xnbycsgy4zsj7f40000gn/T/tockteam-raycast-launch-input-source.noindex-LuFByK
```

Exact focused new-behavior command:

```sh
NODE_DISABLE_COMPILE_CACHE=1 node --test --test-isolation=none --test-timeout=10000 tests/user-raycast-launch-context.test.ts tests/user-raycast-launch-input.test.ts
```

Final **13/13**, actual exit **0**. The broader explicitly selected source regression command passed **286/286**, no skips, exit **0**; `final-focused.log` records those results, including application reads, collections, proof-fixture checks and retained bundled descriptors/effect callbacks. This is a different selected set from the prior 317-check canonical-filter checkpoint, not an additive count or a full-repository run. The earlier smaller `focused.log` remains its original 220-check checkpoint.

```sh
NODE_DISABLE_COMPILE_CACHE=1 node --test --test-isolation=none --experimental-test-coverage --test-coverage-include=src/user-raycast-launch.ts tests/user-raycast-launch-input.test.ts tests/user-raycast-launch-context.test.ts
```

Coverage **13/13**, **100% lines/functions / 98.98% branches** for the new launch module (`final-coverage.log`). The abuse cases cover getters, setters, inherited/hidden/symbol members, non-JSON data, exact Unicode/encoded/depth/node bounds, duplicate/unknown/prototype-like argument names, required/choice refusal and non-replacement of active SDK state. Remaining short-circuit branches are not represented as 100% branch coverage.

Focused TypeScript **6.0.3**, **7 roots / 221 files / 0 diagnostics**. Syntax and scoped whitespace checks pass. `pnpm run typecheck` still exits **2** on the same **15 unrelated TockTutor/Graph diagnostics in six test files**, not waived or repaired. No coordinated root tests/build/stage/installed smoke ran.

## Fresh Owned Runtime GREEN

```text
/var/folders/fv/18g6fp8n0xnbycsgy4zsj7f40000gn/T/tockteam-launch-input-final.noindex-03Bjvn
```

Fresh owner **`2c827d5f-57ee-4e5f-805e-21f8a190185c`**, root/worker **34639 / 34646**, display **106**. Loaded runner `bc8306519f374e15840dcb9cef9a0cb30b51bb5a73fd9145c338b9890264642a`; native parent/group/birth membership was checked before authorizing jobs. Private Node **24.21.0**, SHA `9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a`. Manifest SHA **`87250b321e299a3124f8d9ec258367950b42942e2a14e0795ad7d07eaf76d05e`**. Original deadline **2026-10-17T07:30:37.997Z**, jobs ended **07:27:39.657Z**.

All five actual jobs exited **0**, **39/39**, no skips:

1. **8 launch checks**: retained manual modes/provider validation; supplied arguments/context/fallback and immutable import/run snapshots across view/no-view/menu; next owner/next launch sees new inputs; malformed inputs do not import the command or create support data, followed by a valid recovery launch. New context cases use CJS fixtures; retained read checks separately cover ESM startup.
2. **4 appearance checks**, including import-time capture, next-session change, absent/invalid providers and seven excluded-service denials in each mode.
3. **14 private read checks**: seven clipboard plus seven application cases, including ESM startup, failures, ownership and late-reply suppression.
4. **7 collection-dropdown checks**, preserving initialization, delayed/controlled/remembered state, callback ownership, mounted Back and cancellation.
5. **6 Open With checks**, preserving bounded complete search/paging, accepted-only callbacks, retry, Back and late-owner refusal.

**207** source/input pins matched after execution. All **52 extension child close events** and **57 journaled subprocess spawns** were accounted for; every journaled spawn is in supported STOP's **71 recorded processes**, **`remaining: []`**. Job exits were collected before STOP. Saved public native status/STOP values are explicitly labeled transcriptions, not raw persisted SDK ToolResults. No actor, clock or source snapshot was borrowed from a prior run.

These are first-party fixture/provider receipts, not actual native effects or external extension/account runs. No user clipboard, Keychain, app, Raycast scheme or credentials were touched. No screenshots were necessary: renderer/visible UI bytes did not change.

## Review and Remaining Scope

All three self-review references—simplification, security/hardening and performance—were applied. **1 confirmed review finding**, fixed; **0 unresolved confirmed findings** in this finite slice:

1. **[P2] Valid dropdown aliases were refused.** `src/user-raycast-launch.ts` initially required unique option values, although the public schema's `uniqueItems` concerns the whole `{title,value}` record. Distinct labels such as Code and Programming may intentionally share `code`; argument delivery has no ambiguity. The initial negative test reinforced the unsupported restriction. A new positive regression failed **0/1** with `Invalid command launch inputs` before deleting the redundant set/uniqueness branch. The final actual-child fixtures include those distinct labels sharing a value in all three modes. `dropdown-alias-red.log` retains the meaningful failure. The first 39-check runtime pass used ordinary distinct values and is superseded by the final stronger pass, not retroactively represented as covering aliases.

The missing input/context behavior was the requested capability, not another counted review finding. Validation is shared once per boundary rather than scattered through dispatch; no dependency or parallel execution/theme/plugin system was introduced. Transient arguments/context confer no authority and are not automatically projected into renderer messages or persisted by the new path.

Superseded first GREEN: `/var/folders/fv/18g6fp8n0xnbycsgy4zsj7f40000gn/T/tockteam-launch-input-green.noindex-YtVfTI`, owner `ebc88baa-c21c-49b4-86e8-2b9914c2bc0a`, root/worker `33622 / 33627`; all five jobs/39 checks exited 0, 207 original pins and 52 extension closes verified, STOP 77 with none remaining. Its deadline `2026-10-17T07:19:47.955Z` was not reused. The final fresh run above covers the corrected helper and stronger aliased-choice fixtures.

Visible argument entry/focus/required-error UI, fallback query prefill, command-to-command dispatch/metadata, draft values, generic menu/scheduling behavior, full environment fields, broader SDK/native families and the final real-command/Desktop/installed/human gates remain open. The complete Goal is still unverified and **not complete**. The running Electron product was not rebuilt; restart it only after the coordinated final build is ready.
