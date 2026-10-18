# TockTutor Base and Support Commands

## Status

**Source implementation and focused checks passed; acceptance is incomplete.** `tockteam-u2kf` remains open. This is not Root Markdown, Graph, installed, full-SDK, release, or human visual acceptance. No screenshots were published, no gallery entries were changed, and no files were staged, committed, or pushed.

The four approved commands are **Insert New Base**, **Open Help**, **Show Release Notes**, and **Copy Diagnostics**. Existing editor-tools, Graph, Raycast/Tag5, saved settings, and user work remain preserved.

## Behavior and Owners

- **Insert New Base** reuses the existing Base creation and Markdown insertion owners: create a separate `.base`, embed it in the current note, retain the current tab/editor and draft, and reject insertion if the originating selection/mode/owner changes while creation is pending. Undo removes the embed, not the created file. Creation and insertion failures report the appropriate partial outcome. Live Preview uses the existing ephemeral `AuthoredSourceStep` only for this discrete insertion.
- **Open Help** and **Show Release Notes** use local, bounded content and the shared `@tockteam/ui` Dialog/Button primitives. No network, additional theme system, or new styling owner is introduced.
- **Copy Diagnostics** uses the existing Desktop palette, metadata APIs, and clipboard. An explicit allowlist includes app/version/platform, appearance/known skin, runtime readiness/bundled count, and preview presence. Note text, local paths, raw logs, credentials, profiles, URLs, and plugin names are excluded. Failure feedback does not expose bridge errors; dismissed/unmounted requests cannot write a late result.
- No Host, IPC, filesystem, workspace, process, or plugin authority was added. Desktop/browser ownership and React singleton boundaries remain unchanged. Package, lockfile, bin, installer, SDK, AGENTS, skin catalog, and gallery changes were not performed in this slice.

Implementation owners: `plugins/tocktutor/packages/tockteam-tocktutor-workbench/src/{route.tsx,markdown-palette.ts,live-preview-editor-runtime.tsx,support-dialog.tsx}`, `src/{client.ts,tocktutor-diagnostics.ts,tocktutor-diagnostics-command.tsx}`, `client.d.ts`, and `plugins/sidebar/src/client/tocktutor-route.ts`.

## Fresh Verification

Fail-first logs and process-group receipts are retained in the private evidence directory below. Base creation, Help/Release, diagnostics UI/privacy, known-skin allowlisting, native Live Preview history, and the proof's native Source-document reader each received failing checks before their fixes.

- Final focused workbench regressions: **11 files, 152 passed, 1 explicitly skipped**. The unfiltered predecessor ran 150/151 and failed the inherited `keeps all 65 commands discoverable` expectation against 87 options; that unrelated expectation was not edited.
- Final privacy/capture/publication/ref guards: **27/27 passed**. An additional shared-shadcn run had **32 passed, 1 failed** overall: its pre-existing literal `<TooltipContent>New Note</TooltipContent>` expectation does not match the inherited button-hint implementation. No shared controls or old tooltips were changed to silence it.
- Final owning workbench `tsc --noEmit`: exit 0. Owning declaration/client build: exit 0. Root `scripts/build.mjs`, manifest write and manifest check: exit 0.
- Final Root `tsc --noEmit`: **exit 2**, solely `tests/tocktutor-gallery-palette-proof.test.ts(26,63): TS2554`. The owning diagnostics test's cast was corrected; the unrelated gallery test was left untouched.
- The scoped React Doctor invocation returned exit 0 but inspected **zero projects**. It is not meaningful lint/score/no-regression evidence; no quality pass is claimed from it.
- No full Root test suite, installed smoke, installer, full SDK, package changes, or new dependencies were used. Full Root gates are not green.

Exact final test commands, with their owning working directories:

```sh
# /Users/taowang/projects/tockteam/plugins/tocktutor/packages/tockteam-tocktutor-workbench
node node_modules/vitest/vitest.mjs run tests/route-insert-base.test.tsx tests/route-support-commands.test.tsx tests/desktop-diagnostics.test.tsx tests/route-editor-tools.test.tsx tests/editor-tools.test.tsx tests/editor-writing-preferences.test.tsx tests/route-palette-actions.test.tsx tests/route-writing-palette.test.tsx tests/route-graph-queries.test.tsx tests/route-graph-color-groups.test.tsx tests/route-graph-reliability.test.tsx --environment jsdom --no-cache --configLoader native --maxWorkers 1 --no-file-parallelism -t '^(?!.*keeps all 65 commands discoverable).*'
node node_modules/typescript/bin/tsc --noEmit

# /Users/taowang/projects/tockteam
node --test tests/tocktutor-diagnostics.test.ts tests/tocktutor-support-proof.test.ts tests/tocktutor-editor-tools-proof.test.ts tests/tocktutor-writing-palette-proof.test.ts tests/tocktutor-creation-palette-proof.test.ts tests/tocktutor-capture.test.ts tests/ui-ref-contract.test.ts
node scripts/build.mjs
node scripts/tocktutor-build-manifest.mjs --write
node scripts/tocktutor-build-manifest.mjs --check
node node_modules/typescript/bin/tsc --noEmit
```

