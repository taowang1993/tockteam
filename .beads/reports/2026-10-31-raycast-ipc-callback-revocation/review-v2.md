# Launcher IPC Callback Revocation Review — V2

## Scope and Pins

Read-only review of the refined `src/launcher-window-ipc.ts` and `tests/launcher-ipc-cleanup.test.ts` at source HEAD `87ac6e15fe9b0a0fce7232ec36621db6d5fc900f`. I applied all three review references: simplification, security/hardening, and performance. No tests, builds, probes, or repository edits were performed.

| Path | Prior reviewed SHA-256 | Final V2 SHA-256 |
|---|---|---|
| `src/launcher-window-ipc.ts` | `fb52c6c817d1c20e7f164ff3cf5770f31ec19beb5f45ea01a96a763e53662d9e` | `2ecc91b79dfad5f3ea3de1f8af48f9e03fd02b13e0542b9c9e537bb0a97b0fb0` |
| `tests/launcher-ipc-cleanup.test.ts` | `8ef2ae25a3d2065621c083447b6ec8c81be51d48f7ce3946804c7a9c9976ef55` | `e4d0843079fe4152654c1959f28035f3aa3e34b100b3b76008d0098a184ba886` |

Current two-file diff SHA-256: `0e1069a6066076b74337ba9bd6e1d9d09291ecbad38a9e631aee04700c915968`.

## Review Result

**Confirmed findings: 0.** The V2 wrapper preserves ordinary synchronous handler behavior. It uses `types.isAsyncFunction` at registration to retain Promise behavior for directly declared async handlers: an active callback resolves with the same reply, and a retired callback returns a rejected Promise before entering the original body. Non-async handlers keep synchronous closed-handler throws. The stable error is `Launcher IPC handler is closed and unavailable`.

Registration and disposal still fence before fallible physical removal. Rollback attempts all prior disposers, a `handle` call that retains then throws leaves only a revoked wrapper, exact wrapper identity protects replacements, and cleanup errors remain aggregated. The new test covers the declared-async return shape in addition to the retained callback, failed removal, unrelated batch and handle-then-throw cases. This is a static review only; the parent owns final selectors and typecheck.

## Explicit Limits

- The trusted registration boundary is **direct async-declared handlers**. `types.isAsyncFunction` does not guarantee detection of a normal function returning a Promise or a bound/proxied async function. If those forms are added as valid inputs, the API will need an explicit async marker or overload.
- Revocation blocks **new callback entry**; it cannot cancel work that passed the wrapper before disposal. Async handlers still need their own owner/currentness checks after awaits.
- If `ipcMain.removeHandler` throws before removing its native entry, the callback may remain physically registered but is fenced. The registration helper reports the failure but cannot prove native removal; a later same-channel registration may fail closed as a duplicate.

No native Electron adapter or installed Desktop acceptance is established. Full product and compatibility acceptance remain separate.
