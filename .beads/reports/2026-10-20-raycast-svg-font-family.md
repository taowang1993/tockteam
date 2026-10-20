# Literal SVG Font Family Keys

Source: 79176bc630a1016f72e94f6985dc3bb1915063ce. The helper builds literal UTF-8 keys using full case folding without composition normalization or language tailoring, following [CSS Fonts 4](https://www.w3.org/TR/css-fonts-4/#localized-name-matching). It preserves accents, character width, whitespace and empty quoted names. German sharp S, Greek sigma and ligatures receive full-fold mappings; composed and decomposed ring letters stay distinct.

The helper bounds the string before copying, reuses strict 256-byte UTF-8 validation and folds a mutable copy. It uses [CFStringFold](https://developer.apple.com/documentation/corefoundation/cfstringfold(_:_:_:)) with only case-insensitive folding and the canonical root locale. The local SDK explicitly documents both the lack of normalization and CFLocaleGetSystem's root backstop. Results are compared as literal bytes, with a 1,024-byte post-fold cap. The caller's mutable input remains unchanged.

The compiled stub failed **28 intended assertions among 46 cases** before implementation. GREEN passed 46. Final parent **9/9 tests** passed, including **46 synthetic names, 50 strict font Host-model cases and 58 presentation Host-model cases (154 data cases)** plus 6 JavaScript tests within 9. Typecheck passed. Independent review passed **2/2 fixtures and 96 data cases**. Counts overlap; tests and data cases are different units.

**Total confirmed findings: 0.**

Final effective commands, through the bounded selected-input runner:

```sh
/Users/taowang/projects/tockteam/.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-svg-font-family-final-parent-focused-20261020-a --test --test-concurrency=2 --test-timeout=180000 tests/user-raycast-svg-font-family-native.test.ts tests/user-raycast-svg-font-native.test.ts tests/user-raycast-svg-style-native.test.ts tests/user-raycast-svg-font-values.test.ts
/Users/taowang/projects/tockteam/.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-svg-font-family-final-parent-types-20261020-a node_modules/typescript/bin/tsc --noEmit --pretty false
```

The proof preserves four parent runs and 12 once-only wrapper/root/group observations, plus independent custody. Fixture children belong solely to runOwned; private roots were identity-checked before removal. No historical process was queried again. Text payloads are capped at 1 MiB per artifact and the proof is below 4 MiB; binaries are checksums only. All 641 saved ledger pins match, 37 requirement IDs remain unique, and both completion flags remain false.

The helper is not production-integrated and does not establish that any font family exists. Foundation supplies its platform Unicode data; the tests do not prove every Unicode version or deployment. Universal fixtures execute only the host slice. Localized catalog matching, variable style application, native metric provider, text/tspan/glyph rendering and actual native/GUI/Electron/signed/installed/human/full acceptance remain open. No actual font file or font lookup, shaping, image decoding/drawing, pixels, GUI, module loading, product build/stage or installed/profile change occurred. Restart Electron after a later approved build/install; the installed app is unchanged. The overall implementation continues.
