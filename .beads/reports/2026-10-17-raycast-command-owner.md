# Same-Extension Desktop Command Ownership

## Result and Scope

`tockteam-qwzg.8.13.4` completes the finite same-extension Desktop integration at source commit `a5e807b6`, with additional cancellation coverage in `bc991fd1` and foreground no-view replacement coverage in `39b6ea30`. Approved first-party SDK callers now use the actual Desktop command owner rather than a controlled-provider-only dispatch seam. `UserRaycastManager` remains the sole child engine.

**The expanded Raycast plan and parent `.8.13` are not complete.** Multiple installed identities, explicit inter-extension permission/resolution, ordinary root-search arguments/fallback, generic menu/refresh scheduling, remaining SDK/native behavior, final Desktop/installed composition and human acceptance remain open. No third-party execution, native effect, account access, clipboard/Keychain change, installed update or push occurred.

## Behavior

- The installer authenticates the enabled approved bundle, target command, digest and declared inputs before source retirement. Explicit namespace fields must identify the same installed extension and declared owner/author; they never select source authority.
- Foreground replacement stops its prior group before starting a new one. Explicit background no-view work can start while its source remains visible. At most two user-installed command slots are tracked, including startup and retirement.
- Eight **pending transactions**, not permanent command ancestry, bound recursive unresolved startup handoffs. Eleven separately ready user-driven commands remain usable; a real ESM top-level-awaited chain stops at eight unsettled commands.
- The Manager announces the actual target session. Main-owned launch information supplies its mode, title and subtitle without changing saved primary selection or passing target argument/context values to the renderer.
- A committed same-lane handoff may retire its caller. It does not invent a successful receipt into that retired context. Background acknowledgement follows actual start, not completion.
- Native/read adapters capture each runtime's mode. Another active menu cannot authorize a foreground runtime after its window is gone. Menu actions now include their own session identity.
- Primary arguments stay explicitly primary-owned and editable; passwords clear on handoff. Target form drafts, metadata, focus and control identity remain separate. Old frames/action failures cannot replace the new screen.
- Owner loss, disable, removal, recovery and application shutdown drain the lanes. Cancellation during held retirement starts no replacement and never exceeds the two-slot ceiling. Failed cleanup retains custody and blocks new commands until retry succeeds.
- Public failures are finite and sanitized. A failure before child creation still produces visible terminal feedback; a ready view no longer retains startup progress.

## Confirmed Findings

**Total: 9 confirmed findings, all P2 and fixed in this slice; 7 product/ownership issues and 2 proof-harness issues.** Three were independently reported; the others were parent-discovered regressions. Findings are separate from missing features and environment-blocked gates.

