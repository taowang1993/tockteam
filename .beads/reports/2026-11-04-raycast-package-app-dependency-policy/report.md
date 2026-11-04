# Historical App Dependency Policy

The app dependency policy now selects 85 historical production package roots, 157 internal alias expectations and 10 future generated top-level selectors. All 85 roots are retained, including leaf seeds. This is an exact expected-input policy derived from saved evidence; current filesystem and packaging acceptance remain open. Task `tockteam-qwzg.10.5.12.13` remains in progress.

The [first-party source audit](/Users/taowang/Documents/Codex/2026-10-31/read/outputs/launcher-package-current-first-party-f3aaa40c/report.md) was published separately at `f3aaa40c`. This checkpoint adds historical dependency policy and bounded metadata recovery.

## Chosen Historical Inputs

| Historical Group | Package Roots | Files | Directories | File Bytes |
| --- | ---: | ---: | ---: | ---: |
| Non-YAML production packages | 84 | 4,126 | 388 | 16,092,368 |
| YAML package | 1 | 37 | 8 | 961,561 |
| Total | 85 | 4,163 | 396 | 17,053,929 |

The 4,559 file and directory records have unique safe paths and recorded parent directories. Each root directory's exact seven-field identity binds its record path prefix before descendant attribution. Identifiers are used as identifiers, rather than dense array positions; the YAML package has its own evidence group. All 85 historical manifest identities, sizes and SHA-256 values matched their root coverage records.

The 157 internal alias descriptors retain identities, literal targets, declaration facts and parent/target bindings. Their lexical targets land in the selected 85-root set. Seventeen roots and ten alias edges preserve both production and builder provenance. The ten top-level selectors are planned generated links matching the chosen 16-field manifest; no current source link or actual link creation is claimed. Lock facts and manifest declarations remain separate; this is not a semver or runtime-resolution proof.

## Metadata Recovery and Validation

The already sealed 1,566,084-byte owned metadata file was read once for this new purpose through the existing reader's two same-file-descriptor passes. SHA-256, identity, strict EOF and close checks protected both passes. Reads used 65,536-byte chunks, and output records were reframed into 48 new owned shards of at most 32,768 bytes plus a result.

The canonical 4,514-record array has 1,525,875 bytes and SHA-256 `d54c54e66ad47028ab70e2f84441add5b5bb487da47651325c46246574059100`. It was reconstructed incrementally from the new shards. The metadata recovery used the explicitly pinned `jsonparse` 1.3.1 tool-code exception: a 551-byte manifest and 15,570-byte source were authenticated before evaluation. The later policy step used only owned small metadata, the custody helper and Node built-ins. Neither step queried the selected app dependency contents or reran an original payload producer.

Before any large metadata read, review found an overstated memory claim. The corrected scope discloses that a parser chunk may return all 4,514 accepted rows and retain sparse slots. The caller does not accumulate the whole raw record array or dataset text. The policy step uses bounded root/alias/selector arrays and a maximum 4,559-entry path map. There is no lower transient-row or peak-heap guarantee. The normal retained-file limit remains 65,536 bytes.

The single metadata recovery `03f024` and single policy evaluation `7a6e9d` both returned terminal exit 0. Both producers are permanently spent. Eight policy outputs total 164,093 bytes, with a maximum file size of 35,161 bytes. The parent independently compared every root, alias and selector row against the pinned small metadata. Child pending flags are historical pre-acceptance facts; separate caller records bind successful terminal acceptance without rewriting those flags.

Root and strong pre/post review applied code simplification, security and hardening, and performance optimization, with zero remaining material findings. Post-review read only the new owned evidence. No test cycle was added; the prior 60 global and 47 private genuine cycles are unchanged.

## Remaining Work

The builder has 262 total roots: 245 builder-only and 17 shared. Its absent optional `@electron/windows-sign` edge 279 remains unresolved, with no macOS exemption established. Tool custody remains open.

Current dependency identities, exact directory names/EOF and physical aliases still need their own bounded review. Staged runtimes, resources, Electron 42.3.0 and tool custody, destinations, copy cost, complete inspection and actual packaging remain separate prerequisites. Actual acquisition, copying, building, signing or app execution requires a separate concrete Root and strong decision.

Whole inventory, provenance, physical closure, destination, copy, package, actual owner and full-goal admission remain false. No app, native GUI, installed-app or user-data action occurred. The 37-group, 131-clause goal with exactly three exclusions and approved extras remains incomplete; the recorded 735.324 ms pause also remains open.
