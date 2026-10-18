# Raycast Clipboard Reads

## Scope

`tockteam-qwzg.8.9.30` adds selected-command **`Clipboard.read()`** and **`Clipboard.readText()`** for the latest clipboard value, through the existing private child/Manager/Desktop ownership seams. Plain text, inert HTML and a local file path are supported. Empty text, missing plain-text format, unavailable source and malformed reply remain distinct outcomes.

This is a finite source and fake-provider runtime checkpoint, not native clipboard, generic menu, full product Main, installed or human acceptance. Goal `83d73689-0364-417f-818a-3d869ecd1bd6` remains incomplete.

## Contract and Boundaries

- The inert SDK 2.0.3 declaration is the public reference: `Clipboard.ReadContent` has required `text` and optional `html`/`file`; `readText` may return `undefined`. Declaration SHA remains `1784c5f2adec5676e34d75950ebe25c12c4615df0d91a4ed596903a18bf4a2b3`.
- Default options, `{}`, `offset: 0` and runtime `offset: undefined` read the latest value. Invalid types, unknown/hidden/symbol/inherited/accessor fields are rejected without invoking getters. Offsets **1–5** explicitly fail **“Clipboard history is unavailable in TockTeam”**. History remains separate unfinished work; this is not substituted or fabricated history.
- There are no declared legacy read aliases in that SDK. No speculative alias was invented. Existing copy/paste behavior and all six bundled common shortcut values are unchanged.
- `src/user-raycast-read.ts` extracts the existing private application-read transport policy for both consumers: exact extension/session/request/revision ownership, startup `-1 → 0`, separate monotonic IDs, bounded pending reads, ten-second timeout, cancellation, close and crossed/duplicate/late replies. Application wire names and prior error strings remain unchanged.
- Manager shares **eight total pending read slots** across application and clipboard channels, with independent sequence counters. Reads never consume a native mutation/action slot or grant field/renderer authority.
- `src/user-raycast-clipboard.ts` validates and snapshots only own data. The cumulative **encoded JSON reply** is capped at **64 KiB**, below the input-frame ceiling. HTML remains a string; it is never parsed, executed or sent to renderer by the bridge. Local file URLs are strictly decoded; remote hosts, unsupported schemes, query/fragment, invalid encoding, NUL and invalid Unicode fail instead of becoming another target.
- Main binds only fixed Electron clipboard calls, with live-window/menu/session, abort and deny-effects-proof checks. Each native dependency call is checked before/after. The actual live Desktop binding is **not** verified by the extracted AST test. Electron retrieval itself is synchronous; the JSON cap is not a claim of a native allocation or OS-call latency bound, nor an atomic OS pasteboard transaction.
- No dependency, plugin system, renderer capability, shell, account access, credential or Keychain mechanism was added. User extensions remain trusted local programs, not sandboxed programs.

## Test-First Evidence

Source evidence:

```text
/var/folders/fv/18g6fp8n0xnbycsgy4zsj7f40000gn/T/tockteam-clipboard-source.noindex-Kxd5Zm
```

- Public API RED **0/1**, missing `Clipboard.read`; GREEN after implementation.
- Private channel RED **0/1**, missing clipboard transport; GREEN after sharing the existing read policy.
- Real Manager fake-process RED **0/1**, **Invalid extension message** for the clipboard request; GREEN after private dispatch.
- Finite Main-binding RED **0/1**, missing Desktop clipboard provider; GREEN **2/2**, including the retained application binding. These are extracted real source with fake native APIs, not full app execution.
- Actual child RED **0/1**, job **26043**, exit **1**: the ESM command rendered **Clipboard read is unavailable** before child wiring. It was not a setup failure. Owner `6e76b802-0251-4b1a-849a-7a2971ecc9a5`, root **25945**, stopped **8** recorded processes, none remaining; all **197** pins matched.

### Confirmed Development Findings

Total confirmed findings: **3**, all fixed and verified. Parent applied simplification, security/hardening and performance review references.

1. **[P2] Reply validation could publish data after its command owner changed.** `src/trusted-raycast-compat-api.ts` checked ownership after awaiting the provider but not after snapshot validation. A public regression retired the owner during validation and failed **8/9**; the final owner check makes it **9/9**. Late success and failure cannot borrow the next command's provider.
2. **[P2] Invalid UTF-16 in a native file URL could silently become a replacement-character path.** `src/user-raycast-clipboard.ts` now rejects the original ill-formed input before `URL` parsing. Fake native-data regression failed before the check, then passes without opening or reading a file.
3. **[P2] Malformed null native text could be mistaken for an absent text format.** The same finite reader now requires a string from its native text dependency. Null is reserved for the explicit no-plain-format result, not a successful native text read. Fake native-data checks went **6/8 → 8/8** with both data corrections.

