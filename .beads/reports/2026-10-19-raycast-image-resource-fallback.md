# Initial Image Resource Fallbacks

Grid and List now resolve a valid fallback when the primary approved image cannot be read. A missing optional fallback no longer discards a valid primary. Light and dark appearances resolve independently through the existing shared image pipeline. **Full ImageLike and handoff acceptance remain incomplete.**

## Resulting Behavior

The approved child resolves each primary/fallback pair before publishing the view. A separately admitted fallback replaces an unavailable primary once; it is not repeated as its own decode fallback. If the primary exists, any available fallback remains available for browser decode failure. An unavailable optional fallback is omitted. If neither resource resolves, the command retains the original primary error and publishes no ready or patch. Entirely unavailable artwork retains its existing command-failure behavior.

The private packet now permits an optional fallback independently for each appearance, while still requiring both primary variants. Every present fallback is validated as bounded inert image data. Rendering flags still require the matching source and the exact template marker. The child alone classifies built-in templates, including a built-in promoted from fallback. Tint, masks, color grammar, per-image byte limits, receiving-side primitive/frame limits, collection truncation and stale-session/decode fences remain in the existing shared pipeline. No field names, endpoints, browser resource authority or runtime dependency were added.

The underlying resource resolver remains unchanged. Traversal, linked files/directories, unsupported protocols and unsafe SVG remain rejected. Such a source can only be replaced with a separately admitted fallback; its path or bytes are never forwarded. Public source normalization still fills both appearances. The child then omits an unavailable optional fallback in either appearance.

## Confirmed Findings

**Total confirmed production findings: 1, fixed. No unresolved confirmed findings.**

1. **P2 — Fixed: missing primary image aborted a valid fallback view.** In `src/user-raycast-child.ts`, independent per-property resolution threw on the first missing primary asset before trying its valid fallback, causing Grid and List commands to exit without their view. The actual first-party reproduction failed both tests with `ENOENT` for `missing.png`. `src/user-raycast-image-assets.ts` now resolves each pair and returns an admitted fallback when needed; child serialization publishes only the resolved data and its classifier-owned flags. Both surfaces pass the expanded four-item fixture and the focused selection below.

The next TDD step exposed the old validator's paired-fallback assumption, which could not represent an unavailable optional fallback in just one appearance. The private packet rule was updated together with its child producer and independently validated at Host/browser entry. That intermediate RED is not counted as a second inherited bug. A new core test's `assert.throws` overload initially failed the compiler; replacing the undefined expected argument with `Error` fixed that test-authoring issue before the accepted checks. Neither is claimed as a separate production finding.

## Verification

Source commit: `f9de15268679ce564d24692d10925ae004c3991a`; tree: `0b0d47bd7c2a0b16c428356a076d710b409c8cb0`. Seven source/test paths differ from `58e3ee7b`. No dependency, lockfile, launcher or native source changed.

The initial actual-child RED is `/tmp/tockteam-raycast-image-resource-red.log`: **0/2 passed**, one intended `ENOENT` failure each for Grid and List despite a valid fallback. The initial fix passed both. The one-appearance fallback RED is `/tmp/tockteam-raycast-image-resource-partial-red.log`; the final accepted checks use the updated complete source.

Root accepted focused selection: **70/70 passed**, exit 0, in `/tmp/tockteam-raycast-image-resource-accepted-focused.log`. Direct repository compiler: **exit 0**, in `/tmp/tockteam-raycast-image-resource-accepted-typecheck.log`. The accepted focused root group is **76806**, compiler group **76820**. The earlier `/tmp/tockteam-raycast-image-resource-final-typecheck.log` is a failed test-authoring check, superseded by the accepted compiler run.

The new actual offline first-party child file passes **2/2**. Each surface publishes four items: promoted raster with tint/mask, one available appearance-specific decode fallback, a promoted dark template beside a light bitmap, and a valid primary with unavailable optional fallback. Received primitive props are consumed by the existing browser image helper. Assertions cover template flags, appearance switches, stale decode rejection, bounded failure feedback and no fixture root path in the view. A second command in the same approved snapshot has both resources missing; it rejects with the original primary error and emits no ready/patch. Generated command source is syntax-checked without executing it before fixture installation. Four owned child groups stop in finally. No third-party extension ran.

The four new core tests independently cover raster/template promotion, valid-primary retention, both-valid classifier flags, original-primary error retention, and rejection of forbidden paths/protocols/unsafe SVG with separately validated safe fallback. Each owns and removes its temporary assets. Existing Grid/List decode, all-eight-theme, selection/focus, action, alert-artwork and API graph checks remain green in the accepted selection.

