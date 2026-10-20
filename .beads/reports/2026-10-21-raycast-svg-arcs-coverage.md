# macOS SVG Curved Stroke Coverage

Source: `d8f7d371cf07931b10e66092b3a74b1e0f66f090`. Issue: `tockteam-qwzg.8.14.13.6.20.5.6.4`. Tinycast remains a behavior reference only.

SVG `stroke-linejoin="arcs"` now reaches the existing macOS renderer. The native butt outline stays one nonzero-fill operand, and each complete join/cap plan is unioned separately at 8x binary resolution before reducing to 32px. The renderer clips that coverage in device space and applies stroke paint once, preserving gradients, fixed-width mapping, inherited clipping, masks and group opacity. Partial failures remain private and the existing shared work limits apply before growth.

The old B+1 curved-outline adapter remains only for its historical geometry fixture; production Sink uses the coverage route. This avoids depending on a cross-contour winding certificate. Sampling is an approximation, and does not claim exact Quartz antialias parity or universal curved geometry correctness.

## Verification

- Public Paint and Walker checks failed for missing arcs behavior before production edits, then passed. Final 48 Paint and 495 model/Walker rows pass.
- Final 13 focused tests passed; independent 5 tests passed. Type checking exited 0 with empty output. New native fixture skips by default.
- Existing 437 pure rows, 40 native path rows/62 boundary calls, 9 coverage shapes/9 equivalent mappings/19 controls pass. Stored native path and mask data matches the previous checkpoint and independent run exactly.
- New 13 Sink bitmap rows cover independent straight-corner union, overlap alpha 128, combined stroke/group alpha 64, clipping, mask use, mixed point caps, fixed-width reflection/compression and gradient order, normalized Q/C, closed interiors, dashes and endpoint caps.
- New 21 controls cover 14 coverage limits/failures, opposite-winding supplement union, 5 splitter/callback failures, and one-shot cap preparation. The round dot costs 56 shared command units; exact remaining budget succeeds and one less rejects.
- Universal arm64/x86_64 fixture compiled for minimum macOS12; only arm64 executed. All newly owned child groups retired and private `.noindex` roots were identity-checked and removed. Prior process IDs were not re-probed.

Exact final runner arguments (with `TOCKTEAM_RAYCAST_FIXED_NATIVE_GEOMETRY=1 TOCKTEAM_RAYCAST_FIXED_NATIVE_COVERAGE_MODE=run TOCKTEAM_RAYCAST_ARCS_COVERAGE_MODE=run`):

```sh
.stage/node-runtime/bin/node --test --test-concurrency=4 tests/user-raycast-svg-outline-bounds-native.test.ts tests/user-raycast-svg-stroke-union-native.test.ts tests/user-raycast-svg-stroke-stream-native.test.ts tests/user-raycast-svg-stroke-cap-native.test.ts tests/user-raycast-svg-stroke-emit-native.test.ts tests/user-raycast-svg-arcs-native.test.ts tests/user-raycast-svg-stroke-endpoint-native.test.ts tests/user-raycast-svg-stroke-clip-native.test.ts tests/user-raycast-svg-curved-outline-native.test.ts tests/user-raycast-svg-stroke-coverage-native.test.ts tests/user-raycast-svg-paint-native.test.ts tests/user-raycast-svg-walk-native.test.ts tests/user-raycast-svg-arcs-coverage-native.test.ts
```

Type check: `.stage/node-runtime/bin/node node_modules/typescript/bin/tsc --noEmit`. All runs used the frozen bounded custody wrapper; their exact argv, exits, selected pins, logs and cleanup evidence are embedded in the JSON proof. Parent selected 58 explicit inputs unchanged; that inventory is not a claim of the full transitive graph.

## Review

Total confirmed introduced findings: **0**. Parent and independent reviewer applied code-simplification, security-and-hardening and performance-optimization references. The reviewer retracted an initial no-callsite concern after checking the historical geometry fixture.

New fixture setup corrections are preserved in proof: missing candidate stroke colors/old rejection expectations, a signed comparison compiler error, top-first provider sampling, and replacing approximate manual gradient bytes with directly mapped independent native shading. None is reported as a confirmed shipped product bug.

## Preview and Remaining Work

![Synthetic Native Bitmap Preview](2026-10-21-raycast-svg-arcs-coverage.png)

Synthetic native bitmap montage at 8x display scale: upper left straight corner, upper right reflected fixed-width gradient, lower left closed stroke with empty interior, lower right translucent stroke. This is a private bitmap proof, not an application screenshot. No installed app was changed; this source must be rebuilt before an Electron restart can display it.

The user approved macOS continuation and private first-party background path/bitmap checks. The parent assessed these necessary fixed synthetic variants as the same in-memory effect category; no separate literal13-row approval is claimed. No GUI, product Node-API loading, fonts/image-file decoding, user data, account, clipboard, Keychain or input was used.

Real menus, tracking/accessibility, guarded Desktop/installed screenshots, human acceptance, remaining SVG text/font policy and USE-level strokes, and the full 37-group requirement audit remain open. Overall completion flags remain false. No root product build/stage/install or push occurred.

Proof: `.beads/reports/2026-10-21-raycast-svg-arcs-coverage.json` (5461605 bytes; SHA-256 `8a98a18eceb8bdda15c773202136aefcd57561d488285144b6037bb3f674c363`). Source and all historical requirement/verification entries are preserved.
