# Confirmation Image Transforms

Confirmation dialogs now prepare the selected theme's approved artwork, use a fallback when the primary fails, and apply masks and tint to either image. This is source, document, private-child and simulated-window evidence. **Task `tockteam-qwzg.8.2.15`, full ImageLike support and the handoff goal remain incomplete.**

## Resulting Behavior

The Desktop copies the validated theme when a question is admitted. Only its queue head asks the existing child for that exact light/dark variant. Repeated requests for the same mode share one pending operation; a different or invalid mode rejects. The original question identity, remembered-choice key, request slot, answer deadline, cancellation and cleanup owner remain in use.

The child reads the selected asset variant. An unreadable unused theme variant is never opened. A missing primary can use its selected fallback; a missing fallback leaves a valid primary usable. When the fallback replaces a missing primary, it is sent as the primary image rather than retried twice. All returned sources are bounded raster or validated passive SVG data. Abort checks fence the reads and fallback work. Files remain confined to the approved child's assets using the existing reader; no file path or remote URL reaches the document.

The document reserves a decorative 48-pixel image slot. Circle and rounded rectangle masks clip both the primary and fallback; masked artwork fills the slot and unmasked artwork fits inside it. A browser decode failure switches to the prepared fallback once. If both fail, the empty reserved slot remains. Image sources are assigned only after independent browser validation and installation of the error handler. Already-complete failed images, duplicate errors, disposal and answer submission are covered.

Tint uses the selected dynamic color or a documented raw format and emits canonical `#rrggbbaa` bytes. Primary and secondary text tokens use the captured theme's label colors; the other seven built-in tokens use their named sRGB colors. Both dynamic values are parsed before selection. The existing pinned `color@4.2.3` dependency handles common HEX, RGB/RGBA, HSL/HSLA and named formats; ASCII case is normalized. Resource expressions, declarations and malformed values reject. Valid out-of-range CSS opacity is clamped, consistent with [CSS Color 4](https://www.w3.org/TR/css-color-4/#alpha-syntax); named colors are [ASCII case-insensitive](https://www.w3.org/TR/css-color-4/#named-colors).

Automatic contrast is **TockTeam's own policy**, not a claim about Raycast's private pixel algorithm: target 3:1 over the captured card after alpha compositing, preserve fully transparent colors, and adjust nonzero opacity when needed. Omitted, null and true adjustment options use that policy. Explicit false preserves canonical color bytes. Independent test math checks the output across all eight existing theme/skin palettes. Exact Raycast color, crop, radius and rasterization parity are not established.

All image-dependent CSS stays inside the sole hashed stylesheet. Passive SVG is canonicalized to base64 before entering CSS; raw text cannot break out into markup or a CSS URL. The scriptless page keeps `default-src 'none'`, `script-src 'none'`, `img-src data:` and hash-only styles. The bundled preload has six explicit first-party inputs and only `electron` external; a VM/JSDOM test drives that actual bundle through fallback and one frozen answer. Host, SDK, filesystem, XML-library and color-library imports do not enter the preload.

An offline first-party startup command exercises the actual child pipe: a selected dark primary is missing, its dark fallback resolves from approved assets, transforms survive, and the document is checked before the fake presenter returns the answer. A separate remembered-answer test still skips a second presenter and asset lookup. No third-party extension was newly executed.

## Confirmed Findings and Fixes

**Confirmed source/development findings: 3. All three are fixed and verified.** The missing mask/tint presentation was planned feature work; it is not counted as another bug. No installed-app failure is claimed.

1. **P2 — Unused or optional images could reject a valid selected image.** Impact: a missing dark asset during light presentation, or an unavailable fallback beside a good primary, failed the whole question. Affected path: `src/user-raycast-alert-artwork.ts`. Status: selected-mode resolution and fallback recovery implemented. Behavioral REDs in `/tmp/tockteam-raycast-alert-artwork-theme-red.log` became GREEN; focused asset tests and the real first-party startup fixture pass.
2. **P2 — A queued dialog could inherit a mutation of its captured theme object.** Impact: artwork and document styling could use a later theme rather than the admitted question's theme. Affected path: `src/user-raycast-desktop-alert.ts`. Status: copy/validate the projection at admission. The same-object mutation test first resolved light instead of dark, then passed after the fix. Logs: `/tmp/tockteam-raycast-alert-image-captured-theme-red.log` and `/tmp/tockteam-raycast-alert-image-captured-theme-green.log`.
3. **P2 — The new tint parser rejected valid uppercase CSS forms during development.** Impact: values such as `RED` and `RGB(...)` rejected otherwise valid confirmation artwork. Affected path: `src/user-raycast-image-tint.ts`. Status: ASCII normalization precedes the closed parser. Behavioral RED rejected `RED`; GREEN passed all five tint tests. Logs: `/tmp/tockteam-raycast-alert-image-tint-case-red.log` and `/tmp/tockteam-raycast-alert-image-tint-case-green.log`.

