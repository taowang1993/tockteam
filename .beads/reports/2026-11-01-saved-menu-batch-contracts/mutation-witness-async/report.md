# Fixture Mutation Witness

The fixed setup mutation surface is implemented and verified on small private fixtures. The final gate passed **17/17 checks across 13 exact selectors**, with no skipped, cancelled, or todo checks. This checkpoint supports the finite observer task; the comparison worker and full compatibility goal remain open.

Prepared against main `f6aa84125b44dc5c453e5004e12d29632ef949fc`. Product source remains `e78fb59dd37f3c8fab007af59a57cff6dcfd633f`; the compatibility ledger remains `09957d93a0020a88510b35d7518394b6290d77fea6c99e8d938bfa92aa3e1257` (277 entries, 1,057 pins).

## Verified Behavior

The final implementation is 42,188 bytes, SHA-256 `8608f130427cb9a0e647f02a8f3c1acccbd9e87194c17c03e15f950846010bf1`. It extends the previously verified synchronous source, descriptor, rotation, removal, and directory-reuse stages with recursive directory creation, the five admitted promise filesystem calls, and the three selected FileHandle methods.

The observer returns the original native promises and native return values. It reserves pending ownership before native calls, installs per-handle hooks before the consumer resumes, and retains handle ownership until close settles. It checks exact known parents, creator identities, contents, and planned directory children before acknowledging mutations. Failed or uncertain operations leave the fixture unsealed.

The tests cover ordinary rejection value `0`, a real native FileHandle write error through a controlled readonly-open fault, a rejected publication, and a native EEXIST rejection followed by a currentness failure. The last case preserves both exact error objects and the original native error as the aggregate cause. At the combined 128-resource boundary, a refused close remains retryable: two tracked descriptors drain, then all 126 zero-byte file handles close through their public hooks.

The actual public setup case uses the original `UserRaycastInstall` and catalog constructors for one keyed and one legacy installation. Both progress from v1 to v2, retain previous versions, enable their private installations, and write/read command metadata, preferences, and saved menu state. The synthetic command files are inert throw sentinels and are never executed. That case verifies and removes 48 files / 14 directories / 9,592 bytes. All 60 literal-import source inputs (518,220 bytes) retain their full seven-field identities and SHA-256 hashes before and after the checks.

Original final receipts are cross-checked against the observer, retained by reference, and used for cleanup after exact hook restoration and zero pending/open resources. The unknown-entry checks refuse mutation without adopting the surprise entry. Negative fixtures obtain their independent cleanup receipts before the injected failure.

## Preserved Results and Review

Two genuine initial REDs fail against the prior synchronous-only observer before any file mutation. A later candidate named `async-cycle-01-green` was frozen but **never executed**; its missing execution receipt is preserved. The first combined run was 15/16 because the new capacity test repeated its probe-binding assertion after normal teardown. The test finalizer was corrected; the implementation stayed unchanged. The subsequent gates passed 16/16 and then 17/17.

Across eight executed histories, the preserved totals are 56 checks / 53 passes / 3 failures. Those historical totals are not one passing gate. All 56 planned fixture roots are absent; receipt-checked outer cleanup removed 39,017 bytes. Internal source replacements and rotations are separate from this outer-cleanup byte count.

The [final witness review](review.md) applies all three review references. It records eight historical private implementation/test-draft findings, all fixed, with **zero current findings and zero product findings**. The publication tools received these additional corrections before their first execution:

1. **[P2] Retain falsey I/O failures.** Explicit failure booleans preserve a thrown `0` and any simultaneous close failure.
2. **[P2] Recheck the output directory creator.** Exclusive writes and readback verify the original canonical, owned directory identity.
3. **[P2] Bound each file read.** The packer reads at most the pinned file size plus one byte, and rejects growth before retaining excess data.
4. **[P2] Match the checker to the archive contract.** The checker accepts the actual safe source permission bits, normalizes its default directory, and uses the real modular inventory paths and flags.

