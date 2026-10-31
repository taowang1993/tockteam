# Launcher Process Ownership CPU Build

The repaired ownership source at `f71f447db6f397723c7f97917be4acb942a5b53f` passed one complete macOS CPU build with staged Node v24.20.0. The fresh preflight exactly matched the previous controls build's 225 compiled entries and all 292,383 staged-runtime entries before mutation. All 3,109 source/tool inputs, the full stage inventory and Node stayed unchanged.

The completed output contains 225 entries / 207 files. Exactly four files changed: `dist/main.js`, `dist/main.js.map`, `dist/plugins/trusted-raycast/runtime.js`, and its source map. There were no additions or removals. The native outputs were rebuilt with unchanged bytes and were not loaded. Generated maps contain the shared process-ownership modules.

## Verification

| Gate | Result |
| --- | --- |
| Supervised before/build/after | All three exited 0 |
| Observed fresh actors | 1 / 15 / 1; 17 total, all terminal |
| Cleanup and final inspection | Passed for every phase; no remaining, unknown or unresolved actors; private temporary directories removed |
| HOME and SecurityAgent checks | HOME preserved; no new SecurityAgent detected |
| Source, stage and Node | 3,109 inputs and 292,383 stage entries unchanged; Node SHA-256 `9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a` |
| Bundled static admission | Three extensions / fifteen fixed file pins passed; every pin unchanged from the prior admitted build |
| Independent post-build review | Zero blockers; all three review references |
| Saved-archive replay | Root and independent replay passed the original thirty pinned artifacts; root rechecked final artifact coverage after adding the review receipts |

No extension module was executed. Static admission uses the public first-party admission reader and correlates all five unique files for each bundle to the prior admitted record and exact before/after inventories. Existing runtime approval boundaries remain in force.

The build used the repaired supervisor described in `2026-10-31-raycast-ownership-build-tooling.md`. Its earlier identity blocker and per-descendant census loop were fixed before launch, with genuine VM failures followed by 16 mocked-phase passes and eight independently authored pure identity cases. The supervisor binds descendant signals to fresh identity and live ancestry and preserves uncertain custody; its census-to-numeric-signal race remains a documented limitation.

## Saved Evidence

The sibling directory contains original owner/phase receipts, logs, output deltas, static admission, source/tool references and final review notes. `inventories.json.gz` is 323,034 bytes, SHA-256 `2facf87c293fb2f6c1ef5193366a413d0f6295ef813459bc93c9d2f083af8e1a`. It reconstructs the byte-exact snapshots around the checksum-pinned shared stage:

| Snapshot | Original Bytes | SHA-256 |
| --- | ---: | --- |
| Before | 82,923,926 | `b2dab108d189d82f7d7cbf027fb4a99df79c34b3b0caf0f10e40df0c0d804244` |
| After | 82,923,790 | `8cb289127213ca9e331669218e016e6faa18a5d85ddb2789dd3abf2ff7fd8943` |

The saved verifier reads only saved evidence. It independently reconstructs the previous controls-build after snapshot, checks exact preflight correlation, all artifact pins, frozen tool inputs, phase cleanup, four output changes and all fifteen static bundle pins. It neither scans the current stage nor queries processes.

The original supporting review describes `childTerminal` as a boolean. The receipts contain `{code: 0, signal: null}`; the independent archive review records this wording correction without modifying the original review.

```sh
.stage/node-runtime/bin/node .beads/reports/2026-10-31-raycast-ownership-mac-build/verify-ownership-postbuild-archive.mjs /Users/taowang/projects/tockteam
```

Dependencies were not sealed, so this is one verified build rather than a reproducibility claim. The older controls report remains historical evidence at source `39545c7a`; its 21 output changes and 16 actors do not describe this run.

This closes only `.10.5.12.2.3`, the CPU rebuild slice. No app, native runtime, screenshot, package/install, real provider/account or human acceptance occurred. The installed app was not replaced; a future permitted app restart is required to load the checkout's rebuilt code. Broader numeric-process assertion migration remains open. The unused bundled UI initializers and the 735.324 ms saved-menu restoration pause remain unresolved.

The full **37 groups, 131 clauses, exactly three exclusions, plus approved launcher controls** remain incomplete. Historical receipts, retired identifiers and prior human interactions were not replayed.
