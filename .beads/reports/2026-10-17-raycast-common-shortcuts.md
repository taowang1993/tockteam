# Raycast Common Shortcuts

## Scope

Task `tockteam-qwzg.8.9.29` now provides all **17** `Keyboard.Shortcut.Common` names for user-selected commands, with deeply immutable macOS/Windows records and modifier arrays. The original six mutable bundled values remain exactly unchanged. The selection is made once at SDK module load, after the child identity is set.

Goal `83d73689-0364-417f-818a-3d869ecd1bd6` remains active and incomplete. This is not a full action-panel, Windows-runtime, real native-effect, product Main or installed compatibility claim.

The 17 names are pinned by the inert SDK 2.0.3 declaration. The tuple values were independently encoded from the official **unversioned** Keyboard documentation, not checked against an executable SDK runtime or Tinycast implementation. Retained document SHA-256: `677e849b358e36eb3b7298b993eaeede5f42ea8852c4b1f6c2427a53129c3b30`. Its appended remote agent instructions were ignored.

## Implementation and Review

The prescribed data/test work was delegated to a single native Luna writer. Workflow `9dcd99bb-113d-4a16-8d85-9b9df4e25bf8`, child `d3c6d1e6-5582-4189-8030-405c6283f5e6`, completed. Parent read the full result, source and tests; no supervisor requests remained. The worker changed only the two allowed new files and the API import/Keyboard selection. Parent normalized those two API edits back to baseline SHA `ef9d06f8811f08b9e69d71ced3173d76c50ff23ae4348923f4d081365adb4538`; all **188** other parent source pins matched on handback.

Worker public RED: **1 pass / 2 fail**, then final **3/3** GREEN; focused no-emit and whitespace checks passed. Actual terminal tool output was inspected, not only the worker's prose. Its intermediate focused-search failure was changed to a selected-row test; parent did **not** treat that narrower test as proof of normal search-field interaction.

### Confirmed Finding

Total confirmed findings: **1**, fixed and verified. All three review references—simplification, security/hardening and performance—were applied by parent.

1. **[P2] The native-editing guard discarded documented command gestures.** In `src/user-raycast-renderer.ts`, any Cmd/Ctrl combination with C/X/Y was treated as ordinary text editing, so **Command–Shift–C** could not invoke Copy from the normally focused search field. The parent public DOM regression failed on **Copy** before the fix. Key classification now uses exact platform editing gestures, protects native editing/paste/redo/Cocoa editing/caret behavior, and allows actual command combinations. Modified up/down can invoke declared actions from primary single-line collection search while richer controls retain their navigation. Browser zoom remains native even when an extension declares a matching action. New search/form/zoom checks and the final owned browser flow pass.

The missing/wrong selected-mode Common data was the requested feature gap, not counted as another review finding. A test that initially placed more than four item actions behind the renderer's existing inline-item cap was corrected to use actually visible collection-wide controls; it does not waive the still-open complete action-panel/paging requirement.

## Source Verification

Final composite: **266/266**, actual exit **0**, no skips. It adds common-shortcut API/data, the expanded action-shortcut tests and reusable proof checks to the prior 245 application/collection/Form/Detail/navigation/date/Open With/appearance/exclusion checks.

Focused parent commands:

```sh
NODE_DISABLE_COMPILE_CACHE=1 node --test --test-isolation=none --test-timeout=10000 tests/user-raycast-action-shortcuts.test.ts tests/user-raycast-pick-date-renderer.test.ts tests/user-raycast-collection-renderer.test.ts
```

**51/51**, exit **0**.

```sh
NODE_DISABLE_COMPILE_CACHE=1 node --test --test-isolation=none --test-timeout=10000 tests/user-raycast-shortcut-proof.test.ts tests/user-raycast-action-shortcuts.test.ts
```

**18/18**, exit **0**. The new common fixture helper had a separate meaningful missing-export RED before implementation. Its emitted CommonJS is parsed and contains no Clipboard/open/filesystem/subprocess operation.

Focused TypeScript **6.0.3**: **6 roots / 239 files / 0 diagnostics**. Script syntax and scoped whitespace checks pass. Root `NODE_DISABLE_COMPILE_CACHE=1 pnpm run typecheck` still exits **2** on the same **15 unrelated TockTutor/Graph diagnostics in six test files**; no repair or waiver.

