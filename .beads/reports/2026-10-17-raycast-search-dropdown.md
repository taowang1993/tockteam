# Raycast Collection Search Dropdowns

## Status and Scope

`List.Dropdown` and `Grid.Dropdown` now share an owned, directly callable implementation, including **Item** and **Section**. Task: `tockteam-qwzg.8.7.11`.

This is one verified behavior slice, not completion of the full Tinycast target. Goal `83d73689-0364-417f-818a-3d869ecd1bd6` remains active and incomplete. Product Main composition, the installed application, the final real-command matrix and human acceptance are not established by these previews.

## Behavior

- Controlled values override defaults and do not emit an initial change. Uncontrolled fields choose a valid remembered/default value or the first section-aware option, including options that arrive later. Their initial owned notification occurs once, after the control is admitted, and is not replayed by mounted **Back**.
- Opt-in **storeValue** uses the existing private Cache, scoped by extension, command and field identity. Cold reopening restores a matching choice. Replacing List with Grid remounts the uncontrolled field; this is distinct from returning to an already mounted screen.
- Search/filtering, section headings, loading, empty and no-match states use the existing field transport and acknowledgement queue. Search does not become collection search or native-action authority.
- The popup mounts at most 64 visible choices per page and searches all admitted choices; the live fixture contains 131. Keyboard opening, selection, Escape, composition handling, pointer selection and paging preserve the search's first-responder ownership.
- Failed changes are visible and recoverable. Retired controls, screens, owners and sessions cannot transfer edits or actions. A valid collection-wide action can wait for its own filter update without borrowing a retired DOM button.
- Form controls and collection filters share `src/user-raycast-fields.ts`; there is no parallel plugin, permission, styling or event system. Bundled List dropdown behavior remains unchanged.
- `scripts/build.mjs` now includes the shared field source in launcher CSS scanning. The shared product build was not run.

No Tinycast implementation, generated runtime or artwork was imported. The behavior reference and pinned official SDK declarations were used as references only.

## Confirmed Findings Fixed During Development

Total confirmed findings: **10**, all fixed and verified at the scoped checks below. These were issues in the developing implementation, not ten newly discovered released-product bugs. All three review references—simplification, security/hardening and performance—were applied.

1. **[P2] Native pointer selection could re-enter painting and lose the edit.** In `src/user-raycast-fields.ts`, browser focus moved onto a choice that a pending update then removed. The live flow failed to reach its rejected-change result and encountered DOM replacement errors. Options and paging now retain query focus; painting moves focus off an option before replacing it. The focused pointer regression and final native-browser flow pass.
2. **[P2] Closed popups could intercept unrelated actions.** In `src/user-raycast-fields.ts`, the author-level flex utility overrode Chromium's native hidden styling. The live **Switch to Grid** click was blocked by a supposedly closed choice. An owned minimal Chromium probe confirmed `hidden: true` with computed `display: flex`; explicit display control fixes it. The final browser flow asserts closed visibility before initial use and after **Back**, then clicks through successfully. JSDOM did not reproduce this CSS-origin behavior, so its initially passing test is not claimed as RED.
3. **[P2] A queued action lost its still-current handle during its own filter patch.** `src/user-raycast-renderer.ts` tied post-edit admission to the old toolbar DOM node. A meaningful regression failed with zero action events after an owned redraw. Initial activation still requires the actual connected control; post-queue checks now require the same current screen and an actually visible current toolbar handle. Success, removed-handle/screen/owner refusal, and detached-button refusal after acknowledgement pass. The final live push/back flow passes.
4. **[P2] Every collection patch detached the active filter.** `src/user-raycast-renderer.ts` removed the accessory before restoring focus, interrupting composition and creating extra blur/focus work. A mutation-observer regression failed. The live accessory row now remains attached through owned patches; the regression and browser checks pass.
5. **[P2] An initial notification could be permanently skipped while an action was pending.** `src/user-raycast-renderer.ts` attempted initialization only during projection. It now retries after owned action acknowledgement and field-queue completion, setting its guard before enqueueing. The focused RED/GREEN check and live List-to-Grid remount pass.
6. **[P2] Mounted Back could replay the initial notification.** `src/user-raycast-renderer.ts` did not retain the accessory's initialization state with its mounted screen. That state is now saved/restored with query state. The focused regression and live unchanged callback count/root mount pass.
7. **[P2] A successful retry left a rejected edit's old error visible.** `src/user-raycast-renderer.ts` retained stale field-error feedback after the corresponding edit succeeded. It now clears only that acknowledged error. The focused RED/GREEN and live rejected-choice/recovery checks pass.
8. **[P2] Hover replaced its own pointer target.** `src/user-raycast-fields.ts` rebuilt choice nodes on highlight movement. Highlight changes now update the current finite controls without replacing them. The target-identity/query-focus regression and browser flow pass.
9. **[P2] Large choice sets mounted an unbounded visible popup.** `src/user-raycast-fields.ts` initially mounted every option button. Finite pages now contain at most 64 choices while search covers all admitted choices. The 131-choice regression and live last-choice search pass.
10. **[P2] Production CSS discovery omitted the extracted field source.** `scripts/build.mjs` did not scan the new control module. The source-list/CSS regression failed before adding it. The current focused build-source check passes; this is not a claim that a shared product build or installed package passed.

