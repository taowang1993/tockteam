# Confirmation Artwork Source Integration

Later source checkpoint: [Confirmation Image Transforms](2026-10-18-raycast-alert-transforms.md), commit `47165b29`, adds selected-theme fallback, masks, tint and contrast. The results and unsupported-transform statements below describe this earlier saved checkpoint.

Confirmation images can now resolve from the approved command's assets through the existing child process. The Desktop keeps an owned hidden window while loading; a saved answer skips both presentation and image loading. The package now includes the confirmation preload. This is an offline source, DOM and fake-window checkpoint. **The confirmation task, full feedback contract and handoff goal remain incomplete.**

Saved commits:

- `991dcc5b`: include the confirmation preload and map in both package inventories and the release contract.
- `53d32c3b`: correct the public image constants and preserve saved menu icon names.
- `99bf7cc4`: align the static package checker with the existing pinned Markdown parser.
- `8efbad5a`: attach deferred artwork to the original pending question on the private pipe.
- `6968b76c`: connect approved-child asset resolution, Host validation and early Desktop ownership.

## Resulting Behavior

The public `Icon` map now contains the pinned declaration's 477 keys and 458 distinct values, including its declared aliases. The nine `Color` enum values use their declared `raycast-*` strings. Both maps are frozen and unknown names return undefined. The complete maps were independently compared with the inert SDK 2.0.3 declaration, SHA-256 `1784c5f2adec5676e34d75950ebe25c12c4615df0d91a4ed596903a18bf4a2b3`. Their canonical ordered-entry hash is `bbf8ecd439ecb33283e22fc3ff1e9ac68aff4f5e8cb38a956f54ee386def9eb2`. This is identifier metadata, not copied icon artwork or proof that all glyphs render. Deprecated `Color.Brown` dynamic behavior remains unimplemented.

Native menus accept the SDK values for their existing finite symbol set while retaining previously saved key names. The SDK's shared Clipboard value uses the copy symbol; the old saved `Clipboard` key keeps its previous symbol. The legacy trusted renderer accepts both `Hourglass` and `hourglass-16` for its existing waiting image. No new native role, selector, filename or URL becomes an admitted menu symbol.

The Host checks remembered choices against the original normalized question before acquiring a presentation or requesting artwork. On a cache miss, it gives the presenter a private, lazy artwork callback. That callback coalesces an exact session/revision/request follow-up on the existing child pipe. It does not include a path supplied by Main, create another pending slot, restart the question's 60-second deadline, or grant a native-effect actor. SDK callbacks remain in the child; this new callback exists only between first-party Host objects.

The child resolves bounded inline raster/passive SVG data and approved asset paths using the existing asset reader. Asset files must remain inside its approved assets directory; outside paths, intermediate/final links, unsupported data and oversized files reject. File/network resolution does not move into Main or a page. A separate Host snapshot checks that every resolved image source and theme/fallback variant contains only admitted image data. Mask, tint and nullable fields remain intact for later presentation support. A failure uses a fixed private-pipe message rather than exposing filesystem details.

The Desktop captures and retains the owner, creates its hidden isolated window, and returns cleanup custody before awaiting artwork. Only the shared queue head requests images or loads its document. The Host and Desktop independently validate resolved data before the existing scriptless document embeds it. Cancellation, owner loss, timeout and session close interrupt the wait; late results cannot load or show the window. Failed physical cleanup still retains custody and blocks replacement until explicit retry. Artwork alone cannot answer a question or execute its selected SDK callback.

An actual offline first-party startup command resolves an SVG from its approved assets before its first ready frame. It asks the identical remembered question again and receives the saved false answer without another presenter or artwork request. This exercises the actual child pipe and existing remembered-choice store with fake presentation and no real native effects.

## Confirmed Findings and Fixes

**Confirmed findings: 3. All three source defects are fixed and verified.** These are source/configuration findings, not observed installed-app failures.

1. **P2 — The packaged app omitted the confirmation controller.** Impact: a future package built from the previous source would contain the dialog code but omit the preload needed for answers. Affected paths: `package.json`, `scripts/ueli/desktop-release-contract.json`, `tests/launcher-packaged.test.ts`. Status: both resource files are included in npm/Builder inventories and exact release parity is checked. The missing-resource RED and npm-parity RED became GREEN; the final static package subset passed 19 tests with one artifact-dependent skip.
2. **P2 — Public image constants returned key names and manufactured unknown values.** Impact: extensions received values different from the pinned SDK, and invented names appeared supported. Affected paths: `src/trusted-raycast-compat-api.ts`, `src/user-raycast-image-constants.ts`, `src/user-raycast-desktop-menu.ts`, `src/trusted-raycast-renderer.ts`. Status: exact literal maps replace the proxies; native saved-name compatibility and the waiting image are retained. Behavioral REDs covered wrong values, mutable/open constants, rejected SDK menu values and the canonical waiting icon; focused GREEN passed 110/110. Independent constants/API review passed 92/92, with a subsequent 17/17 API graph check and 7/7 packaging check.
3. **P2 — The static package checker rejected an existing pinned dependency.** Impact: five feasibility assertions failed because the whole-package map omitted `mdast-util-from-markdown@2.0.3`, already used by the Markdown renderer and pinned in the package/lock. Affected paths: `scripts/ueli/check-package-feasibility.mjs`, `tests/ueli-package-feasibility.test.ts`. Status: the exact entry is admitted; version changes, removal and extra dependencies still reject. The separate Ueli-derived dependency list and runtime closure are unchanged. RED/GREEN and the final package selection verify the correction. Beads child `tockteam-qwzg.8.2.16` is closed for this narrow source fix.

