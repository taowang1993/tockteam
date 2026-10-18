# TockTutor Creation and Note-Link Commands

## Result

Task `tockteam-73cc`: implemented **New Folder**, **New Canvas**, **New Note to the Right**, and **Copy TockTutor Note Link**. The real isolated Desktop palette has **89 entries** (76 Workbench, 8 Desktop, 5 appearance). The research comparison now records **60 matches / 23 original-inventory gaps**, plus 4 supplementary gaps. Its original 83 captured labels are byte-identical to the frozen pre-task inventory.

Folder creation uses the active-vault Host owner and an existing parent. Canvas/note creation reuses exclusive document creation and existing pane/tab owners. The new Canvas opens an editable board. Other tabs and unsaved drafts remain intact. Copied local links use a registered vault ID, encode relative paths, and omit absolute vault paths and transient generations; unknown IDs do not select another vault. No agent-loop, profile, plugin-system, native IPC, or dependency expansion was added.

## Confirmed Findings

**Total Confirmed Findings: 1; Fixed: 1.**

1. **P2 — Isolated Typert analysis omitted two already-declared CodeMirror bindings.** Impact: the normal Workbench generator/typecheck/build failed with TS2307 for `@codemirror/lang-markdown` and `@codemirror/view`, plus a resulting TS7006. Affected path: `plugins/tocktutor/packages/tockteam-tocktutor-workbench/scripts/generate-typert.mjs`. Status: fixed by binding those existing packages in the temporary analysis workspace; no install, dependency, or runtime authority change. Verification: frozen before-next4 inputs reproduced the three diagnostics, then passed with the corrected helper; current standard nested typecheck/build and root build passed. The before snapshot contains an earlier Graph state, so it is not represented as the exact final Graph release or inferred from the graph peer's build.

No new confirmed application bugs remain in the four-command slice. The review applied the code-simplification, security/hardening, and performance references. The shared value dialog now selects its copy from an exhaustive small map instead of extending nested copy branches.

## Fresh Verification

- Vertical RED→GREEN: missing Runtime `createFolder`, missing registered-vault-ID selection, and each missing palette command. Folder path/collision/symlink/cancellation/stale-vault checks, encoded-link round trips, invalid-input/Escape/focus handling, creation conflicts, stale receipts, navigation during both creation and opening, clipboard failure/unavailability, and original-draft preservation are covered.
- `TMPDIR=/tmp/tocktutor-next4.noindex-LzN9N3/runtime-test-tmp node --test --test-concurrency=1 plugins/tocktutor/packages/tockbot-note-runtime/tests/*.test.ts` — **297/297**.
- `pnpm -C plugins/tocktutor/packages/tockteam-tocktutor-workbench exec vitest run tests/route-creation-palette.test.tsx tests/route-next-palette.test.tsx tests/route-theme-palette.test.tsx tests/route-gallery-palette.test.tsx tests/route-linked-panes.test.tsx tests/route-graph-reliability.test.tsx --environment jsdom --pool threads --maxWorkers 1 --no-file-parallelism --no-cache` — **116/116**.
- `node --test plugins/tocktutor/packages/tockteam-tocktutor-workbench/tests/folder-transport.test.ts plugins/tocktutor/packages/tockteam-tocktutor-workbench/tests/host-read-transport.test.ts plugins/tocktutor/packages/tockteam-tocktutor-workbench/tests/attachment-transport.test.ts tests/tocktutor-note-link.test.ts` — **31/31**.
- Focused root icon, skin, ref, Desktop policy, link, and capture-guard checks — **46/46**; three new capture-guard checks also passed directly.
- `pnpm run typecheck:tocktutor`, `pnpm run build:tocktutor`, `pnpm run build`, and `node scripts/tocktutor-build-manifest.mjs --check` — **exit 0**. After the final Canvas mode adjustment, the standard Workbench build/manifest refresh and nested typecheck were rerun successfully.
- React Doctor source-copy comparison: **2 errors / 113 warnings before and after**, no numeric score requested. Two changed diagnostics reflect the already-large route's updated complexity and the new creation-dialog reset added to the existing ownership-invalidation effect. They were triaged, not blindly refactored; stale mutation guards and focused tests remain intact. The baseline includes an earlier Graph state, not the exact final graph release.

## Guarded Desktop Proof

