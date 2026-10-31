# Launcher IPC Callback Revocation Review

## Scope and Pins

Read-only review of the final changes in `src/launcher-window-ipc.ts` and `tests/launcher-ipc-cleanup.test.ts`, at repository HEAD `30ca19efd64e4942ec4979f254d42584b64764fe`. I applied all three review references: simplification, security/hardening, and performance. No tests, builds, probes, or repository edits were performed.

| Path | Pre-change SHA-256 at HEAD 30ca19ef | Final worktree SHA-256 |
|---|---|---|
| `src/launcher-window-ipc.ts` | `ca85cdc838666c41a0633cd2284134c80cb3f870f96eee774f524f40630d273e` | `fb52c6c817d1c20e7f164ff3cf5770f31ec19beb5f45ea01a96a763e53662d9e` |
| `tests/launcher-ipc-cleanup.test.ts` | `70f9e9a43ed013954f21977ac2c54f0519f8a546dd26f49b75156eaa4a652ab8` | `8ef2ae25a3d2065621c083447b6ec8c81be51d48f7ce3946804c7a9c9976ef55` |

The two-path diff SHA-256 is `597b6021a50c4a3f6beabc0605926f3ff3eaf3453f8ac08f362fbd0a8948ec0e`.

## Review Result

**Confirmed findings: 0.** The callback wrapper closes the registration gap: each installed callback is wrapped in a local `disposed` check, and that flag is set before fallible `removeHandler`. Failed batch rollback therefore revokes every acquired callback even if physical removal throws. If `ipcMain.handle` retains the supplied callback and then throws, the catch revokes that wrapper before propagating the registration error. The ownership map stores the exact wrapper, so a stale disposer cannot delete or replace another batch’s registration.

The added tests cover rollback removal failure before deletion, retained-callback rejection after successful and failed disposal, an unrelated live batch, successful replacement after physical removal, and a `handle` implementation that retains then throws. The intended contracts are concrete and aligned with the source behavior; this review did not execute them.

## Limits

The fence prevents **new entry** through a retained callback after rollback/disposal. It does not cancel an operation that entered the handler before revocation; each owning IPC route must still perform its own post-await currentness/cancellation checks. If Electron’s `removeHandler` throws before removing its native registry entry, the old callback remains physically registered but closed. The helper reports that removal failure and drops its local ownership-map entry; it cannot prove physical removal or retry that uncertain removal. A later same-channel registration may therefore fail closed at Electron’s duplicate-handler check. This is a truthful cleanup limit, not an authority leak after revocation.

No native Electron adapter or installed Desktop acceptance is established by these source and fixture changes. Full product and compatibility acceptance remain separate.
