# Current Compatibility CPU Build: Independent Postbuild Review

## Result

**Confirmed findings: 0.** The saved phase receipts and postbuild summary agree on the finite CPU build result. No receipt mismatch or material evidence-boundary issue was found. This review is not app, extension, native-addon, visual, installed, or full-goal acceptance.

All three review references were applied: simplification, security/hardening, and performance.

## Evidence checked

- Fresh owner: `/Users/taowang/projects/tockteam/.cache/raycast-controls-build.noindex-rSN2Al`. The owner receipt binds execution HEAD `58487e51e68ecf62b6018b7b33633049b0b52874`, source HEAD `e78fb59dd37f3c8fab007af59a57cff6dcfd633f`, the v2 pre-owner receipt, and the frozen v2 driver/supervisor/custody hashes below.
- The pre-owner receipt records the f71 baseline reconstruction (`8cb289127213ca9e331669218e016e6faa18a5d85ddb2789dd3abf2ff7fd8943`), with 225 distribution entries and 292,383 stage entries. Its saved result says the complete baseline matched before owner creation. The execution HEAD differs from that historical baseline as expected; the before receipt links its archive to f71.
- The v2 ledger fence pins the published compatibility ledger before parsing and requires the collected ledger row to retain the same byte hash. The before receipt records 3,111 inputs including the ledger row (848,153 bytes, SHA-256 `62864549aa53b00208638caed39d4ab05f18599fc437b9b352ebf9735e9c21cb`). Before/build/after input arrays, stage inventories, and staged Node identity compare equal in the saved receipts.
- `before-result.json`, `build-result.json`, and `after-result.json` each report terminal and child-terminal objects `{code: 0, signal: null}`, `childClosed`, `homePreserved`, cleanup/process-cleanup/final-census/terminal-inspection success, and removed owned temporary roots. Failure, remaining-owned, unresolved-ownership, unowned-marker, and unowned-group arrays are empty. The receipts have no SecurityAgent observation; the run summary/logs report none observed.
- The summary reports 1/14/1 captured actor rows across before/build/after (16 observed rows total). This is the run’s captured actor evidence, not a claim of a global process census.
- Saved inventory comparison agrees with the summary’s seven changed distribution paths and zero removals: `dist/launcher.css`, `dist/main.js`, `dist/main.js.map`, `dist/plugins/skins/client.js`, `dist/plugins/trusted-raycast/runtime.js`, `dist/plugins/trusted-raycast/runtime.js.map`, and `dist/splash.html`. There were no stage or Node changes. The build logs include native compiler activity, but the three native output artifacts remained byte-identical to before; no addon was loaded or validated.
- The later saved stylesheet check pins `dist/launcher.css` at `b4ff024a37df175f74ac71dc52bb8159b31587c97fbc7a732460e873bde42b5b`, confirms six editor utilities and the scoped hidden-important rule excluding `until-found`, and records all three native files unchanged. This is byte-level output inspection, not browser rendering or visual acceptance.
- The static-admission receipt reports 3 bundles and 15 fixed pins unchanged against the prior/before evidence. Its inspected import path is limited to filesystem/crypto/path helpers; extension bundle code was not executed. No app or browser was launched.

## Pins

| Evidence | SHA-256 |
|---|---|
| Postbuild summary | `e68d82145cb980a6cd088124af15b070723646f3534f37e1cff80ce55a7b6b8f` |
| Owner receipt | `ab2a3aafb69d712ec186ab5d6dfbfcb01e4cb542450d5a80534c70f01771a76b` |
| Before result | `9c92a4fa78d96678350e63c2702e8b88e1f26c56c260bc61570369afd7f6ce70` |
| Build result | `a69345a729bc0b2c40171210602c695c93250e34e49354f6ff3742deb75e6e87` |
| After result | `b30bf73e19d6c56423da63dc2d3b6edc8b8e8c184cc0452820bed931224f8534` |
| v2 driver | `1752a596c057350b8ef426f29844d2cd289c523109b53c4cdc285f97f831286c` |
| v2 supervisor | `dc8d292ffb47ff7876075839513647d7635342e24bba15112a92174fb02e88dc` |
| Process-custody helper | `0bbfa58a44d160f305938784a7567827c095bb8da874db41ec3f9022dcb3da41` |
| v2 pre-owner check | `22b2bd446fcd78a68bdd1a5e89c83c4b923a145672b29bbf7a323f473dd03f78` |
| Stylesheet check | `971241fa808ec05ea28719fa8939a4552b43060e1a2a09668b82ca1b4a25f773` |
| Static-admission script | `ff8fc0f0b3905296cb25a8cda87d5d07134dc0f7b2d75d3ce003c252b86f0d55` |
| Static-admission result | `16ee692e6bc4938c17fbb9ebe9b328ed5c130802fcd6fe34ce24bb4b614fe154` |

The result-file hashes are independent pins for the three phase results. I checked their saved fields and compared the recorded dimensions and deltas; I did not query any recorded process identifier, inspect a live process tree, run a build or test, load a native addon, launch an app, or read the pending packed-inventory archive.