Reusable helper: `scripts/tocktutor-creation-palette-proof.mjs`. It read-only reuses the graph owner's released preparer/boot and capture helpers, keeps that helper and its frozen graph report unchanged, and owns its own inputs, four-file allowlist, checks, and transactional publisher. It copied the released closed private runtime into a fresh run, refreshed current Workbench/Desktop outputs and the new Runtime library, and verified actual full executable skin/Workbench bytes in the owned-origin resource. The pin is `@deepseek-ai/dsh` **0.1.2-rc.1**; the generic Electron executable is **42.3.0**.

Successful owned run: `c96a11ef-9e65-4ff5-9dab-543b56f58d79`, root PID **22677**, external display **44**. Placement evidence records the window visible and **not focused** at `(1512, 96, 1366, 994)`. HOME was preserved, mock Keychain and isolated user/app data were used, native shortcuts were disabled, and no user vault, personal clipboard, or existing app was attached.

The proof confirms real Host folder/Canvas/note creation; Canvas edit controls; right-side placement; unchanged original vault bytes and retained unsaved Source text; the encoded clipboard command output; and **89 rendered registrations**. Clipboard writes were intercepted only on the owned renderer, with no native clipboard reads/writes or restoration.

All eight Default/Navy/Jade/Ember × Light/Dark combinations passed shared-dialog focus, overflow, viewport, and contrast checks with system appearance opposed to app appearance. Four canonical captures use built-in dark, no root/body skin, **1512 × 949 CSS pixels at 2×**, and **3024 × 1898 PNG pixels**. Routes, inputs, visible content/modes, client identities, and errors are recorded. There are **zero runtime errors and zero unexpected failed requests**. Seven exact owned-origin `listTree` cancellations during creation are separately retained as superseded read-only refreshes, supported by the controller's `refreshTree` → `cancelTreeRefresh` behavior; other failures remain fatal.

`extended_display.stop` reported **24 recorded processes, stopped=true, remaining=[]**. Publication occurred only after that closure and manual inspection of the Canvas/right-side screenshots. Only these four new report-owned PNGs were published, atomically; no Gallery/Obsidian baseline was replaced.

```text
/Users/taowang/projects/tockteam/.beads/reports/2026-10-07-tocktutor-creation-palette-proof/proof.json
/Users/taowang/projects/tockteam/.beads/reports/2026-10-07-tocktutor-creation-palette-proof/creation-commands.png
/Users/taowang/projects/tockteam/.beads/reports/2026-10-07-tocktutor-creation-palette-proof/new-folder.png
/Users/taowang/projects/tockteam/.beads/reports/2026-10-07-tocktutor-creation-palette-proof/new-canvas.png
/Users/taowang/projects/tockteam/.beads/reports/2026-10-07-tocktutor-creation-palette-proof/new-note-to-right.png
```

Two earlier new-harness attempts were stopped completely and left unpublished. They failed because the harness omitted initial note selection and then treated intentional superseded tree reads as fatal. Neither is counted as passing proof or a confirmed application bug.

## Separate Unresolved or Unverified Work

- Root `pnpm run typecheck` still reports only the separately tracked, unowned `tests/tocktutor-gallery-palette-proof.test.ts:26` TS2554 (`tockteam-uykr`). It was not edited or adopted.
- The earlier broader palette/graph gate's three baseline-reproduced failures remain separate. The inherited trailing space on the Go to Tab registration is present in the before snapshot and was not rewritten just to hide a whole-file whitespace check.
- Full root/installed/SDK/release gates were not claimed. Broad wrappers have installer/shared-artifact side effects and were not substituted for focused checks in this dirty, multi-owner checkout. No raw Electron launcher, installed smoke, standalone browser, or foreground fallback was used.
- Native OS clipboard, actual OS protocol handoff, native shortcuts/window geometry, the earlier eight commands' complete rendered acceptance, and human visual acceptance remain outside this proof. CSS geometry is explicitly emulated on the guard-owned extended display.
- Inherited graph, Grid, gallery, other source WIP, and research assets remain owned by their respective operators. No Git stage/commit/push, worktree, or installed-app mutation was performed under the conservative session profile.

## Evidence Locations

```text
/Users/taowang/research/tutor/commands.md
/tmp/tocktutor-next4.noindex-LzN9N3
/tmp/tocktutor-creation-palette.noindex-oVKKlm/plan.json
/tmp/tocktutor-creation-palette.noindex-oVKKlm/cleanup.json
/var/folders/fv/18g6fp8n0xnbycsgy4zsj7f40000gn/T/pi-extended-display-u39iSc/placement.json
```
