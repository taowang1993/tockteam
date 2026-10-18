# Raycast Grid Passive SVG Artwork

## Scope

Continues the owner-approved Tinycast macOS / `@raycast/api` 2.0.3 expansion. This is a bounded passive-SVG Grid checkpoint, not completion of Grid, the SDK, the app, installed compatibility or native effects. No Tinycast code, generated runtime or artwork was copied. No dependency was installed. Gallery, shared product/generated outputs, installed profiles, index and Git were not written.

## Behavior

- Inline base64/percent-encoded SVG and approved snapshot-contained SVG assets become bounded image data, not markup inserted into the application.
- The child and Host use the existing XML parser with a closed passive-element/attribute policy. The browser independently parses an isolated XML document before assigning an image source. Scripts, event attributes, foreign HTML, external references, stylesheets, DTD/entities, malformed XML, unknown XML entities, forbidden numeric references and resource-bearing CSS fail explicitly.
- Local fragment references, gradients, basic shapes, text/CDATA, Unicode, permitted declarations, appearance variants, existing masks, fit/insets and fallback remain supported within the closed policy. This is not every possible SVG feature: unsupported elements/attributes remain explicit errors.
- Existing 64 KiB source and 256 KiB aggregate projection limits remain. Declared/inferred intrinsic axes are bounded to 4096 and area to 8 Mi pixels. These checks are not a strict process-memory or filesystem-race guarantee.
- The first-party child bundles the installed XML source/dependency closure rather than relying on an extension's packages. Four original MIT notices are preserved; `@nodable/entities` has no standalone license in its published package, so its declared MIT/author metadata is retained with clearly labeled supplemental terms and no invented copyright year. The private build test verifies the notice inventory and absence of external imports for that closure.
- Bundled Grid projection and existing reviewed identities are unchanged.

## Verification

The public inline SVG regression first failed with `Invalid or unsupported Grid image`. XML/control and intrinsic-area checks also failed before their fixes; the dependency-notice check first failed because its inventory did not exist.

Current focused cohort: **27 passed, 0 failed/skipped**. It includes a real approved first-party command emitting raster, inline SVG and snapshot SVG through the owned child and Host, plus independent malicious/malformed browser rejection. Its recorded fixture group stopped.

Selected current-source regressions: **157 passed, 0 failed/skipped**, exact staged Node24.20.0:

```sh
.stage/node-runtime/bin/node --test --test-isolation=none \
  tests/user-raycast-build.test.ts tests/user-raycast-svg.test.ts \
  tests/user-raycast-grid-content.test.ts tests/user-raycast-grid-images.test.ts \
  tests/trusted-raycast-grid.test.ts tests/user-raycast-collection-renderer.test.ts \
  tests/user-raycast-navigation-renderer.test.ts tests/user-raycast-detail-api.test.ts \
  tests/user-raycast-detail-limits.test.ts tests/user-raycast-detail-renderer.test.ts \
  tests/user-raycast-form-renderer.test.ts tests/user-raycast-renderer.test.ts \
  tests/user-raycast-runtime.test.ts tests/trusted-raycast-projection.test.ts \
  tests/trusted-raycast-build.test.ts
```

Focused no-emit check passed with zero diagnostics:

```sh
node node_modules/typescript/bin/tsc --ignoreConfig --noEmit --incremental false \
  --target ES2024 --module NodeNext --moduleResolution NodeNext --jsx react-jsx \
  --lib ES2024,DOM --types node --allowImportingTsExtensions --strict \
  --noUncheckedIndexedAccess --exactOptionalPropertyTypes --skipLibCheck \
  src/user-raycast-grid-content.ts src/user-raycast-image-assets.ts \
  src/user-raycast-svg.ts src/user-raycast-svg-content.ts \
  src/trusted-raycast-compat-api.ts src/user-raycast-child.ts \
  src/user-raycast-manager.ts src/user-raycast-renderer.ts \
  tests/user-raycast-build.test.ts tests/user-raycast-grid-content.test.ts \
  tests/user-raycast-grid-images.test.ts tests/user-raycast-svg.test.ts \
  tests/user-raycast-runtime.test.ts client.d.ts host.d.ts
```

The reusable `scripts/user-raycast-grid-proof.mjs` was extended, not replaced with a scratch verifier. It froze 15 source/test/build/proof inputs, used actual pinned staged DSH0.1.2-rc.1 theme sheets and renderer-only CSS, then connected Playwright only to the returned owned CDP endpoint.

