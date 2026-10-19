# TockTutor Implementation Audit — October 19, 2026

Read `.agents/references/tocktutor.md` in full and reviewed the current implementation against its composition, ownership, filesystem, native-action, assistant, import/export, and browser contracts. This is a source and automated-behavior review, not fresh acceptance of every native feature or every historical parity claim.

All three review references were applied: code simplification, security and hardening, and performance optimization. Remedies preserve Cordis/DSH composition, the sole Runtime writer, Desktop authority, current package identities, and existing storage formats. No dependency or permission boundary was weakened.

## Confirmed Findings

Total: **11 confirmed findings**, including nine product defects and two test-suite defects. Ranked by severity. The verification section records the final gate results separately.

1. **P1 — A superseded request could overwrite or append to an existing note.** After awaiting an existing-file read, the inbound request proceeded to write even if navigation, editing, or vault switching had withdrawn its authority. Affected path: `plugins/tocktutor/packages/tockteam-tocktutor-workbench/src/route.tsx`. Fixed by checking dispatch/vault ownership before the write. Source regressions cover both policies, all three withdrawal boundaries, and successful requests. Verification: `pnpm exec vitest run tests/route-dispatch-races.test.tsx tests/canvas-edge-endpoints.test.tsx --environment jsdom --maxWorkers=2` passed 15/15; the overwrite failure was reproduced before the fix.

2. **P2 — Failed proposal storage left an approvable phantom proposal.** A failed stage had already mutated the live queue; subsequent persistence could revive it after restart. Affected path: `plugins/tocktutor/packages/tockteam-tocktutor-assistant/src/index.ts`. Fixed by serializing staging with persistence, hiding unpublished stages, withdrawing the exact failed pending proposal, and persisting corrected live state. One bounded compensating save handles failure after publication; a later queued save repairs state even if compensation also fails once. Verification: `node --test tests/settings-context.test.ts tests/proposals.test.ts tests/approval.test.ts` passed 51/51 against real Runtime/DSH/storage fixtures, including before/after publication and restart cases. The phantom stage and after-publication durable record were reproduced before their fixes. Permanent storage failure remains an unknown durable outcome; this is not an arbitrary-crash atomicity guarantee.

3. **P2 — Search could pair new note bytes with an old revision and metadata.** A file changed between inventory and read could still be emitted using its inventory revision. Affected path: `plugins/tocktutor/packages/tockbot-note-vault/inspection.js`. Fixed by omitting mismatched revision pairs and reporting an incomplete scan with a bounded warning. Verification: `node --test tests/inspection-revision.test.ts` reproduced three failures, then passed literal, query, and related real-filesystem cases; a subsequent fresh search returns current bytes and revision. Runtime alias reads use the same logical-entry revision as inventory.

4. **P2 — A reveal authorization could be reused for another target.** Recovery recognized exact retries but otherwise proceeded with a changed path; concurrent attempts also lacked an early target reservation. Affected path: `plugins/tocktutor/packages/tockbot-note-desktop/src/host-actions.ts`. Fixed by binding the authorization before work, rejecting changed identities/targets/vaults, sharing exact pending retries, and retaining ownership until the actual native promise settles. Verification: `node --test tests/host-actions-replay-source.test.ts` passed 6/6 through a real Cordis gateway and controlled native seams, including abort-ignoring work and unload drainage. This does not prove an actual Finder transaction.

5. **P2 — A superseded split request could alter the newly selected layout.** A dirty-note save completed after newer navigation or vault selection, then the old request split the current pane. Affected path: `plugins/tocktutor/packages/tockteam-tocktutor-workbench/src/route.tsx`. Fixed by checking dispatch ownership after the save and before changing the session layout. Verification: source regressions reproduced the extra pane before the fix and pass after it; background browser proof is recorded below.

