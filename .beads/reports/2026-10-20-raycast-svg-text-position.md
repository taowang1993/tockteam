# SVG Text Coordinate Source Mapping

Source: 55374ce1a9241e6eaa43995223cc9dcf1cbe1d51. The new helper maps admitted Text/Tspan x/y lists onto caller-selected code points. Descendant entries override ancestors independently by axis; omitted child entries keep their ancestor reference, extra list entries are ignored, and values do not repeat. Each result retains its declaring node and list index for later length evaluation. These rules follow [SVG2 character indexing and positioning](https://www.w3.org/TR/2026/CR-SVG2-20261006/text.html#TextLayoutAlgorithm).

The caller must supply final post-layout addressability and Content collected from the same validated node array. Defensive checks enforce scalar boundaries, ranges, mask shape and fixed limits; they do not authenticate fabricated Content provenance. A boundary-rank map avoids repeated full-subtree scans. Shared work reservations precede buffers, span inspection and coordinate assignment; failed work returns no partial result.

**Total confirmed findings: 0.** Parent and independent review applied all three required references. The compiled nil stub failed both initial mapping checks, followed by GREEN for two cases and then 56. The parent corrected two expected values in the 24-case mechanical draft before executing it. Thirty parent cases cover cumulative work failures, malformed masks, supplied-content guards, maximum lists, deep 60,000-unit input and 512 source nodes.

Final parent and independent checks each passed four fixtures with 189 overlapping data cases: 56 positioning, 41 source collection, 45 scalar index and 47 Phase-I whitespace. TypeScript noEmit exited 0. Parent runs preserved 82 selected explicit inputs. Exact verification commands through the pinned-Node bounded runner were:

`--test --test-concurrency=2 --test-timeout=180000 tests/user-raycast-svg-text-position-native.test.ts tests/user-raycast-svg-text-content-native.test.ts tests/user-raycast-svg-text-index-native.test.ts tests/user-raycast-svg-text-space-native.test.ts`

`node_modules/typescript/bin/tsc --noEmit --pretty false`

Foundation-only readers compiled both architectures and executed the host slice. Their owners retired the compiler/readers and removed identity-checked private roots; the new wrapper/root groups were observed absent once after terminal.

This helper remains unconnected to production rendering. It does not decide addressability, trim whitespace, evaluate lengths, place glyphs or compute anchors. No font query/file read, shaping, image decode, native path/pixel/draw call, module load, GUI, Electron, root build/stage or installed change ran. The ledger has 662 checked pins and 37 unique requirements, retaining previous entries and both incomplete flags. Native text and final installed/human/full acceptance remain open.