The initial missing tint-module run was setup evidence, not behavioral RED. A test wrongly treated alpha `2` as malformed CSS; the pinned SDK formats and CSS standard justified correcting that expectation to clamping. An undefined fixture name and error-message assertions were test setup corrections. Older tests that deliberately expected transform refusal now exercise supported output and retain invalid-input checks.

## Verification

Saved source commit: **`47165b29`**.

- Final focused selection: **157/157**, exit 0, `/tmp/tockteam-raycast-alert-transforms-final-focused-root.log`.
- Direct compiler: exit 0, `/tmp/tockteam-raycast-alert-transforms-typecheck-final.log`.
- Independent review: **96/96**, direct compiler exit 0, **0 remaining actionable source findings**. The reviewer confirmed the uppercase-color issue and its fix. Root and reviewer applied all three simplification, security/hardening and performance references. Log: `/tmp/tockteam-raycast-alert-image-review-stable.log`. All **19/19** reviewed source/test hashes matched the saved commit: `/tmp/tockteam-raycast-alert-image-review-files.sha256`.
- Final broader selection: **1,838 total; 1,811 passed, 27 skipped, 0 failed/cancelled**, exit 0. All **205** selected paths match the current user-compatibility tests plus five bundled contracts. Log: `/tmp/tockteam-raycast-alert-transforms-final-broader.log`; manifest: `/tmp/tockteam-raycast-alert-transforms-final-broader-manifest.json`.
- API graph: **18** first-party inputs and the unchanged five externals (`node:crypto`, `node:http`, `node:path`, `node:url`, `react`). The approved private React 19.0.0 fixture still contains 27 files/237,477 bytes. Its worker and temporary root are stopped/removed.
- Ledger: **184 unique matching source pins**, **37 unique requirement groups**, matching pinned behavior-reference hash; complete/audit flags remain false.
- Cumulative recorded-process audit: **424 available logs, 19,664 recorded diagnostic groups, 23 recorded root groups, 17 recorded wrappers and 10 recorded workers**, all ESRCH. Receipt: `/tmp/tockteam-raycast-alert-transforms-cleanup.json`. The current independent run's five child groups were also rechecked. Its runner root PID/PGID was unavailable, so no runner-root tree claim is made. The historical unavailable 107-group audit and uncaptured earlier dependency-setup command remain excluded from captured-root proof.

Counts overlap and are not additive. These checks do not certify the full product or actual native presentation.

Exact focused commands:

```sh
NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node \
  --test --test-concurrency=4 --test-timeout=90000 \
  tests/user-raycast-alert-{api,artwork,artwork-channel,options,choice,choices-install,document,image-document,desktop,main,runtime,session,owner,reset}.test.ts \
  tests/user-raycast-image-tint.test.ts tests/user-raycast-readiness-deadline.test.ts tests/launcher-window-controller.test.ts
NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node node_modules/typescript/bin/tsc --noEmit
git diff --check
```

The preliminary broader run passed 1,811 with 27 skips, but overlapped the last tint edit. It is superseded for current source by the fresh final run. Its log remains `/tmp/tockteam-raycast-alert-transforms-broader.log`; counts overlap and are never added together.

## Remaining Acceptance

Named glyph artwork, emoji, file icons, remote images, deprecated `Color.Brown`, remaining image behavior across collection/menu/Detail surfaces and full SDK/type fidelity remain implementation work. The eight-palette contrast checks establish this implementation's numeric policy, not final visual quality or full CSS Color support.

Actual guarded Desktop painting, fallback pixels, focus and keyboard return, native dismissal, accessibility, exact screenshot geometry, Electron/signed-package loading, final coordinated build/stage, one permitted installed smoke and human acceptance remain unverified. This chat exposes no supported extended-display guard. No raw launch, user-app attachment, fresh display inventory/refusal claim or screenshot was made.

The broader handoff also retains menu live reconciliation/activation/runtime release/scheduling, preferences and persistence auditing, forms and rich views/actions/navigation, independent deep links/arguments/publication/drafts/fallback dispatch, OAuth/Linear cleanup, the full 37-group audit, ten pinned real commands plus the existing three, notices/licensing and release acceptance. The compatibility ledger remains explicitly incomplete.

The installed app was not updated. Restart Electron after a later verified build/install. This continuation used direct Node/compiler commands, first-party offline children, simulated windows and isolated fixture builds. It did not repeat the `pnpm` dependency setup described in the [previous checkpoint](2026-10-18-raycast-alert-artwork.md#verification-incident). That earlier incident and its missing ignored-output/root-PID baseline remain part of the historical evidence. No product build/stage/install, worktree, push, account flow, actual clipboard/native action, OS input or Keychain operation was performed here.