6. **P2 — Canvas edges could point at other edges.** The parser added edge IDs to the same set used to validate node endpoints, allowing a later edge to name an earlier edge as its source or destination. Affected path: `plugins/tocktutor/packages/tockteam-tocktutor-workbench/src/canvas.ts`. Fixed with a separate node-only endpoint set while retaining global duplicate-ID rejection. Verification: `tests/canvas-edge-endpoints.test.tsx` reproduced the invalid ready result and passed 3/3 after the fix, including valid endpoints and cross-kind duplicate IDs.

7. **P2 — Bear import planning rescanned every archive entry for every note.** This caused a synchronous Host pause at the converter's archive ceiling. Affected path: `plugins/tocktutor/packages/tockteam-tocktutor-import-export/src/formats/converters.ts`. Fixed by grouping assets by directory once, preserving original order and nested-prefix behavior. Behavior coverage verifies sibling notes with identically named attachments retain their own bytes and rewritten links. Before/after measurements and final checks are recorded below.

8. **P2 — Duplicate note titles caused another long planning pause.** The shared destination allocator restarted at suffix 1 for every colliding name, repeating path normalization and alias checks. Affected path: `plugins/tocktutor/packages/tockteam-tocktutor-import-export/src/formats/converters.ts`. Fixed with weakly keyed hints for each grow-only conversion set and normalized prefix/suffix family. This preserves the first available suffix, case/compatibility aliases, and the 10,000-candidate ceiling. Parent tests pass 20/20, including explicit suffixes, case-folded names, and compatibility-dot boundaries. The same-title full-plan benchmark fell from 32,661 ms to 142 ms on the same ambient Node version; raw measurements are linked below.

9. **P2 — Import could alter tags or turn them into other YAML types.** Filename sanitization changed Bear/Evernote tags such as `parent/child` and `a:b`; unquoted strings such as `#focus`, `true`, and `null` could become comments, booleans, or null values. Keep's normalized label tags could also become non-string values. Affected path: `plugins/tocktutor/packages/tockteam-tocktutor-import-export/src/formats/converters.ts`. Fixed with bounded, quoted tag strings, preserving existing length bounds and Keep label-to-tag normalization. Verification: parsed frontmatter reproduces the old failure and `node --test tests/formats.test.ts` passes 20/20 after the fixes, including punctuation, quotes, type-like strings, and truncation bounds.

10. **P2 — A browser test used the wrong runner.** `button-hints.test.ts` imported Vitest but was selected by Node's `*.test.ts` command and omitted from the component `*.test.tsx` command. Affected path: `plugins/tocktutor/packages/tockteam-tocktutor-workbench/tests/button-hints.test.tsx`. Fixed by a byte-identical rename into the existing component runner. Verification: the focused component test passes and the full suite now reaches component execution.

11. **P2 — Current contracts were blocked by stale test fixtures.** Native owner props, Workbench Remote namespaces, palette contributions, tree descriptors, initial empty-pane state, note-creation menu rendering, and editor gutter settings had changed while several tests still expected previous contracts. Affected paths: native `tests/client-actions.test.ts` and Workbench `tests/{assistant-panel,editor-adapters,loader-composition,native-actions,remote-client,review-panel,route,route-client}.test.*`. Fixed the fixtures and assertions to exercise the current APIs; retained strict malformed-transport rejection checks. Focused fixtures, packed Loader composition, and type checks passed. No production validation was relaxed.

## Review Coverage

- Aggregate/package pins, conditional exports, Desktop profile/bundle ordering, browser injections, build/staging manifest, and Web/TUI exclusion.
- Runtime generation/root binding, bounded inventory and reads, aliases, exclusive writes, cancellation rechecks, drafts/snapshots/trash/link rewrites, watcher lifetime, persistent-index ownership/authentication/protocol/progress, and standalone inspection/tool output contracts.
- Workbench route/session/document lifecycle, editors and Markdown boundaries, dispatch, Base/Canvas, search/graph, properties, embeds/attachments, and browser persistence.
- Native gateway/client authorization, retry/lifetime behavior, print/export embeds, microphone/selection seams, and main-window versus pop-out boundaries.
- Assistant context/read adapters, permissions, child lifecycle, proposal persistence, approval/replay/deadline handling, and reviewed-write continuation.
- Import/backup planning and publication, archive/converter inputs, passive configuration, and Web Clip fetch/Reader/clip boundaries.

