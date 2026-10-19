# One-Shot Background Refresh

Saved core `85e3633f00f222209fe062a94809713007c0984b` and launcher action `0789e6935dfd8c784b638f69f5e03c8165451c69` over `aef66a90`. This advances `tockteam-qwzg.8.14.11.5`; its visual/native/installed gates and the full compatibility goal remain open.

Eligible no-view commands now offer **Refresh Now** in the existing root and fallback action menu. It runs once using saved inputs or valid defaults with background restrictions, keeps the palette and search open, preserves unsaved fields, and does not change recurring On/Off. Required-input commands wait for saved inputs; disabled, stale or unreadable targets cannot run. The selected extension in Settings stays unchanged.

The same scheduler timer and Owner slot retain start acknowledgement, deadline, foreground priority, full cancellation and retirement. History begins only after the Owner claims the slot. A private disabled default marker preserves the difference between an untouched choice and explicit Off: a later actual manual run still opts the untouched command in, while explicit Off remains Off. The exact command/digest/revision/interval/inputs are rechecked before import and completion cannot overwrite a newer record. Default history remains visible without exposing the marker or private saved values.

The action carries only an opaque public ID. Its literal-true `preserveUserInput` hint controls search retention and grants no execution authority. Main requires a live owner through acknowledgement; a run already accepted as background can finish after its palette closes. First-party Main fixtures exercise cold/Off/On, read-only Application waits, busy refusal, replay prevention, independent management selection, failure followed by success, cleanup and palette loss. DOM tests invoke the existing menu, retain query and visible field nodes after success/failure, and send no unsaved inputs.

Final parent verification passed **37/37 focused**, **78/78 related**, and **global tsc --noEmit exit 0**. Independent final review passed **45/45**, applied all three required simplification/security/performance references, and matched all **20 frozen hashes**. Earlier core proof passed 24 parent, 52 related and 67 independent tests; counts overlap and are not added. Exact final commands:

```sh
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-refresh-now-focused-final-20261019 --test --test-concurrency=3 --test-timeout=30000 --test-reporter=spec tests/user-raycast-refresh-now-state.test.ts tests/user-raycast-refresh-now-contract.test.ts tests/user-raycast-refresh-now-owner.test.ts tests/user-raycast-refresh-now-scheduler.test.ts tests/user-raycast-refresh-now-main.test.ts tests/user-raycast-root-refresh-now-main.test.ts tests/user-raycast-root-refresh-now-actions.test.ts tests/launcher-refresh-now-renderer.test.ts

.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-refresh-now-related-final-20261019 --test --test-concurrency=3 --test-timeout=30000 --test-reporter=spec tests/launcher-actions.test.ts tests/launcher-contract.test.ts tests/launcher-preload-bridge.test.ts tests/launcher-installed-command-renderer.test.ts tests/launcher-root-refresh-renderer.test.ts tests/user-raycast-root-refresh-actions-main.test.ts tests/user-raycast-root-refresh-actions.test.ts tests/user-raycast-root-refresh-search.test.ts tests/user-raycast-root-refresh-contract.test.ts tests/user-raycast-root-search-main.test.ts tests/user-raycast-root-command-owner.test.ts tests/user-raycast-mixed-refresh-scheduler.test.ts tests/user-raycast-refresh-settings-renderer.test.ts tests/user-raycast-refresh-settings-lifecycle.test.ts

.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-refresh-now-types-final2-20261019 node_modules/typescript/bin/tsc --noEmit

.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-refresh-now-root-ui-independent-20261019 --test --test-concurrency=4 --test-timeout=90000 --test-reporter=spec tests/launcher-refresh-now-renderer.test.ts tests/user-raycast-refresh-now-contract.test.ts tests/user-raycast-refresh-now-main.test.ts tests/user-raycast-refresh-now-owner.test.ts tests/user-raycast-refresh-now-scheduler.test.ts tests/user-raycast-refresh-now-state.test.ts tests/user-raycast-refresh-settings-contract.test.ts tests/user-raycast-refresh-settings-ipc.test.ts tests/user-raycast-root-refresh-now-actions.test.ts tests/user-raycast-root-refresh-now-main.test.ts
```

Pinned Node v24.20.0, SQLite 3.53.4, SHA-256 `9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a`. The companion JSON preserves source/log hashes, test manifests, counts and terminal evidence; root receipt JSON does not itself contain an exit code. Two intermediate failed scheduler terminal codes were not reconfirmed and remain null. Fixture-only corrections and historical type failures are recorded separately and are not counted as product defects.

**Total confirmed findings: 1; fixed: 1; unresolved: 0.**

1. **P2 — A Host caller could omit the current-owner check.** Affected path: `src/user-raycast-menu-refresh-scheduler.ts`. The initial permissive default allowed delayed work without proving its originating UI was current. **Fixed before save:** the predicate is required and checked at admission, deferred start and before acknowledgement. Current tests cover stale admission, delayed start and reentrant owner loss before import. The root-action slice introduced no additional confirmed finding.

Unverified concerns remain separate. The optional `defaultChoice` marker uses the current v1 sidecar; an older strict reader rejects that new field, so no downgrade guarantee is claimed. Three final 8 MiB inert-asset admission samples were 191.95, 188.92, 209.67 ms. These local first-party observations do not establish maximum-roster or real Desktop latency.

The one-time audit checked **41 new receipts**, **267 recorded process identities/groups with ESRCH**, and **386 journaled fixture roots absent** with removal diagnostics. The two independent receipts had already been checked by the reviewer and were not probed again. Earlier saved checkpoint PIDs were not revisited. Full descendant PID journaling was not captured; no GUI process was started.

All **511 current source pins**, the pinned Tinycast reference hash and **37 unique requirement IDs** match. The full goal remains active; completion and requirement-audit flags remain false.

Actual browser geometry/paint/menu accessibility and screenshots, native/Electron/signed/installed composition, maximum-roster timing, real commands and human/full37-group acceptance remain open. The supported extended-display guard and owned CDP are not exposed in this chat; no physical-display inventory or browser/raw/headless/external-runner/user-app workaround occurred. No full-root test, product build/stage/install, installed smoke, third-party execution, native/account/clipboard/Keychain/OS-input effect or push occurred. The installed app is unchanged; after a later permitted build/install, start or restart Electron to see the UX change.

Companion proof:

```text
/Users/taowang/projects/tockteam/.beads/reports/2026-10-19-raycast-refresh-now.json
```
