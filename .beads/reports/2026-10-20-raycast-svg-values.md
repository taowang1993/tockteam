# SVG Literal Value Normalization

Source: `8fe76752f45a53a4e6f58a806e8fca5d6d015b4e`. Beads: `tockteam-qwzg.8.14.13.2`. Parent native-menu SVG issue remains open. This follows the [passive geometry foundation](2026-10-20-raycast-svg-foundation.md) and changes no visible UI or native admission.

Lengths normalize SVG1.1 literal unitless/px/in/cm/mm/pt/pc values into user-space pixels, while retaining `%`, `em` and `ex` as typed tuples. The owning property must supply its percentage basis and correct parent/current font context; the parser makes no guessed font-metric or layout claim. Non-finite, oversized and nonliteral values are rejected. Opacity clamps finite literal numbers/percentages to 0–1. Paint becomes none/currentColor/canonical RGBA hex or a bounded local fragment plus an explicit solid fallback. External resources and CSS expressions are not forwarded. Existing literal color parsing is reused.

Separate public RED/GREEN cycles ran for lengths, paints and opacity. Each RED failed for its missing normalized value, then its corresponding GREEN passed. Final parent pure regression passed **27/27**; independent pure review passed **3/3**, counts overlapping; no skips/failures. Final noEmit exited **0**. Parent and independent reviewer applied all three required review references. **Total confirmed findings: 0.** Exact commands:

```sh
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-svg-values-regression-20261020-a --test --test-concurrency=2 tests/user-raycast-svg-values.test.ts tests/user-raycast-svg-color.test.ts tests/user-raycast-svg-path.test.ts tests/user-raycast-svg-geometry.test.ts tests/user-raycast-svg-document.test.ts tests/user-raycast-svg.test.ts tests/user-raycast-image-color.test.ts tests/user-raycast-image-tint.test.ts
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-svg-values-types-20261020-a node_modules/typescript/bin/tsc --noEmit --pretty false
/Users/taowang/projects/tockteam/.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-svg-values-independent-20261020-a --test --test-concurrency=2 --test-timeout=90000 tests/user-raycast-svg-values.test.ts
```

The JSON proof pins both changed files, their imported helpers, all eight parent run artifacts, pre-run test manifests and the independent receipt. Parent freshly verified the recorded hashes and **591 current ledger pins**. Exact owned wrapper/root/negative groups were checked stopped once; independent custody checked its wrapper and negative group. No historical process probes were repeated. These checks launch only pure test runners/type checking and create no fixture/native/browser process.

Unverified: full scene/cascade/inheritance, reference resolution/expansion, font and percentage layout, every admitted visual construct, native schema/drawing/pixels, guarded screenshots, Electron/signed/installed/human acceptance and the remaining compatibility scope. Literal values do not establish full SVG support. No new dependency/runtime, native/account/Keychain/clipboard/OS-input effect, third-party execution, installed/profile mutation, worktree or push occurred. No screenshot or restart is needed for these unused Host-side normalizers; completed UX changes will require a later approved build/install and Electron restart.
