# Original Launcher Artwork Renderer Source

The first-party native source now defines `renderLauncherArtwork` with its own
`launcherArtworkAbiVersion: 1`. Menu ABI 6 and symbol ABI 1 remain unchanged.
Original artwork and symbols share the same eight-job admission counter, async
work ownership, completion cleanup and bounded PNG encoding. Admission requires
Desktop Main and an existing application. It accepts one copied PNG buffer,
at most 64 KiB with nonzero dimensions at most 1,024 per side; it accepts no path.

The worker owns its decoded image, bitmap surfaces and autorelease pool. It
draws into 8-bit premultiplied RGBA in sRGB, scans alpha for painted bounds and
copies cropped rows into the same bitmap layout. This avoids mixing image and
graphics-context origins when trimming transparent padding. Painted content
fits a centered 0.76 extent on a transparent 80 × 80 canvas; a wholly transparent
source produces a transparent canvas. The existing symbol tile keeps its 0.83
extent. The chosen layout is independently implemented; this is not a pixel
parity claim. The explicit pixel layout follows Apple's bitmap-context guidance.
[Apple Quartz Bitmap Contexts](https://developer.apple.com/library/archive/documentation/GraphicsImaging/Conceptual/drawingwithquartz2d/dq_context/dq_context.html).

The existing Desktop adapter adds `renderArtwork`. It validates and copies input
through the shared strict PNG snapshotter before native admission, stripping
ancillary/animation metadata and checking the complete container and CRC. Native
admission separately rechecks the buffer, signature, IHDR and dimensions before
decoding. The adapter checks the current owner before work and after awaiting it;
native failures expose fixed text. Output must be bounded canonical 80 × 80 PNG.
The shared snapshotter also serves authenticated inventory and symbol output;
buffer-shaped impostors and proxies fail closed. A missing artwork version or
entry point disables only artwork normalization while symbol rendering remains
available. Platform/process/path/file/menu/symbol gates remain unchanged.

Total confirmed findings: **2**, both fixed.

1. **P2 — The borrowed native image could outlive its decoded owner under ARC
   optimization.** Path: `src/launcher-symbol-native.h`. The initial source
   stored `decoded.CGImage` in a C pointer local and used it later, after the
   last Objective-C use of `decoded`. The current SDK property has no inner-pointer
   lifetime annotation. The owner now has `objc_precise_lifetime`, keeping it
   alive through the draw. This fixes the documented source lifetime risk; no
   runtime use-after-free was observed or reproduced. Clang permits early release
   of ordinary strong locals and documents this precise-lifetime remedy.
   [Clang ARC Lifetime Rules](https://clang.llvm.org/docs/AutomaticReferenceCounting.html).
2. **P3 — The new fallback test passed a symbol request from the wrong VM realm.**
   Path: `tests/launcher-mac-artwork-renderer.test.ts`. The strict appearance
   snapshotter rejects foreign object prototypes. The fixture now constructs
   the request in its adapter's VM realm and proves missing artwork support
   preserves symbol rendering. No product boundary was weakened for the test.

The initial public adapter RED was the missing `renderArtwork` method: one of
five tests passed, and the artwork cases failed. Its 4,224-byte raw receipt is
`2026-10-30-raycast-artwork-renderer-red.tap`, SHA-256
`a1a6fd35b2061930eeecde58ec560e4690878f0a6f3f5c45e59c55bbc3e0d464`.
The receipt was first saved in repository scratch; its owner moved it to chat
scratch using exclusive creation, verified identical bytes/hash and removed
only its original receipt. No other scratch content was touched.

Parent final verification passed **82/82**, with no failures, skips or
cancellations. The actual adapter is bundled in memory with fake process,
filesystem and native exports. Cases cover exact cloned arguments, metadata
removal, optional feature ABI/accessors, platform/file gates, invalid inputs and
outputs, owner retirement, input mutation and fixed failures. They do not draw
any image or load the real addon. Existing inventory/catalog, palette and PNG
checks also passed. Fresh TypeScript and whitespace checks exited 0.

```sh
.stage/node-runtime/bin/node --test --test-reporter=tap tests/launcher-mac-artwork-renderer.test.ts tests/launcher-mac-symbol-renderer.test.ts tests/user-raycast-launcher-artwork.test.ts tests/user-raycast-installed-inventory.test.ts tests/user-raycast-catalog.test.ts tests/user-raycast-menu-image-data.test.ts tests/launcher-extension-appearances.test.ts
.stage/node-runtime/bin/node node_modules/typescript/bin/tsc --noEmit --pretty false
git diff --check
```

The reused CPU driver checked the actual menu translation unit with
`-fsyntax-only -Wall -Wextra -Werror` for arm64 and x86_64. Both final checks
exited 0 with empty output after the lifetime correction. All recorded C++/header
inputs matched before/after, and the private compiler-cache root was removed
after its directory identity was checked. No binary was linked or loaded. Exact
arguments, inputs and cleanup are in `2026-10-30-raycast-artwork-renderer-syntax.json`;
the unchanged reused driver is saved alongside it. The earlier pre-correction
syntax receipt remains in chat scratch and is not the final proof.

Parent and independent reviews applied all three references: simplification,
security and performance. Initial independent verification freshly passed 17
mocked tests and TypeScript. Its final focused review accepted the lifetime
correction with zero remaining findings; it did not repeat native checks.
Final reviewed SHA-256:

```text
52b6ed6fd6006fd0a76a36bd36c8968d746626466bda412d5a24aa82ecf6fca6  src/launcher-symbol-native.h
18b4614dc2a9d0c3456c37c137b1d31baeae2300512c33fff43f72616e652e2f  src/launcher-mac-symbol-renderer.ts
688c523052e5c97fd043fbcbf8f72668fc56bf795a0e344c4ef0df53771a39be  src/user-raycast-launcher-artwork.ts
48ece9bda652c13f7965cde13c5cec956ef81f091eb3e5436c6ec0ea2a65a993  tests/launcher-mac-artwork-renderer.test.ts
```

This closes only finite source work `.10.3.3.2`. Actual orientation, crop/alpha,
colors, sizing, mixed-job capacity, failure and environment cleanup remain open
under `.10.3.3.3` and the symbol native gate `.10.3.2.2.2`. The required
extended-display tool is absent; there was no raw native/AppKit/app/main-display
fallback. Main/provider/core overlays and the picker are not yet wired by this
step. There was no product build, package, stage refresh, GUI, screenshot or
installed-app check. The last product CPU build is still nickname-only
`d229959e`. No dependency, Tinycast artwork/code, user profile, worktree or push
was used. The whole 37-group / 131-clause / three-exclusion goal, 735.324 ms pause,
outer proof and native/provider/fidelity/installed/release/human gates remain open.
