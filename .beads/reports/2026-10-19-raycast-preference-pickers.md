# Preference Files, Folders and Applications

Saved implementation: `c62ffa29` and `effe9e8129b496e018e6071f994057eab5758cea`, tree `95dfd96222763aa449c12d32ed97facc9ec1f461`, against `0814bee9`. The two commits change 25 distinct source/test/proof paths. Beads `tockteam-qwzg.8.2.19` remains in progress for actual native, guarded Desktop, installed and human verification. The full preferences contract and 37-group handoff remain incomplete.

**Total confirmed implementation review findings: 1, fixed.**

1. **P2 — Fixed: an open preference dialog could delay stopping extension code during shutdown.** `src/main.ts` initially waited for the picker before stopping menu refresh and the command runtime. A held native dialog could leave a menu command running throughout a quit attempt. Main now begins picker drain and runtime retirement together, waits for both, and reports cleanup failures afterward. The test extracts the actual production shutdown callback: its assertion failed before the fix because extension teardown had not started, then passed afterward. A second test verifies a picker failure cannot release shutdown before a held runtime cleanup finishes. Evidence: `/tmp/tockteam-preference-picker-shutdown-red.log` and the final focused run below.

Root and independent review apply the three mandatory references: code simplification, security and hardening, and performance optimization. The implementation extends the existing selection owner, application reader, Manager, IPC, preload and persistent editor; no dependency or second runtime was added.

The editor now offers Choose File, Choose Folder and Choose Application beside their existing fields. A choice changes the draft; Save Preferences stores it. Cancellation, a native refusal or a retargeted reply preserves draft values and focus. Application paths remain read-only and come from the chooser; Reset to Default still sends a null override. File and folder paths remain directly editable. Pending choices disable editor and management controls, while disposed forms discard late replies and clear password drafts. Actual paint, wrapping, keyboard and accessibility behavior remain unverified.

The Host accepts an exact installation ID, digest, command, saved revision and declared field name. It derives the picker kind from approved metadata and sends finite single-selection options to the original live Desktop window. The renderer cannot choose native filters, a storage namespace or an executable. The selected installation, settings revision, owner and result identity are checked again after the wait. Disabled approved installations remain editable, and choosing does not save, enable or execute them. The existing mutation owner blocks competing saves, selection, installation changes and launches until the picker settles.

Electron Open dialogs expose no cancellation signal. Logical cancellation therefore revokes the result immediately but keeps the reservation until the actual dialog promise settles. The new settings adapter reuses the existing file-selection policy and explicitly drains the native provider in `finally`; it does not treat a raced abort as dismissal. Owner cleanup and quit keep this custody. Native Escape/Cancel, closing the real owner window, quit interaction and filter presentation still require actual macOS verification. There is no fake timeout that releases a live dialog.

Saved/default application paths are now resolved privately before importing a command. The child receives a bounded SDK Application object containing the actual validated name/path and available bundle/localized identifiers. Unset application preferences remain omitted; scalar values retain their types. Duplicate paths share one lookup, and the final serialized preferences still obey the existing 16 KiB bound. Invalid paths, refusing/malformed providers, wrong returned paths, changed settings, replacement/disabled installs and cancellation prevent import. The real first-party child tests verify saved and default choices reach `getPreferenceValues()` as Application objects.

Application preflight has an owned pending state and a five-second total cancellation deadline. A second start cannot overlap it. Close aborts and drains the lookup; a failed workspace cleanup retains busy state so a later close can retry. The frontmost-application provider is captured before the first await, and close rereads state after a preflight-to-session handoff. Commands without an application lookup still spawn synchronously. Production lookup uses the fixed first-party helper with an abort-aware bounded pipe; injected test providers deliberately demonstrate that cancellation still waits for provider settlement.

The helper's new private `info` request reads the selected bundle itself, rather than asking which application opens a file. It loads bounded plist data without running application code, keeps the exact admitted path spelling, and checks the application entry/resolved directory, Contents entry/resolved directory and regular plist entry before/after reading. Existing open-file bounds and final-component no-follow checks remain. These are read-only filesystem consistency checks, not an atomic filesystem snapshot or an OS sandbox. A deliberate swap-and-restore race is a residual concern for native verification; it is not counted as a confirmed privilege escalation. Public application enumeration/default/frontmost behavior is unchanged.

The native helper compiled privately for both arm64 and x86_64: 106,304 bytes, exit 0, `helperExecuted: false`. The temporary output was removed. Native runtime tests now include the private info query, exact Unicode path spelling, missing applications, extra request keys and linked plist rejection, but remain skipped behind their existing separately authorized native-run gate. No native test-selection marker was set to bypass that gate.

Public behavioral RED checks reached the missing private reader, the Manager's former unsupported-app rejection, the missing Host/contract/chooser button, the missing production proof binding, and the shutdown defect above. Intermediate test-only signal-identity assumptions, fixture-icon setup, VM TypeScript transpilation and no-emit typing errors were corrected; those failures are not additional product findings.

Final root focused verification: **95 passed, zero failed/skipped/cancelled**, exit 0. Root no-emit compiler: exit 0. Exact focused command:

