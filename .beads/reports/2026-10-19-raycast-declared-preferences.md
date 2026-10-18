# Declared Extension Preferences Core

Saved source and tests: `e648c0c85a46187f5271316edbd25c3dc9626786`, tree `7525cd726838c16eacb18f060ca7736734baf8d2`, against `6a213935`. Eight paths in local commits `10173106` and `e648c0c8`. Beads `tockteam-qwzg.8.2.17` covers this bounded Host persistence and child-launch slice. The settings editor and full handoff remain open.

**Total confirmed review findings: 3, all fixed.**

1. **P2 — Fixed: a process interruption could leave a permanent settings-write lock.** `src/user-raycast-preference-store.ts` initially used an exclusive on-disk lock with no recovery path. Publication now uses a canonical-path guard within the synchronous, single Desktop Host. Tests verify another store in the same Host cannot reenter and that an unrelated `.lock` symlink remains untouched. No cross-process locking or universal crash/power-loss durability guarantee is claimed.
2. **P2 — Fixed: an unreadable state directory could silently substitute defaults for saved settings.** `src/user-raycast-install.ts`, `preferenceContext.store(false)`, initially used `existsSync`. Only an actual `ENOENT` now means absent. A focused injected `EACCES` check verifies the error propagates, saved bytes remain unchanged, and the saved value is readable after access is restored.
3. **P2 — Fixed: an extension update could leave saved settings without a usable reset path.** `src/user-raycast-preferences.ts`, `src/user-raycast-install.ts`, and `src/user-raycast-manager.ts` now expose invalid saved field names, fallback values, and the current revision without rewriting the file. Execution stops before import until those fields are reset or edited. A changed-dropdown regression failed before this correction; Host and actual first-party child tests verify reset preserves other settings and permits a later launch.

The independent review applied the code-simplification, security-and-hardening, and performance references. An observation about the old lock test was retracted after rereading the frozen bytes and is not a finding. No additional material issue remained in the reviewed scope.

The shared schema describes all seven declared kinds: textfield, password, checkbox, dropdown, appPicker, file, and directory. Labels, empty titles, descriptions, placeholders, required flags, and dropdown choices remain literal data. Command declarations replace extension declarations with the same name, then saved overrides apply last. Exact `macOS` defaults resolve recursively; finite numbers, false, zero, and empty strings remain distinct. Missing defaults resolve to false for checkboxes and empty text otherwise. An unset app picker is omitted. Missing or unknown kind names retain the reference's textfield fallback. Scalar declared defaults are preserved without coercing their types, as in the pinned behavior reference.

Private saved overrides live beside, and separately from, SDK Cache and LocalStorage. Cold metadata reads neither execute extension code nor create the state directory. The Host accepts an exact approved digest and declared command; disabled approved installations remain editable. The caller cannot choose the storage namespace or file path. This slice adds no browser IPC or extension-callable save authority. The existing custom `savePreferenceValues` helper is not a pinned SDK API and remains rejected for selected extensions. Bundled settings behavior is unchanged.

Writes validate the complete bounded patch, preserve unrelated fields, use a private `0600` staging file, fsync its bytes, recheck directory/file identity and approval, then rename. A null patch value removes one override. The revision token binds a random generation to file and ancestor identity; it does not hash password values. Same-byte file replacement invalidates an older edit. Corrupt, oversized, malformed UTF-8, linked, foreign, or replaced state fails without replacing the referenced data. Cleanup removes only unchanged owned staging files, including after approval revocation. Write, fsync, and rename failure tests preserve the old bytes. This is account-level trusted Host storage, not a sandbox against another account-level process racing filesystem operations.

Bounds are 128 merged declarations, 128 options per declaration, 128 edits, 256 retained override names, 4 KiB UTF-8 scalar strings, 128-byte names, 64 KiB schema metadata, 16 KiB patches and child values, and a 64 KiB saved file. Special names such as `__proto__` and `constructor` remain own data fields. Password, dropdown, checkbox, and path edits have kind-specific validation; declared scalar defaults retain the reference's broader scalar behavior.

Selected first-party child launches now receive saved values through the existing private environment input to `getPreferenceValues()`. Missing required fields and invalid saved values reject before any child/import. A nonempty app-picker value explicitly requires future Host application resolution; this core does not fabricate an Application object.

Root and independent final focused checks each passed **43/43**, zero failed/skipped. Both compilers exited 0. Final broader verification selected **257 files: 2,079 passed, 27 skipped, 2,106 total, zero failed/cancelled**, exit 0. Counts overlap. The 31 new tests cover schema/limits, Host persistence/recovery, filesystem failures, and four actual first-party child behaviors. Native effects use owned fakes; no downloaded extension code executes.

