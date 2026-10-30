# Recorded Build Storage Inventory

The Host-only workspace store now lists its recorded members without creating, probing processes or removing anything. It returns frozen pages, reads fresh paired ownership bytes and pins each row's complete record while reading its activity. An unreadable member becomes an unknown row without hiding healthy members. A missing never-captured registry remains missing; a replaced or removed captured namespace becomes unavailable and is never recreated by inspection.

Enumeration reads only the private registry entries, with a 2,048-name cap and explicit truncation. Valid IDs are sorted and paged after a bounded cursor, with at most 128 rows per page. Unrecognized names are counted and preserved. The reader yields between members, checks cancellation and namespace identity, closes its directory handle before yielding, and never scans global/unmarked temporary folders. The returned paths/PIDs are internal Host metadata; they are not a renderer display model or cleanup authority.

The separate pure recovery classifier uses injected presence results only. Unreleased activity requires the owner and every recorded actor/process group to be absent. Released terminal activity ignores the owner but still checks recorded actors/groups. Pending or malformed activity, invalid identifiers, inconclusive/refused probes and cancellation preserve uncertainty; present/reused identifiers preserve the folder as busy. At most five probes run sequentially. This status is advisory: removal still requires fresh custody and liveness checks at the action boundary.

Confirmed findings: **2**, fixed. Parent and independent reviews applied simplification, security/hardening and performance references; final review found **0 remaining confirmed findings**.

1. **P2 — Cancellation could wait forever on an async presence provider.** `src/user-raycast-build-recovery.ts` originally awaited a provider directly. The public regression reproduced a stalled result after abort. It now races its read-only result against abort, removes the listener and handles a late rejection. The final regression explicitly waits for the provider to enter before canceling. Providers still own their underlying resource lifetime; the classifier grants no process or cleanup capability.
2. **P3 — Validation and use could read different identifiers or an expanded row set.** `src/user-raycast-build-recovery.ts` reread Host input properties after validation. Getter-backed input reproduced a callback receiving PID 0 after PID 99 was validated; actor PID/group fields had the same issue. Mutation during validation could also expand the originally bounded array. The classifier now snapshots the options, primitive fields and count, rejects count mutation, and uses only validated values. These are defensive Host-input tests; no real PID was queried.

The public inventory RED failed because the existing store had no `list` method. The completed inventory-to-classifier flow then passed using real private records and injected liveness. The classifier's initial separate missing-module receipt is setup evidence, not a claimed behavioral RED; subsequent unchanged public regressions above failed before correction and passed afterward.

Parent and independent selections passed **40/40** across the exact eight files below. They cover missing/changed namespaces, member and entries-root redirection, canary preservation, fresh metadata, truncation, paging, abort, full activity/ownership boundaries, sequential liveness, live/refused group states and late rejection/listener cleanup. Parent no-emit TypeScript and whitespace checks passed. Independent TypeScript was not repeated.

```sh
.stage/node-runtime/bin/node --test --test-timeout=15000 tests/user-raycast-build-inventory.test.ts tests/user-raycast-build-inventory-boundaries.test.ts tests/user-raycast-build-recovery.test.ts tests/user-raycast-build-workspaces.test.ts tests/user-raycast-build-workspace-ownership.test.ts tests/user-raycast-build-activity.test.ts tests/user-raycast-build-activity-boundaries.test.ts tests/user-raycast-build-activity-write-failure.test.ts
.stage/node-runtime/bin/node node_modules/typescript/bin/tsc --noEmit --pretty false
git diff --check
```

Verification used only fresh private filesystem fixtures and injected callbacks. There were no OS/recovered-PID probes, process launches/signals, user-root scans/removals, real extension builds, app/native/GUI/installed/profile/account effects. Actual liveness-provider behavior and Main/IPC/UI inventory integration remain unverified and outside this slice. No new measurement or deletion algorithm is introduced.

Main still retains its completed build folders under the prior `9e813ea4` operation-ownership checkpoint. Next work is bounded measurement and custody-safe removal, followed by Storage controls outside extension enablement. The full 37-group / 131-clause / 3-exclusion plan plus approved extras, 735.324 ms restore pause and native/fidelity/provider/installed/human gates remain incomplete. The required extended-display route is still unavailable. The earlier recorder UX still needs a fresh build and Electron restart; neither occurred here. Historical ledgers and prior reports remain unchanged.

Source pins and unchanged raw receipts are indexed in the adjacent `2026-10-31-raycast-build-inventory` directory.