Full metadata comparisons also retain all `st_mode` bits. The [publication review](publication-review.md) records the final tool assessment. The packer's receipt flag alone is not a terminal completion signal: publication requires the actual successful packer and archive-checker returns.

These are private tooling findings. No product defect or performance improvement is claimed.

Root's independent read-only verifier authenticated 34 saved receipt files against the original API returns, checked all 133 inventoried files / 1,550,929 bytes, exact proof-root sets, source pins, and all 56 fixture absences. Its source-pin digest is `fd017b30d2b594026f5647a4098e10a73e39ba7ba644b12bc68a0f6422993e46`; the actual verifier receipt is `c8ca8f`.

The [compressed evidence](proof.json.gz) preserves exact file bytes, including failed histories, unused candidate, original API documents, modular inventories, source drafts, and verification tools. [Its index](proof-index.json) records the raw/compressed hashes and every packed entry. Run `node verify-evidence.mjs` from this report directory to check archive consistency. This check neither executes evidence nor authenticates external execution origin or present filesystem custody. Both still require their separate evidence.

## Exact Final Verification Command

```sh
/usr/bin/env -i HOME="$HOME" PATH=/usr/bin:/bin LANG=C LC_ALL=C NODE_DISABLE_COMPILE_CACHE=1 /Users/taowang/projects/tockteam/.stage/node-runtime/bin/node --test --test-concurrency=4 /Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-comparison-mutation-witness-async-regression-03.noindex/saved-menu-fixture-mutation-witness-descriptors.test.mjs /Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-comparison-mutation-witness-async-regression-03.noindex/saved-menu-fixture-mutation-witness-source.test.mjs /Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-comparison-mutation-witness-async-regression-03.noindex/saved-menu-fixture-mutation-witness-source-boundaries.test.mjs /Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-comparison-mutation-witness-async-regression-03.noindex/saved-menu-fixture-mutation-witness-foreign-descriptor.test.mjs /Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-comparison-mutation-witness-async-regression-03.noindex/saved-menu-fixture-mutation-witness-rotations.test.mjs /Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-comparison-mutation-witness-async-regression-03.noindex/saved-menu-fixture-mutation-witness-removal-boundary.test.mjs /Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-comparison-mutation-witness-async-regression-03.noindex/saved-menu-fixture-mutation-witness-directory-reuse.test.mjs /Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-comparison-mutation-witness-async-regression-03.noindex/saved-menu-fixture-mutation-witness-async.test.mjs /Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-comparison-mutation-witness-async-regression-03.noindex/saved-menu-fixture-mutation-witness-async-rejection.test.mjs /Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-comparison-mutation-witness-async-regression-03.noindex/saved-menu-fixture-mutation-witness-async-faults.test.mjs /Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-comparison-mutation-witness-async-regression-03.noindex/saved-menu-fixture-mutation-witness-public-setup.test.mjs /Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-comparison-mutation-witness-async-regression-03.noindex/saved-menu-fixture-mutation-witness-capacity-close.test.mjs /Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-comparison-mutation-witness-async-regression-03.noindex/saved-menu-fixture-mutation-witness-async-error-join.test.mjs
```

The staged runtime is Node 24.20.0 / arm64 / ABI 137 / V8 13.6.233.17-node.53, SHA-256 `9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a`. Original source/test bytes were frozen for each run.

## Remaining Scope

The full builder was neither imported nor invoked. No large fixture, native hash addon, benchmark clock/resource adapter, application, account, or installed-app verification was run. The original large recipe, resource floors, and fresh final authentication/publication boundary remain unchanged. The supervisor still needs bounded progress requests, durable acknowledgements, worker composition, deadlines, and separate launch review.

The 735.324 ms saved-menu pause, full native/performance matrix, Mac build/visual/installed verification, and all remaining fidelity/provider/release/human gates remain open. The full 37-group / 131-clause / exactly-three-exclusion objective plus approved extras is incomplete.
