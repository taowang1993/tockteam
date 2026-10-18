# List Item Images

List.Item icons now reach the approved child, Host and browser through the existing bounded Grid image pipeline. The view gives them a 20-pixel leading slot, preserving captions, actions, selection and focus. **Full ImageLike and handoff acceptance remain incomplete.**

## Resulting Behavior

Public icons accept the existing asset/data/SVG/built-in/emoji forms, light/dark or one-sided sources, masks, tint and decode fallbacks. The approved child resolves resources to inert bytes and alone assigns built-in template flags. A finite mapping renames the existing image packet fields to icon fields; it does not create another loader. Host and browser independently validate the complete packet. Browser code receives no file paths, fetch authority or Host asset table.

SDK tooltip wrappers retain literal text, with a 512-byte bound and plain data descriptors. Null/undefined icons and nullable wrapper values produce no icon. Untipped artwork is decorative; a supplied tooltip is its accessible image text. The slot uses contain sizing. Existing plain rows retain their previous title layout, and icon rows give the title the remaining width. Invalid packets produce a bounded icon placeholder and owned feedback without replacing the row's text.

The existing theme observer and color cache repaint image tint and inline SVG palettes in place across all eight current appearances. Palette-only changes retain the selected decode fallback; a light/dark variant change starts that variant's primary. Existing generation, connection, session and disposal fences prevent late image errors from reviving old content. A corrected render clears its own image error while preserving unrelated action feedback.

This work retains the existing 64-KiB resource and collection/frame bounds, closed color grammar, source provenance and license notices. It does not establish remote/Finder sources, initial resource-resolution fallback, other surface ImageLike, native pixels or universal Raycast compatibility. The pinned Tinycast behavior reference and SDK 2.0.3 declaration hashes remain unchanged.

## Confirmed Findings

**Total confirmed findings: 2 verification-development findings, both fixed; 0 confirmed production findings and 0 unresolved findings.**

1. **P2 — Fixed: malformed negative fixture gave false rejection proof.** Before saving `tests/user-raycast-list-image-child.test.ts`, both authored negative command strings had an extra closing parenthesis. Their generic `Extension exited` result showed a syntax failure rather than the intended child/Host checks. All three direct-host programs now come from one generator, pass compile-only `node:vm.Script` checks, and share one installed first-party snapshot. The valid control reaches ready with exact bytes before the two malformed variants run. Corrected evidence asserts the exact child rendering-mode and Host projection rejection reasons. The negative claims in `/tmp/tockteam-raycast-list-image-child-proof-followup.log` and `/tmp/tockteam-raycast-list-images-final-child.log` are superseded; their positive 14-item fixture remains valid. Accepted root, independent and broader runs use the corrected source.
2. **P3 — Fixed: stale API input-count diagnostic.** `tests/user-raycast-action-aliases.test.ts` admitted the new nineteenth pure module but still described eighteen in its assertion message. Commit `5c3a7693` corrects the message. The final graph assertion verifies all 19 explicit inputs and five existing externals.

A test expectation initially looked for rgba() rather than the existing canonical hexadecimal SVG paint. Another test captured a detached pre-navigation node for its disposal check. Both test-authoring mistakes were corrected before the accepted run; they were not product defects. An initial helper test type-narrowing error and invalid React Doctor flag combination were also corrected in verification setup.

## Verification

Source: `4873bb8c`; diagnostic correction: `5c3a7693`; actual child/Host proof: `3af8248e`. Eight source/test paths differ from `c77d5e3f`. No dependency, lockfile, native or launcher source changed.

Root accepted focused selection: **123/123 passed**, exit 0, in `/tmp/tockteam-raycast-list-images-accepted-focused.log`. Direct repository compiler: **exit 0**, in `/tmp/tockteam-raycast-list-images-accepted-typecheck.log`. The six new List DOM tests cover bounded leading artwork, literal/nullable wrappers, decorative accessibility, all eight appearance palettes, same-row focus, arrow navigation, fallback retention, stale decode/disposal, independent packet abuse, live palette failure and feedback recovery. Existing collection/search/navigation/focus/action/Grid/build checks remain green.

The actual offline first-party child file passes **2/2**. Its main command renders **14 items**, covering the approved image forms and actual received primitive props consumed by the shared browser helper. The second test starts a separate valid direct-host command, then checks two otherwise-identical malformed packets in the same snapshot. The child rejects the forged private template flag with `Invalid caller-supplied item icon image rendering mode`; the Host rejects the orphan tint with `Invalid extension projection`. Neither bad command publishes ready or patch. Four child process groups are checked stopped in finally. No third-party extension was executed.

