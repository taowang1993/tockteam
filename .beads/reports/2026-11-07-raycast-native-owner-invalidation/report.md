# Native Renderer Owner Invalidation

The corrected native-owner check passed in the signed private Mac app on November 7, 2026 (Asia/Shanghai). Execution 16920 ended with exit 0, two clean quits, and supervised cleanup. It verifies the production renderer's currentness contract using a private transpiled source copy and controlled owner callbacks. It does not establish the production UI's owner lifecycle or cancel native work.

| Check | Observed Result |
| --- | --- |
| Owner revoked after submission | Four symbol and four artwork requests occupied all eight native slots. The owner was revoked in the same JavaScript turn, before native promise continuation. All eight completions rejected with the required currentness messages. |
| Owner already stale | Two requests rejected at their first currentness check while eight fresh jobs occupied the native queue. They did not enter that full queue. |
| Recovery | Eight fresh requests succeeded. Both batches refused ninth symbol and artwork requests. All 18 renderer promises settled; 16 native drawing jobs completed. |
| Output | Eight recovered, normalized PNGs decoded as nontransparent 80 × 80 sRGB images. Root inspected all eight originals: four colored star tiles and four asymmetric artwork copies. |
| Reopen | The second app session remained uninstalled and disabled, with no extension children or drawing-matrix replay. Both unused native ABI-6 constructor probes closed. |
| Integrity and cleanup | All five payload-integrity flags passed. All 14,376 protected entries were unchanged. Remaining owned processes, unowned markers, Launcher page errors and failed requests were empty; no SecurityAgent appeared. |

The successful consumer recorded 75 process identities and the supervisor 46, with 17 overlapping identities and 104 in their observed union. The counts are not added as independent actors. Both sessions preserved HOME, used the mock Keychain, placed windows before display, disabled focus, and used showInactive. There were no extension installs, extension command executions, menu applications or screenshots.

The verifier source is committed at `4bfac8f9807a9c95fd37057f6d756234ee212932`. The helper contains nine unchanged production TypeScript sources (49,059 bytes), privately transpiled with the pinned TypeScript 6.0.3 compiler into nine JavaScript modules (49,801 bytes). Their original bodies match the accepted external Main source map. Manifest `c7cfb43584c8e916817620609b62cc91c64e51c59e5a28ead324a97c2aa88157` binds the files, compiler, options and import closure. This helper is separate from the literal closure in the packaged app.

The app reused signed package proof `15f557876d043b5dd54fe47555a60e7ced956c1b333364e0d46a69c1cae3ac39`, native addon `154cf98d92811b5f3d3b1a0187b57768e967c10baaffac6ea063e30dfb047610`, ASAR `5fd038787bc1aea4322075ab993d7a81734d59ef6e023eedf8044de84f943e03`, and bundle seal `960946758467d1827ceba42ddccee4045b3d0fe5a9bbc9ae25f8a32d3e3625c8`. No product or C++ code changed for this checkpoint, and it does not claim a whole-app rebuild from the verifier commit.

The first attempt, execution 70055, remains a strict failure. Its inspector context rejected dynamic import before owner drawing calls were reached. Cleanup and all five integrity flags passed, all 79 input pins were unchanged, and one unused constructor closed; no clean quit or owner-check success is claimed for that attempt. Its original result, supervisor, logs, input image and controls are preserved under `failed-run` and `controls`.

The fix uses feature-gated synchronous createRequire loading. The successful app reported Node v24.15.0 and synchronous loading enabled. [Node's module documentation](https://nodejs.org/download/release/v24.20.0/docs/api/modules.html#loading-ecmascript-modules-using-require) describes this loading path for a synchronous ESM graph. A regression executes the entire serialized helper in a VM without a dynamic-import callback: it reproduced the original error, then passed with the fix. The fixture's native file is inert text, and its factory sentinel throws before any native load. The final five focused selectors passed 67/67 and strict noEmit exited 0. All three source, launch and publication review perspectives are retained.

Main output is not diagnostic-free: both successful sessions retained one missing `launcher:theme-sync` handler message and one `desktop:tocktutor-dispatch-next` sender-unavailable message. Raw output is preserved. Static quit ordering could explain late requests after handlers are removed, but the message timing and cause remain unconfirmed. No warning was filtered out or classified as benign.

The input and output PNGs are exact byte copies of this run. Output bytes come through the production PNG normalizer; they are not represented as byte-identical to the separate raw native pixel checkpoint. The original consumer's publication=false field is retained; this derived report publishes only the reviewed allowlist after actual cleanup and inspection.

Only the controlled renderer-currentness checkpoint is accepted here. Actual UI owner lifecycle, literal packaged-closure execution, native-work cancellation, environment teardown with pending jobs, exhaustive artwork/symbol fidelity and exact glyph identity remain unverified. The full 37-group/131-clause goal with exactly three exclusions plus approved extras, the saved-menu pause, native64 memory-floor failure, physical/human/installed/provider and final release gates remain open.