Coverage combines current source, focused risk-driven tracing, tests, and real Runtime/DSH checks. It does not imply every branch was manually read or every user workflow was driven in Electron. Historical reports were context, not fresh proof.

## Verification

The final full workspace command passed all **2,624 tests**, including Workbench 453 Node tests and 1,247 component tests, assistant 179 Node tests and 13 component tests, Runtime 301 tests, import/export 125 tests, and aggregate eight packed Loader/client tests. It ran after all source fixes with the reviewed Node binary first on PATH:

```sh
PATH="$PWD/.stage/node-runtime/bin:$PATH" VITEST_MAX_WORKERS=2 pnpm run test:tocktutor
pnpm run typecheck:tocktutor
pnpm run build:tocktutor
node scripts/tocktutor-build-manifest.mjs
```

The entire serial chain exited 0. All final product logic was in place before these gates; generators and builds ran serially. The affected converter suite also passed independently (20/20). The earlier full run passed 2,621 tests before the three final tag/collision test additions.

Root `pnpm run typecheck` and the five-file source/route/watcher/parity/diagnostics check passed (28/28), with the latter using staged Node 24.20.0. Root caller authorization/channel/bridge/abort checks passed 20/20. Root build and `pnpm run build:dsh` also passed; DSH uses the prebuilt integrity-pinned npm assembly. Frozen installation and later package checks legitimately relinked dependencies and rebuilt the linked TUI/native tooling; generated diffs were inspected, and dependency versions/lockfiles were preserved.

The bounded Web smoke passed with launch-token/cookie admission, namespace/write rejection, Host/client composition, settings persistence, workspace Git, and a real PTY command. Its launched root PID 22459 and process group were verified absent after cleanup. Full staging restored Node 24.20.0 / SQLite 3.53.4; shared-checkout staging custody was coordinated with the Raycast owner.

After the final rebuild, a quick-stage refresh passed; its root PID 36297 was verified absent. All six changed module payloads match their staged copies byte-for-byte and import successfully using staged Node 24.20.0. The four focused manifest/packaging contract checks passed. [Gate results and source hashes](2026-10-19-tocktutor-implementation-audit/gates.json) and [staged payload hashes](2026-10-19-tocktutor-implementation-audit/staged-payloads.json) preserve the exact checked scope.

`node scripts/tocktutor-workbench-dispatch-proof.mjs` passed three rendered route scenarios: dirty-save cancellation before split, read cancellation before overwrite, and a valid append. The proof asserts the actual Live Preview seat, active note tab/Unsaved state, scoped headings, exact fixture bytes, and one-pane layout. It records 1512 × 949 CSS pixels, device scale 2, 3024 × 1898 PNG pixels, inline and computed dark color scheme, and no skin on document/body. Browser errors are empty. The parent reran the final harness after adding a fail-closed process-census assertion: root PID 27111, eight browser identities tracked, all stopped and independently rechecked. Its PNG hash exactly matches the reviewed earlier capture. Three allowlisted files per run were published transactionally, with hashes in [publication.json](2026-10-19-tocktutor-implementation-audit/parent-check/publication.json). The [screenshot](2026-10-19-tocktutor-implementation-audit/parent-check/workbench-dispatch-proof.png) and [proof](2026-10-19-tocktutor-implementation-audit/parent-check/proof.json) are isolated component evidence, not canonical Obsidian comparison or Electron acceptance. Existing comparison galleries were untouched.

React Doctor ran against the changed route: score 79, 48 warnings. The broader changed-file scan reported no new lint issues but exhausted its maintainability budget. This is not a fully baselined clean React Doctor gate; retained architectural warnings were not rewritten during correctness fixes.

