# Parent Semantic Note Review Through dc1133

## Scope and pins

Read-only review of the parent semantic note and its resolution of the earlier snapshot-identity concern. I did not re-audit the full feature inventory or rerun tests.

- Parent note: `/Users/taowang/Documents/Codex/2026-10-31/read/work/compatibility-parent-semantics-dc1133.md`, SHA-256 `65658aabbc2b5662b778812b046da3307316666e1a65cf66f678e152ba4d7d49`.
- Current checkout HEAD: `7de4978b14d4ae6063224973a86471bff5fb29a9`; working tree was clean when checked.
- `src/main.ts`: `b28f5d182c38d94964b882a5aa93e4f3783b21e54f0242bd964de7f73258e6ba`.
- `src/user-raycast-command-shortcut-state.ts`: `4db6e2427aa3168624a9c79bbfc64adc06d0df1f298f415666032320f0475b99`.
- `src/user-raycast-command-shortcut-contract.ts`: `328324376efb2b8249e8bc592718eacedfd83dcb2a3c0d8c9265a4a2461085be`.
- `src/user-raycast-contract.ts`: `8e2f4a81b9ff88342557d7d95c0d5f6b834c4f8f07e27ff0b17042093105cdca`.
- `src/user-raycast-ipc.ts`: `c20e1293fc05cead51d7ab9e954839c351ad48b8b66c62271e4670b8694d027d`.
- `src/launcher-preload-bridge.ts`: `e1c15fe1e3a99a8badc3756a2d5bc1938bf2e78e95d2be1f27184a90b40a2bb1`.
- `tests/user-raycast-installation-main.test.ts`: `1831c9a5ccb6ac3a1508425caeb9f455b0c2e0a654b484cfc00344c29db6913f`.

## Snapshot-identity question

The parent note's resolution is supported by the current code. `userRaycastState(snapshot)` uses the supplied authenticated status when present, checks that the owner is still current, and applies `presentCommandShortcuts`. That projection builds a new frozen status when shortcut rows are present: it maps the rows, validates and freezes a fresh row snapshot, and returns a frozen top-level copy. A different object identity is therefore expected when presentation status is refreshed.

The contract exposes `UserRaycastStatus` as readonly data. The public state path returns through the guarded IPC handler and preload's `ipcRenderer.invoke` bridge, so object reference identity is not preserved across that boundary. I found no public API promise requiring the private Main helper to return the same reference. The companion test checks structural equality on the unchanged-state path and separately verifies that current shortcut status can change without mutating the supplied snapshot, digest, or installed data. After bundle bytes change, it also confirms that a fresh ordinary state read detects the changed installation. Replacing `assert.equal` with strict deep equality removes an incidental in-process identity condition without materially weakening the data behavior under review.

**Confirmed findings: 0.** The prior identity concern is resolved; no additional test or API change is indicated.

## Review references and limits

- **Simplification:** the value-oriented assertion matches the readonly DTO contract and explicit projection copy; requiring identity would obscure the intended behavior.
- **Security and hardening:** state remains owner-checked, and the renderer receives a validated data DTO over guarded IPC. This assertion change grants no new authority or trust.
- **Performance:** the assertion change adds no product work. Shortcut presentation performs the bounded projection described above; this review makes no performance claim and requires no new measurement.

All three review references were applied: code simplification, security and hardening, and performance optimization. I ran no tests, typecheck, build, app/native selector, process/PID query, or runtime probe. The parent's inventory counts, archived three P2 fixes, historical 271 verification objects, and open full-acceptance flags are not independently revalidated by this narrow note review; the parent note correctly leaves full, semantic, root-selection, and native acceptance false.
