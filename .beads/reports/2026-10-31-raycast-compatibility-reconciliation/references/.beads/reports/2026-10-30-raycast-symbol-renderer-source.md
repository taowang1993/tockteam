# Desktop Symbol Renderer Source

The packaged first-party bridge now defines asynchronous SF Symbol rasterization
for Desktop Main. Existing menu ABI **6** stays intact; the symbol helper adds
`launcherSymbolAbiVersion: 1` and `renderLauncherSymbol`. The source requires
Desktop Main and an existing application, admits at most eight jobs, validates
bounded primitive symbol/color strings, and returns a PNG from a fixed 80-pixel
sRGB canvas. It creates no application, window, menu, input observer or event.

Each worker owns its image copy, bitmap, graphics context and autorelease pool.
The source draws a centered white glyph through its alpha mask over a rounded
color tile, with a fixed 0.83 tile extent. It restores graphics state on failure,
releases per-job resources, deletes the async work and decrements admission before
settling the promise. C++ and Objective-C failures reject with fixed text. This
design follows Apple's guidance for independent images and offscreen bitmap
contexts on worker threads; actual behavior still needs the guarded app check.
[Apple Thread Safety Summary](https://developer.apple.com/library/archive/documentation/Cocoa/Conceptual/Multithreading/ThreadSafetySummary/ThreadSafetySummary.html),
[Apple Graphics Contexts](https://developer.apple.com/library/archive/documentation/Cocoa/Conceptual/CocoaDrawingGuide/GraphicsContexts/GraphicsContexts.html).

The TypeScript adapter checks macOS/browser process identity before filesystem
inspection, then requires an absolute `menu-native.node` path, a regular file
that is not a symbolic link, a size of at most 8 MiB, menu ABI 6, symbol ABI 1 and
an own-data entry point. It
snapshots the inert appearance and checks ownership before/after awaiting native
work. Only pinned palette colors are sent. The returned Buffer must be at most
64 KiB, have an 80 × 80 header and pass the existing complete PNG-container
sanitizer; only canonical PNG data reaches the caller. Rejections expose fixed
text. No renderer filesystem or native API is added by this helper.

Total confirmed verification findings: **2**, fixed in
`tests/launcher-mac-symbol-renderer.test.ts`.

1. **P3 — The initial test expected ABI validation before loading exports.**
   Exported version values can be checked only after loading the guarded module.
   The corrected cases require no load for failed platform/process/path/file
   gates, and exactly one guarded load with zero render calls for bad ABI or
   missing entry points. The unchanged production boundary passes.
2. **P3 — The initial test rejected valid errors from its VM realm.** Host
   `instanceof Error` did not recognize VM-created errors. The test now uses
   `node:util.types.isNativeError` while retaining generic-message and path-leak
   assertions. It passes without changing production error handling.

The initial positive public test failed against the unavailable adapter stub.
The final mocked adapter suite passed **5/5**. It bundles the actual TypeScript
adapter in memory and supplies a fake native module; it never loads the real
addon. Tests cover gates/ABI, valid palette arguments, request snapshots, retired
owners, invalid sizes/CRC/formats and sanitized errors. With the existing
palette and PNG-sanitizer checks, the parent final selection passed **11/11**,
with no failures, skips or cancellations. Fresh TypeScript and source whitespace
checks exited 0. The fixture's PNG proves packet handling, not glyph rendering.

The final compiler check used `-fsyntax-only -Wall -Wextra -Werror` against the
actual menu translation unit for **arm64** and **x86_64**. Both exited 0 with
empty output. All recorded C++/header inputs matched before and after checking
and still matched the final source; the owned temporary compiler cache was
removed after its directory identity was checked. No native binary was linked
or loaded. This is CPU syntax evidence, not a product build, native lifecycle,
pixel or performance result. No global process census is claimed.

```sh
.stage/node-runtime/bin/node --test --test-reporter=tap tests/launcher-mac-symbol-renderer.test.ts tests/launcher-extension-appearances.test.ts tests/user-raycast-menu-image-data.test.ts
.stage/node-runtime/bin/node node_modules/typescript/bin/tsc --noEmit --pretty false
git diff --check
```

Exact compiler arguments, input pins and cleanup result are in
`2026-10-30-raycast-symbol-renderer-syntax.json`; the saved driver is
`2026-10-30-raycast-symbol-renderer-syntax.mjs`. Raw final test output is
`2026-10-30-raycast-symbol-renderer-source.tap`.

Parent and independent reviews applied all three references: simplification,
security and performance. Final independent review found zero remaining source
findings and freshly passed five mocked tests. Reviewed native header SHA-256:
`fb09b24250250931f075197b8ac3e45aac4470247c424bbd5ea4ea1fabe7d112`.
Reviewed adapter SHA-256:
`df4ec2734d2dc7c8264c83563298b9b72f43fe87c988d7c7ad7b9b5bb7ff167b`.

This is finite source child `tockteam-qwzg.10.3.2.2.1`. The actual PNG, glyph,
color, capacity, environment teardown and menu interaction check remains open
under `.10.3.2.2.2`, so the parent rasterization task remains incomplete. The
required extended-display tool is unavailable; no raw native/app or main-display
fallback was used. Existing tests that load the real menu addon were deliberately
not run through this Node fixture route. Original-artwork inheritance, the owned
picker, product build/package, guarded Desktop/installed/visual checks, custom
shortcuts, storage recovery, the 735.324 ms pause and the full 37-group /
131-clause / three-exclusion goal remain open. The last product CPU build is
still nickname-only `d229959e`; the installed app is unchanged. No new dependency,
user-data change, stage refresh, worktree or push was used.
