# Raycast Child Retirement Receipts

Source commits: `716c6a734e2761ae0a65389f885c0777f27196ab` and `14cd331f32616bc175200d3525f98a806bb0cee3`.

Manager-backed verification can now check successful cleanup without querying a retired process number. The internal helper exposes read-only evidence for the exact child object; a test-scoped observer independently records its actual close. Two command fixtures use both facts after `manager.close()`, preserving all eight original tests and fourteen embedded template literals.

This completes only the bounded observer/first-caller task `.10.5.12.2.1.1`. The wider numeric-process assertion migration and cleanup parent remain open. The full requirement remains **37 groups, 131 clauses, exactly three exclusions, plus the approved launcher controls**; neither the requirement audit nor the full goal is complete.

## Behavior

`hasOwnedChildRetired(child, { group })` reads the existing private `WeakMap`. It returns true only for the exact tracked object after observed `close` and successful cleanup; group requests also require the existing successful group-cleanup memo. Reading it performs no census, signals, stop calls, mutation or property reads on an untracked lookalike.

The observer wraps the test's original `child_process.spawn`, preserves its arguments and receiver, and retains the returned objects with independent close listeners. A PID is used only to join a live manager's diagnostic to its already observed object in memory. Missing or ambiguous matches fail. Captured proofs are frozen closures; they never perform missing product cleanup themselves. Manager assertions explicitly require `{ group: true }`.

Repeated fixture factories under the same test context reuse one observer. Another active context is refused. Test teardown restores only the observer's own spawn mock and synchronizes the builtin ESM exports. The observer does not inspect private Manager state or reconstruct children from saved metadata.

## Verification

| Gate | Result | Scope |
| --- | --- | --- |
| Read-only receipt contract | RED: 13 pass / 2 fail; GREEN: 15/15 | Isolated VM; close versus exit code, missing stop, root versus group proof, failed cleanup and untracked lookalikes |
| Focused ownership selection | 26/26 outer checks, plus 21/21 nested VM cases | Six exact staged-Node selectors; no failures, skips or cancellations |
| Spawn-observer unit selection | 3/3 reported tests | Queued fake children only; metadata queries and numeric signals throw unconditionally |
| Migrated command selection | 8/8 | Two exact first-party CPU fixtures; 22 command roots produced completed exact-handle group proofs |
| Input stability | 11/11 hashes unchanged | Two fixtures, observer, helper/facade, manager/child/API/builder, immutable dependency archive and staged Node |
| TypeScript | Exit 0 | Direct staged-Node `tsc --noEmit` after the final test correction |
| Independent review | No remaining blocker | Simplification, security and hardening, and performance references |

The actual command selection took 5,450.264 ms. Both files build their first-party runtime into private fixture directories and execute fixed local command strings. Native/browser/clipboard adapters deny effects; external fetch is prohibited. Their original top-level tests and embedded templates remain byte-identical. The two numeric group probes in their fixture teardown were replaced by the captured proofs; no post-close cleanup call was added to make an assertion pass.

The first observer-unit attempt failed before its body ran because staged Node's strip-only mode rejected a TypeScript constructor parameter property. The test now uses an explicit field and assignment. Two ordinary typing references were also corrected to use the retained fake object. The failed receipt, original authored snapshots and subsequent passing receipt are preserved separately; the failed setup is not a successful runtime case.

## Evidence and Limits

The sibling directory contains exact raw receipts, source snapshots, before/after pins, acceptance records and final review notes. `checks.json` lists sizes and SHA-256 hashes. Staged Node remains v24.20.0, SHA-256 `9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a`.

The receipt represents this helper's successful observed cleanup, combined with independent actual-close evidence; it is not process confinement or a claim about unobserved escapes. Other legacy numeric-process checks remain to be classified and migrated. The next eight-file migration is tracked separately in `.10.5.12.2.1.2` and is outside this checkpoint's runtime proof.

No product build, package, application/native launch, installed update, provider/account operation or human acceptance occurred in this batch. The last CPU product build is still `1ebf7cb3`, which predates the cleanup changes. The 735.324 ms saved-menu restoration pause and the GUI/native/installed/provider/full-goal gates remain open. Retired identifiers and old human interactions were not replayed.