Performance follow-up: with 6,666 distinct-title notes (19,998 archive entries), the reviewer measured the prior asset lookup loop alone at 2,341 ms versus the full optimized planner at 134 ms. These are different work scopes, not an exact speedup ratio. A parent rerun with identical titles exposed an additional collision-allocation pause: asset lookup 4,627 ms, optimized-assets/full planner 32,661 ms, 2,493,106-byte archive, 13,332 planned files. After collision repair, the parent reran the exact same archive on ambient Node 24.22.0: full planner 142 ms; a separate staged Node 24.20.0 run measured 138 ms. See the [fixture description](2026-10-19-tocktutor-implementation-audit/benchmark-fixture.json), [before](2026-10-19-tocktutor-implementation-audit/bear-before-collision.json), and [ambient after](2026-10-19-tocktutor-implementation-audit/bear-after-collision-ambient.json). These are single runs on a shared machine, not isolated throughput guarantees. The fixtures exercise converter limits; the engine still enforces its separate 5,000-file reviewed-plan ceiling.

Initial frozen installation and parity validation passed (122 observed checklist rows; 108 historically proven capabilities; zero ledger gaps). The parity validator checks evidence structure and existence, not fresh native behavior. Initial Runtime suite passed 298/298 and standalone vault suite passed 99/99.

The first unbounded component run had two editor timeouts. Both files passed a focused rerun (53/53). The full passing workspace run used `VITEST_MAX_WORKERS=2`; no test timeouts or assertions were weakened.

The broad root `pnpm test` run returned 4,234 total / 4,052 passed / 137 failed / 45 skipped. This is not a green root gate. It used ambient Node 24.22.0 / SQLite 3.54.0, while Raycast's reviewed cache requires staged Node 24.20.0 / SQLite 3.53.4. The separate owner reported its canonical 329-file Raycast source run passed 2,649 total / 2,622 passed / 27 skipped with unchanged test hashes. That report does not replace this audit's own root result. The retained raw log is `/tmp/tocktutor-review-root-tests.log`.

Other root failures included profile dependency and stylesheet fixture drift, TockTutor gallery/content/hash/provenance assertions, and a manifest check taken before the final rebuild. Existing gallery files were preserved: this task did not authorize replacing historical screenshots or rewriting their acceptance assertions. These failures are separate unresolved verification concerns, not additional confirmed product bugs. Final focused source/composition/manifest results are recorded separately.

One unverified source concern remains: `createCanvasFileNode` accepts drive-style and dot-segment labels despite its vault-relative comment. The board displays the value and does not open that path; no user-impacting read/write or navigation was established. It was left unchanged and is not counted as a confirmed bug.

Proposal persistence failure regressions drive ordinary TockDriver staging through the shared persistence helper. Normal bound-agent staging is covered separately, but there is no dedicated failed bound-agent save/follow-up-mapping regression. This is a coverage limit, not an additional confirmed bug.

Real Electron/native-window, installed-app, print/PDF, picker/microphone, and full release acceptance remain unverified here. The required isolated extended-display launcher is unavailable in this tool session; no foreground or alternate native launch was used. The background browser harness verifies the actual route and editors with controlled Remote/storage seams, not Electron IPC or real vault persistence.

## Checkpoints

- `e28bdaed` — browser runner and current route fixtures.
- `118c1802` — scanner, cancelled dispatch, Canvas, unpublished proposal, and remaining fixture fixes.
- `5e398667` — native reveal retry binding and lifetime regressions.
- `f4ccf76a` — tag preservation, archive asset grouping, and bounded collision allocation.
- `c6d00ae7` — final generated payloads, build manifest, and bounded browser proof harness.
- This report, reference updates, and allowlisted evidence are saved in the final documentation checkpoint.

No push or deployment was performed. Restart Electron after rebuilding to load the updated Workbench and Host behavior.