The missing public Grid export and invisible List accessory were requested feature gaps. Setup failures, a mistaken expectation that List-to-Grid preserves an unmounted uncontrolled component, and a test that sent an ignored crossed-session patch instead of closing the owner are not counted as product findings.

## Final Focused Verification

**238/238**, actual exit **0**, no skips:

```sh
NODE_DISABLE_COMPILE_CACHE=1 node --test --test-isolation=none --test-timeout=10000 tests/user-raycast-application-lookup-child.test.ts tests/user-raycast-application-lookup-manager.test.ts tests/user-raycast-application-lookup-contract.test.ts tests/user-raycast-applications.test.ts tests/user-raycast-native-applications.test.ts tests/user-raycast-native-applications-main.test.ts tests/user-raycast-open-with-api.test.ts tests/user-raycast-open-with-proof.test.ts tests/user-raycast-application-open-proof.test.ts tests/user-raycast-collection-renderer.test.ts tests/user-raycast-navigation-renderer.test.ts tests/user-raycast-detail-renderer.test.ts tests/trusted-raycast-effect-callback.test.ts tests/user-raycast-search-dropdown-api.test.ts tests/user-raycast-search-dropdown-renderer.test.ts tests/user-raycast-search-dropdown-build.test.ts tests/user-raycast-form-renderer.test.ts tests/user-raycast-pick-date-renderer.test.ts
```

Focused TypeScript **6.0.3**: **9 roots / 246 files / 0 diagnostics**, no emit. Roots are the SDK, child, Manager, renderer, shared field module and four new dropdown tests. Scoped whitespace checks pass.

Root `NODE_DISABLE_COMPILE_CACHE=1 pnpm run typecheck` still exits **2**, with the same **15 diagnostics in six unrelated TockTutor/Graph test files**. They were not changed or waived.

Installed React Doctor **0.9.17** was run against the three explicit SDK/DOM paths without a global update, network supply-chain scan or telemetry. It exited **0**, but selected **zero projects** and returned no score. It is not an effective feature lint/score gate; the source/behavior/type checks above are the actual checks.

Evidence:

```text
/var/folders/fv/18g6fp8n0xnbycsgy4zsj7f40000gn/T/tockteam-search-dropdown-source.noindex-RNWBeG
```

This contains final TAP/exit, final focused type result, root diagnostics, the ineffective Doctor result, and exact persisted parent-session STOP tool-result entries with source line/hash provenance. The latter are not manually reconstructed receipts.

## Actual Child Verification

The owned runtime suite passed **7/7** dropdown tests and **6/6** Open With regressions, each actual exit **0**. Dropdown job PID **6617** exited before its TAP was inspected. Coverage includes delayed/default/controlled choices, exact asynchronous field/query callbacks, extension/command-scoped cold storage, callback failure and retry, no native mutation grant, retired handles, mounted Back and pending-search owner close.

```text
/var/folders/fv/18g6fp8n0xnbycsgy4zsj7f40000gn/T/tockteam-search-dropdown-final.noindex-ZH3nF0
```

The nine relevant SDK/child/Manager/contract/cache/install/build/runtime-test inputs still match that run. Later changes were renderer/field/CSS/proof changes; the final visible proof below exercises those current components together with the actual first-party child.

Runtime owner `31bbe2b2-1f3d-455c-881f-d8ca3b0bbcc0`, root **6536**, returned supported STOP with **29** recorded processes and `remaining: []`. The persisted session entry was re-read; querying its retired ID later returned **Unknown owned launch ID**, not a new ownership grant. No old actor or clock was resumed.

