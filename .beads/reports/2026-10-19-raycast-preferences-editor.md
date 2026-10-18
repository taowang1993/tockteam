# Installed Extension Preferences Editor

Source checkpoint: `220f836444c4cd6e6c7edf1a0dd23f39c1b930bc`, tree `4b66c32b44047605c0c8f75e898bfb9e39fb32c4`, against `53df950a`. Fifteen source/test/proof paths are saved in `5027a298`, `fff63298`, and `220f8364`. Beads `tockteam-qwzg.8.2.18` remains in progress: the rendered, installed and human gates have not passed. Native preference selection is tracked separately by `.8.2.19`; the full preferences parent and handoff remain open.

**Total confirmed implementation review findings: 4, all fixed.**

1. **P2 — Fixed: application editing could save a setting that prevents the command from opening.** `src/launcher-user-raycast-preferences.ts` initially accepted a plain application path while the existing Manager explicitly rejects nonempty application preferences. The field is now read-only and ignores synthetic input events; reset remains available. Copy explains that application selection is unavailable and a nonempty default still prevents opening. A real renderer regression verifies no application edit enters a patch and reset sends null. This is a temporary explicit limitation, not completed Application support.
2. **P2 — Fixed: large valid settings could lose their recovery form.** `src/user-raycast-preference-contract.ts` initially capped the redacted response at 96 KiB. Valid metadata plus invalid/missing names can exceed that bound, preventing users from resetting old values. The cap is now 192 KiB, with the existing 16 KiB values limit independently enforced. A valid 128-field case has a 65,409-byte schema, 32,769-byte escaped-name arrays, and a 131,209-byte response, exceeding even 128 KiB. The corrected final tests fail against only the old codec and pass with the fix. Independently checked maximum component arithmetic fits below 192 KiB without relying on cross-list disjointness.
3. **P2 — Fixed: Escape could clear a hidden command search instead of closing settings.** `src/user-raycast-renderer.ts` now gives the open editor priority. The regression verifies the editor closes while the original search text remains intact. Toast action blocking also respects the editor in every existing update path.
4. **P2 — Fixed: an empty dropdown choice lost its declared title.** `src/launcher-user-raycast-preferences.ts` now retains the extension's literal empty-value option and adds Not Set only when no such choice exists. The renderer regression preserves Automatic for the declared empty option.

Root and independent review applied all three mandatory references: code simplification, security and hardening, and performance optimization. No open material finding remains within the reviewed source scope. The independent reviewer found the application-editing issue; root found the other three. The broader run's test assumptions below are not additional confirmed product bugs.

The installed-extension pane now exposes Edit Preferences for an exact approved selection, including disabled installations. The persistent form displays literal declared metadata, edits text/password/checkbox/dropdown/file/directory values, and resets individual overrides. File and directory controls currently accept full paths; native pickers remain required. Saved password values and password defaults never enter the renderer. Only edited fields are submitted, so untouched saved passwords remain unchanged. Reset uses a null patch and leaves unrelated fields intact.

Loading does not prevent switching installations. Closed, switched or disposed editors ignore late replies. A failed save keeps the same field nodes, draft values and focus; successful save or retirement clears password drafts. A pending save disables editor and management controls. Saving uses the existing selection mutation owner, validates before teardown, waits for owned runtimes/native menus to stop, and rechecks the current selection, owner, digest and saved revision before publishing. Failed teardown, lost ownership or a competing revision leaves the prior/newer saved data intact. Settings reads do not execute extension code or enable an installation.

Main and preload both enforce closed, bounded request/response shapes and exact installation/digest/command identity. Data-property copies reject accessors, symbols, holes and named array fields. Host failures are sanitized. Browser code receives no preference-store path, password value, password default, executable, or caller-selected storage namespace. Bundled preferences and the selected extension's custom unsupported setter are unchanged. No dependency was added.

The original public DOM RED reached the missing Edit Preferences button. Final root and independent focused checks each pass **75/75**, zero failed/skipped, and both no-emit compilers exit 0. Earlier 42/42, independent 63/63 and proof 2/2 overlap these checks and are not additive.

Exact focused command:

```sh
NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node --test --test-timeout=90000 tests/user-raycast-preference-settings.test.ts tests/user-raycast-preferences-renderer.test.ts tests/user-raycast-installation-proof.test.ts tests/user-raycast-collection-renderer.test.ts tests/user-raycast-startup-feedback.test.ts
```

Exact compiler command:

```sh
NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node --no-warnings node_modules/typescript/bin/tsc --noEmit --pretty false
```

The first broader run selected 259 files and ended with 2,103 passed, 27 skipped and two failures (2,132 total). One collection test counted every h3, including the correctly hidden editor heading; it now scopes to the existing collection-section marker. One startup-wire test read its recording after Ready but before Toast arrived; it now waits for the real Toast and no longer swallows opening errors. The focused 46-test reproduction/recovery selection passed after those test corrections. Runtime feedback behavior is unchanged. The first run is not accepted as a passing suite.

