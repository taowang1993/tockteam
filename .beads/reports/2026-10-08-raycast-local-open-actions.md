# Raycast Local Open Actions — Simulated Response Checkpoint

## Scope

Continues `tockteam-qwzg.8.9.17` and `.18` under the full Raycast Goal. This independently written `@raycast/api` 2.0.3 / pinned Tinycast checkpoint does **not complete compatibility**. No Tinycast implementation or artwork was copied.

`open()`, `Action.Open` and `OpenAction` now accept bounded local file/folder targets through private, owned requests. Browser actions and Detail website links remain HTTP(S)-only. The screenshot uses **simulated file-opening responses**: no file, application or Finder window was opened.

## Verified Behavior

- Public string targets support absolute and relative filesystem paths and bounded local `file:` URLs. Targets normalize to canonical absolute UTF-8 paths; unsupported schemes, remote file authorities, malformed Unicode, NUL, excessive lengths and application-specific opening fail explicitly. Callbacks retain the original target string, not the normalized path.
- Paths and callbacks stay private to the approved child/Host boundary. The inert renderer receives labels, shortcuts and opaque action handles, not filesystem targets or callable extension code.
- Existing originating asynchronous context, original session/revision, current action and one-effect guards remain required. Ambient work, fields, Back, forged or stale requests and second effects cannot acquire file-opening authority. Closing or timing out the owner rejects late acknowledgement without callback replay; another healthy action can recover.
- The finite Main helper checks target availability, proof-mode denial, action lease and live window/menu ownership before dispatch. It awaits `shell.openPath` and treats its empty result as acknowledgement; nonempty or rejected results fail without leaking the target. Source/fake checks exercise files, folders, links, owner loss and asynchronous cancellation. They do not execute the complete product Main or open files.
- The actual first-party public API child/current Manager/inert-renderer preview exercised six simulated requests: initial Host refusal, current file-URL action, legacy folder action, direct API folder call, intentional asynchronous callback failure and recovery. Four successful callbacks, one retained root, Command-O activation, pending/duplicate guards and hidden targets were observed. Renderer errors, unexpected requests and actual native calls were all zero.

## Confirmed Findings

**Total: 2 confirmed source findings, both fixed; 0 unresolved confirmed findings in this bounded checkpoint.**

1. **P2 — Leading-Whitespace URIs Fell Back to File Paths.** URI-like values with leading whitespace could be interpreted as relative filesystem targets instead of being rejected. Impact: an unintended local-file request. Affected path: `src/trusted-raycast-compat-api.ts`. Fixed by rejecting leading-whitespace URI prefixes; the public matrix failed 1 of 30 checks before the fix and then passed 30/30. Native behavior remains unverified.
2. **P2 — Canonical-Path Validation Called the Wrong Resolver.** The new check collided with an existing readiness resolver named `resolve`, rejecting legitimate file requests. Impact: valid local actions failed. Affected path: `src/user-raycast-manager.ts`. Fixed by aliasing the path resolver as `resolvePath`; the canonical-path public regression failed before the fix, and final focused/regression checks pass.

## Fresh Verification

Each wrapper below launches the pinned staged Node 24.20.0 binary for its actual checks. Full child argv, source pins, exit codes and cleanup records are included in the published proof.

```text
node /tmp/tockteam-local-open-source-20261008.noindex-IHwn9B/run.mjs local-initial-red
node /tmp/tockteam-local-open-source-20261008.noindex-IHwn9B/run.mjs local-host-red
node /tmp/tockteam-local-open-source-20261008.noindex-IHwn9B/run.mjs local-initial-canonical-red
node /tmp/tockteam-local-open-source-20261008.noindex-IHwn9B/run.mjs local-uri-whitespace-red
node /tmp/tockteam-local-open-source-20261008.noindex-IHwn9B/run.mjs local-final-green
node /tmp/tockteam-local-open-source-20261008.noindex-IHwn9B/run.mjs regression-final
node /tmp/tockteam-local-open-source-20261008.noindex-IHwn9B/run.mjs typecheck-final
node /tmp/tockteam-local-open-source-20261008.noindex-IHwn9B/run.mjs compile-private-main
node /tmp/tockteam-local-open-preview-20261008.noindex-PGdjBv/run.mjs local-proof-red
node /tmp/tockteam-local-open-preview-20261008.noindex-PGdjBv/run.mjs local-mode-red
node /tmp/tockteam-local-open-preview-20261008.noindex-PGdjBv/run.mjs local-proof-green
node /tmp/tockteam-local-open-preview-20261008.noindex-PGdjBv/run.mjs prepare
node /tmp/tockteam-local-open-preview-20261008.noindex-PGdjBv/run.mjs capture
node /tmp/tockteam-local-open-preview-20261008.noindex-PGdjBv/run.mjs regression-postcapture
node /tmp/tockteam-local-open-preview-20261008.noindex-PGdjBv/run.mjs typecheck-postcapture
```

