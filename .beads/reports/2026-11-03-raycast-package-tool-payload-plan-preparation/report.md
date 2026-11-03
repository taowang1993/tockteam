# Tool Payload Plan Preparation

The new pure planner joins the 245 saved tool namespace rows to their original package roots, identities, manifests and directory chains. It preserves the original builder index and order for every request, validates the saved row digest and byte count, and returns detached, deeply frozen candidate data.

The accepted row digest is `7064eb4660dc02f585dd58f8314e61b97c9e8f0b9694bfeadf4b469a6aa1d085`; encoded rows total 80,274 bytes. The plan covers 7,529 entries, 6,627 files and 902 directories with no internal symlinks. Its derived two-pass budget is 13,254 hash calls and 137,954,692 bytes per actor; two actors would total 275,909,384 bytes.

No target package directory or payload was read by this planner or its tests.

## Verification

The current planner is 8,231 bytes with SHA-256 `9e95bb0478c5e2a30ed774a4a3cab1072b40e5f8d38f600a977ed2883c77ee0d`. It reuses the unchanged pure original-root planner.

The same positive test failed on the 101-byte stub, then passed after implementation. Nineteen additional checks passed on the unchanged implementation. These cover missing, reordered, duplicated or altered rows; index, digest, count and identity conflicts; internal links; unknown fields; malformed native data; string bounds; and caller-input preservation. All **20 distinct current checks pass**, with no skipped or cancelled boundary tests.

The fixtures authenticate saved metadata and read the 91,997-byte namespace dataset through the existing sealed-array reader. Each complete VM row is normalized under the 65,536-byte bound. The 245 normalized native rows are retained for the pure join, and the file seals are preserved. The large historical graph and paths named by the saved package metadata were not opened. Parent checks reverified all code and data pins, the fixed Node identity and clean source head; raw returns were saved before status and postcheck assertions.

A fixture initially counted metadata calls as hash calls and counted one pass of bytes. Root corrected those two lines before the first test run. The original fixture and correction receipt are preserved; that setup correction is not a red-to-green cycle.

Root and an independent reviewer applied all three review references and found **zero current material blockers** within the stated caller contract. The source, exact tests, failures, successful returns, reviews and bounded runner evidence bundles accompany this report. Completed tests and collectors were not replayed for publication.

## Caller Contract

The caller must authenticate the exact saved file bytes and decode them through bounded JSON readers before invoking this pure join. Complete VM rows must be normalized to native JSON. The function opens no paths and cannot establish the origin of a self-consistent caller-supplied tuple.

Its encoded-data, node and depth checks are logical validation limits. They do not establish a total heap bound: property-key bytes are not counted by the primitive-string counter, and total encoded size is checked after the snapshot is built. Non-enumerable data fields are promoted when copied. The intended inputs come from authenticated JSON readers; this helper does not sanitize arbitrary JavaScript object graphs.

## Remaining Work

An authenticated payload session must establish these caller conditions, preserve all captured identities, enforce the aggregate budgets and restat retained entries after persistence. Independent reader/caller, sealed output, complete cold-entry and exact launch reviews remain required before any real tool payload hashing.

The new session contract is preparation only. No live hash query, package owner, acquisition, builder import, package-manager command, signing, app, GUI, native or installed action is authorized by this checkpoint. Source provenance, projection, dependency resolution, package closure and execution remain unaccepted.

Task `tockteam-qwzg.10.5.12.11` remains in progress and preparation only. The 37 groups, 131 clauses, exactly three exclusions and approved extra controls remain incomplete. The saved 735.324 ms pause remains open.