1. **P2 — A foreground adapter could borrow another menu's lifetime.** Impact: a closed foreground owner could remain eligible for a Host native/read operation. Affected: `src/main.ts`. Fixed by captured per-command policy; the original public factory check failed RED, and seven legacy factory fixtures now bind immutable view/menu contexts while an unrelated global menu remains active. Verified by the focused adapter tests and complete user-Ray­cast suite.
2. **P2 — Target handoff named an invented session.** Impact: displayed startup identity differed from the actual target child. Affected: `src/user-raycast-command-owner.ts`, `src/user-raycast-manager.ts`. RED compared handoff/ready IDs; fixed through the actual Manager session callback. Real-child and visible proofs verify matching identities.
3. **P2 — Pre-child target failure could leave no visible terminal result.** Impact: retiring a caller followed by missing runtime bytes left the screen without a target outcome. Affected: `src/user-raycast-command-owner.ts`. Missing-child-module check failed RED; fixed with a sanitized target-start failure and complete retirement.
4. **P2 — Fresh target subtitles could be lost before primary state arrived.** Impact: an already approved target's startup metadata was ignored while the new panel awaited its first management-state read. Affected: `src/user-raycast-renderer.ts`. Deferred-state check failed RED; current target identity now admits its own bounded subtitle independently of that pending primary read.
5. **P2 — Completed switches accumulated a permanent busy limit.** Impact: the ninth ordinary SDK switch failed even with one live slot and no pending transition. Affected: `src/user-raycast-command-owner.ts`. Independent finding; reproduced RED. Removing permanent depth and bounding pending transactions made both eleven-ready-command and eight-unsettled-startup tests pass.
6. **P2 — Required primary inputs became inaccessible after handoff.** Impact: a cleared required password or fresh required text could not be entered before reopening the primary. Affected: `src/user-raycast-renderer.ts`. Independent finding; retained/fresh-panel checks failed RED. Removing the hiding branch keeps the existing named primary editor usable without retiring the target or borrowing its values.
7. **P2 — Ready targets retained startup feedback.** Impact: a rendered usable view still said Starting Command. Affected: `src/user-raycast-renderer.ts`. Found in the first partial visible pass, reproduced RED, fixed by clearing only that status on accepted view readiness. The published capture contains no stale startup status.
8. **P2 — The proof omitted a required per-session application-read dependency.** Impact: its first valid open failed before any child was created. Affected: `scripts/user-raycast-command-owner-proof.mjs`. Independently reported and reproduced in the guarded run. Fixed with an explicit rejecting fixture provider; the new test invokes the generated Main factory's actual provider binding. No native lookup was substituted.
9. **P2 — Asynchronous Host predicates advanced the proof prematurely.** Impact: the capture could move on before background completion. Affected: `scripts/user-raycast-command-owner-proof.mjs`; installed Playwright poller inspected at `coreBundle.js:25611`. Fixed by explicitly awaiting bounded Host reads and actual successful terminal outcomes, not metadata requests. The regression supplies immediate metadata but a terminal outcome only on the third read. Legacy-proof auditing remains separately open as `tockteam-qwzg.7.1`; historical evidence is not silently revalidated.

The initial main-factory missing-launch callback was the intended feature RED, not an additional bug. Wrong import-error wording, an initial strip-only test syntax error, missing ancestor preparation pins and seven stale VM fixture contexts were setup corrections, not additional product findings. The 15 unrelated type diagnostics and gated checks are not counted as bugs in this slice.

## Verification

Final focused command — **58 passed, 0 failed/skipped**:

```sh
NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node --test --test-isolation=none --test-timeout=20000 tests/user-raycast-command-owner-*.test.ts tests/user-raycast-argument-main.test.ts tests/user-raycast-command-metadata-main.test.ts tests/launcher-renderer-contract.test.ts
```

Completed user-Ray­cast selection — **1,178 passed, 0 failed, 26 explicitly gated skips, 1,204 total; 108.037 seconds**:

```sh
env -u TOCKTEAM_OWNED_CHECK_ROOT NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node --test --test-concurrency=4 --test-timeout=30000 tests/user-raycast-*.test.ts
```

This supersedes the earlier incomplete 120-second wildcard as a completed selection, not as native-gate acceptance. The first completed run exposed seven VM contexts missing the newly captured `command` parameter. Updating those fixtures preserved their original denial/native-fake assertions and strengthened unrelated-menu isolation; the subsequent full selections passed. Counts above overlap and are **not additive**.

`pnpm run typecheck` remains exit 2 with **15 unrelated diagnostics** in six TockTutor/Graph test files, none in the changed scope. They remain an unwaived shared-checkout barrier. `react-doctor . --verbose --diff` exited 0, 100/100, but scanned only five selected files; it is not a whole-repository or imperative-renderer quality certificate. Root `pnpm test`, product build/stage and installed smoke were not run.

The three-pass independent review used `openai-codex/gpt-6-astra` with high thinking. The final source-only verdict was **OK with notes, zero unresolved/new findings**. Reviewer and parent applied all three review references: simplification, security/hardening and performance. The reviewer executed no tests, GUI or native operations. Subsequent changes were six VM fixture-context updates, test-only retirement cancellation/foreground no-view coverage and deletion of an unused proof environment assignment; parent-reviewed, not retroactively attributed to the independent review.

