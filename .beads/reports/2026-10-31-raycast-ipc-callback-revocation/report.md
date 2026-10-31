# Launcher IPC Callback Revocation

Owned IPC callbacks now refuse new calls after disposal or failed registration, even when physical handler removal throws. The ownership map retains the exact wrapper identity, cleanup still attempts every acquired handler, and cleanup errors remain aggregated. Source commit: `dc1133acd778262b7b20acbce3fe7632a114991e`.

Confirmed findings: **one P2, fixed**. Parent and independent final review applied all three review references; final review found **zero remaining findings** in this two-file change.

1. **P2 — Failed setup could leave a callable command handler.** `src/launcher-window-ipc.ts` previously removed bookkeeping before calling the fallible remover, without revoking the installed callback. A later registration failure combined with removal throwing before deletion could leave the earlier operation callable, while no complete higher-level disposer was returned. The in-memory regression reproduced that retained callback accepting entry. A closure now revokes entry before removal and also when registration retains a callback and then throws. Four added cases protect failed rollback, successful/failed disposal, retained references and replacement isolation, uncertain registration, and directly declared async replies. The original two cleanup/error-preservation cases are unchanged.

| Verification | Result |
| --- | --- |
| Focused regression | Intended RED: 0/1; initial GREEN: 1/1 |
| Final exact seven IPC selectors | 32/32; zero failures/skips/cancellations |
| TypeScript and whitespace | Both exit 0 |
| Recorded import/source/tool freeze | All 75 rows match before/after: 71 project/test files and four tool files |
| Independent review | Zero remaining findings; all three references |

Static inspection before the final gate identified that declared async handlers must keep Promise replies when revoked. The final wrapper uses `node:util`’s `types.isAsyncFunction` to preserve that behavior; ordinary synchronous handlers keep synchronous throws. The original selectors and assertions were unchanged. The trusted internal handler set uses direct async declarations; a normal function returning a Promise or a bound/proxied async function is not guaranteed the same classification and would need an explicit contract if introduced.

The fence prevents **new callback entry**. It does not cancel an operation that entered before disposal; existing handlers retain their own post-await owner/currentness checks. A failed native `removeHandler` may leave a physically registered callback, but that callback is closed and the failure is reported. A later same-channel registration can fail closed as a duplicate. This result does not claim successful native removal under injected failure.

The exact commands and Parent-observed exits are in `execution.json`. Tests used staged Node and `--test-concurrency=4`, with in-memory IPC/window/settings/command adapters. The import freeze records only `node:assert/strict`, `node:test`, `node:crypto` and `node:util` as runtime external imports. It reads and parses the project import closure without executing it during preflight. No app, browser, native module, clipboard, dialog, provider, account, saved/fake process query or product build ran. The recorded freeze does not seal the complete staged/dependency tree or establish a broader actor census.

This closes only finite source child `.7.30.2.1`. The prior CPU product build at `f71f447d` does not include this change, the process-census correction or the editor-style correction. A fresh coordinated build remains required. Full **37 groups / 131 clauses / exactly three exclusions plus approved launcher controls** acceptance is incomplete, including semantic reconciliation, native/GUI/fidelity/provider/installed/release/human gates and the **735.324 ms** saved-menu restoration pause. The installed application and user data were unchanged.
