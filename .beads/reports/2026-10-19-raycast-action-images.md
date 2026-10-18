# Action Icons

Selected extensions now display supplied icons on ordinary actions and all ten convenience actions. The four existing convenience defaults remain available. Icons use the same approved-child image resolver and inert browser renderer as List/Grid artwork, with decorative leading images beside the action title. **Full ImageLike and handoff acceptance remain incomplete.**

## Resulting Behavior

The public adapter normalizes the selected extension's icon through the existing item-icon field mapping and removes the raw `icon` prop. Generic Action, CopyToClipboard, Open, OpenWith, ShowInFinder, Trash, OpenInBrowser, Paste, Push, SubmitForm and PickDate share this path. PickDate, OpenWith, ShowInFinder and Trash keep their already-declared defaults. This change does not add guessed defaults to other constructors. The bundled legacy branch returns its original fields and does not read previously ignored icon properties.

The child resolves Action image sources, appearance pairs, initial/decode fallbacks, tint and masks through the existing resolver. Rendering flags remain private to that producer. The Host independently validates Action image fields using the existing closed image packet, passive SVG/raster rules and unchanged receiving bounds. PickDate's closed property list adds only the shared image field set. Its callback, range and date checks remain in force. Existing per-resource, aggregate image/text/node/frame, action and stale-session controls apply.

The shared action-button decorator renders a 16-by-16 CSS-pixel, contained, non-interactive icon in rows, collection toolbars, standalone/selected Detail and Forms. The image subtree is decorative and the exact accessible action title remains separate. Shortcuts, destructive styling, callback identities and pending/outcome behavior are retained. A static optional inline element parameter in the shared image helper keeps button content in spans; its other callers retain their existing default container.

All eight appearances repaint through the existing image observer without replacing the focused action. Existing decode/fallback and session/disposal fences remain. Malformed image packets retain the button and show a bounded local placeholder and owned feedback. A valid patch clears only the icon's own feedback revision, preserving an unrelated action outcome even when its message text is identical. This establishes DOM behavior, not real keyboard, accessibility or native pixel fidelity.

## Confirmed Findings

**Total confirmed findings: 3, all fixed: two production/development findings and one verification finding. No unresolved confirmed findings.**

1. **P2 — Fixed: action icons were lost between the API and view.** In `src/trusted-raycast-compat-api.ts`, supplied ImageLike objects were discarded by primitive serialization, several convenience actions omitted the icon entirely, and raw icon strings were not rendered by `src/user-raycast-renderer.ts`. A real first-party public command reached ready with 15 correctly titled/handled actions but its custom Copy action lacked normalized image data. A corrected valid DOM fixture independently lacked artwork after button semantics passed. The adapter, child/Host admission and shared action-button decorator now carry and display these icons.

2. **P2 — Fixed: an intermediate implementation read ignored legacy icon getters.** At `e34a1a3c`, four convenience constructors evaluated `props.icon` before the legacy-mode guard. A throwing getter could therefore break previously working bundled code. The `48eac379` refinement passes the original props object and reads its icon only after the selected-extension guard. The new aliases regression checks ignored getters for Open/OpenInBrowser/Push and retention of raw icons where they were already supported. SubmitForm uses the same guarded helper. Independent review confirmed the correction.

3. **P3 — Fixed: the independent cleanup receipt initially omitted recorded groups.** The first receipt enumerated 13 groups while its 77-test log contained 37 diagnostic groups plus the runner. It omitted 25 diagnostic IDs, so it was not a complete inventory. The reviewer corrected the receipt without rerunning tests and checked all **38 unique groups** with signal 0; all returned `ESRCH`. Root also checks the complete diagnostic inventory in the cumulative cleanup. This was an evidence gap; no leaked process was confirmed.

The initial DOM fixture had an invalid PNG, unnecessary React-hook setup and an incorrect rendering-mode assumption; it is excluded from accepted behavior RED. The corrected fixture uses the existing CRC-valid PNG, canonical dark tokens and admitted action-panel structure. A preliminary private-handle regex was also corrected before the accepted public RED. A bitmap with the valid `template` mode is legal in the existing private packet; the initial contrary negative was a fixture error. Final browser and Host controls explicitly admit that case, while unknown modes, missing matching sources, unsafe SVG/data and caller-supplied private flags remain rejected. No shared image grammar was tightened to satisfy an incorrect test.

## Verification

Source commits: `e34a1a3c` and `48eac379ba13761c2416748e3d8444501a74ac04`; final tree `1473fb8a5fc789848c675664200169e785af88cd`. Nine source/test paths differ from `b42cbb08`. No dependency, lockfile, native, launcher or runtime notice changed.

Accepted actual public RED: `/tmp/tockteam-raycast-action-images-public-red.log`, **0/1**, missing normalized Copy image after ready and action title/shortcut/handle assertions. Accepted DOM RED: `/tmp/tockteam-raycast-action-images-dom-valid-red.log`, **0/1**, missing owning icon container after button semantics. The earlier DOM RED and intermediate matrix failure based on the invalid PNG/template assumption are setup evidence only.

Root focused selection: **111/111 passed**, exit 0, `/tmp/tockteam-raycast-action-images-focused.log`, root group **93504**. Direct compiler: **exit 0**, `/tmp/tockteam-raycast-action-images-matrix-typecheck.log`, root **93503**. Counts across selections overlap and are not additive.