The passing isolated component run verified eight visible tiles, actual SVG image decoding and exact three-point RGBA samples (including local fragment/gradient paint), 120×80 intrinsic images, Contain/Fill and section overrides, masks, captions, application-versus-system appearance, preserved focus and keyboard selection, dark/no-skin and **1512×949 CSS / DPR2 / 3024×1898 PNG**. Zero page/console errors and failed requests were recorded. CSS/device geometry is emulated; this is not native-window-size, whole-app typography, Host transport, installed or human visual acceptance.

Only the passing screenshot/proof were published, exclusively and proof-last after owned stop:

```text
/Users/taowang/projects/tockteam/.beads/reports/2026-10-08-raycast-grid-vector-artwork/grid-vector-preview.png
/Users/taowang/projects/tockteam/.beads/reports/2026-10-08-raycast-grid-vector-artwork/proof.json
```

Successful run `a6a0d07a-b292-489d-bbb4-95d5b813aaeb`, root53269 and its four recorded processes stopped with `remaining: []`. Earlier roots52763 and53017 likewise explicitly stopped. Inspect root52713 also stopped. Current ESRCH checks cover **18 recorded PIDs**, including the fixture identities found in the selected regression log; no unknown-descendant, broker-independent or strict-memory containment claim follows. Source15 pins still match. All compiler/private-copy/display holds were explicitly returned to the graph owner.

Raw logs, failed/unpublished output, original deadlines and cleanup remain intact:

```text
/private/tmp/tockteam-grid-vector-20261008.noindex-dN02TS
```

## Confirmed Development Findings

**Total: 3, fixed and verified; not released-product findings.**

1. **P2 — numeric XML references bypassed the Host CSS-resource check.** Impact: the parser's default entity mode left an encoded `url(...)` unrecognized by the Host validator; the independent browser guard still rejected it and no external image assignment was observed. Affected path: `src/user-raycast-svg.ts`. Numeric decoding plus closed XML-reference checks now reject it; child/Host and browser negative checks pass.
2. **P2 — combined/inferred SVG dimensions exceeded the existing image-area boundary.** Impact: individually acceptable 4096 axes could imply a 16 Mi-pixel image. Affected paths: `src/user-raycast-svg.ts`, `src/user-raycast-svg-content.ts`. Shared geometry admission now checks combined and inferred dimensions. Red→green checks reject the oversized cases and preserve the exact 2048×4096 boundary.
3. **P2 — parser repair silently changed malformed XML text.** Impact: HTML-only named references or forbidden numeric characters could be accepted, decoded or deleted instead of reported as unsupported. Affected paths: `src/user-raycast-svg.ts`, `src/user-raycast-svg-content.ts`. XML-only references/control checks now fail explicitly while genuine comments, CDATA, valid Unicode/numeric text and repeated canonicalization pass.

## Separate Harness and Environment Results

- The first owned setup found no local Playwright package. It stopped without capture; the existing global CLI's exact connect-only binding was then positively resolved. No installation or alternate GUI launch path was used.
- Chromium serializes the default `circle(closest-side)` as `circle()`. The first captured run failed an over-specific verifier string comparison and remained unpublished. The verifier accepts only those two semantically identical forms; the renderer was not changed for this. The existing Circle mask was already correct, and its added regression passes.
- A literal `.mjs` import in the new build test initially lacked TypeScript declarations. The executable helper is now dynamically imported by its exact URL; the focused no-emit check passes. No generated declaration was overwritten.
- The repair capture retained the original work/closure deadlines; no earlier clock was renewed. Peer-generated/source changes remain owned by their respective sessions. The peer's known GalleryTS2554 and broader-suite/React Doctor limitations are not this checkpoint's findings or acceptance.

## Full Goal Still Open

Remote/glyph/Finder-icon/tint forms and automatic contrast; remaining collection/dropdown/accessory behavior; complete Detail and Forms; preferences/environment/arguments/actions/native effects; generic menu/background refresh; independent provider-approved PKCE; full runtime/real-command ledger and coordinated final build/disposable-installed evidence remain required. No issue closure, SDK/full-compatibility claim, third-party command execution, account/clipboard/Keychain interaction, OS-level input, commit or push occurred.
