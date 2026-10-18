# Raycast Native Application Reads

## Status

The bounded macOS helper, Host read policy, per-session provider binding and build integration are implemented. Focused source checks and an actual native-helper run pass. This is not full-app, installed-release, Open With, real native-opening or plan-wide completion.

Task: `tockteam-qwzg.8.9.27`.

## Behavior

- Installed applications are enumerated from the existing Application Search folder settings. Suitable/default applications and the frontmost application use public `NSWorkspace` metadata APIs.
- The first-party helper reads metadata; it never opens an app, loads selected app code, sends Apple Events or accesses the clipboard, accounts or Keychain.
- Before showing the launcher, Main captures application metadata alongside the existing independent selection/paste origin. Each view/no-view command receives its own captured snapshot. Menu commands use a fresh frontmost query that excludes the launcher process.
- A failed or superseded capture cannot lend an earlier opening's target to a new command. Clear/close aborts pending work; close drains it. Owner/revision checks, private transport and native-mutation authority remain separate.
- Main uses a fixed `dist/user-raycast/applications-helper` location, current-window/session checks and the existing proof-mode denial. No helper path or generic process capability is exposed to the renderer.
- Bounds remain 16 roots, 20,000 visited entries, 1,024 returned apps, 64 KiB request/result JSON, 1 MiB per regular no-follow plist and a five-second production execution timeout. Descriptor identity/size/timestamps/EOF are checked for each plist. Temporary plist data is released between applications.
- `scripts/build.mjs` invokes the helper builder. Existing package files/ASAR-unpack rules already include `dist/user-raycast/**`. Shared `dist` and installed packages were not rebuilt.

## Confirmed Findings and Fixes

Total confirmed product/implementation findings: **3**, all fixed and verified within this slice. All three review references—simplification, security/hardening and performance—were applied.

1. **[P2] Promisified process metadata was not preserved by callback-compatible instrumentation.** `src/user-raycast-applications.ts` and the native runtime fixture relied on `Promise.child`; the unchanged owned checker wraps `execFile` without that extra property. Input was not delivered, and cleanup raised a secondary `TypeError`. The executor and fixture now retain the actual child returned by the same `execFile` API. A PID-free boundary test failed before the change and passes afterward; the real production-pipe delivery/cancellation check also passes. The checker/guard was not changed or bypassed.
2. **[P2] Foundation path standardization rejected valid private temporary paths.** `src/user-raycast-applications.m` used a filesystem-aware standardizer as a lexical validator; it rewrote valid `/private` aliases. The helper now applies the SDK's absolute, bounded, no-empty/dot-segment lexical rules without rewriting aliases. Earlier real native requests failed; final controlled enumeration, suitable/default reads and explicit invalid-path refusals pass.
3. **[P2] The wire limit was incorrectly reused as a plist-file limit.** `src/user-raycast-applications.m` refused an otherwise valid app with 70,000 bytes of unrelated plist metadata. The native regression reached the intended size refusal, exit code 3, before the fix. The plist limit is now separately bounded at 1 MiB; wire JSON stays 64 KiB. The positive large-plist case and explicit over-limit/symlink refusal codes pass.

Separately, the enumeration fixture initially compared Unicode filename spelling rather than filesystem identity. Foundation returned decomposed text while Node retained composed text. A first attempted directory-entry comparison was insufficient. The final test checks metadata, equivalent Unicode spelling and the exact directory device/inode. Product output is not normalized or rewritten to make a test pass. This was a fixture correction, not an additional product finding.

## Verification

Final focused source command, actual exit **0**, **121/121** passing with no skips:

```sh
NODE_DISABLE_COMPILE_CACHE=1 node --test --test-isolation=none --test-timeout=10000 tests/user-raycast-application-lookup-child.test.ts tests/user-raycast-application-lookup-manager.test.ts tests/user-raycast-application-lookup-contract.test.ts tests/user-raycast-applications.test.ts tests/user-raycast-native-applications.test.ts tests/user-raycast-native-applications-main.test.ts
```

Focused TypeScript **6.0.3**, no emit: **7 roots / 377 files / 0 diagnostics**. Roots were Main, the Host reader, Manager, the three native-application tests and the Manager lookup test. Scoped whitespace check passed.

`NODE_DISABLE_COMPILE_CACHE=1 pnpm run typecheck` again exited **2**, with the same **15 diagnostics in six unrelated TockTutor/Graph test files**. Those files were not repaired or rewritten. No passing repository-wide gate is claimed.

