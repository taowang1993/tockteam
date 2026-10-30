# Saved Menu Roster Measurement

The full saved-menu fixture completed three warm samples at `daa5bfa9`: 64 keyed installations plus legacy, 64 saved buttons, 8,125 functional subtitle records, 65 saved preference namespaces, and near-16 MiB current and previous bundles for all 65 installations. Source files include a required menu icon, so each manifest declares 128 commands with 125 built and three intentionally unbuilt; manifest padding reaches 128 KiB and remains inert. Saved preferences, activation, arguments/context, button data and refresh history were written and verified through public APIs.

Four findings were confirmed in this work: one open product finding and three fixed verification-tool findings. The product finding is the third confirmed roster-path finding overall.

1. **P1 — An unobserved benchmark child could leak.** The initial census in `/Users/taowang/Documents/Codex/2026-10-29/r/work/raycast-saved-roster-supervisor-20261030.mjs` could miss the new process and falsely report cleanup. Fixed before maximum execution by polling fresh identity and requiring the owned child to close; independent static review passed.
2. **P2 — Restoring 64 saved buttons blocks the event loop for 3.0–3.2 seconds.** The final synchronous validation/publication loop in `/Users/taowang/projects/tockteam/src/user-raycast-desktop-menus.ts` is a credible source lead. This run measured the whole operation, without separately timing that tail or proving metadata-read fanout causality. Open in `tockteam-qwzg.8.13.8.1.9`; no product optimization was made.
3. **P2 — Recursive fixture removal could delete unexpected files.** `/Users/taowang/projects/tockteam/scripts/user-raycast-roster-saved-state.mjs` now checks the captured inventory, unlinks selected files individually and removes directories nonrecursively. Fixed before maximum execution; added-file, replacement, link and late-file regressions pass.
4. **P2 — Root recreation could leave a false cleanup success.** The same fixture helper could return incomplete removal without making the CLI fail. It now rejects a surviving root and preserves its replacement payload. Fixed before maximum execution; the public recreation regression passes.

| Operation | Median Wall Time (ms) | Largest Event-Loop Pause (ms) |
| --- | ---: | ---: |
| Launcher Root Discovery | 2021.0 | 38.1 |
| Selected Fallback Search | 970.8 | 38.2 |
| Link Resolution | 817.3 | 56.2 |
| Management State | 3158.7 | 58.7 |
| Preference Editor Publication | 2282.7 | 123.9 |
| Saved Menu Restoration | 6895.7 | 3223.0 |
| Refresh Reconciliation | 5197.8 | 83.1 |

Every restoration sample published and closed 64 simulated native controllers, with zero runtime/error callbacks. Every refresh sample traversed 64 saved menu records, armed one inert future timer and stopped it, with zero elapsed callbacks, runtime refreshes or logged errors. These prove finite publication/reconciliation behavior, without native painting or 64 running commands. Warm fixture creation, synthetic data and the once-per-second process monitor limit timing comparisons. Exact maximum argument/preference/metadata bytes, directory shapes, cold/concurrent/other-machine and real Desktop performance remain open.

The owned 3,292,041,188-byte fixture was removed after a verified inventory (25,415 files and 329 directories). The one observed benchmark actor closed. All 4,826 recorded input/output paths matched before and after, including 205 compiled outputs, the Node/TypeScript implementation and the launch-pinned supervisor. Tracked gitlink directories were recorded without claiming their contents, and the entire staged tree was not re-inventoried. The supervisor completed without forced termination.

The final focused check runs passed 13/13 with TypeScript exit 0; the original no-state smoke mode also passed. These development checks were direct tool runs, separately qualified from the supervised maximum run. Parent and independent static review applied all three review references. Cleanup findings were fixed before maximum execution: unexpected-file deletion, unobserved-child leakage and false success after root recreation. Late-added and recreated test payloads survive. Filesystem checks are not OS-atomic protection against hostile same-UID races.

[Proof](./proof.json), SHA-256 `3a47b27c8e6f44d9862fd290202a839e0904cf78a472b3754400dda1cd93c845`. It preserves raw samples, process/source receipts, the launch-pinned supervisor source and the full recorded input snapshot.

The goal tracker is active after the user's resume. The earlier unexplained blocked observation is retained as history. This closes only the measurement child; the performance parent, new restoration finding, full 37-group/131-clause acceptance, native/fidelity/provider/system-release and human gates remain incomplete. Earlier private install and six native action evidence stay intact.
