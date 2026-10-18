# Native Action Context — Source Checkpoint

## Result

The selected extension child now binds native requests to the asynchronous context of the action that created them. A completed action’s deferred work and a mounted view’s ambient work cannot borrow a later action’s approval. Current asynchronous view actions and approved no-view commands retain their acknowledgements.

This protects TockTeam’s finite Host-effect intent. An approved extension still runs as a trusted local program with account-level access; this is **not** an OS sandbox or account-level confinement.

## Review Findings

**Confirmed findings: 1.**

1. **P2 — Deferred work borrowed the process-global current action’s native slot.** Affects `src/user-raycast-child.ts`. Completed-action and ambient mounted-view continuations reached the fake copy Host while an unrelated later action waited, consuming its one effect slot. **Fixed and verified** by running each selected view/no-view invocation under its own Node `AsyncLocalStorage` identity and requiring that identity to equal the current active action before an existing bounded native request is emitted. Session, revision, event, input validation, protocol and positive acknowledgement checks remain unchanged.

No actual clipboard/browser effect was exercised. No temporary setup cause occurred. Security, simplification and performance review references were applied; the fix uses one standard-library context and adds no dependency or generic Host authority.

## Verification

- Genuine public first-party RED **2 pass / 2 fail**: old completed-action work produced `Detached Previous Action`; ambient mounted-view work produced `Ambient Mount Work`, both in the fake Host’s receipts.
- GREEN **4/4**: both inappropriate contexts stop before the fake Host; current asynchronous view and no-view copies remain acknowledged.
- Final focused action/native/navigation/form/bundled/helper regression **280/280**, zero skips.
- Focused no-emit **248 files, zero diagnostics**; whitespace check passed.

```sh
env -u NODE_OPTIONS -u NODE_PATH -u NODE_COMPILE_CACHE NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node /tmp/tockteam-native-context-20261008.noindex-uV7IMa/run.mjs regression-final
env -u NODE_OPTIONS -u NODE_PATH -u NODE_COMPILE_CACHE NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node /tmp/tockteam-native-context-20261008.noindex-uV7IMa/run.mjs typecheck-final
```

Actual source return:

```text
/tmp/tockteam-native-context-20261008.noindex-uV7IMa/actual-source-return.json
```

The return verified **244 recorded owned PIDs / 192 groups absent**, empty fixture directories, **3,249 protected tuples**, stable writer tuples and exact unchanged non-region child bytes. `HEAD` stayed `41bee1024197498ee72003fc43717959c2c72b22`; the index stayed empty; status changed only for the new owned test. Source clocks returned early, not renewed. Recorded actors do not prove global process containment or unknown-descendant cleanup.

No API/Main/Manager/renderer/helper/dependency changes, old-publication edits, root product build, staging, installation, GUI, Gallery, Git mutation, real native/account/Keychain action or issue/Goal closure occurred. `onPop`, remaining actions/native adapters, full app, installed matrix and complete SDK compatibility remain required and unfinished.