Final broader verification at `220f8364` selected **259 files: 2,107 passed, 27 skipped, 2,134 total, zero failed/cancelled**, exit 0. It uses Node 24 with `--test --test-concurrency=4 --test-timeout=90000`, every `tests/user-raycast-*.test.ts`, and the existing five trusted projection/view/IPC/package contract files. The captured manifest matches all current test bytes. These counts overlap the focused and independent checks.

The existing reusable installation proof now includes the exact production preferencesGet/preferencesUpdate callbacks, seven-kind first-party metadata, and future owned-CDP checks for disabled saves, a held/refused close, preserved drafts, saved reopen, redacted passwords, actual first-party command values, eight themes, keyboard focus and 320-pixel layout. The selected-Main proof compiles privately with write:false and stops esbuild. Its AST check failed before the real callbacks were included. **The prepared capture branch has not executed and is not visual acceptance evidence.**

Final write:false graph checks retain identical API, Manager, Install and child output. API: 149,546 bytes, 23 inputs, five externals, SHA-256 `2659ac3945d5e62bcae623ac630cf249f987af23237aa621a40b5baa19afc4ce`. Child: 704,791 bytes, 165 inputs. Browser: 234,775→249,583 minified bytes (+14,808), 1,723 inputs, zero externals. Separate selection/IPC/preload entry graphs grow by 11,870/9,730/9,509 bytes respectively with no new externals. These entry graphs overlap and are not additive product bundle measurements. No responsiveness claim follows from compilation or JSDOM.

All fifteen saved/current source, test and proof paths match. Of the previous 281 ledger pins, 271 are unchanged and only ten owned paths changed; five additional entries bring the ledger to 286. All 37 requirement groups remain unique, and both the Tinycast behavior-reference and SDK 2.0.3 hashes match. Tinycast was used for behavior, without copying implementation or artwork.

Cleanup checked 67 available logs, 2,307 recorded groups, 41 wrappers and two workers: all available IDs returned ESRCH. Process scans found zero scoped wrappers/private command children, and the four preference fixture prefixes have no remaining directories. Only the 28 exact application-lookup fixture roots named by the two broader runs were removed after checking their first-party manifests, source/installed digest agreement, regular trees and unchanged root identity. Older similarly named folders were preserved. Initial direct compiler and initial Host-agent OS process IDs were not recorded; accepted final root/independent replacements have recorded wrappers/groups. A changing-source intermediate checkpoint and a superseded large-fixture sizing assertion are not acceptance evidence. Earlier core cleanup qualifications remain unchanged.

Evidence:

- Root focused log/manifest/terminal: `/tmp/tockteam-raycast-preferences-editor-final-focused.log`, `-manifest.json`, `-wrapper.log`.
- Independent focused log/manifest/receipt: `/tmp/preferences-editor-final-review-independent.log`, `-manifest.json`, `-root.json`.
- Root compiler log/terminal: `/tmp/tockteam-raycast-preferences-editor-final-checked-typecheck.log`, `-wrapper.log`.
- Independent compiler log/receipt: `/tmp/preferences-editor-final-typecheck-independent.log`, `-root.json`.
- Corrected old-codec RED: `/tmp/tockteam-raycast-preferences-editor-response-bound-final-red.log`, `-manifest.json`, `-root.json`; only the codec is loaded from `fff63298`, not a historical checkout.
- Empty-option/application/Escape RED→GREEN: `/tmp/tockteam-raycast-preferences-review-red-valid.log`, `/tmp/tockteam-raycast-preferences-review-green.log`.
- Source audit: `/tmp/tockteam-raycast-preferences-editor-source-audit-reviewed.json`.
- Graphs: `/tmp/tockteam-raycast-preferences-editor-graphs-reviewed.json`.
- Final broader log/manifest/terminal: `/tmp/tockteam-raycast-preferences-editor-broader-reviewed.log`, `-manifest.json`, `-wrapper.log`.
- Cleanup: `/tmp/tockteam-raycast-preferences-editor-cleanup.json`.

**Unresolved or unverified concerns.** Native file/directory/application selection, nonempty application values projected into SDK Application objects, SDK openExtensionPreferences Promise/routing, real Desktop paint/keyboard/accessibility, guarded screenshots, package/installed app, human acceptance, and the full 37-group handoff remain required. No supported extended-display guard is exposed in this chat; this is not a fresh display inventory or launch refusal. No GUI/browser/server, real clipboard/account/Keychain/OS-input effect, root product build/stage/install/update, worktree, or push occurred. Restart Electron after a later verified build/install. Goal and requirement-audit flags remain false.
