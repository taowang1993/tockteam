# Runtime Selection Applied

The tested runtime path policy was applied to the accepted saved inventory. Execution used checkout35a35ce7; this is metadata preparation for private package assembly, with no runtime payload copied or application built.

| Result | Count |
| --- | ---: |
| Selected Regular Files | 232,812 |
| Required Directories | 40,738 |
| Retained Aliases | 18,831 |
| Selected Regular Bytes | 2,626,608,809 |
| Skipped Files | 1 |
| Skipped Bytes | 0 |
| Retained Alias Targets Excluded | 0 |
| Retained Alias Targets in Omitted Empty Directories | 0 |

The sole skipped file is node-runtime/lib/node_modules/pnpm/dist/node_modules/undici/lib/llhttp/.gitkeep. All selected directories are needed. The unselected structural .stage container accounts for the other inventory row.

The completed pass checked507 accepted alias packets and3,740 accepted candidate packets:4,247 packets/133,625,650 bytes. Packet hashes, full seven-field identities, exact names, schemas, ordinal continuity and wire hashes matched. It normalized292,383 entries and processed40,739 directory closes. Existing parsers and the tested path helper were reused. All-three-reference review covered simplification, security/hardening and performance before the pass. Root verified the small result and actual terminal return without replaying inputs.

Confirmed findings:1 tooling issue, fixed;0 unresolved material findings in this pass.

1. **[P2] Incorrect saved-control field stopped startup.** Application01 used the candidate caller's field name for the alias caller. It stopped before packet processing. Application02 asserts the recorded alias schema and allNewOwnOutputBodiesAndFull7Verified field. Its syntax check and corrected actual pass exited0. Original failed code and native return are preserved.

The successful pass uses previously accepted alias terminal facts; it does not independently establish physical chain closure, current source provenance or final builder configuration. Copy eligibility, package execution, owner approval and full-goal flags remain false. The installed app is unchanged.

Next work is the concrete reviewed private runtime copy: retain source identity/hash guards, fresh destination ownership, independent destination hashing and alias closure checks, then proceed toward package assembly/build. The735.324ms pause and separate native memory-floor failure remain open.