These are development regressions of the new implementation, not claims that a live Electron clipboard produced malformed data.

## Final Checks

Final composite: **313/313**, actual exit **0**, no skips. This is the prior **266** checks plus **47** clipboard/shared-read/Main regressions.

Focused source and coverage command:

```sh
NODE_DISABLE_COMPILE_CACHE=1 node --test --experimental-test-coverage --test-coverage-include=src/user-raycast-read.ts --test-coverage-include=src/user-raycast-clipboard.ts --test-isolation=none --test-timeout=10000 tests/user-raycast-clipboard-api.test.ts tests/user-raycast-clipboard-child.test.ts tests/user-raycast-clipboard-native.test.ts tests/user-raycast-application-lookup-child.test.ts tests/user-raycast-application-lookup-manager.test.ts tests/user-raycast-native-applications-main.test.ts
```

**125/125**, exit **0**. New clipboard/read modules: **100% lines/functions**, **98.83% branches**; not advertised as 100% branch coverage. Existing application validation, eight-slot limit, startup, timeout, replay, close, crossed cancellation and private-result behavior pass unchanged.

Focused TypeScript **6.0.3**, **12 roots / 394 files / 0 diagnostics**. An earlier test-only exact-optional mismatch was corrected before runtime admission; it is not product RED. Scoped whitespace checks pass.

`NODE_DISABLE_COMPILE_CACHE=1 pnpm run typecheck` still exits **2** on the same **15 unrelated TockTutor/Graph diagnostics in six test files**. No unrelated fix or waiver. No shared root build/test/stage, installed smoke, index, commit or push.

## Actual First-Party Runtime

```text
/var/folders/fv/18g6fp8n0xnbycsgy4zsj7f40000gn/T/tockteam-clipboard-green.noindex-V2mQ6k
```

Command, executed only through the fresh owned supervisor:

```sh
node --test --test-isolation=none --test-timeout=12000 tests/user-raycast-application-lookup-runtime.test.ts
```

**14/14**, actual job **26630** exit **0**, no skips: **7 clipboard + 7 application** checks. The existing fixture, private runtime builder, real install admission, child and Manager were extended rather than adding a parallel execution harness. Only independently written first-party commands executed.

Clipboard cases prove ESM startup awaits before rendering; view-action and no-view reads; original separate fake mutation receipt; unavailable/refusing/malformed failures; and close abort with no late private data. The bridge's renderer-facing messages contain none of the private fixture text, HTML or file path. Three fake copy receipts across the combined suite are not native clipboard effects.

- Owned ID **`b0237e1a-9b26-4500-b9c0-66637216edba`**, root **26497**, worker **26502**, display **106**.
- Loaded runner matched **`bc8306519f374e15840dcb9cef9a0cb30b51bb5a73fd9145c338b9890264642a`**; worker birth/parent/group and immutable plan SHA **`a3c23e3ad6502166a6fc6c0284d2c119d2f98ed0e461afdcf01d6daa862225b3`** were checked before authorization. Original deadline **2026-10-17T05:49:35.076Z** was not renewed.
- Actual producer exit was collected before logs. All **197** input pins matched afterward. All **14** extension spawn/close pairs were checked.
- Explicit supported STOP recorded **24** processes, including every command child and compiler **26634**, with **`remaining: []`**. Manager/fixture close alone was not credited as full-tree cleanup.
- The first saved-log verifier incorrectly required an esbuild `close` callback after its parent had exited. That overbroad assertion failed. Corrected verification checks all command-child close events and native STOP covering the compiler/full tree; no actor, job or deadline was reused or rerun. The saved receipt labels public STOP data as a transcription, not a raw SDK ToolResult.
- A prelaunch request for retired display **102** was refused before any root or job started. Supported inspection with the generic Electron path found new display **106** and stopped its one-process inspector, none remaining. The initial inspect missing the required executable was also rejected before work. Fresh run roots/clocks were used; no main-screen fallback or foreground input.

## Unverified and Remaining

**The user's clipboard was neither read nor changed.** No native clipboard acceptance, OS input, other app attachment, history access, account, credentials or Keychain operation occurred. The private fixture UI was not a browser-visible product change and no new screenshot was needed or published.

Clipboard history offsets, compound/concealed copy, clear, paste/selection, generic menu behavior and real native/full-product/installed acceptance remain unfinished under the broader native/SDK requirements. The shared CSS edit still awaits explicit user permission. Old screenshots and source checkpoints remain historical after these source changes; no baseline was replaced.
