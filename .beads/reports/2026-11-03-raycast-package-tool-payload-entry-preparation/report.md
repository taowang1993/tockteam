# Tool Payload Observation Preparation

The reader and independent caller for the 245 selected tool roots are now prepared. The new pure row verifier passes **27 private checks**, and a separate three-array compatibility check passes. Both entry files pass syntax checks. **The reader and caller have not been executed, and real tool payload hashing has not run.**

## Reader and Caller

The reader authenticates saved selection, namespace, code and parser pins before using the default capture session. It preserves the original source-root index for every record. The planned observation covers 245 roots and 7,529 entries: 6,627 files, 902 directories and no internal links. Saved logical file bytes total 68,977,346.

The reader streams one bounded JSON document with three object arrays: one control, 245 root summaries and 7,529 records. Root summaries have their own array because the complete set cannot fit in a single control row. The whole dataset is capped at 4 MiB; every complete row and output chunk is capped at 65,536 bytes. Exclusive writes, file identities, SHA-256 readback, EOF and descriptor closes are checked.

The independent caller seals and normalizes all three arrays, reconstructs the authenticated plan and checks every row, namespace aggregate, manifest and statistic. Its later real capture must match every one of the 7,529 records and all 245 root summaries from the reader.

Each actor is limited to two file-hash passes: 13,254 calls and 137,954,692 bytes for this exact saved plan. The combined payload-hash budget is 275,909,384 bytes. Aggregate target ports include the captured-identity postchecks, with two million calls per actor and four million combined. These payload counters exclude separate authentication reads of saved code and metadata.

The reader restats all retained captured identities after writing its dataset and after writing its result. The caller restats them before writing its admission and again afterward. Two calls per actor restat all 7,529 identities twice. The source requires the stage-specific captured counters of 0, 7,529 and 15,058, together with original-guard counters of 4,516, 6,530 and 8,544. The pure verifier alone permits an earlier stage with zero postchecks; the entry code binds the required stages.

## Private Evidence

The pure verifier opens no paths. It validates ordered source groups, exact file and directory schemas, normalized paths, identities and modes, manifests, namespace digests, encoded widths, totals and statistics. It also computes complete flat-record and root-summary digests.

Its unchanged positive test first reached the unimplemented 105-byte stub and failed, then passed against the 9,785-byte implementation. This is one genuine red-to-green cycle, bringing the recorded total to 41. All 26 boundary and scope checks subsequently passed on the same source, with no skips or cancellations.

The first intended failure check stopped earlier on a fixture naming error. That raw failure and the original fixture are preserved. Root corrected the fixture before the genuine stub failure; the positive test expectations stayed unchanged. Root also corrected a grouped-assertion wrapper, selected the actual manifest by path, avoided shared fixture aliases and added missing cases before any boundary execution. Those setup corrections are not implementation cycles.

A separate private check exercised the pinned parser, sealed-array reader and pure verifier together. It normalized all complete VM rows from controls, root summaries and records in one document, and checked three synthetic opens, three closes, six data reads and six EOF checks. Its file path and descriptor existed only in the synthetic I/O functions. The parser loader authenticated its known local parser code; no target payload provider ran.

The reader and caller were parsed only for syntax. Raw returns were saved before status assertions, and Parent checks verified exact source pins, the fixed Node identity and clean repository head. Completed tests were not replayed for documentation or publication.

## Review and Caller Conditions

Root and an independent reviewer applied the code simplification, security and hardening, and performance references and found zero material source blockers within this preparation scope. Root reverified 59 current source, input and evidence pins. The unused caller import is a P3 cleanup observation. The accompanying reviews describe the remaining launch conditions. The corrected import map separates direct reader imports from imports made inside the session and preserves its earlier draft.

The row verifier requires an already authenticated plan and bounded native JSON rows. It does not sanitize arbitrary JavaScript objects or bound total process heap. Valid non-manifest file digests are included in the records seal; the helper cannot establish their origin. Tree-summary digests use a separate metadata domain and require exact comparison with the independent capture.

A review draft described 13,254 hash calls as a general helper cap. The corrected report preserves that draft and identifies the number as a property of this exact authenticated plan. Neither source nor tests changed for that correction.

The 60-second session deadline is cooperative between synchronous callbacks. The complete entry still needs an external watchdog. Path checks before and after import provide ordinary drift detection under the frozen first-party ownership condition; they do not make same-user replacement atomic or authenticate arbitrary earlier loader and module-cache state.

## Remaining Launch Gate

A new preflight, inner and outer wrappers, exact external tool packet, and fresh Root and independent final launch review are still required before one bounded read-only payload observation. The actual tool terminal and closed reader and caller evidence must be observed before accepting even that finite result. The old namespace and payload launch artifacts remain spent and must not be replayed.

This checkpoint grants no package owner, acquisition, builder import, package-manager command, signing, app, GUI, native or installed action. Source payload provenance, projection, dependency resolution and production closure remain unaccepted.

Task `tockteam-qwzg.10.5.12.11` remains in progress and preparation only. The 37 groups, 131 clauses, exactly three exclusions and approved extra controls remain incomplete. The saved 735.324 ms pause remains open.
