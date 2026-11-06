# Packaged Browser Image Pixels

The owned signed private app passed the image-only browser check at source60ad9ba1. All four scenes passed in dark and light appearances: Grid, List/accessory/Actions, Detail Markdown/metadata and Form picker. Chromium decoded the actual screenshot PNGs and checked38 sampled points against fixture colors and adjacent backdrop pixels, with a tolerance of2 per RGBA channel. Both app sessions quit cleanly.

Eight original3024×1898 PNGs were hash/dimension verified and visually reviewed by Root. Dark captures use the built-in dark theme with no skin; light captures are separately labeled. Geometry is emulated1512×949 CSS pixels at2×. All sampled image regions are visible; the Grid remains scrollable. This is finite image/pixel evidence, not full layout or physical-display acceptance.

The source fixture covers owned asset/data/loopback URL, light/dark primary selection, real unavailable-primary fallback, explicit dynamic tints and circle/rounded masks. Mask corners match an adjacent DOM-confirmed empty padded canvas, while the rounded interior remains red. List, accessory, action, metadata and picker icons switch blue→red; Markdown stays the owned red asset. The local server recorded eight GET/image.png responses, all200. No outside image service was used.

The final consumer has checksPassed/cleanupPassed true, no errors, failed browser requests, changed protected files, remaining or unknown owned actors, or new SecurityAgent. All five source/package integrity flags are true. Consumer59 and supervisor56 process observations are not summed as distinct actors. The original installed app, accepted signed copy, source and generated outputs stayed unchanged. Native loading was skipped.

Confirmed material verification findings: **4, all fixed; 0 browser product defects**.

1. **P2 — Incorrect fallback fixture assumption.** The first actual run passed all dark scenes, then expected green for an omitted light primary. The existing public contract inherits the other primary before considering fallback. The corrected fixture explicitly references a missing owned light asset, exercising unavailable→fallback while retaining the green expectation. The first strict failure and successful cleanup remain archived.
2. **P2 — Weak mask assertions.** A square could pass the original rounded check, and a wrong-colored corner could pass the circle check. Clipped-corner/backdrop comparisons plus retained interior pixels now reject both errors.
3. **P2 — Fixture asset was outside assets/.** The public installation/asset resolver test failed before correction, then passed with the asset in its owned assets folder.
4. **P2 — Ambiguous source digest label.** The field now says currentSrcSha256, accurately identifying a digest of the DOM currentSrc string. screenshotSha256 hashes the actual PNG bytes.

Validation:46 focused first-party checks and7 existing image-normalization checks passed; TypeScript exited0. The exclusive-scene check had an actual failing then passing cycle. An initial unused type-suppression error was removed before the final type check. Root and independent reviews applied all three simplification/security/performance references; final current findings0. Existing supervisor06/worker03 were reused unchanged; no package/sign/install or repeated general storage/command scene.

This app predates native color fix883a4c99. The browser result does not verify that native fix, the installed addon/menu, FileIcon service rendering, every source/format/consumer/skin, provider accounts or human acceptance. Original image records110–111 and the37-group/131-clause/exactly3-exclusion-plus-extras goal remain partial. Native boundary pixels and coordinated final native build/package evidence remain next.

See consumer.json, supervisor.json and final-inspection.json for actual receipts, scope.json for inputs, and captures/ for the original PNGs. Private source/runtime provenance beyond the accepted current seals is not inferred.
