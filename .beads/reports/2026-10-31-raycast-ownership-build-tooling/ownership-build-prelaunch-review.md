# CPU Build Tooling Prelaunch Review

Date: 2026-10-31

## Status

**NO-GO for creating a build owner or starting phases with the current supervisor.** The two frozen tools are exact path/pin adaptations of the previously reviewed scripts, and the baseline archive reconstructs correctly. The inherited descendant identity join can still authorize a signal to an unrelated process after a same-second PID reuse. The parent has accepted this blocker and is preparing a pure VM regression before changing the helper. No owner, preflight, or build phase has started; I did not inspect a live owner root.

Applied the code simplification, security and hardening, and performance review references. Current repository HEAD is `e02151dca864612f50b634266dfdad53625522b4` (the parent confirmed this is archive-only after product source commit `89b9a443`); the worktree/index were clean. The immutable baseline head remains `39545c7a5fa0a2851e38d406a67412a398f9b65d`.

## Findings

1. **[P1] A second-resolution PID key can signal an unrelated process.** `scripts/tocktutor-main-display-proof.mjs:20-29` parses `lstart` with second precision and keys retained descendants only by `pid:birth`. If a recorded descendant exits and its PID is reused in the same second, the replacement row collides with the old key. `collectMainDisplayProcesses` then treats it as owned without comparing the saved UID, process group, session, or live parent chain. `ownership-build-supervisor.mjs:116-122` takes another census using that same key and calls `process.kill(live.pid, signal)`. This can signal an unrelated actor. Require a fresh ancestry chain to the still-live retained root and match the captured identity fields before any descendant signal; missing or changed identity must fence cleanup. Stop the root only through its retained child handle. After actual root close, allow a bounded natural-exit wait and preserve the temporary root if any descendant remains or is ambiguous; do not signal from the old roster.

2. **[P2] Per-descendant census work has no useful bound.** `ownership-build-supervisor.mjs:106-124` runs a full `/bin/ps` census once per remaining process in each of up to three cleanup attempts. For `N` descendants this is up to `3N` full-table subprocesses, each with a five-second timeout, in addition to the round and terminal censuses. A large process tree or slow census can delay cleanup past the nominal ten-minute phase deadline because this cleanup loop itself does not check that deadline. Batch identity/ancestry validation from a fresh snapshot where possible and impose a small explicit census/signal budget; on exhaustion, preserve temporary data and report incomplete cleanup.

## Baseline and tool verification

- Independently replayed the saved pack chain in memory with staged Node. The inventory archive (`992fb400…c2a7f`), shared-stage archive (`ea139724…3297e4`), prefix/suffix reconstruction, proof counts, and released baseline all matched. Reconstructed raw snapshot: **82,921,839 bytes**, SHA-256 `805026e6b70267a251a9ee29e931fa9d2cf81130756c31ce90187058ce591017`; head `39545c7a`; counts `3,097 inputs / 225 dist entries / 292,383 stage entries`. The released gzip is a regular owner-owned mode `0400` file, **10,744,328 bytes**, SHA-256 `c9c77ca4ea81b59d5878be4aa3056d722c2afc7c125c7966df9e51493da0b970`. No live `dist` or `.stage` scan was made.
- Independently replayed the exact source adaptation from Git commit `1ebf7cb3a344e3cc28bf6d1e110b8d470622cf4e`: the driver is precisely five literal replacements (SHA-256 `e075f160a4c9a4e4fe9f4aabb8e5108444bfc35b900c606137226b72340fc02a`) and the supervisor one replacement (SHA-256 `7d7c7ec0114fdf311120b47fd96405503be4aec33d1478dde9d44dc8f11b64cc`). Both reconstructed byte-for-byte. Preparation receipt: `c970bde8a07c6e693a57e9c9ddaa3264fc239789c63c648f7603a0df02b4e7ee`.
- Static review confirms the driver checks the private canonical owner root, current HEAD and clean Git state, staged Node version/hash, fixed DSH/TypeScript versions, source inputs, and complete generated `dist`/`.stage` snapshots around one `scripts/build.mjs` import. The supervisor uses the retained child handle for the root, keeps HOME unchanged, pins the temporary directory identity, preserves unknown contents, writes private receipts, and requires terminal cleanup evidence.
- The inherited `scripts/build.mjs` compiles the applications helper, menu addon, and clipboard addon with the installed Apple toolchain. Those binaries are emitted during a build; the script does not load them or launch the Desktop app. This tooling review is not app, native-runtime, screenshot, or user-interface acceptance.
- No tests, builds, process census, PID queries, or live preflight ran in this review. The independent checks above read only the pinned source tools and saved report packs.

## Frozen artifact pins

- Driver: `e075f160a4c9a4e4fe9f4aabb8e5108444bfc35b900c606137226b72340fc02a`
- Supervisor: `7d7c7ec0114fdf311120b47fd96405503be4aec33d1478dde9d44dc8f11b64cc`
- Baseline gzip: `c9c77ca4ea81b59d5878be4aa3056d722c2afc7c125c7966df9e51493da0b970`
- Reconstructed raw snapshot: `805026e6b70267a251a9ee29e931fa9d2cf81130756c31ce90187058ce591017`
- Saved-data reconstruction script: `f7106175855c2373fb87036c65c88a4ab2955b1829ed0dfa9eb0a9cbe4aabe4b`
- Preparation record: `c970bde8a07c6e693a57e9c9ddaa3264fc239789c63c648f7603a0df02b4e7ee`