The new module's initial missing-import RED was setup-level evidence. The meaningful integration REDs demonstrated the missing lazy Host callback and the Desktop's rejection of that callback before acquiring cleanup custody. A mistakenly invalid GIF test fixture and test cleanup typing errors were corrected; neither is counted as a product finding.

## Verification

- Root focused confirmation/ownership selection: **140/140**, exit 0, `/tmp/tockteam-raycast-alert-artwork-focused-root1.log`.
- Independent integrated review: **95/95**, exit 0, `/tmp/tockteam-raycast-alert-artwork-integrated-review.log`; **0 remaining confirmed findings**. Parent and reviewer applied simplification, security/hardening and performance references from `/Users/taowang/.agents/skills/review/references/`.
- Direct compiler: exit 0, `/tmp/tockteam-raycast-alert-artwork-typecheck2.log`.
- Retained renderer, reviewed Translate collections and static package checks: **55/55**, exit 0, `/tmp/tockteam-raycast-alert-artwork-retained1.log`. Counts overlap other selections and are not additive.
- All current user-compatibility tests plus five selected bundled contracts: **1,821 total; 1,794 passed, 27 skipped, 0 failed/cancelled**, exit 0. `/tmp/tockteam-raycast-alert-artwork-broader-manifest.json` matches all **203** selected files; log `/tmp/tockteam-raycast-alert-artwork-broader.log`.
- The API graph has **18 explicit first-party inputs** and the same five externals: `node:crypto`, `node:http`, `node:path`, `node:url`, `react`. The approved private React 19.0.0 fixture still contains 27 files/237,477 bytes. Its recorded worker and temporary root are stopped/removed. No new third-party extension program was introduced.
- The ledger has **180 unique matching source pins** and **37 unique requirements**. Its pinned reference hash still matches; the full requirement audit and goal remain incomplete.
- Fresh cumulative recorded-process audit: **390 available logs, 17,927 distinct recorded diagnostic groups, 21 recorded root groups, 15 recorded wrappers and 8 recorded workers**, all ESRCH. Receipt: `/tmp/tockteam-raycast-alert-artwork-cleanup.json`. The unavailable historical 107-group audit remains excluded. The independent integrated selection separately recorded 55 stopped fixture groups; its exec root PID/PGID was unavailable, so no root-PID tree claim is made for that selection.

Exact focused command:

```sh
NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node \
  --test --test-concurrency=4 --test-timeout=90000 \
  tests/user-raycast-alert-{api,artwork,artwork-channel,options,choice,choices-install,document,desktop,main,runtime,session,owner,reset}.test.ts \
  tests/user-raycast-readiness-deadline.test.ts tests/launcher-window-controller.test.ts
NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node node_modules/typescript/bin/tsc --noEmit
git diff --check
```

## Verification Incident

One attempted `pnpm exec tsc --noEmit` unexpectedly performed dependency setup: it added four dependency entries, ran `node-pty` install/postinstall scripts and upstream `dsh-TUI` prepare/build scripts. The log reports zero downloads. This was an unintended side effect and was disclosed during the work. Log: `/tmp/tockteam-raycast-alert-image-typecheck1.log`.

The command returned exit 0. Git showed no extra tracked changes, and a subsequent focused process-table scan found no matching setup/build processes. The command's root PID/PGID was not captured, so its full process tree is **not** included in the recorded cleanup claim. No ignored/generated-output baseline was available, and no cleanup or restoration of those files was attempted. The wrapper was not reused; accepted type checks invoke the installed compiler directly. Earlier reports' no-install/no-build statements describe their historical checkpoints and must not be applied to this continuation.

## Remaining Acceptance

Full ImageLike presentation remains implementation work. Named glyph artwork, file icons, remote images, usable fallback behavior, masks, tint, automatic dynamic contrast and deprecated Brown behavior are unfinished. This slice resolves basic approved assets and data/theme variants. It preserves transform/fallback data but the current Desktop explicitly refuses non-null unsupported semantics; a deferred refusal owns and then cleans its hidden handle. It does not silently ignore those fields or count them as rendered support.

Actual guarded Desktop presentation, paint, keyboard/focus return, native dismissal, accessibility, exact display geometry, screenshot publication, Electron/signed loading, final coordinated build/stage, one permitted installed smoke and human acceptance remain unverified. This chat still has no supported extended-display guard. No raw launch, user-app attachment, fresh display inventory or fresh launch-refusal claim is made, and no screenshot was produced.

The installed Desktop app was not updated by these commits. Restart Electron after a later complete verified build/install. No worktree or push was made. No new account flow, real clipboard/native action, OS-input action or Keychain operation was requested for these source checks. The package/setup incident above is retained as an explicit verification limitation. Task `tockteam-qwzg.8.2.15`, the feedback parent and the full handoff goal stay open.