Independent review applied all three required references: simplification, security/hardening and performance. It reviewed all seven paths at the commit/tree above and independently passed **35/35**, exit 0. Root checked its seven hashes against current bytes and the saved Git tree. Receipt: `/tmp/tockteam-raycast-image-resource-review-20261019-cinc0de7.cleanup.json`; log: `/tmp/tockteam-raycast-image-resource-review-20261019-cinc0de7.log`. The reviewer did not rerun the compiler. No introduced production findings remain.

Final broader selection: **1,869 passed, 27 skipped, 1,896 total, zero failed or cancelled**, exit 0, over **215 files**. Log: `/tmp/tockteam-raycast-image-resource-final-broader.log`; prelaunch hashes: `/tmp/tockteam-raycast-image-resource-final-broader-manifest.json`. Root/wrapper: **77072/77050**. All selected hashes match.

The isolated minified Grid image helper changes from **42,415 to 42,453 bytes**, **+38 bytes**, with **15 inputs**. The full view changes from **200,485 to 200,586 bytes**, **+101 bytes**, with **1,641 inputs**. Both have zero externals and no added inputs. The identical esbuild options use `write: false`, and the service stops in finally. This is entry-bundle evidence, not whole-launcher size or native responsiveness. Receipt: `/tmp/tockteam-raycast-image-resource-browser-graph.json`.

The private API retains **19 explicit inputs and five existing externals**, excluding the Color runtime, asset reader and artwork table. Its compiled SHA-256 is **0e7f50e97af71b92b318e65f58affb100c52990475fbab3f2a6c297883039a3e**. Existing runtime licenses remain retained; broader packaging/build-contract checks pass. The ledger now has **218 matching source pins and 37 unique requirement groups**. Audit: `/tmp/tockteam-raycast-image-resource-source-audit.json`. The pinned Tinycast reference hash matches; the local SDK 2.0.3 declaration also matches its retained SHA-256 pin.

Installed React Doctor **0.9.18** ran directly against the four changed implementation files without installation, supply-chain requests or remote scoring. It returned no React projects and no diagnostics; **it establishes no score or score-regression result** for these private-runtime API/DOM files. Log: `/tmp/tockteam-raycast-image-resource-doctor.log`.

The cumulative available-record cleanup checks **561 logs, 25,809 diagnostic group IDs, 72 captured root groups, 66 wrappers and 58 worker PIDs**. All **897 current verification diagnostic groups** and captured roots/wrappers/workers are stopped; all **48 recorded temporary API roots** are absent. Both new fixture prefixes are empty in Node's actual temporary directory. **37 historical numeric group IDs now belong to later processes**; their earlier owned processes were recorded stopped, no surviving current fixture owns them, and they were not signaled. Unrecorded outer wrappers, the historical unavailable 107-group audit and the earlier uncaptured package-manager setup incident remain excluded. Receipt: `/tmp/tockteam-raycast-image-resource-cleanup.json`.

Exact accepted root checks:

```sh
NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node --test --test-concurrency=4 --test-timeout=90000 \
  tests/user-raycast-image-resource-fallback.test.ts tests/user-raycast-image-resource-fallback-core.test.ts \
  tests/user-raycast-grid-content.test.ts tests/user-raycast-list-images.test.ts tests/user-raycast-grid-images.test.ts \
  tests/user-raycast-list-image-child.test.ts tests/user-raycast-alert-artwork.test.ts tests/user-raycast-action-aliases.test.ts
NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node node_modules/typescript/bin/tsc --noEmit
git diff --check
```

The broader selection reuses the existing direct-Node runner with prelaunch hashes: `tests/user-raycast-*.test.ts` and the five retained trusted-Raycast contract files. Counts overlap and are not additive. No package-manager wrapper was used in this continuation.

## Remaining Acceptance

The receiving frame cap is enforced after child serialization. This change retains the prior maximum of four per-resource resolutions per admitted image row; it establishes no aggregate child pre-read budget or maximum-roster responsiveness result. That performance question remains separate from the reproduced fallback defect.

Only `tockteam-qwzg.8.20` closes at its bounded source/DOM/offline-first-party-child scope. Remote/Finder, other collection/accessory/Detail/action/picker/EmptyView/markdown ImageLike, full Color formats/Brown, semantic/artwork/pixel fidelity and the remaining 37-group handoff remain open. Prior reports and their initial-fallback limitations describe historical checkpoints; this report establishes the new bounded Grid/List behavior.

This chat has no supported extended-display guard. No browser/Electron launch, user-app attachment, fresh display-inventory/refusal claim or screenshot was made. Source and JSDOM checks do not establish native pixels, real keyboard/accessibility, signed-package, installed-app or human acceptance. The installed app is unchanged; restart Electron after a later verified build/install. Coordinated product build/stage and the permitted installed smoke remain open.

This continuation used direct Node/compiler checks and authorized private first-party fixture packaging. It performed no product build/stage/install, worktree, push, actual native/account/clipboard/OS-input or Keychain operation. The full Goal and requirement-audit completion flags stay false.
