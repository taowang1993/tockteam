# Saved Menu Comparison Tiny Harness Source Review

Reviewed source: `work/saved-menu-comparison-tiny-harness.mjs` — SHA-256 `1ae26649aef9808c584a02ee4d7429f4ee591c0c54c3e8cb48278bd1bd83f517` (17,642 bytes). This is a static source review. I did not import or execute the module, run tests, or create a fixture.

## Findings

1. **[P2] Refuse disposal while setup is still in flight.** `setup()` awaits dynamic imports and asynchronous catalog mutations (`work/saved-menu-comparison-tiny-harness.mjs:109-128,145-146`), but `dispose()` does not check that setup has settled before draining the witness and removing the current receipt (`:176-205`). For example, if disposal runs while setup awaits the derived-module imports at lines 145-146, it can restore the hooks and remove the complete known root. Setup then resumes, constructs the comparison harness and patches catalog methods at lines 147-157, and fails at `captureKnown()` because the root is gone. Since disposal already marked the fixture disposed, another `dispose()` returns early at line 177 without disposing that newly created harness or restoring its catalog patches. This breaks the helper’s setup/disposal contract and leaves an internal patched catalog behind. Track setup settlement and refuse teardown until the setup promise has settled, or make teardown await that promise before restoring hooks/removing the root. This is a private-tooling lifecycle finding, not a product finding.

2. **[P2] Historical: use the removal helper’s accepted fixture root name — fixed before execution.** The preserved draft (`work/saved-menu-comparison-tiny-harness-draft-01.txt`, SHA-256 `406e78fcd120a3e53553c68279f9e5d599038b7dd2c544ac0d5fff55ac8b3835`) created `tiny-harness-<uuid>.noindex` at line 44. The first `captureRosterFixture(root)` call then rejected the basename: the helper accepts only `tockteam-user-raycast-roster-<id>.noindex` roots (`/Users/taowang/projects/tockteam/scripts/user-raycast-roster-saved-state.mjs:6,31-34`), and the mutation witness enforces the same name (`work/saved-menu-fixture-mutation-witness.mjs:44`). The exception happened after `mkdir` but before `receipt` was assigned, so disposal could not authorize removal and would preserve the newly created empty root. The current source uses the accepted prefix at line 43. This was found and fixed before any module or test execution; there is no runtime RED claim.

**Current confirmed findings: 1. Historical private-tooling findings: 1 fixed before execution. Product findings: 0.**

## Source Assessment

The current root name matches both fixture-helper contracts. Setup captures the initial empty-root receipt before installing the mutation witness; later writes and public catalog mutations use the witness, with `captureKnown()` after acknowledged setup operations. The generated variant’s named `writeFileSync` binding is updated by the hook installer’s `syncBuiltinESMExports()` call, so its three private copies pass through the witness. Cleanup requires a complete known receipt, restored bindings, drained descriptors/handles/operations, a disposed comparison harness, and no open menus; mismatches preserve the fixture.

The module composes the existing public catalog/menu APIs with fixed synthetic clock, sampler, and native-hash ports. It checks that command runtime callbacks were unused and that all simulated controllers closed. Those counters describe this private synthetic harness; they do not measure native execution or performance.

## Remaining Gates

This review does not approve execution. The module dynamically imports the real catalog/menu graph after installing the witness. Root’s data-only graph inventory identified two runtime package edges (`color` and `fast-xml-parser`) that still need pinning/admission before a future Green run. Actual setup, fixture cleanup under runtime faults, and the resulting harness contract remain unverified here. No actual native addon, host resource sampler, host clock, full fixture, or performance comparison was run.

All three review references were applied: code simplification, security and hardening, and performance optimization. This review is limited to source inspection and saved dependency/helper code; the syntax result was reported by Root and was not rerun here.
