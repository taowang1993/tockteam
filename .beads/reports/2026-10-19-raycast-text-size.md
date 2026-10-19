# Command Text Size

Selected extensions now receive an immutable environment.textSize of medium before command import. TockLauncher currently has fixed normal typography and no global text-size preference. This is a logical SDK compatibility level; it does not claim matching pixels or OS accessibility scaling. Explicit providers accept only medium or large, copy own data values including non-enumerable properties, and reject malformed/accessor/inherited metadata before replacing active delegates. Missing values remain explicitly unavailable for legacy/bundled providers.

Source checkpoint: c8b3b50bdf378035b760798a1c6dc11ed5293121. Beads tockteam-qwzg.8.2.21 covers this finite source/API/first-party-child gap. Proof: .beads/reports/2026-10-19-raycast-text-size.json. The full environment, 37-group audit and compatibility goal remain incomplete.

Total confirmed findings in this slice: **1**.

1. **P3 — The SDK text-size field was missing.** Affected paths: src/trusted-raycast-compat-api.ts:612 and src/user-raycast-child.ts:420. Extensions could not read the launcher's current logical text-size level. Status: finite source gap fixed and verified through the public API and real offline first-party view/no-view/menu children; actual product/installed acceptance remains open.

The retained inert SDK 2.0.3 declaration permits medium or large (Environment, lines 2673–2675), SHA-256 1784c5f2adec5676e34d75950ebe25c12c4615df0d91a4ed596903a18bf4a2b3, 317,955 bytes. Current launcher settings contain searchBarSize but no global font-size setting; terminal and Reader sizes belong to separate surfaces. No new setting, Main provider, environment variable, dependency or permission was added. isDevelopment and existing bundled providers retain their current behavior.

Three RED/GREEN steps prove the getter, provider validation/non-enumerable copying and real selected-child startup binding. The initial child RED only exposed generic Extension exited. The improved fixture caught only the explicit SDK unsupported error into an observable unavailable marker; a fresh RED showed that marker versus medium in all three modes before the child binding changed. Original identity, cache namespace and exact import/current assertions remain. Three new unit cases cover both sizes, mutation, missing data, invalid/inherited/accessor descriptors and preservation of native/cache delegates after rejection. Intermediate source states after the first baseline RED were not separately source-hash pinned.

Final broader verification: **84 passed / 9 explicitly skipped / 93 total**, zero failed/cancelled, exit 0:

    .stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-text-size-final-focused-20261019 --test --test-concurrency=4 --test-timeout=90000 tests/user-raycast-text-size.test.ts tests/user-raycast-environment.test.ts tests/user-raycast-appearance.test.ts tests/user-raycast-launch-context.test.ts tests/user-raycast-owner-author.test.ts tests/user-raycast-launch.test.ts tests/user-raycast-launch-input.test.ts tests/user-raycast-command-launch-api.test.ts tests/user-raycast-command-metadata-api.test.ts tests/user-raycast-preferences-open-api.test.ts tests/trusted-raycast-view-contract.test.ts tests/trusted-raycast-kaomoji-view-contract.test.ts tests/trusted-raycast-composition.test.ts tests/trusted-raycast-package-contract.test.ts

Eight skipped cases require a separately authorized owned launch run; the ninth requires a configured archive source check. Their exact names/reasons are in the JSON. They are not passing behavior evidence. Direct compiler exited 0 with empty diagnostics:

    .stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-text-size-final-types-20261019 node_modules/typescript/bin/tsc --noEmit --pretty false

Independent all-three-reference review passed **47/47**, exit 0, on the final hashes and found no unresolved source issue. Counts overlap. Node 24.20.0 / SQLite 3.53.4 was used. Private write:false API and child graphs retain their inputs and external-import sets, changing by +521 and +106 unminified bytes respectively; they do not stage the product. Existing React Doctor 0.9.18 returned no projects/diagnostics and null scores before and after, so no score or regression conclusion is claimed. No tool installation/update was performed.

All 13 recorded wrapper/root groups and 154 reported fixture command groups return ESRCH; no complete independent child-launch journal is claimed. Full appearance/launch/environment composition, actual guarded/native/real-command/installed/human and final acceptance remain open. No GUI/native/account effect, root product build/stage/install, worktree or push occurred. The installed app is unchanged; restart Electron after a later verified build/install.
