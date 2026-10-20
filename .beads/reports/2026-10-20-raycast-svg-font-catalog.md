# SVG Font Family Catalog Matching

Source: 152b47963a1dc411c57be3ec0d31d044e8a782a7. The resolver keeps every face in its supplied platform family. A localized name selects that whole family only when the same face also declares its canonical name under the same naming kind. This prevents older subfamilies from being redirected to a broader family; OpenType distinguishes [name IDs 1, 16 and 21](https://learn.microsoft.com/en-us/typography/opentype/spec/name).

Exact canonical names take priority. Otherwise, a unique eligible alias returns all family indices in catalog order, including faces without localized records. Multiple eligible families fail. A declared name without a safe anchor fails; a name absent from all metadata returns an empty unavailable list. A unique eligible alias overrides unrelated ineligible declarations. This conservative subset does not prove complete platform alias coverage. Literal folded bytes preserve case-fold expansion, composition, whitespace, width and U+FEFF distinctions, consistent with [CSS localized name matching](https://www.w3.org/TR/css-fonts-4/#localized-name-matching).

The supplied catalog is bounded to 4,096 members, 512 names per member, 8,192 combined work units and 256 selected faces. Malformed input and insufficient allowance leave work unchanged. A valid scan remains spent even if matching fails. The implementation uses fixed bounded passes without a retained catalog, global cache or new dependency.

After fixture setup corrections, the compiled nil stub failed **30 assertions among 49 cases**. The first implementation passed 46/49; three U+FEFF cases exposed a fixture decoder issue. Explicit UTF-16 construction passed all 49 with unchanged resolver source. Fifteen parent cases expanded to **64 catalog vectors**. Final parent **16/16 tests** passed **586 data cases** (530 synthetic and 56 Host-model), plus 6 JavaScript tests within 16. Typecheck passed. Independent review passed **4/4 fixtures and 262 data cases**. Counts overlap.

**Total confirmed findings: 0.** All three review perspectives were applied. Fixture syntax, expectation and decoder corrections are not product findings.

Final commands through the bounded selected-input runner:

```sh
/Users/taowang/projects/tockteam/.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-svg-font-catalog-final-parent-focused-20261020-a --test --test-concurrency=2 --test-timeout=180000 tests/user-raycast-svg-font-catalog-native.test.ts tests/user-raycast-svg-font-name-native.test.ts tests/user-raycast-svg-font-family-native.test.ts tests/user-raycast-svg-font-provider-native.test.ts tests/user-raycast-svg-font-style-native.test.ts tests/user-raycast-svg-font-axis-native.test.ts tests/user-raycast-svg-font-table-native.test.ts tests/user-raycast-svg-font-match-native.test.ts tests/user-raycast-svg-font-face-native.test.ts tests/user-raycast-svg-font-native.test.ts tests/user-raycast-svg-font-values.test.ts
/Users/taowang/projects/tockteam/.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-svg-font-catalog-final-parent-types-20261020-a node_modules/typescript/bin/tsc --noEmit --pretty false
```

The proof preserves six parent runs with 18 once-only wrapper/root/group observations, plus independent custody. Fixture children belong solely to runOwned; private roots were identity-checked before removal. No historical process was queried again. Text artifacts are capped at 1 MiB each and the proof is below 4 MiB; binaries are checksums only. All 648 source pins match, 37 requirement IDs remain unique, and both completion flags stay false.

This helper is not connected to production. No actual font file, lookup, shaping, raster decoding/drawing, pixels, GUI, module loading or installed/profile change was executed. Universal fixtures execute only the host slice. A separate peer build happened during the source hold while this was an unintegrated stub; it does not verify this helper. Native adapter/catalog/metadata/style application, text/tspan/glyphs and native/GUI/Electron/signed/installed/human/full acceptance remain open. Restart Electron after a later approved build/install; the installed app is unchanged.