## Isolated Desktop Evidence

Three generic Electron instances were launched only through `extended_display` on non-main display 51, with owned loopback CDP endpoints, isolated app/profile/vault data, mock keychain, preserved HOME, no foreground control, and explicit full-tree stops. Independent PID probes confirmed absence of all recorded descendants: **33, 45, and 37 PIDs** respectively. Every bounded Node/compiler/test/proof process group has its own absence receipt. Captures stopped before 06:40Z; the last app stop followed the 06:35:48Z failure.

The second and third attempts checked real separately created Base bytes, exact authored Source bytes, unchanged original vault note bytes, retained native editor/tab identity, and native undo/redo. The default dark, unskinned Help/Release/Diagnostics flows passed opening, successful diagnostics feedback, dismissal, and editor-focus checks. All four canonical allowlisted images were privately captured at **1512 × 949 CSS pixels, 2× scale, 3024 × 1898 PNG pixels**, with route `/tocktutor/comparison.md`, Source mode, dark document color scheme, no root/body skin, fonts, current loaded client bytes, and no runtime errors/failed requests recorded at capture time.

However, **every run has `checksPassed: false` and `publication: false`**. Attempt 1 found a verifier DOM-text assumption: Base preview widgets are not authored Markdown evidence. Attempt 2 stopped when appearance testing attempted the palette while Settings remained open. Attempt 3 reached **Default/Light Open Help**, measured all sampled text contrasts at least **4.9004:1**, verified in-dialog focus and bounded geometry, then timed out on the post-dismissal focus condition. The remaining theme/skin matrix and narrow/outside-dismissal checks were not completed. No baseline was refreshed and no failed-run image was published.

These are partial real Desktop observations, not native shortcut/system clipboard proof. The clipboard interceptor was confined to the owned renderer and did not read or write the system clipboard. Focus emulation and CSS geometry emulation are recorded in the proof; actual OS focus and human appearance acceptance remain unproven.

## Review

**Confirmed product findings: 0. Confirmed verifier findings: 2**, both fixed but the complete browser batch remains unverified:

1. **[P2] Display widget text is not Source-document bytes.** Impact: an otherwise correct Base embed failed the authoring assertion. Path: `scripts/tocktutor-writing-palette-proof.mjs`. Status: replaced the support-only reader with the same pinned CodeMirror DocTile-to-view seam used by `EditorView.findFromDOM`, read-only and fail-closed; fail-first regression plus final guards passed. Other writing/editor-tools recipes retain their previous reader.
2. **[P2] Settings must dismiss before opening the note palette.** Impact: the appearance loop waited for a palette still blocked by its modal. Path: `scripts/tocktutor-writing-palette-proof.mjs`. Status: explicit Escape, hidden-Settings assertion, and note-editor focus added; the next run reached Default/Light Help. Later focus restoration still needs investigation.

Unresolved/unverified concerns, not counted as confirmed product bugs: the appearance-loop post-dismissal focus timeout; uncompleted all-skin/narrow checks; Root type/test gates and ineffective React Doctor scope. These prevent approval. All three review references were applied: simplification (reuse canonical owners, no broad refactor), security (existing authority, input ownership, explicit diagnostic privacy), and performance (bounded content/diagnostics, no new dependency or performance claim).

## Frozen Ownership and Return Evidence

Production source remained at the 06:10:14Z checkpoint. Later changes are limited to the owned shared verification helper, owned test additions/cast correction, and the final root build's generated manifest/byte-identical `host.d.ts` metadata effect. The original **437 byte-identical build metadata-tuple effects** remain fully enumerated rather than discarded or restored. Existing package/bin/install metadata effects from the admitted Graph handback remain acknowledged and preserved. The final census records hashes, modes, sizes, mtimes, ctimes, unchanged HEAD, and empty index; the matched frozen SourceTree is separate. A full resource-return message is the release event, not the deadline or this report.

Private evidence, fail-first/final logs and actor receipts:

```text
/tmp/tocktutor-next-four.noindex-nNRqtb
```

Last unpublished Desktop proof and explicit cleanup:

```text
/tmp/tocktutor-support-proof.noindex-3LAjSp/writing-proof.json
/tmp/tocktutor-support-proof.noindex-3LAjSp/cleanup.json
```

Matched final return records (written after this report is frozen):

```text
/tmp/tocktutor-next-four.noindex-nNRqtb/final-return-census.json
/tmp/tocktutor-next-four.noindex-nNRqtb/final-source-tree.json
/tmp/tocktutor-next-four.noindex-nNRqtb/final-return.json
```

The preserved Graph report stays incomplete/unpublished. Root Markdown integration, Raycast/Tag5 adoption, package permission, installed/full-SDK/release proof, and user visual acceptance are not granted by this slice. Restart Electron only after the source changes and remaining checks have been accepted; an installed build was not updated here.
