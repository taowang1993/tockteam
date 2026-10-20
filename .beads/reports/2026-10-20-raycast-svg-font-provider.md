# First Available SVG Font Metrics

Source: 788ee2381714b504603b2f23c9621d2b423d917b. The callback provider selects a canonical face in each requested family before testing whether it matches U+0020 (space). A space miss advances to the next family, without trying other faces in the same family. After every listed family misses, a nil-family request asks for the platform default as the terminal fallback. This follows the [first-available-font definition](https://www.w3.org/TR/css-fonts-3/#font-matching-algorithm).

For a matching selected font, a known finite nonnegative x-height is used, including zero. When no reliable height is supplied, the provider uses half the font size for that same font, as required by [CSS Values 4](https://www.w3.org/TR/css-values-4/#font-relative-lengths). A valid platform default remains the final fallback even if it lacks a space match. Lookup or inspection errors, malformed canonical faces and failed work reservations abort; they do not masquerade as missing fonts or unknown heights.

The provider reuses the existing Request, Provider, Reserve and canonical normal-style matcher. It preserves literal/generic family dictionaries, validates size/weight and handles valid zero size without queries. It charges lookup and inspection calls, reserves the matcher's bounded worst case before scanning faces, and checks the shared lease after callbacks so ignored reservation failures cannot publish a metric. Construction performs no lookup.

The compiled nil stub failed **40 intended assertions among 53 cases**, then the implementation passed 53. Eight parent unit edges and six ordinary renderer cases expanded the fixture to **61 synthetic and 6 Host-model cases**. Final parent **16/16 tests** passed **744 data cases** (466 synthetic metadata/provider cases and 278 Host-model cases), plus 6 JavaScript tests within 16. Typecheck passed. Independent review passed **3/3 fixtures and 339 data cases**. Counts overlap.

The added ordinary-walk fixture initially used raw markup where the existing SVG normalizer expects a data URI; its setup was corrected. The first root typecheck also observed a concurrent peer's graph-process fixture errors, which its owner corrected before the fresh passing check. Neither setup gap is counted as a confirmed product bug.

**Total confirmed findings: 0.** Final review applied all three required perspectives.

Final effective commands, through the bounded selected-input runner:

```sh
/Users/taowang/projects/tockteam/.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-svg-font-provider-final-parent-focused-20261020-b --test --test-concurrency=2 --test-timeout=180000 tests/user-raycast-svg-font-provider-native.test.ts tests/user-raycast-svg-walk-native.test.ts tests/user-raycast-svg-font-name-native.test.ts tests/user-raycast-svg-font-family-native.test.ts tests/user-raycast-svg-font-style-native.test.ts tests/user-raycast-svg-font-axis-native.test.ts tests/user-raycast-svg-font-table-native.test.ts tests/user-raycast-svg-font-match-native.test.ts tests/user-raycast-svg-font-face-native.test.ts tests/user-raycast-svg-font-native.test.ts tests/user-raycast-svg-font-values.test.ts
/Users/taowang/projects/tockteam/.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-svg-font-provider-final-parent-types-20261020-b node_modules/typescript/bin/tsc --noEmit --pretty false
```

The proof preserves six parent runs and 18 once-only wrapper/root/group observations, plus independent custody. Fixture children belong solely to runOwned; private roots were identity-checked before removal. No historical process was queried again. Text payloads are capped at 1 MiB per artifact and the proof is below 4 MiB; binaries are checksums only. All 646 saved ledger pins match, 37 requirement IDs remain unique, and both completion flags remain false.

The ordinary production walk is exercised with supplied first-party callbacks and a data-only Sink. No native font adapter is connected, and universal fixtures execute only the host slice. Native catalog/metadata/style application, text/tspan/glyph rendering and actual native/GUI/Electron/signed/installed/human/full acceptance remain open. No actual font file or font lookup, shaping, raster decoding/drawing, pixels, GUI, module loading, product build/stage or installed/profile change occurred in this slice. Restart Electron after a later approved build/install; the installed app is unchanged. The overall implementation continues.