## Final Rendered Proof

Preparation producer **10616** exited **0**. Its supported owner `a9d3374e-226e-4950-8276-1a2e433d278d` stopped **8** recorded processes, none remaining.

Accepted UI root:

```text
/var/folders/fv/18g6fp8n0xnbycsgy4zsj7f40000gn/T/tockteam-search-dropdown-ui-v5.noindex-0Us3nm
```

- Owned ID `c4b0f05a-ae82-4ae9-903a-2dcc634fea99`; root **10756**, display **102**, loaded runner `bc8306519f374e15840dcb9cef9a0cb30b51bb5a73fd9145c338b9890264642a`.
- The capture client attached only to the returned owned loopback endpoint and actually exited **0** before proof inspection.
- Actual first-party public API command, child, Manager and inert DOM renderer; private fixture storage. Keyboard search/selection, 131-choice paging/search, rejected callback and recovery, mounted Back, List/Grid remount and cold restored choice all passed.
- Runtime errors, unexpected requests and actual native-effect calls: **zero**. No user clipboard, application, file, account, credentials or settings were touched.
- Every published capture verifies **1512 × 949 CSS**, **DPR 2**, **3024 × 1898 PNG**, built-in dark, no root/body skin, loaded fonts and inherited sans text. Geometry is CDP-emulated on an extended-display window, not native-fit or installed-product evidence.
- Supported STOP recorded **10756, 10758, 10759, 10760, 10816, 10828**, `remaining: []`; both command births are included. Manager close alone was not treated as whole-tree evidence.
- All **185** pinned inputs matched before exclusive publication. Later changes only strengthened the DOM test; production source used by this UI proof was unchanged.

Only three allowlisted PNGs and final `proof.json` were published using `publishTrustedRaycastProofExclusive`. Existing destinations cannot be replaced, special files/symlinks are rejected, and proof is published last. The published proof identifies its STOP data as a transcription of the public return, not a raw persisted SDK ToolResult; its `nativeAcceptance` and installed/human acceptance flags remain false.

```text
/Users/taowang/projects/tockteam/.beads/reports/2026-10-17-raycast-search-dropdown/collection-filter-list.png
```

```text
/Users/taowang/projects/tockteam/.beads/reports/2026-10-17-raycast-search-dropdown/collection-filter-error.png
```

```text
/Users/taowang/projects/tockteam/.beads/reports/2026-10-17-raycast-search-dropdown/collection-filter-grid.png
```

```text
/Users/taowang/projects/tockteam/.beads/reports/2026-10-17-raycast-search-dropdown/proof.json
```

Images were inspected; human visual acceptance is pending.

## Failed Attempts and Remaining Gates

Failed captures remain unpublished and terminal:

- `ui-v2.noindex-7d79LM`, owner `9853cb30-66ad-45f1-bd77-6c33a42c3584`: missing rejected-choice result; native focus/repaint regression. STOP **5**, none remaining.
- `ui-v3.noindex-c0Fq3F`, owner `88f7a26f-fcfd-4d24-a77a-4682cbb65197`: focus/recovery stages passed, then no Back after the queued action. STOP **5**, none remaining.
- `ui-v4.noindex-rJV842`, owner `cea0ed20-377f-421a-a9ce-a2453a64083a`: push/back passed, then a hidden popup intercepted **Switch to Grid**. STOP **5**, none remaining.
- An inert CSS probe's `data:` launch request was rejected before launch. A separate supported **about:blank** owner established the Chromium CSS behavior; owner `bb7e695d-7433-4096-9d4f-8bdac2ef3fad` stopped **4**, none remaining. No guard was bypassed.

The prior source-only scouts remain inventories, not verification or signoff. Their `fd` EACCES workaround used explicitly authorized same-run direct reads; no helper, permission or executor was repaired or replaced.

The full plan still requires remaining forms/pickers, ImageLike/assets and metadata/icons, richer actions/feedback, preference editing, clipboard/selection, launch/context/metadata dispatch, generic menus/refresh, provider-approved PKCE and credential ownership, full product Main composition and final installed/matrix acceptance. Unrelated root type errors and sensitive-operation approvals remain separate gates. No full-scope/release claim follows from this slice.

No shared `dist` rebuild, staging, installed smoke, index/staging change, commit, push, global update, real third-party execution, user-app attachment or foreground/OS input occurred. Retired Graph work was not resumed. The running Electron app was not refreshed; restart it only after the coordinated final product build is ready.