```sh
NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node --test --test-concurrency=4 --test-timeout=90000 tests/user-raycast-preference-application-reader.test.ts tests/user-raycast-preference-applications-child.test.ts tests/user-raycast-preference-applications.test.ts tests/user-raycast-preference-picker.test.ts tests/user-raycast-preference-picker-contract.test.ts tests/user-raycast-preference-picker-main.test.ts tests/user-raycast-preference-settings.test.ts tests/user-raycast-preferences-renderer.test.ts tests/user-raycast-preferences-child.test.ts tests/user-raycast-native-applications-main.test.ts tests/user-raycast-native-applications.test.ts tests/user-raycast-file-picker.test.ts tests/user-raycast-installation-proof.test.ts
NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node node_modules/typescript/bin/tsc --noEmit --pretty false
```

Independent review re-ran the same 13-file focused selection: **95/95 passed**, and the independently wrapped full compiler exited 0. The source hashes in both focused manifests still match. Counts overlap and are not additive.

Final broader verification at `effe9e81` selected **265 files: 2,152 passed, 27 explicit skips, 2,179 total, zero failed/cancelled**, exit 0. All selected test hashes match current saved files. Exact command:

```sh
NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node --test --test-concurrency=4 --test-timeout=90000 tests/user-raycast-*.test.ts tests/trusted-raycast-projection.test.ts tests/trusted-raycast-view-contract.test.ts tests/trusted-raycast-kaomoji-view-contract.test.ts tests/trusted-raycast-ipc-contract.test.ts tests/trusted-raycast-package-contract.test.ts
```

The existing installation proof extracts the actual production preferencesPick and shutdown callbacks. Its controlled dialog/application replies cover pending, cancel, refusal, preserved drafts, saved Application data and cleanup without native effects. The future owned-CDP scene includes all three chooser buttons and a real first-party command showing the resolved Application. Its selected-Main bundle compiles privately with `write:false` and stops esbuild. **The capture branch has not run and supplies no screenshot evidence.**

Write:false graphs compare `0814bee9` with the saved implementation. Public API is unchanged at 149,546 bytes, SHA-256 `2659ac3945d5e62bcae623ac630cf249f987af23237aa621a40b5baa19afc4ce`; Install is unchanged. Manager grows 188,336→192,286 bytes. Selection/IPC/preload entry deltas are +4,948/+3,031/+2,377 bytes. The minified renderer grows 249,583→251,846 bytes (+2,263), with zero externals. The child graph with external packages remains unchanged at 419,402 bytes; its configuration differs from the earlier 704,791-byte dependency-bundled child graph. These overlapping entry measurements are not additive product bundle sizes or responsiveness evidence.

Source audit verifies all 25 saved/current paths. Of 286 prior pins, 271 are unchanged; the 15 changed pins are owned by this work, and ten additional paths are recorded. All 37 requirement IDs remain unique; Tinycast behavior-reference and SDK 2.0.3 hashes match. No Tinycast implementation or artwork was copied.

Cleanup checked 58 available receipts/logs, 1,172 recorded process groups and 58 wrappers: all available IDs returned ESRCH. No scoped live wrapper/child process remains. Fourteen exact application-lookup fixture roots named in the broader log passed first-party manifest, regular-tree, source/current digest plus trust agreement, current-run creation time and root identity checks before removal. That command stopped at its final leftover-prefix assertion, after those removals; per-root hash/stat values were not persisted, so this is not a saved per-root digest certificate. A subsequent check confirms all 14 exact roots are absent. One additional folder belonged to an interrupted picker test: its agent explicitly confirmed ownership and released that exact path; it was separately recorded and removed. Current picker/child fixture prefixes have no leftovers. Older similarly named application folders were preserved.

The existing retained-data application fixture emits manager-close results without individual group IDs; no independent reconstruction of every started PID is claimed. One agent's direct compiler OS PID was unrecorded; accepted final root and independent compiler replacements have recorded wrapper/group receipts. Native compilation removed its isolated output. No verification process is intentionally left running.

Evidence:

- Root focused log/manifest/process receipt: `/tmp/tockteam-preference-picker-focused-final.log`, `-manifest.json`, `-root.json`.
- Root compiler: `/tmp/tockteam-preference-picker-typecheck-final.log`, `-root.json`.
- Independent focused/compiler: `/tmp/preference-picker-independent-final.log`, `-manifest.json`, `-root.json`; `/tmp/preference-picker-independent-typecheck.log`, `-root.json`.
- Native compilation: `/tmp/tockteam-preference-native-build-check.log`, `-root.json`.
- Source audit: `/tmp/tockteam-preference-picker-source-audit.json`.
- Graphs: `/tmp/tockteam-preference-picker-graphs.json`.
- Broader saved-source run: `/tmp/tockteam-preference-picker-broader-saved.log`, `-manifest.json`, `-root.json`.
- Cleanup: `/tmp/tockteam-preference-picker-cleanup.json`.

**Unresolved or unverified concerns.** Actual native selection/dismissal/path races, guarded rendered screenshots/keyboard/accessibility, package/installed app and human acceptance remain required. SDK openExtensionPreferences Promise/routing and the remaining preferences/37-group requirements remain open. No supported extended-display control is exposed in this chat; that is not a fresh display inventory or refusal. No GUI/browser/server, actual native helper/dialog/account/clipboard/Keychain/OS-input effect, root product build/stage/install/update, worktree or push occurred. The installed app was not updated; restart Electron after a later verified build/install. Goal and requirement-audit completion flags remain false.
