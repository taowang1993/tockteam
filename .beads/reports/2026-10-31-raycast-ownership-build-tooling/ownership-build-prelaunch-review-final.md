# Final Prelaunch Review: CPU Build Tooling

Date: 2026-10-31

## Review result

Reviewed the frozen supervisor, process-custody helper, driver pin update, and the full-CLI VM and pure helper regression sources. Applied all three review references: code simplification, security and hardening, and performance optimization.

The earlier PID-plus-second-resolution-birth blocker is addressed in the current implementation. Descendant signal eligibility now requires a fresh same-snapshot ancestry chain to the exact retained root while its ChildProcess handle is live, and matches captured PID, birth, UID, process group, parent, and opaque session when available. The supervisor processes descendants deepest-first, checks root liveness before each positive-PID signal, then stops the root through the retained handle. Each retry clears its prior signal batch before taking a new bounded census. After root close, it sends no further descendant signals, waits briefly for natural exit, and preserves the temp root on any survivor or uncertainty. Census bytes/rows, custody history, retry count, and post-close polling are bounded; the former per-descendant full `ps` loop is gone.

I found no remaining static blocker for the planned CPU phases under this positive-PID snapshot custody model. One inherent limitation remains: a numeric descendant signal cannot be atomically bound to a PID lifetime, so there is a narrow race between the final census and `process.kill(pid, ...)`. The new identity and live-ancestry checks narrow that window. Strictly eliminating it without a native process handle would require never signaling descendants and failing closed if they do not exit naturally. Root termination itself remains handle-based.

## Verification and scope

- Parent-reported VM results: the old helper reproduced the identity counterexample as **0/1**; current supervisor harness **16/16**; independent custody matrix **8/8**. I inspected the frozen harnesses and fake boundaries but did not execute them.
- The V4 full-CLI harness mocks filesystem, process census, spawn, numeric signals, and timers inside a VM while importing the actual supervisor and custody helper. Its cases cover same-second reuse with changed metadata, unknown birth, changed ancestry, PID reuse before a fresh batch, a failed next census, root close during a signal batch, bounded census count, and cleanup failure retention. The independent pure matrix checks live ancestry, field changes, unknown birth, root close, changed lifetime, group-only rejection, malformed rows, and the 4,096-actor cap.
- Independently revalidated the saved-pack reconstruction earlier in this review chain: raw snapshot **82,921,839 bytes**, SHA-256 `805026e6b70267a251a9ee29e931fa9d2cf81130756c31ce90187058ce591017`; the released gzip remains SHA-256 `c9c77ca4ea81b59d5878be4aa3056d722c2afc7c125c7966df9e51493da0b970` and mode `0400`. The source adaptation was byte-replayed from Git commit `1ebf7cb3a344e3cc28bf6d1e110b8d470622cf4e` before the custody addition; the final driver also pins the new helper in its phase input inventory.
- At review time the repository was clean at HEAD `e02151dca864612f50b634266dfdad53625522b4`, an archive-only commit after source commit `89b9a443`. Parent confirms no owner, preflight, or build phase exists. I did not create or inspect a live owner root, scan live `dist` or `.stage`, run tests, query processes/PIDs, or launch a build.
- The eventual `scripts/build.mjs` phase compiles the applications helper, menu addon, and clipboard addon. Those binaries are emitted but not loaded by that build script. This review does not establish native runtime, Desktop, screenshot, or UI acceptance.

## Frozen pins (SHA-256)

- Supervisor: `1877e33ae9d7836322bbc81412cc5541b607303b00e19185551439a179e26dd4`
- Process-custody helper: `0bbfa58a44d160f305938784a7567827c095bb8da874db41ec3f9022dcb3da41`
- Driver: `151cc215a5ec60d280d5c299eab6532b861f4ad8fcd3fccf24777e3740d5c780`
- Full-CLI VM harness V4: `5b09ba89b3a8b4374534f85ea93be8feff0962b5e5a914ea2bdc1b979322bdbc`
- Pure custody matrix V2: `33258e91b891048aacee1f8c3973d5086f4e452b753aea32c22cf0a6bc832e02`
- Baseline archive: `c9c77ca4ea81b59d5878be4aa3056d722c2afc7c125c7966df9e51493da0b970`
- Reconstructed raw snapshot: `805026e6b70267a251a9ee29e931fa9d2cf81130756c31ce90187058ce591017`