## Guarded Visible Evidence

Published evidence:

```text
/Users/taowang/projects/tockteam/.beads/reports/2026-10-17-raycast-command-owner/proof.json
```

Representative canonical dark capture:

```text
/Users/taowang/projects/tockteam/.beads/reports/2026-10-17-raycast-command-owner/command-handoff-builtin-dark.png
```

- Actual first-party source → background → foreground-target execution through unchanged selected production Main constructor/state/open/mutate/close, production preload/IPC/guard, Manager and inert renderer. The inactive fixture window controller and rejecting application provider are explicit substitutions; this is **not full Desktop composition**.
- Eight canonical palettes: built-in dark/light and Navy/Jade/Ember dark/light, each against opposite system appearance and reduced motion. Canonical dark has no root/body skin; the isolated app seeds dark/no-skin settings. All captures verify **1512 × 949 CSS, 2×, 3024 × 1898 PNG**, exact route/content/mode and no renderer Node access.
- Sixteen explicitly allowlisted screenshots: background and handoff per palette. The proof was published last through the existing exclusive publication helper; original unpublished proof remains unchanged and hash-linked.
- Twenty-four real first-party command children and eight actual successful background terminal outcomes. Source remains visible after background acknowledgement, then is retired before its sibling view takes ownership. No source-resumed marker, native effects, unexpected requests or runtime errors.
- Target fields preserve draft/control/focus during metadata updates; required primary input remains editable. Narrow 320-CSS-pixel target bounds were checked. Minimum subtitle contrast **4.8329:1**, field focus contrast **11.7380:1**.
- Owned run `42a973fa-61fa-40da-afb0-1dadc52ab4d3`, root **21314**, display **107**, runner revision `bc8306519f374e15840dcb9cef9a0cb30b51bb5a73fd9145c338b9890264642a`. Window placement remained non-main and unfocused. **32 recorded processes stopped, remaining `[]`**. All 24 software child PIDs matched native birth records and fresh PID/group ESRCH checks. STOP evidence is explicitly parent-transcribed from tool output, not described as independently recorded by the capture script.
- All **474 frozen source pins** matched immediately after STOP; loaded/compiled inputs matched at publication. Later cancellation tests do not alter captured production inputs. Selected Main bindings were independently compared to source commit `a5e807b6` despite 11 preserved unrelated Main additions.

Private final evidence, including original clocks, preparation/capture inputs and post-stop audit:

```text
/var/folders/fv/18g6fp8n0xnbycsgy4zsj7f40000gn/T/tockteam-command-owner-committed.noindex-Ew5mnr
```

Failed/historical runs remain separate and unpublished: `visible.noindex-GgRtF3` (root 10495, four recorded processes stopped, missing fixture dependency); `verified.noindex-ofuTHv` (root 12032, nine stopped, premature asynchronous wait). The earlier successful root 15053 run was retained privately (32 stopped) and not mixed into the published proof. Display inspection root 3080 also stopped (three recorded processes). No active app/delegate remains.

## Custody and Remaining Gates

Only owned hunks were committed. The inherited Main Desktop-window-command additions, launcher button-hint changes and unrelated TockTutor/Graph/source/generated work remain untouched and unstaged. No user profile, credentials, Raycast handler, DSH composition or existing data root was changed.

Parent `.8.13`, expanded `.8` and release `.7` remain open. Native dialogs (`.8.3.11`), provider/account prerequisites and the existing Linear cleanup gate remain blocked or unverified under their original authority. Native-menu parity, multiple installs/inter-extension permission, generic refresh, preferences/feedback/full API ledger, real-command matrix, notices, full root checks/build/staging, final Desktop/installed proof and human acceptance are not supplied by this leaf. Do not restart the user's Electron or update its installation as part of this preview; restart is appropriate only after the coordinated final build is ready.
