# Raycast Trash Actions — Simulated Responses

## Result

Added bounded `trash()`, `Action.Trash`, and legacy `TrashAction` support. A private preview showed current, legacy, and direct API actions waiting for simulated batch responses, handling refusal and callback failure, and recovering without replaying requests. **No actual move to Trash, file deletion, Finder operation, application opening, clipboard change, or other native extension effect was performed.**

Confirmed findings in this bounded checkpoint: **0**. This is not full Raycast compatibility, product Main/full-app, installed-runtime, native-effect, or human acceptance.

## Behavior

- Strings, file-URL objects, UTF-8 Buffers, and nonempty arrays become private absolute paths. Limits are 64 inputs, 4,096 UTF-8 bytes per normalized path, and 65,536 encoded bytes per batch. Canonical duplicates dispatch only once; malformed or oversized input is refused.
- Original command/session/action/revision and async-context ownership remain required. Field, ambient, detached, stale, duplicate, closed-owner, and timed-out work cannot borrow a new action’s effect slot.
- The finite Desktop adapter checks the whole batch before its first dispatch, awaits `shell.trashItem` sequentially, and rechecks the owner/action lease. It does not replay a partly accepted batch or fall back to permanent deletion. A later failure can leave earlier items in Trash; the surfaced message explicitly warns about that possibility.
- Success callbacks wait for the complete acknowledgement. URL, Buffer, and array callbacks preserve activation-time values and PathLike shapes using copies, not original mutable object identities.
- The existing DSH destructive presentation and keyboard path are reused. Destructive styling itself grants no authority or confirmation.

Filesystem existence checks do not lock file identity against races. Electron’s acknowledgement does not prove visible Trash contents or successful recovery. Approved extension programs retain account-level access; neither the child process nor these request checks are an OS sandbox.

## Fresh Verification

All checks used independently written first-party fixtures, temporary data, and simulated dispatch.

1. Source tests: intended missing API **RED 1 → GREEN 1**; missing current/legacy actions **RED 1/2 → GREEN 2**; missing finite Main adapter **RED 1/3 → GREEN 3**. Final **34/34**, scoped **420/420**, no skips; TypeScript no-emit **0 diagnostics**, 30 roots/411 files; private Main/renderer compile passed.
2. Proof helper: missing generator **RED 1 → GREEN 1**; missing mode **RED 1/3**; missing simulated Main batch adapter **RED 1/4**; final **4/4**, scoped **424/424**, no skips; no-emit **0 diagnostics**, 31 roots/412 files. Seventeen prior generator/preload outputs and seven prior Main modes remained byte-exact. The first private preparation correctly refused missing frozen input pins; correcting the scope’s input hashes, without changing its clocks, made preparation pass. That refusal was setup evidence, not a product bug or accepted RED.
3. Owned Electron/CDP preview: **6 simulated batch requests**, **10 synthetic target proposals**, **4 successful callbacks**, **Root Mount 1**, refusal/error/recovery, no callback while pending, repeated activation blocked, Meta+T activation, private paths absent from visible content, destructive semantics present, and no runtime/network errors.
4. Post-capture regressions: **424/424**; no-emit **0 diagnostics**, 31 roots/412 files. All three review perspectives—simplification, security, and performance—were applied. No new dependency was installed. React Doctor score/global upgrade and final root/product/installed gates were not run in these scopes.

Exact verification commands:

```sh
node /tmp/tockteam-trash-source-20261008.noindex-6G8aIL/run.mjs trash-final
node /tmp/tockteam-trash-source-20261008.noindex-6G8aIL/run.mjs regression-final
node /tmp/tockteam-trash-source-20261008.noindex-6G8aIL/run.mjs typecheck-final
node /tmp/tockteam-trash-preview-20261008.noindex-YpCvBp/run.mjs trash-proof-green
node /tmp/tockteam-trash-capture-20261008.noindex-K2dez3/run.mjs capture
node /tmp/tockteam-trash-capture-20261008.noindex-K2dez3/run.mjs regression-postcapture
node /tmp/tockteam-trash-capture-20261008.noindex-K2dez3/run.mjs typecheck-postcapture
```

These recorded commands are evidence, not permission to rerun old scopes or launch an app. Input/clocks must be reopened and checked for a new run.

## Screenshot and Cleanup

The screenshot is an isolated renderer preview, **not full-app styling**. It visibly says “Trash Actions — Simulated Responses” and “files are never moved or deleted.” The captured state shows Callback Count **4**, Last Callback **Current**, and Root Mount **1**.

- Canonical built-in dark theme, no selected skin; root/body skin attributes absent.
- Emulated viewport **1512 × 949 CSS pixels**, DPR **2**; PNG **3024 × 1898**. Actual inactive window **1366 × 994** on non-main display **52**, so this is **not native-fit evidence**. DOM focus was emulated; the user’s foreground app and cursor were not controlled.
- Owned guard run `3a8c1c43-a37f-4128-ac2a-c2297e163b0a`, root PID **3670**, explicitly stopped with no remaining recorded processes. Inspection PID **3344** was also stopped. Capture finalizer PID **4858** was checked absent.
- Source, helper, and capture receipts respectively checked **457/367**, **380/297**, and **370/292** recorded PIDs/groups absent; fixtures were empty. These are recorded-actor checks, not proof of unknown descendants or global containment. A separate peer’s missing-PID cleanup gap is not accepted here.
- Protected tuples were unchanged: source **3,277**, helper **3,281**, readonly capture **3,283**, with exact peer-owned exclusions documented in their scopes. Main’s non-owned bytes and existing Open/Finder/web behavior were preserved. HEAD stayed `41bee1024197498ee72003fc43717959c2c72b22`; the index stayed empty. No root build, staging, installation, Gallery, CodeGraph, old-publication, or Git/index mutation occurred.

Published screenshot:

```
/Users/taowang/projects/tockteam/.beads/reports/2026-10-08-raycast-trash-actions/open-actions-preview.png
```

Published proof:

```
/Users/taowang/projects/tockteam/.beads/reports/2026-10-08-raycast-trash-actions/proof.json
```

Actual readonly capture return:

```
/tmp/tockteam-trash-capture-20261008.noindex-K2dez3/actual-source-return.json
```

## Still Unverified

Actual native Trash/recovery, filesystem identity races, full Desktop routing/Main/IPC, installed runtime, the pinned real-extension matrix, full SDK options and callback-identity behavior, React/product quality gates, other appearances, and human visual acceptance remain open. The remaining compatibility families—including application-specific opening, OpenWith, PickDate, richer SDK/native/menu/provider behavior, and final release gates—are not removed from the goal. Neither Beads issue nor Goal was closed by this checkpoint. Restart Electron only after a separately authorized product build; this private preview did not refresh the running product.
