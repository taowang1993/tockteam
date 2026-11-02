# Saved Link Graph Audit

The saved runtime inventory's 18,831 symbolic links all resolve under the bounded literal-link policy. There are zero cycles, limits, pending targets, or rejected targets. This is evidence about authenticated saved metadata; target existence, live filesystem behavior, private copies, packaging, and the full macOS compatibility goal remain unverified.

The two passes each sealed 292,383 entries: 232,813 files, 40,739 directories, and 18,831 links, with 2,626,608,809 expected file bytes and exactly four current file overrides. Both retained the original archive SHA-256, expanded SHA-256, current logical-row digest, and link-descriptor digest. The compact index was sealed after the first pass's source hash, CRC, parser EOF, source EOF, and successful close; all links were resolved during the second sealed pass.

The index's encoded pairs occupy 3,139,395 bytes. Adding the 278,528-byte resolver reserve produces 3,417,923 bytes against the 4,194,304-byte cap. These are encoded metadata costs, not a bound on the JavaScript heap. The maximum observed expansion count was one.

The original execution was observed at clean main `65a492039424eba8d106bc1396b94112ce8bad89`: tools `d987ee` through `182cad`, exit 0. Session 40870 is retired. After the user's pause and resume, the orchestration store no longer contained the original raw tool transport. The adjacent observation record explicitly preserves this distinction; it is a transcription of the prior observation, not an original raw receipt or a fresh execution. The saved result and all small pinned inputs were independently read and authenticated on resumption. The audit was not replayed.

Confirmed findings: **0**. An independent review read the actual recipe, result, preflight, compact index, resolver, and pinned gzip/parser helpers as data, applying the simplification, security, and performance references. Root also checked the saved seals, counts, input identities and hashes, result arithmetic, and clean checkout. The existing compact-index checkpoint at `65a49203` records 21 focused passing checks; this documentation-only checkpoint adds no tests and reruns no completed producer.

## Remaining Work

Task `tockteam-qwzg.10.5.12.11` remains in progress. The private directory/link copy adapter, complete destination hash/name/mode/link verification, offline dependency and toolchain admission, and concrete phased packaging protocol remain open. Actual package execution requires the separately pinned Root and strong-review GO specified by that task. No package owner, dependency acquisition, builder, signing, app, native, installed-app, or user-data action occurred here.

The original 37 requirement groups, 131 clauses, three explicit exclusions, and approved extra controls remain the full objective.
