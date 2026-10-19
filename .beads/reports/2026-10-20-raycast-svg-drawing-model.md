# SVG Drawing Model and Native Validation

Sources: `89af7b58279932832a37fe3372916046b2f28e9b` and `cb71e56e`. Beads children `.13.4` and `.13.5` are finite source/metadata checkpoints; parent `tockteam-qwzg.8.14.13` remains open.

The Host now parses the existing passive SVG once into a frozen closed model for all22 admitted kinds and25 presentation fields. It retains typed geometry, matrices, lengths, fonts, image orientation and indexed local references without sending XML/CSS to native. Use instances inherit caller context; paint/clip/mask references retain definition ancestry. Source-tree, reference cycle, per-instance node/path/text/offscreen/pixel and64KiB derived-data bounds apply.

The new native Foundation/C++ header independently validates the model, exact source ordering, styles, references, work counts and embedded raster container metadata. It performs no font lookup, pixel decoding or drawing. The production native bridge does not yet include or consume this header; connecting and drawing every admitted construct is next. Public CoreGraphics/CoreText source work and compile-only verification remain separate from actual native effects.

Final parent Host checks passed **119/119**, final native checks **2/2**, no skips/failures; final TypeScript noEmit exited0. Independent final Host review passed **51/51** with37 current input pins; independent native review passed **2/2** with28 current pins and0 findings. Counts overlap. Both parent and reviewer applied all three required review references. Native coverage:76 Foundation JSON/typed-data vectors,324 raster metadata vectors,12 standard transforms and16 dimension cases. The schema executable compiled arm64/x86_64 and ran host architecture only.

**Total confirmed findings:3, all fixed before commit;0 open.**

1. **P2** — The metadata test cleanup could delete a replaced or unowned temporary root after its identity check failed. Affected: `tests/user-raycast-menu-raster-native.test.ts`. Fixed before commit: removal follows a successful device/inode/type check. Success cleanup ran; the identity-failure branch was source-reviewed, not explicitly exercised.

2. **P2** — Inline revert-layer lost a presentation attribute instead of rolling back only the style attribute. Affected: `src/user-raycast-svg-style.ts`. Fixed before commit; attribute snapshot retained across normal and important inline rollback. Behavioral RED/GREEN and independent B/C.

3. **P2** — Valid XML whitespace in viewBox was rejected by shared source admission and model conversion. Affected: `src/user-raycast-svg-content.ts`, `src/user-raycast-svg-model.ts`. Fixed before commit at all three splits; TAB/LF/CR and character-reference checks passed in Host/JSDOM/model. Behavioral RED13 (12 passed/1 failed), GREEN20/20 and independent C.

The rollback fix follows the [CSSWG inline revert-layer resolution](https://github.com/w3c/csswg-drafts/issues/6743) and [cascade specification](https://www.w3.org/TR/css-cascade-5/#revert-layer). An ordinary revert concern was retracted after primary-spec checking and is not counted. Fixture/typecheck/receipt-checker setup corrections are recorded separately in JSON.

Exact parent final commands:

```sh
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-svg-model-regression-20261020-d --test --test-concurrency=2 --test-timeout=90000 tests/user-raycast-svg-model.test.ts tests/user-raycast-menu-image-data.test.ts tests/user-raycast-menu-raster.test.ts tests/user-raycast-svg.test.ts tests/user-raycast-svg-document.test.ts tests/user-raycast-svg-path.test.ts tests/user-raycast-svg-geometry.test.ts tests/user-raycast-svg-color.test.ts tests/user-raycast-svg-values.test.ts tests/user-raycast-svg-font-values.test.ts tests/user-raycast-svg-style.test.ts tests/user-raycast-svg-declarations.test.ts tests/user-raycast-image-browser-palette.test.ts tests/user-raycast-image-color.test.ts tests/user-raycast-image-tint.test.ts tests/user-raycast-menu-artwork.test.ts tests/user-raycast-grid-content.test.ts tests/user-raycast-grid-images.test.ts tests/user-raycast-image-resource-fallback-core.test.ts
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-svg-model-types-20261020-e node_modules/typescript/bin/tsc --noEmit --pretty false
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-svg-native-validators-regression-20261020-b --test --test-concurrency=2 --test-timeout=180000 tests/user-raycast-svg-model-native.test.ts tests/user-raycast-menu-raster-native.test.ts
```

Independent commands:

```sh
/Users/taowang/projects/tockteam/.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-svg-model-independent-20261020-c --test --test-concurrency=2 --test-timeout=90000 tests/user-raycast-svg-model.test.ts tests/user-raycast-menu-image-data.test.ts tests/user-raycast-menu-raster.test.ts tests/user-raycast-menu-artwork.test.ts tests/user-raycast-svg-style.test.ts tests/user-raycast-svg.test.ts
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-svg-native-model-independent-20261020-a --test --test-concurrency=2 --test-timeout=180000 tests/user-raycast-svg-model-native.test.ts tests/user-raycast-menu-raster-native.test.ts
```

The JSON proof embeds34 parent/helper run artifact sets and102 already-recorded once-only ESRCH observations, current independent receipts and historical RED/GREEN receipts. Fixture compiler/reader processes and roots were retired by their owning tests; reviewers retired their wrapper/root groups. No historical PID/group probes were repeated. All **603 current ledger pins** match; all37 requirement IDs remain unique and full-goal flags remain false.

- The normalized model and native validator are not yet consumed by the production native menu. This is not complete native SVG support.
- No native font lookup, compressed-pixel decode, image drawing, CoreGraphics/CoreText execution or GUI/installed verification occurred. The standalone schema harness compiled both arm64 and x86_64 and ran host architecture; it is not a production bridge build.
- The Host model caps serialized derived JSON at64KiB. This is an explicit additional complexity limit: an admitted62667-byte SVG with16 paths of391 normalized commands produces265937 bytes of path arrays alone, so the model rejects it. Source admission does not promise all admitted inputs fit derived budgets.
- Per-image source axis may be4096 only in the explicit SVG path; ordinary menu raster defaults remain256. Synthetic JPEG/WebP metadata fixtures do not prove compressed decoding.
- The119-test selection includes a real first-party Grid child/private temporary runtime build and JSDOM. It is not a real-browser screenshot or wholly in-process proof.
- Supported extended-display tool metadata discovery returned no matches. No actual display inventory, browser or Electron launch occurred. Screenshot/human acceptance remains pending.
- No new dependency/runtime, actual account/Keychain/clipboard/OS-input effect, third-party extension execution, installed/profile mutation, worktree or push occurred.
- Main generic OAuth, unidentified Form and SDK-menu policy decisions, final composition/build/stage/notices/native/installed/human gates and full37-group acceptance remain open.

The installed app is unchanged. After a later approved build/install, restart Electron to see completed UX changes; screenshot and human acceptance are still pending.