The public fixture covers the generic action, all ten convenience constructors and four existing default-icon variants: **15 actions** with retained title, shortcut and private callback handles. It checks resolved primitive data, template flags, raster appearance/fallback/tint/mask fields and absence of raw icon props or fixture paths. The boundary file passes **2/2**: a real child positive control, a separately isolated forged Host positive packet, six malformed/forged negatives, and a two-icon public near-limit rerender versus four-icon overflow with no ready/patch. The two public/boundary files own and stop **11 child groups per selection**. Generated programs are syntax-checked before approved first-party fixture installation. No action's native callback or third-party extension ran.

The **7 DOM tests** cover List/Detail/Form placement, all-eight-theme in-place colors/focus, fallback retention and late decode rejection across appearance changes/patches/disposal, malformed packet recovery, the legal raster-template mode, identical-text feedback ownership, toolbar/selected Detail visibility, click/shortcut admission and pending/outcome recovery. The full retained image, action, date and Detail checks pass in the root selection.

Independent review used all three mandatory references: simplification, security/hardening and performance. It reviewed all nine paths and independently passed **77/77**, exit 0. Root checked all nine receipt hashes against current bytes and the saved Git tree. Manifest: `/tmp/tockteam-raycast-action-icons-review-48eac379.manifest.json`; log: `/tmp/tockteam-raycast-action-icons-review-48eac379.log`; corrected cleanup: `/tmp/tockteam-raycast-action-icons-review-48eac379.cleanup.json`. The reviewer did not rerun the compiler. No source finding remains.

Final broader selection: **1,905 passed, 27 skipped, 1,932 total, zero failed or cancelled**, exit 0, over **222 files**. Log: `/tmp/tockteam-raycast-action-images-final-broader.log`; prelaunch hashes: `/tmp/tockteam-raycast-action-images-final-broader-manifest.json`. All selected hashes match the saved source. This includes the earlier raw-color example test addition.

The shared minified image helper changes from **42,453 to 42,460 bytes**, **+7 bytes**, with **15 inputs**. The full view changes from **205,312 to 206,029 bytes**, **+717 bytes**, with **1,643 inputs**. Both have zero externals and no added inputs. The same esbuild options use `write: false`, and the service stops in finally. These are entry-bundle measurements, not whole-launcher size or native responsiveness. Receipt: `/tmp/tockteam-raycast-action-images-browser-graph.json`.

The private API retains **20 explicit inputs and five existing externals**, excluding the Color runtime, asset reader and artwork table. Its compiled SHA-256 is **5e452547447e2cd511c681ac9e2ef109c4548fdc9b6dd516302626a2e4a3cc2e**, identical in the focused and wider runs. The ledger now has **229 matching current source pins and 37 unique requirement groups**. The Tinycast reference and retained SDK2.0.3 declaration pins match. Audit: `/tmp/tockteam-raycast-action-images-source-audit.json`.

Installed React Doctor **0.9.18** ran directly on the five implementation files with no installation, supply-chain request or remote score. It reported no React projects and no diagnostics; **no score or score-regression result is established**. Log: `/tmp/tockteam-raycast-action-images-doctor.log`.

The cumulative available-record audit checks **650 logs, 28,981 recorded group IDs, 156 captured root groups, 144 wrappers and 82 worker PIDs**. All **1030 current diagnostic/receipt groups** and captured roots/wrappers/workers are stopped. **74 recorded temporary roots** are absent, and both new Action fixture prefixes are empty in Node's actual temporary directory. **44 historical numeric group IDs now belong to later processes**; prior owned processes were recorded stopped, these IDs are not current fixture custody, and they were not signaled. Unrecorded outer/helper wrappers, overwritten preliminary helper setup evidence, the unavailable historical107-group audit and earlier uncaptured package-manager setup incident remain excluded. Receipt: `/tmp/tockteam-raycast-action-images-cleanup.json`.

Exact accepted root checks:

```sh
NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node --test --test-concurrency=4 --test-timeout=90000 \
  tests/user-raycast-action-images-child.test.ts tests/user-raycast-action-images.test.ts \
  tests/user-raycast-action-image-boundaries.test.ts tests/user-raycast-action-aliases.test.ts \
  tests/user-raycast-action-submenu.test.ts tests/user-raycast-action-style.test.ts \
  tests/user-raycast-action-shortcuts.test.ts tests/user-raycast-action-push.test.ts \
  tests/user-raycast-form-date.test.ts tests/user-raycast-form-date-renderer.test.ts \
  tests/user-raycast-list-images.test.ts tests/user-raycast-grid-images.test.ts \
  tests/user-raycast-image-resource-fallback.test.ts tests/user-raycast-detail-renderer.test.ts
NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node node_modules/typescript/bin/tsc --noEmit
git diff --check
```

The wider run uses the existing direct-Node runner for all `tests/user-raycast-*.test.ts` plus five retained trusted contract files. No package-manager wrapper was used for this continuation.

## Remaining Acceptance

Only `tockteam-qwzg.8.23` closes at its bounded Action icon source/DOM/offline first-party-child scope. Full remote/Finder images, Grid accessories, other Detail/picker/EmptyView/markdown ImageLike, deprecated Brown, native color/locale/artwork fidelity, full searchable action-panel behavior and the remaining 37-group handoff stay open. Documented raw color examples have their separate test-only report.

This chat has no supported extended-display guard. No browser/Electron launch, user-app attachment, fresh display-inventory/refusal claim or screenshot was made. Source/JSDOM proof does not establish guarded native, signed-package, installed-app or human acceptance. The installed app is unchanged; restart Electron after a later verified build/install. No worktree, push, product build/stage/install, native/account/clipboard/Keychain/OS-input effect occurred. The full Goal and requirement-audit completion flags remain false.