Independent review applied all three required references: simplification, security/hardening and performance. It reviewed all eight paths at `3af8248ed409fe0f7ff223ac2f1f02a7fc25074e`, tree `d9cb555aa570891521376bff4b2513ddf8e857a5`, and independently passed **25/25**. Root checked the receipt's eight hashes against current bytes and the reviewed Git tree. Receipt: `/tmp/tockteam-raycast-list-icons-review-cleanup-20261019-73960.json`; log: `/tmp/tockteam-raycast-list-icons-review-20261019-73960.log`. The reviewer did not rerun the compiler. No product findings remain.

Final broader selection: **1,863 passed, 27 skipped, 1,890 total, zero failed or cancelled**, exit 0, over **213 files**. Log: `/tmp/tockteam-raycast-list-images-final-broader.log`; prelaunch hashes: `/tmp/tockteam-raycast-list-images-final-broader-manifest.json`. Root/wrapper: **73481/73453**. All selected hashes match. Counts overlap across selections and are not additive.

The isolated minified Raycast view grows from **198,890 to 200,485 bytes**, **+1,595 bytes**, with **1,640 to 1,641 inputs**, zero externals. The reused Grid image helper remains **42,415 bytes, 15 inputs**, zero externals. Identical esbuild options use `write: false`; the service stops in finally. The measured source still matches the accepted source. This is entry-bundle size evidence, not whole-launcher size or native responsiveness. Receipt: `/tmp/tockteam-raycast-list-images-browser-graph.json`.

The private API has **19 explicit inputs and five existing externals**, excluding the Color runtime, asset reader and artwork table. Its compiled SHA-256 is **fe82ff00b2eb5debf8d6a13c6b78daac71a21a9ba155200ffeb52caf0cfd770f**. Existing runtime licenses remain retained; broader packaging/build-contract checks pass. The ledger retains **216 matching source pins and 37 unique requirement groups**. Audit: `/tmp/tockteam-raycast-list-images-source-audit.json`.

Installed React Doctor **0.9.18** ran against the five changed implementation files without installation, supply-chain requests or remote scoring. It returned no React projects and no diagnostics; **it establishes no score or score-regression result** for these private-runtime API and DOM files. The compiler, source review and actual first-party/DOM checks provide the stated evidence. Log: `/tmp/tockteam-raycast-list-images-doctor-files.log`.

The cumulative available-record cleanup checks **547 logs, 25,172 diagnostic group IDs, 59 captured root groups, 54 wrappers and 55 worker PIDs**. All **879 current verification diagnostic groups** and captured roots/wrappers/workers are stopped; all **45 recorded temporary API roots** are absent. New List fixture prefixes are empty. **26 historical numeric group IDs now belong to later processes**; their earlier owned processes were already recorded stopped, and no surviving current fixture owns them. They were not signaled. Unrecorded outer wrappers, the historical unavailable 107-group audit and the earlier uncaptured package-manager setup incident remain excluded. Receipt: `/tmp/tockteam-raycast-list-images-cleanup.json`.

Exact root checks:

```sh
NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node --test --test-concurrency=4 --test-timeout=90000 \
  tests/user-raycast-list-images.test.ts tests/user-raycast-list-image-child.test.ts \
  tests/user-raycast-action-aliases.test.ts tests/user-raycast-grid-content.test.ts tests/user-raycast-grid-images.test.ts \
  tests/user-raycast-collection-renderer.test.ts tests/user-raycast-action-shortcuts.test.ts tests/user-raycast-field-focus.test.ts \
  tests/user-raycast-navigation-renderer.test.ts tests/user-raycast-search-dropdown-renderer.test.ts tests/user-raycast-build.test.ts
NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node node_modules/typescript/bin/tsc --noEmit
git diff --check
```

The broader run reuses the existing direct-Node runner with a prelaunch hash manifest, selecting `tests/user-raycast-*.test.ts` and the five retained trusted-Raycast contract files. No package-manager wrapper was used in this continuation.

## Remaining Acceptance

Only `tockteam-qwzg.8.19` closes at its bounded source/DOM/offline-child scope. Remote/Finder and initial resource-resolution fallback, other collection/accessory/Detail/action/picker/markdown ImageLike, full Color formats/Brown and the rest of the 37-group handoff remain open. Source and JSDOM checks do not establish native pixel/gamut, real keyboard/accessibility, signed-package, installed-app or human acceptance.

The next source task, `tockteam-qwzg.8.20`, starts with an actual first-party reproduction for a missing approved primary asset and a valid fallback. That behavior is not established by this decode-fallback checkpoint.

This chat has no supported extended-display guard. No browser/Electron launch, user-app attachment, fresh display-inventory/refusal claim or screenshot was made. The installed app is unchanged; restart Electron after a later verified build/install. Coordinated product build/stage and the permitted installed smoke remain open.

This continuation used direct Node/compiler checks and authorized private first-party fixture packaging. It performed no product build/stage/install, worktree, push, actual native/account/clipboard/OS-input or Keychain operation. The full Goal and requirement-audit completion flags stay false.
