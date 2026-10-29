# Existing-State Roster Responsiveness

Current-source checkpoint 11c62e4d2006e87ad9b3c843f9e5fc09510ceefe reproduces a blocking discovery path when all 65 installations have empty private state folders. The same unchanged benchmark tool measured both cases, with three samples each. The fixtures use near-16 MiB current and previous bundles, 128 KiB manifests with inert padding, 8,190 root rows and 32 distinct fallbacks. Command JavaScript is never imported; native and runtime boundaries remain unused.

Total confirmed findings: **2**, both currently unfixed.

1. **P2 — Saved-menu restoration blocks on the present-state roster.** Affected path: src/user-raycast-desktop-menus.ts:39. The largest measured event-loop gap rose from 79.3 ms to 2723.9 ms. Existing-state median wall time was 2452.8 ms. Impact: the synchronous source path can stall Desktop work while authenticating the full roster. Status: reproduced, not fixed; follow-up tockteam-qwzg.8.13.8.1.6 will preserve full authentication while yielding.
2. **P2 — Main’s refresh supplier repeats the blocking discovery.** Affected path: src/main.ts:2826. Largest gap rose from 76.7 ms to 2790.7 ms; existing-state median wall time was 2506.8 ms. Status: reproduced, not fixed. The scheduler’s synchronous actual-start acknowledgement and cancellation rules must remain intact.

## Verification and Limits

The new existing-state CLI mode first failed with exit2, then the public smoke test passed. The parent reran it with staged Node and TypeScript checking passed. Independent tool review found zero introduced findings. Both modes preserve source hashes, selection, exact metadata/digest authentication and root-identity cleanup. Each large fixture contained 3,287,587,172 bytes; both were removed. Both observed benchmark root actors stopped. All 4789 protected files remained unchanged, including 205 built outputs.

These are warm plain-Node source-path measurements on this Mac. There is no Electron painting, native menu interaction, active64menu, functional/private metadata, other-machine or installed acceptance claim. The earlier actual user menu interactions remain recorded separately. No shortcut may omit present-state namespace or digest checks to improve these numbers. The goal remains incomplete.

[Machine-Readable Proof](./2026-10-29-raycast-existing-state-roster.json), SHA-256 75838204fd668dfe0bd33e4d8006f6f7f29f98919c7bfdccc24112edb4252253.

Commands:

```sh
.stage/node-runtime/bin/node --test tests/user-raycast-roster-benchmark.test.ts
.stage/node-runtime/bin/node node_modules/typescript/bin/tsc --noEmit --pretty false
.stage/node-runtime/bin/node scripts/user-raycast-roster-benchmark.mjs --max-capacity
.stage/node-runtime/bin/node scripts/user-raycast-roster-benchmark.mjs --max-capacity-existing-state
```

The two large commands ran sequentially under the hashed disposable supervisor recorded in the proof.
