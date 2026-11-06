# Restore Runtime Dependencies in the Private Mac Package

The fresh private package contains the complete 3,895-file archive namespace, all 152 expected first-party files, and all ten direct runtime dependencies. Ad hoc signing and `codesign --verify --deep --strict` passed. At the signing checkpoint, the package was sealed without an app launch or installation. The product and proof source checkpoint is `abf5f1981e5486b4e9835ef2d04dd8059d04f632`.

## Confirmed Findings

Two confirmed P2 findings were fixed.

1. **[P2] UUID temporary folders cause npm to hide dependency paths.** The first real builder returned exit zero while skipping eight runtime packages. Static comparison found 2,696 missing files. A subsequent real `npm list` reproduced the cause: pinned npm 11.19.1 applies `@npmcli/redact` to its JSON output and replaces UUID-shaped path segments with `***`. The builder checks those literal paths and skips them. The actual dependency symlink and all ten manifests existed. Fresh `mkdtemp` folders with short alphanumeric suffixes preserve the paths: app clone `TH6AUg` and package project `XJCoE7`. Npm, dependencies, and the builder were not patched or reinstalled. The original UUID package remains unaccepted and untouched; its exit-zero record is preserved.

2. **[P2] The prepared signing launcher read an unbound scope.** Independent review of the unexecuted controller02 found that the JSON supplying the Node executable and worker-input pins was read without checking its reviewed hash and file identity. Controller03 obtains the exact scope pin from the request-pinned static inspection, compares it with the launch review, and verifies that file before using it. Follow-up review found no remaining material issue. Controllers01/02 were never executed.

## Validation

The two real npm diagnostics are retained in full. The first reports masked paths; the second reports existing, unmasked paths for all ten direct runtime dependencies. Both npm calls returned exit 1 for linked development-dependency problems. The subsequent real package build completed and its actual archive includes all ten dependencies. Archive verification establishes successful dependency inclusion.

Package02's real builder completed once, with its owned process group retired. Session99236 is terminal and must not be queried or replayed. Static inspection verified:

- Exactly 3,895 archive file paths, with zero missing or added paths versus the accepted previous package.
- Only `dist/main.js`, `dist/launcher.js`, and `dist/launcher.js.map` have changed descriptors. Dependency descriptors are unchanged.
- All 152 first-party members match the accepted clone byte for byte. All ten direct dependency manifests match the accepted previous package.
- The native addon remains SHA-256 `154cf98d92811b5f3d3b1a0187b57768e967c10baaffac6ea063e30dfb047610`; bundled Node remains `9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a`.
- Arm64 executable identity, plist archive integrity, five extra resource files, all 216 clone file bodies and 239 metadata records, and 16 worker input pins passed.

Archive: 37,176,673 bytes, SHA-256 `5fd038787bc1aea4322075ab993d7a81734d59ef6e023eedf8044de84f943e03`. Header: `23fe74d9e3efda13c827ef9e3e850e621657768ae80168c2cc7bc741ad8f73c9`.

The selected source-map check binds 13 map rows to ten current source files, including Main and the symbol widget. Renderer/preload maps are embedded and match the archive. The Main map is retained in the accepted clone/CPU evidence and binds the exact packaged Main body; it is not embedded in the archive.

## Signing and Seal

Signing03 ran once against the new owned app. Before signing, it refused shared regular-file hard links and verified that all 18,845 symbolic links stay within the app. It preserved HOME, used a private temporary folder, monitored SecurityAgent through cleanup, bounded commands and logs, and required owned process-group retirement.

Ad hoc signing used identity `-` and no timestamp. Explicit deep, strict signature verification returned zero. Archive, native addon, and Node hashes stayed unchanged. The final streaming seal covers 233,157 files, 41,012 directories, 18,845 links, and 3,101,943,222 file bytes:

`960946758467d1827ceba42ddccee4045b3d0fe5a9bbc9ae25f8a32d3e3625c8`

The accepted package proof has SHA-256 `15f557876d043b5dd54fe47555a60e7ced956c1b333364e0d46a69c1cae3ac39`. Signing session37413 is terminal and must not be queried or replayed.

## Evidence and Limits

The proof folder preserves original producer results, diagnostics, source-bound checks, reviewed controls, signing results, and native tool histories. The primary folder preserves the exact pinned npm redactor/display and builder collector sources used to explain the failure. `publication-inputs.json` records source paths, hashes, and identities; `SHA256SUMS` covers every other published file.

This is finite private packaging and signing evidence. It does not establish whole dependency-tree input preservation, notarization, release readiness, system installation, physical native interactions, or full compatibility. Actual-app verification of the early Back search fix and symbol marker fix is recorded separately from this package and signing acceptance. The complete 37 groups / 131 clauses / exactly three exclusions plus approved extras remains incomplete.
