# Current First-Party Package Source Observation

The selected first-party source files passed a single read-only identity and content audit at clean main `f67d357cfd066aed0c516a3c35aba4e25a9edcde`. This completes the current first-party observation for the previously chosen private verification policy. Dependencies, runtime resources, destinations and actual packaging remain open.

The policy deliberately retains all 207 historical CPU output files, including compiled plugin bundles and maps. It remains distinct from the earlier 149-file literal comparison. The [source-policy report](/Users/taowang/Documents/Codex/2026-10-31/read/outputs/launcher-package-source-policy-f67d357c/report.md) records that choice, the exact 16-field generated manifest and the separate resource requirements.

## Observed Results

Before reading package file contents, the observer checked exact distribution names and EOF: 225 entries, comprising 207 files and 18 directories. It completed 214 zero-byte file-descriptor probes, including metadata-only inspection of the original `package.json`. The three known source ancestor identities and all ten historical file identities matched. Other file and subdirectory identities were captured for this run only.

| Selected Content | Files | Bytes |
| --- | ---: | ---: |
| Historical CPU outputs | 207 | 66,656,576 |
| `bin/tockteam`, `client.d.ts`, `host.d.ts` | 3 | 26,292 |
| `LICENSE` and `THIRD_PARTY_NOTICES.md` | 2 | 22,965 |
| Owned generated manifest value | 1 | 1,848 |
| Total | 213 | 66,707,681 |

Every historical SHA-256 expectation matched. The two root files matched their committed Git blob IDs at both the CPU source commit `c707508c362b24f7d9b616bd2560f38ac1a234da` and the audit head. The observer computed Git blob SHA-1 and SHA-256 from the same physical bytes; it did not read Git blob bodies.

| Root File | Bytes | Physical SHA-256 |
| --- | ---: | --- |
| `LICENSE` | 579 | `912b1f17bad78e9de8ff2e7811148646e1cd5f384e6d9006bb19b57ac7b3e14f` |
| `THIRD_PARTY_NOTICES.md` | 22,386 | `9b733996af844ca7a7df0bd270f9b379b0dcd8045a38b6d5a3f59f59598c93fe` |

The single actual launch was tool `a765a8`, with new handle `77618`; wait `ffb877` returned terminal exit 0. That handle is retired permanently. The observer is spent and must not be rerun for context, documentation, publication or head checks.

## Bounds and Review

The observer reused the reviewed pinned-span reader. It processed 1,185 contiguous spans, each at most 65,536 bytes, with 1,185 actual read calls. The reader's per-call 8 MiB and retained 65,536-byte caps were unchanged. Contiguous composition covered the two files larger than 8 MiB. Map and tar contents were opaque bytes: no parsing, extraction or evaluation occurred.

The child streamed seven metadata shards, ten content shards, a directory record and its raw result: 19 owned metadata files, each at most 32,768 bytes. The parent independently compared all 214 metadata and 213 content records using a bounded 214-entry map. It did not independently reread the physical source. The child raw result records its directory identity before creating its own raw file; caller acceptance separately records the directory identity after child exit.

Root and strong pre-execution review applied code simplification, security and hardening, and performance optimization. Post-execution strong review authenticated the controls, all 19 metadata files and exact directory names, then cross-checked the saved rows; it found no material issue. The peer queried only saved audit metadata. No source or test replay was used for review or publication. The genuine test-cycle counts remain 60 global and 47 private; this observation adds no test cycles.

Fixed Node path, version, seven-field file identities and the exact six-value environment were checked. No fresh runtime-binary body hash is claimed. Identity checks across time are observations, not an atomic snapshot or protection against a hostile writer. There is no global-buffer or peak-heap guarantee.

## Remaining Work

This observation excludes dependency and builder trees, staged runtime resources, the macOS icon and PNG resource, `bin/tockteam.cmd`, destination contents and package-tool closure. The generated manifest is saved data; it has not been written into an application input tree.

Whole-inventory, source-provenance, physical-closure, destination, copy, package-execution, actual-package-owner and full-goal admission remain false. Actual packaging requires a separate concrete Root and strong review after its prerequisites are met. The next work is the physical dependency and runtime selection policy, including the unresolved Windows-sign dependency. The observation performed no production-source, build, stage, app or installed-application write. The full 37-group, 131-clause goal with exactly three exclusions and approved extras remains incomplete.
