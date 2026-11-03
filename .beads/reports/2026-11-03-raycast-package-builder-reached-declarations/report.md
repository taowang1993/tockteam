# Builder Reached Declarations

The single read-only query completed successfully. It enumerated **262 reached package manifests and 402 declared links**, retaining one unresolved alias as data. The sealed read set contains **1,497 records: 833 directories, 262 manifests, 401 aliases and one absence**. All original 1,006 captured records remain identical and physically stable, alongside the original 12-directory/11-manifest/10-alias baseline.

The candidate is 1,015,608 bytes, SHA-256 `aad6c59117f77cfa936161020b782a45f88c0aa41d26c77ac1fc7c0d5b6a0f83`. Encoded graph and witness data use 537,803 and 467,290 bytes, within their separate 1.5 MiB limits and the 4 MiB total. The control reserve is 10,515 bytes. These are encoded-data bounds, not a total-heap claim.

The one missing alias is `@electron/windows-sign`, declared only in `electron-winstaller@5.4.0`'s `optionalDependencies` as `^1.1.2`. A separate saved-metadata projection confirmed that it is the same earlier captured absence. **Mac reachability is unverified; this is not a confirmed product bug.**

`declarationWalkComplete: true` means all declarations of the reached manifests were enumerated. `allDeclaredAliasesPresent` and `traversalComplete` remain false. Actual Node resolution, dependency-graph admission, full payload membership and tool execution remain unproved and unapproved.

A fresh preflight bound the final worker/caller hashes, Node runtime, clean HEAD `2d8cbed2`, source/control/parser pins, limits and exact five output paths after Root and independent all-three-reference review. The caller and worker both stopped with status 0; their IDs are retired. The original query01 was not replayed.

The exact invocation used the pinned Node executable with `--input-type=module`, feeding the pinned caller body through standard input:

```sh
/usr/bin/env -i HOME=/Users/taowang PATH=/usr/bin:/bin LANG=C LC_ALL=C NODE_DISABLE_COMPILE_CACHE=1 /Users/taowang/projects/tockteam/.stage/node-runtime/bin/node --input-type=module
```

The caller ran the pinned worker under a 90-second bound and 32 KiB output limit. Separate raw stdout/stderr files preserve child output before status checks; the caller's empty stderr is retained as an exact zero-byte file. Commands, source identities, preflight, actual terminal receipts and raw output are included.

The caller completed two independent sealed reads and a third after writing its admission. Each verified the four root arrays, physical records, declarations against authenticated manifest contents, complete graph-to-witness relationships and unique missing-alias paths. Every pass retained the old captured rows. The candidate's provisional admission is now bound to the independently observed caller status 0. Original files and before-cleanup source snapshots are preserved.

The helpers' **32/32 preparation checks across five files** and final source pins remain unchanged; final worker/caller syntax checks passed. No test or completed producer was replayed for publication. Independent final review verified the candidate hash and streamed all four array counts, found zero remaining findings and applied simplification, security/hardening and performance references.

There was **one confirmed tooling finding, fixed before execution**, and zero confirmed product findings:

1. **P3 — Remove unused worker Git scaffold.** The worker carried an unused subprocess import, Git helper and imports. Removing 2,350 bytes made its no-child-process scope easier to audit. The caller changed only its bound worker pin; fresh syntax and scope reviews passed before the query.

This remains packaging preparation under `tockteam-qwzg.10.5.12.11`. The frozen-input packaging route, dependency-payload membership and composite seals/cost still need work. Actual packaging requires completed preparation and a separate fresh Root/strong go-ahead. No package owner, acquisition, builder entrypoint, signing, app, native or installed action occurred.

The full 37-group/131-clause objective, exactly three exclusions and approved extra controls remain incomplete. The 735.324 ms pause and Mac/native/fidelity/provider/licensing/installed/human acceptance gates remain open. Product source, build and staged runtime authorities are unchanged by this verification work.
