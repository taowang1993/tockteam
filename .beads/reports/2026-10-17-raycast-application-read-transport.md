# Raycast Application Read Transport — Source Checkpoint

## Status

The user explicitly resumed Raycast extension support. This checkpoint adds the child-side private application-read adapter and wires it into the existing approved child. **Raycast compatibility and task `tockteam-qwzg.8.9.26.4` remain incomplete.** No actual selected child, Desktop, native application discovery, Open With chooser, installed build, or real-extension matrix was verified.

The supported display inspection refused with `No eligible extended display`. No application launch was requested and no public owned-app ID was returned. Historical attempts, process ownership, clocks and Graph evidence were not reused.

## Changes

- `src/user-raycast-application-lookup.ts`: a targeted private request/result adapter using the existing lookup and application DTO validators. It supports all/suitable/default/frontmost requests, original session/revision binding, immutable request snapshots, eight pending reads, 10-second timeouts, cancellation, late-result suppression, bounded fresh result data, private failures and close/channel-failure cleanup. It grants no native mutation or renderer authority.
- `src/user-raycast-child.ts`: configures the adapter, receives private results and closes pending reads on input EOF. The existing input listener now precedes the approved command import, allowing module initialization to await a reply. That startup ordering is source-wired and type-checked, **not proven in a real child**.
- `tests/user-raycast-application-lookup-child.test.ts`: 15 in-process cases, including the public first-party compatibility API's four reads through the adapter with synthetic replies. No native adapter or extension process is involved.

The existing Manager, its test, lookup contract and real-child runtime test were not modified. Reversing just the declared child wiring in memory reproduces the exact prior child SHA `7b01cb16b79de17677465f22da779948fdf4c9cad889bb1867615964e513f4d5`, preserving its other pre-existing work.

## Test-First Evidence

The initial public adapter check failed because no private request was sent, then passed. Ownership/request/capacity/close checks went from four failures to five passing cases. Timeout/snapshot/malformed-payload/header checks then went from four additional failures to nine passing cases. Six further boundary/integration cases passed. These are **adapter/API checks, not the outstanding actual-child runtime RED/GREEN gate**.

Final exact test command:

```sh
NODE_DISABLE_COMPILE_CACHE=1 node --test --test-isolation=none --test-timeout=10000 --experimental-test-coverage --test-coverage-include=src/user-raycast-application-lookup.ts --test-reporter=tap tests/user-raycast-application-lookup-child.test.ts tests/user-raycast-application-lookup-manager.test.ts tests/user-raycast-application-lookup-contract.test.ts tests/user-raycast-applications.test.ts
```

Actual final exit **0**: **104 passed; 0 failed/cancelled/skipped/todo**. The new adapter has **100% line, branch and function coverage** in this focused suite. This does not measure coverage of the whole child or the full compatibility target.

Focused TypeScript **6.0.3** no-emit verification: actual exit **0**, **6 roots / 216 files / 0 diagnostics**. The command used the actual root `tsconfig.json` compiler options and these roots:

```sh
NODE_DISABLE_COMPILE_CACHE=1 node --input-type=module <<'NODE'
import ts from 'typescript'
const path = ts.findConfigFile(process.cwd(), ts.sys.fileExists, 'tsconfig.json')
if (!path) throw new Error('Missing tsconfig.json')
const config = ts.readConfigFile(path, ts.sys.readFile)
const parsed = ts.parseJsonConfigFileContent(config.config, ts.sys, process.cwd())
const roots = ['src/user-raycast-child.ts','src/user-raycast-application-lookup.ts','tests/user-raycast-application-lookup-child.test.ts','tests/user-raycast-application-lookup-manager.test.ts','tests/user-raycast-application-lookup-contract.test.ts','tests/user-raycast-applications.test.ts']
const program = ts.createProgram(roots, { ...parsed.options, noEmit: true })
const diagnostics = [...(config.error ? [config.error] : []), ...parsed.errors, ...ts.getPreEmitDiagnostics(program)]
if (diagnostics.length) console.error(ts.formatDiagnosticsWithColorAndContext(diagnostics, { getCurrentDirectory: () => process.cwd(), getCanonicalFileName: value => value, getNewLine: () => '\n' }))
console.log(JSON.stringify({ typescript: ts.version, roots, files: program.getSourceFiles().length, diagnostics: diagnostics.length, noEmit: true }))
process.exitCode = diagnostics.length ? 1 : 0
NODE
```

Scoped `git diff --check` and the in-memory child-preservation check exited **0**. The Git index remained empty; no commit, push, shared build, install, staging or global-setting change was made.

## Review

**Confirmed findings in the final bounded source review: 0.** All three references were applied: code simplification, security/hardening and performance optimization. This is not release or runtime approval.

The trust boundary is the private selected-child/Manager pipe. Assets are application metadata and owner-specific pending-read capacity. Abuse cases include foreign-session replies, forged revisions/IDs, replay, extra/accessor/prototype fields, oversized results and read floods. The adapter keeps exact ownership and bounded plain data; the existing Host remains responsible for admission and actual lookups. Selected extensions remain trusted local code, not OS-sandboxed programs. No performance benchmark or whole-process containment claim is made.

## Unverified or Blocked Checks

- Real-child startup, view/no-view execution and owned native process-tree proof require a fresh supported verification run with an eligible secondary display. The unchanged runtime test was **not run**. No prior consumed root, process ID or clock may be adopted.
- `NODE_DISABLE_COMPILE_CACHE=1 pnpm run typecheck` exited **2** with **15 diagnostics in six unrelated TockTutor/Graph test files**. Their output is retained; those files were not changed to obtain a pass. Two temporary new-fixture type errors were corrected before the final focused no-emit check. This source checkpoint does not certify the root type gate.
- Main/native application discovery, `Action.OpenWith` / legacy `OpenWithAction`, remaining compatibility families, broader regression/build gates, installed evidence and user acceptance remain outstanding.
- No UI was changed or screenshot published. No selected extension process, OS application action, clipboard operation, real sign-in or Keychain access was performed in these tests.

## Evidence and Hashes

Private evidence directory:

```text
/tmp/tockteam-raycast-app-read-source.noindex-xiF43D
```

Final results: `focused-final.tap`, `focused-typecheck-final.jsonl`, `verification-final.json`. Root-gate failure: `root-typecheck.log`. Preservation proof: `child-preservation.json`. Actual command exits were captured before output parsing. These are local command logs, not raw SDK/native tool-event provenance.

Final modified/new source hashes:

- `src/user-raycast-child.ts`: `61d6528023d8a19330ee0f16a04a882d00f5f575bda3f13248a62ad42fae9f75`
- `src/user-raycast-application-lookup.ts`: `90c726cfae0004d07b3dcad74828db5a4d83678d5ff54da8de719fa405005fea`
- `tests/user-raycast-application-lookup-child.test.ts`: `bf242a1c7c0d9477fc5165aee0f3dd301397bd82162eca231b453125f2080b44`

Rechecked unchanged source hashes:

- Manager: `da50784187d1a61c98ae5c0ede286b364f0a9c6562458ea813fbe1cef0743577`
- Manager lookup test: `e1cdada5d964cb33575b9eaf6bff44769a41e0ff6d562fdff0f04ac0e1d54ba2`
- Lookup contract: `6a0c3e79e2f3ac0d24d7e039ac88511ddd79785ad2612a4dd11d9cd706d570c6`
- Unrun real-child runtime test: `6c2ac9a8d88737071e2f76e5e2c7ce338ecd5654f10668fe36a939bd34933655`