### Actual Native and Child Checks

Fresh private root:

```text
/private/var/folders/fv/18g6fp8n0xnbycsgy4zsj7f40000gn/T/tockteam-raycast-native-read-final.noindex-FeIgH8
```

- Supported native ID: `40a0fc8d-074a-44e0-a8d2-f0fe7a274c04`.
- Original plan SHA-256: `7d228eac01dca33c7c9064093be0e08d44e77555e7372f265fa9ba16817114c6`; original deadline `2026-10-17T00:07:42.447Z`, never extended.
- Root PID `87330`, independently observed worker PID/group `87336`, parent `87330`; current native birth/ancestry/group and loaded runner `bc8306519f374e15840dcb9cef9a0cb30b51bb5a73fd9145c338b9890264642a` matched before work authorization.
- Display **96**, extended iPad, window visible without focus. This was an execution-check host, not a product UI screenshot or canonical geometry proof.
- Native test PID `87515` exited **0** at `2026-10-17T00:03:18.268Z`; its TAP then showed **8/8** (seven leaf checks plus their parent).
- Real-child regression PID `87596` exited **0** at `2026-10-17T00:03:31.922Z`; its TAP then showed **7/7**. Application providers and the one copy receipt in that separate child suite remained fake.
- Exits were collected before TAP inspection. Child/compiler spawn-close journals were inspected after termination.
- The supported STOP returned `stopped:true`, **33 recorded processes**, `remaining:[]`. Fixture close callbacks and the worker's `cleanupPending:true` result were not treated as sufficient native cleanup evidence.

Executed commands inside that separately owned tree:

```sh
node --test --test-isolation=none --test-timeout=120000 --test-reporter=tap /Users/taowang/projects/tockteam/tests/user-raycast-native-applications-runtime.test.ts
node --test --test-isolation=none --test-concurrency=1 --test-timeout=30000 --test-reporter=tap /Users/taowang/projects/tockteam/tests/user-raycast-application-lookup-runtime.test.ts
```

The compiled 106,144-byte helper has SHA-256 `cbe1ff335b43c2cf866ac162e96faad3be0f83aae56b996982a410ace6ad8299`. A separate data-only Mach-O header check verified arm64 and x86_64 slices; only **arm64 execution** was tested.

Final native source SHA-256: `3aeb6d7a07967c9986913a5813278b94c0c639a9550e1688918c849fb6bd0f64`. Host reader: `eb1caecf756ec4adc721edd3cc458af2dc615d1c8c06ce794b1fceb03179c024`. Manager: `0a872eaca913d398b4a5f6d9aa126639abd04a73299e5b24e454b659841e8792`.

### Earlier Attempts Remain Separate

- `native-read-red.noindex-01rqI8` / `ab212708-9f66-44c1-aa93-ca0d989c7605`: actual exit 1, wrapper/child-reference failure; apparent negative successes were not accepted. Supported STOP reported 14 recorded processes, none remaining.
- `native-meta-red.noindex-df5Ppj` / `9749b472-fcea-4e7a-b0ec-3612b1ae59c6`: actual exit 1; private-path failures prevented the large-plist test reaching its intended gate. Supported STOP reported 20 recorded processes, none remaining.
- `native-path-check.noindex-CmYpCX` / `389699bd-be5f-40f2-aab7-dda2ae68ac0a`: actual exit 1; suitable/default reads and specific negative codes passed; the large-plist case meaningfully failed with code 3 and the Unicode expectation failed. Supported STOP reported 21 recorded processes, none remaining.
- `native-read-green.noindex-FC9Avw` / `60450eab-0e07-45ea-9f77-3fe46febcb7f`: actual exit 1 solely for the remaining Unicode fixture expectation; large-plist and other leaf checks passed. The dependent child job did not run. Supported STOP reported 21 recorded processes, none remaining.

These are terminal attempts with their original roots and clocks. Later success does not retroactively turn their failures into accepted evidence.

## Remaining Gates

Open With, actual full Main/launcher integration, default-folder inventory coverage, real chosen-app rendering/native opening, x86_64 execution, full build/platform packaging, installed verification, broader real-extension compatibility and user acceptance remain outside this completed slice. There was no third-party execution, user clipboard/account/Keychain access, Raycast URL takeover, shared output rebuild, staging, commit, push or Graph workflow revival. Goal mode remains inactive.