```text
/var/folders/fv/18g6fp8n0xnbycsgy4zsj7f40000gn/T/tockteam-common-shortcuts-source.noindex-8GKXmm
```

The first delegated invocation was rejected before launch because the parent omitted its fenced workflow script. No run/child or source mutation resulted. API SHA/new-path absence/index/branch/HEAD and the existing partial diff were captured, then the same native protocol was corrected. No alternative executor, helper/permission repair, worktree or external agent was used.

## Actual Command and Rendered Proof

The reusable helper remains under `scripts/user-raycast-common-shortcuts-proof.mjs`, reusing the existing action-preview builder, Main/IPC/renderer, Tailwind, Playwright, state/PNG and publication helpers. Only a first-party private command executed.

Final preparation producer **20273** exited **0**. Preparation owner `18a58ff5-795d-40cd-bbd7-6c5de4bf052d` stopped **7** recorded processes, none remaining.

```text
/var/folders/fv/18g6fp8n0xnbycsgy4zsj7f40000gn/T/tockteam-common-shortcuts-ui-v2.noindex-m1kENp
```

- Owned ID `a332302e-7526-4d83-ae87-49653d5ec26e`, root **20627**, child **20709**, display **102**. Loaded runner matched `bc8306519f374e15840dcb9cef9a0cb30b51bb5a73fd9145c338b9890264642a`.
- Capture client actual exit **0** was collected before inspection. All **17** common records were dispatched as synthesized app-scoped DOM key events against the current actual child/Manager/renderer. These are explicitly **not physical/native keyboard evidence**.
- Three safe app-scoped Playwright keyboard samples exercised **Command–Shift–C** from primary search, a focused Form field and after recovery. The full loop, unchanged search/field text, callback error without fabricated success, recovery and one root mount passed. Final callback count **20**.
- Host/native-effect requests, browser runtime errors and unexpected requests were **zero**. No Clipboard API was called; these actions increment first-party counters, not the clipboard. No OS-level input or user-app attachment occurred.
- Every published capture verifies **1512 × 949 CSS / DPR 2 / 3024 × 1898 PNG**, built-in dark, no root/body skin, loaded fonts and the launcher's sans class. Geometry is emulated on the extended-display window, not native-fit geometry.
- Supported STOP recorded **20627, 20629, 20630, 20631, 20709**, `remaining: []`. Manager close alone was not accepted as whole-tree evidence.
- All **192** source/input pins matched before exclusive allowlisted publication. Final proof records STOP as a transcription of the public return, not a raw persisted SDK ToolResult. Native/installed/full-app/human acceptance remain false.

```text
/Users/taowang/projects/tockteam/.beads/reports/2026-10-17-raycast-common-shortcuts/common-shortcut-search.png
```

```text
/Users/taowang/projects/tockteam/.beads/reports/2026-10-17-raycast-common-shortcuts/common-shortcut-form.png
```

```text
/Users/taowang/projects/tockteam/.beads/reports/2026-10-17-raycast-common-shortcuts/common-shortcut-error.png
```

```text
/Users/taowang/projects/tockteam/.beads/reports/2026-10-17-raycast-common-shortcuts/proof.json
```

All images were inspected. Human acceptance is pending.

The first preview `ui.noindex-sbu2x7` failed its font assertion before publication because the new wrapper omitted the owning launcher font class. This was fixture setup, not a product regression. It was corrected by reusing the launcher's `font-sans` class and CSS source, without changing product styles. Owner `c856ecf9-181c-428e-b2dc-e8b8e6d1fd58` stopped **6** recorded processes, none remaining. Its partial outputs remain unpublished; its actors/clocks were not reused.

## Remaining Work and Boundaries

The complete searchable action-panel UI, inline-action caps, ImageLike/icon support, remaining SDK/native/menu/PKCE/installer behavior and final installed real-command matrix remain open. Windows tuples are verified as data only; Windows support is not claimed.

The shared CSS edit still awaits the user's permission; no answer is inferred from worker-completion messages. Filter Lucide/static-utility/all-theme follow-up `.8.7.12` remains separate. No protected CSS, unrelated source/generated files, index, commit, push, global settings/tools, user clipboard, account, credentials, Keychain, active app or shared product build/stage/install was changed. The running Electron product is not refreshed; restart it after the coordinated final build is ready.
