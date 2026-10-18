# Documented Raw Color Examples

The shared parser already supports all six `Color.Raw` examples listed in the pinned SDK 2.0.3 declaration. The new regression check verifies their canonical bytes through the pure browser color core and the existing Host tint entry point. This is a test and evidence addition; no production behavior or grammar changed. **Deprecated Brown, native color matching and full ImageLike/handoff acceptance remain open.**

## Confirmed Findings

**Total confirmed production findings: 0.** The uncovered exact SDK examples were a verification gap, not a demonstrated parsing defect. No behavior RED is claimed.

## Verification

Source commit: `ceb7288bda3a67ffe11049ac9283de44ac132eb6`; tree: `f701c82dcda8f05b36efdb4e97cc12b56dcec953`. The only source/test change from `89244bb5` is `tests/user-raycast-image-color.test.ts`, SHA-256 `5fa89123d54492b1207b34be4edbf9e51bd029f370f5ecceac257354cb6faaac`.

The retained declaration's `Color.Raw` comment, lines 1456–1465, lists `#FF0000`, `#F00`, `rgb(255, 0, 0)`, `rgb(255, 0, 0, 1.0)`, `hsla(200, 20%, 33%, 0.2)` and `red`. The first four red forms and the keyword produce `#ff0000ff` with contrast adjustment disabled. Independently calculated HSL chroma `0.132`, secondary component `0.088` and offset `0.264` give RGB `(67.32, 89.76, 100.98)` and alpha `51`, hence `#435a6533` after byte rounding. This expectation was checked mathematically rather than copied from the parser. The declaration's label “RGBA Percentage” accompanies an all-numeric example; this check does not infer extra syntax from that label.

For every documented example, the new test checks exact no-adjustment bytes through both entry points across all eight current appearances. It also checks default-contrast equivalence to the canonical value and distinct light/dark dynamic selection. Existing tests retain modern space/slash forms, hue units, percentage handling, clipping, aliases, descriptor and resource-expression rejection, and contrast behavior. These are source-level checks, not Raycast's exact native paint algorithm.

The existing two-file baseline passed **6/6**. The delegated single-file addition passed **3/3**. Root reviewed the complete one-file diff using the already-applied simplification, security/hardening and performance references, verified its saved/current hash, and independently passed **12/12**, zero skips/failures, across three related files. Direct TypeScript check and whitespace check exited 0. Counts overlap and are not additive.

```sh
NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node --test --test-concurrency=4 --test-timeout=90000 \
  tests/user-raycast-image-color.test.ts tests/user-raycast-image-color-modern.test.ts tests/user-raycast-image-tint.test.ts
NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node node_modules/typescript/bin/tsc --noEmit
git diff --check
```

Root logs: `/tmp/tockteam-raycast-raw-color-baseline.log`, `/tmp/tockteam-raycast-raw-color-valid-focused.log` and `/tmp/tockteam-raycast-raw-color-typecheck.log`. Their captured root groups **91590, 91750 and 91744** and wrappers were verified absent. No fixture child, browser, server or native presentation was started. The helper's short direct test run has no separately captured root identity and is excluded from that captured-root count. A preliminary root command named a nonexistent test file and exited before creating a runner; it is not test evidence. The corrected three-file command above is the accepted check.

The immediately preceding accessory checkpoint's broader run remains historical evidence: **1,893 passed, 27 skipped, 1,920 total, zero failed or cancelled**, at `71430c86`, before this one-test addition. It was not rerun for a test-only change with unchanged production source. Its old test-file hash is not presented as a fresh hash for the added case. The current ledger's **226 source pins and 37 unique requirement groups**, SDK declaration pin and Tinycast reference pin match. Audit/cleanup receipt: `/tmp/tockteam-raycast-raw-color-audit.json`.

## Remaining Acceptance

Only `tockteam-qwzg.8.22` closes for documented raw-example coverage. The SDK does not provide Brown's light/dark tuple in its declaration; none was guessed. Full native contrast/color/theme fidelity, remaining ImageLike surfaces, guarded Desktop screenshots, signed/installed/human acceptance and the whole handoff remain incomplete. Historical reports keep their captured scope; the Goal and full requirement audit remain open. No package-manager install, product build/stage/install, push, worktree, account, Keychain or OS-input effect occurred.
