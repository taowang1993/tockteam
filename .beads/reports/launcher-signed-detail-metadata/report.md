# Detail Metadata Links in the Signed Launcher

Detail metadata now has a named region and exposes its actions as links to assistive technology. Blank link text uses the field title, or **Open Link** when the title is also blank. Nonblank text stays literal. The renderer keeps the original guarded action handle and the extension retains the destination. The standalone and selected-row tests cover focus restoration, pending and retry behavior, and retirement of old controls. [Renderer](/Users/taowang/projects/tockteam/src/user-raycast-renderer.ts:1218) · [Regression Tests](/Users/taowang/projects/tockteam/tests/user-raycast-detail-link-renderer.test.ts:23)

The signed **a0d20d61** build passed from one disposable **Applications** copy. Chromium exposed **Detail Metadata** as a region and **Owned Markdown Link**, **Owned Metadata Link**, and **Fallback Website** as three distinct focusable links. Enter on **Fallback Website** reached the browser guard and the link recovered after the guarded failure. Chromium made zero HTTP requests. The child fetched the owned loopback image and the signed run verified the inline image, the narrow viewport and selected-row image replacement. [App Receipt](evidence/app.json) · [Standalone Capture](evidence/packaged-detail-media.png) · [Selected Row Capture](evidence/packaged-detail-media-selected.png)

Compared with signed **5f4d5be5**, the 3,895-file archive changed only Launcher JavaScript and its source map. Main, the native addon, the unpacked tree, the four runtime trees, branding and the stylesheet matched. Deep strict signature verification passed. The app and supervisor exited normally, all **16,179** protected files matched, and all **132** distinct observed process identities were absent after shutdown. The private install and both run roots were removed, and removal preserved the profile inventory. Both Default Dark captures were inspected at 3024 × 1898 pixels. VoiceOver, real macOS browser delivery and wider fidelity acceptance remain open. [Archive Comparison](evidence/package-static.json) · [Signing](evidence/package-signing.json) · [Retirement](evidence/retirement.json)

Three renderer checks failed before the change and passed after it. All **68** focused Detail checks, the packaged Detail Media scene check and TypeScript passed. The focused test command ran from the repository with staged Node v24.20.0, `LANG=C`, `LC_ALL=C`, `NODE_DISABLE_COMPILE_CACHE=1` and a disposable `TMPDIR`. [Focused Test Log](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-detail-metadata-a11y.noindex-WScjy8/focused.tap)

```sh
/Users/taowang/projects/tockteam/.stage/node-runtime/bin/node --test --test-concurrency=4 \
  tests/user-raycast-detail-link-renderer.test.ts tests/user-raycast-detail-link-proof.test.ts \
  tests/user-raycast-detail-renderer.test.ts tests/user-raycast-detail-markdown.test.ts \
  tests/user-raycast-detail-images-renderer.test.ts tests/user-raycast-detail-link.test.ts
/Users/taowang/projects/tockteam/.stage/node-runtime/bin/node --test --test-concurrency=4 \
  --test-name-pattern='packaged Detail Media' tests/raycast-packaged-desktop-proof.test.ts
/Users/taowang/projects/tockteam/.stage/node-runtime/bin/node node_modules/typescript/bin/tsc --noEmit
```
