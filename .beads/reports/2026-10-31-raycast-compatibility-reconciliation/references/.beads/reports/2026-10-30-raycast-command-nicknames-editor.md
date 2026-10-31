# Command Nickname Editor

The existing extension management view now lists **Command Nicknames** for the
selected installation, including while it is disabled. **Save Nickname** and
**Clear Nickname** change only that command's launcher preference. Original
command titles, inputs, approval, enablement and management selection remain
owned by their existing paths. The user explicitly included these extra controls;
the original macOS 37 groups, 131 clauses and three exclusions remain mandatory.

The save endpoint carries the current installation ID, digest, command, proposed
nickname and prior nickname. Both preload and Host validate bounded own-data
records and the exact saved reply. The selection controller authenticates the
current command, rejects stale owners and conflicting edits, and uses the existing
settings queue. A queued write compares its entire starting nickname snapshot
again so import/reset cannot be silently overwritten. Caller data is copied
before waiting. Corrupt metadata leaves ordinary extension management available.

Dirty drafts and focus survive unrelated refreshes; explicit reload resolves a
conflict. Failed saves keep the draft. Replaced/retired controls cannot dispatch a
queued edit or apply its late result. A temporarily unreadable list still settles
the exact retained save token. Global management operations remain single-flight.
The nickname component is included in the production Tailwind scanner.

Total confirmed development findings: **5**, all fixed before this editor
checkpoint. They are separate from unfinished acceptance gates.

1. **P2 — A nickname edit cancelled an unrelated active provider scan.** Path:
   `src/launcher-core-search.ts`. The regression failed with an aborted scan.
   Nickname replacement now retires search results while allowing discovery to
   finish. Four focused search cases pass.
2. **P2 — A temporarily hidden nickname list could retain a completed save.**
   Path: `src/launcher-user-raycast-command-aliases.ts`. Independent review
   reproduced permanently disabled Save/Clear controls after metadata recovery.
   Success and failure regressions both failed before the retained-row settlement
   fix and pass afterward.
3. **P2 — A deferred save could dispatch after its row was retired.** Same path.
   The callback now rechecks visible, connected current ownership before sending.
   The immediate identity-switch regression failed before correction and passes.
4. **P2 — Initial command headings were empty.** Same path. First render now sets
   the real command heading and a visible Nickname label; the public DOM assertion
   failed before correction and passes.
5. **P3 — Conflicting saved changes lacked an explanation.** Same path. The
   existing row alert now explains the conflict and explicit reload clears it;
   the public visible-text regression passes after correction.

Parent final combined source selection passed **146/146**, no skips, failures or
cancellations. The raw output is `2026-10-30-raycast-command-nicknames-editor.tap`.
It includes the actual first-party chain: management DOM → production preload →
registered IPC → current-command controller → settings queue/repository → real
installed-command discovery and both nickname search foundations. The chain
preserves the original action, changes no enablement/selection, triggers no
provider rescan and leaves the fixture command-import marker absent. It is an
inert Node/JSDOM flow, not an Electron/native or physical-input proof. Its first
attempt used an insufficient fixed polling count; it was corrected to wait for
the actual state/save endpoint completion. That harness failure is not a product
finding.

```sh
.stage/node-runtime/bin/node --test tests/launcher-command-alias*.test.ts tests/launcher-user-raycast-command-alias-renderer.test.ts tests/user-raycast-command-alias*.test.ts tests/launcher-core-search.test.ts tests/launcher-favorite-search.test.ts tests/launcher-fallback-persistence.test.ts tests/launcher-settings-contract.test.ts tests/launcher-settings-i18n.test.ts tests/launcher-preload-bridge.test.ts tests/user-raycast-root-search.test.ts tests/user-raycast-selection-runtime.test.ts tests/user-raycast-selection-api.test.ts tests/user-raycast-ipc.test.ts tests/user-raycast-refresh-settings*.test.ts tests/user-raycast-action-panel-build.test.ts
.stage/node-runtime/bin/node node_modules/typescript/bin/tsc --noEmit --pretty false
.stage/node-runtime/bin/node --check scripts/build.mjs
git diff --check
```

TypeScript, build-script syntax and whitespace checks exited 0. The staged Node
SHA-256 is `9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a`.
Parent and both independent reviewers applied all three review references.
Protocol review reran **34/34**; final editor re-review reran **28/28** and found
zero remaining confirmed issues. These are scoped source reviews; the protocol
review used its default Node, while the final editor command used staged Node.

The foundation was committed in `8281bdfb`; the guarded controller/store/protocol
checkpoint is `ad914dc5`. This report accompanies the editor wiring checkpoint.
`tockteam-qwzg.10.1.2` covers this source editor; explicit uninstall pruning and
full build/guarded Desktop/installed acceptance remain in `tockteam-qwzg.10.1`.
No product build, staging refresh, app launch or installed-app update is claimed
by these source checks. Restart Electron only after the updated build is ready.
No screenshot is available because the required extended-display tool is absent.
Other extra controls, the 735.324 ms restoration pause, outer proof integration,
and the original native/fidelity/provider/release/human gates remain open.