- Public API/Host/canonical-path/URI checks failed first. Final local-open source checks: **30/30**; source regressions: **383/383**, no skips.
- Helper command and mode checks each failed before implementation. Final helper checks: **3/3**; final post-capture scoped regressions: **386/386**, no skips.
- Focused TypeScript no-emit: source **27 roots / 408 files**, then helper **28 roots / 409 files**, zero diagnostics. This includes Main but is not the full repository gate.
- Private product Main/renderer compilation passed with no warnings in the source checkpoint; private fixture compilation and capture passed. Root product outputs were not built, staged or installed. Main's two owned additions and the two updated HTTP-test regions preserve all surrounding bytes. All fourteen previous command/renderer generator outputs and six prior fixture Main modes remain byte-for-byte identical. The shared Finder flow retains its inputs; no new native Finder or old-mode rendered acceptance is claimed.
- Source return protected 3,271 other file tuples and froze seven paths; helper return protected 3,277 other tuples and froze two paths. HEAD remained `41bee1024197498ee72003fc43717959c2c72b22`; the index remained empty.
- All three review references—security, simplification and performance—were applied. The parent viewed the screenshot. User visual acceptance remains pending.

Temporary verification setup corrections are not product findings: a generated test fixture's extra parenthesis and double-escaped negative inputs were corrected before accepting their results; an explicit local string type corrected a TypeScript narrowing diagnostic; an unavailable optional diff package was replaced with the standard diff command. No dependency was installed. The helper checkpoint had no setup failure. These checks do not establish SDK-wide behavior.

## Screenshot and Cleanup

The caption is **Local File Actions — Simulated Responses**. The screenshot shows **Callback Count** 4, **Last Callback** Current, **Root Mount** 1, a focused **Open Local File** button and current/legacy/API/error actions. Its body states that files and applications are never opened. No private target is visible.

- Verified **1512 × 949 CSS pixels**, **2×** scale and **3024 × 1898** PNG pixels; explicit dark scheme, no root/body skin attribute, and isolated settings seeded with no active skin.
- Geometry is **emulated**, not native-fit. The owned window was inactive at 1366 × 994, positioned at (1512, 96) on extended display 51. No main-display fallback or OS input occurred. This isolated component is not full-app styling acceptance.
- Owned guard `9d800712-cd8e-4769-8cf8-e2a5a4346b4e`, root PID 89844, was explicitly stopped. All five recorded guard processes and the Manager's child group were absent. Source/helper receipts verified **782 / 661 recorded PIDs** and **636 / 521 recorded groups** absent, with empty fixture directories. These receipts cover recorded actors only, not unknown descendants, global containment or an OS sandbox.

```text
/Users/taowang/projects/tockteam/.beads/reports/2026-10-08-raycast-local-open-actions/open-actions-preview.png
/Users/taowang/projects/tockteam/.beads/reports/2026-10-08-raycast-local-open-actions/proof.json
```

## Still Open

Actual file/application opening, observed native outcomes, application-specific targets, other URL schemes, Open With, Trash, Pick Date and the remaining Tinycast-supported APIs remain required and open. Product Main/IPC full-app behavior, final installed release, native-fit, real-extension matrix and human acceptance are unverified. Filesystem checks do not lock target identity against races or sandbox approved local programs.

No actual file/Finder/application effect, native dialog, clipboard, account, Keychain or OS input was used. No Gallery, Graph index, previous publication, root build/stage/install, Git/index mutation, push, issue closure or Goal closure occurred. Restart Electron only after an approved application rebuild; the installed application is unchanged.