Exact focused command:

```sh
NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node --test --test-timeout=90000 tests/user-raycast-preference-store.test.ts tests/user-raycast-preferences-install.test.ts tests/user-raycast-preferences-child.test.ts tests/user-raycast-preferences.test.ts tests/user-raycast-view-data.test.ts tests/trusted-raycast-preferences.test.ts tests/trusted-raycast-kaomoji-preferences.test.ts tests/trusted-raycast-can-i-use-preferences.test.ts
```

Exact compiler command:

```sh
NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node --no-warnings node_modules/typescript/bin/tsc --noEmit --pretty false
```

The initial public child check failed on omitted defaults before source implementation. The corrected final child test was also replayed against only the old Manager source at `6a213935` through a temporary Node load hook: all three intended regressions failed (default payload, saved payload, required-setting gate). This is an old-Manager regression harness using the current test/Host API, not a full historical checkout. The Host save check reached an explicit unavailable-save failure before persistence was implemented; missing imports or setup failures were excluded. Initial fixture corrections are not additional product findings.

Evidence:

- Root focused log/manifest: `/tmp/tockteam-raycast-preferences-final-focus.log`, `-manifest.json`.
- Accepted old-Manager RED: `/tmp/tockteam-raycast-preferences-baseline-final-red.log` and its wrapper/root/manifest receipts. Earlier fixture/setup runs are superseded.
- Schema-change RED: `/tmp/tockteam-raycast-preferences-schema-change-red.log`.
- Independent focused log/manifest: `/tmp/raycast-prefs-independent-7f3c2a-20261019.log`, `-manifest.json`.
- Independent review/hash/terminal receipt: `/tmp/raycast-prefs-independent-7f3c2a-20261019-receipt.json`. Its compiler terminal result is recorded, but no separate compiler OS PID/log was captured; the root's final compiler has a recorded wrapper/group and log.
- Recorded final compiler log and terminal: `/tmp/tockteam-raycast-preferences-typecheck-recorded.log`, `-wrapper.log`.
- Broader log/manifest/terminal: `/tmp/tockteam-raycast-preferences-broader-final.log`, `-manifest.json`, `-wrapper.log`.
- Exact source audit: `/tmp/tockteam-raycast-preferences-source-audit.json`.
- Graphs: `/tmp/tockteam-raycast-preferences-graphs-complete.json`.
- Cleanup: `/tmp/tockteam-raycast-preferences-cleanup.json`.

All eight current/saved paths match. Of the previous 275 source pins, 273 stayed unchanged and only the owned Manager/Install pins changed; six new pins bring the ledger to 281. All 37 requirement groups and the behavior/SDK reference hashes match. Tinycast was consulted as a behavior reference; no implementation or artwork was copied. No dependency or package operation occurred.

Private write:false graph checks stopped esbuild. API output remains 149,546 bytes, 23 inputs/five externals, compiled SHA-256 `2659ac3945d5e62bcae623ac630cf249f987af23237aa621a40b5baa19afc4ce`. Child output remains 704,791 bytes/165 inputs. Browser output remains 234,775 minified bytes/1,720 inputs/zero externals. The isolated Host Install graph grows 88,614→102,935 bytes (+14,321), 21 inputs, only node:crypto/fs/path externals. Manager output changes 188,489→188,336 bytes (-153). These are separate entry graphs, not additive product bundle measurements.

Cleanup checked 39 available logs, 1,177 recorded groups, 24 wrappers, and one recorded worker: all available IDs returned ESRCH. Process scans found zero scoped wrappers/private command children, and the three new fixture prefixes have no remaining directories. Root removed only the 14 exact application-lookup fixture roots named by this broader run after confirming their first-party manifests, source/installed digest agreement, regular trees, and root identity. Older similarly named folders were left untouched. A superseded baseline run missed one unexpected child's numeric PID before its assertion failed; its manager teardown ran, but complete OS-ID proof is not claimed for that run. The accepted replacement captures all three children. Prior-turn historical cleanup qualifications remain unchanged.

**Unresolved or unverified concerns.** The settings editor, redacted password editing/display, production settings IPC, native file/directory/application selection, Application projection, `openExtensionPreferences` routing/Promise behavior, actual Desktop/native/keyboard/AT behavior, guarded screenshot, package/installed app, human acceptance, and full 37-group handoff remain open. No supported extended-display guard is exposed here; this is not a fresh display inventory/refusal. No browser/Electron/server, real clipboard/account/Keychain/OS-input effect, root product build/stage/install/update, or push occurred. Restart Electron after a later verified build/install. Goal and requirement-audit flags remain false.
