# Guarded Saved-Menu Comparison Harness

The private comparison adapter now checks the existing resource and deadline guards before its fixture factory, through setup, around parity and each rotating case, and at all four sampler events in each group. Disposal remains available after a failed work boundary and retains its own failure separately.

The final focused suite passed **15/15** with the staged Node 24.20.0 and three exact selectors at concurrency four. A test using the existing sampler and 64 synthetic IDs observed 407 resource records across three parity and nine case operations: every comparator produced the same 128 group-stage records. These readings, clocks, lifecycle methods and digest results were supplied by pure test doubles.

Two genuine test-first cycles are retained:

| Check | Failing Run | Passing Run |
| --- | --- | --- |
| Resource refusal prevents fixture creation | f32644, 0/1 | 6ef0a0, 1/1 |
| Bound generator cannot satisfy a lifecycle slot | 3ac548, 0/1 | caf7b1, 1/1 |

Each pair used the same test bytes. The first implementation passed the initial 14-check suite; independent review then found one private-tooling P2: bound generators could return an iterator without running their body. The final predicate rejects both generator prototypes. The added regression covers ordinary and async bound generators in all four lifecycle slots. The final run is 8391af, 15/15. Independent review applied simplification, security and hardening, and performance perspectives; current findings: 0, product findings: 0.

The saved-files audit 217574 joined 18 original tool returns to six immutable proof roots and checked all 47 leaves, the eight current source originals, the unchanged runtime and compatibility ledger, and the clean source head. The six runs total 33 checks: 31 passes and two intentional behavioral failures. No completed producer was rerun to refresh evidence. The rejected delegated test draft is preserved as inert text; its incorrect import path, resource fields, cadence and reentry assumptions were not used as passing evidence. Corrected Root tests are separate files.

The adapter is 9,265 bytes, SHA-256 a87c76ee0d5ce6eb5b41959b34781c90c43c104684d0e43e07444ca8340508df. The resource, deadline, Promise-observer and sampler modules are unchanged. The proof sources and their exact hashes are listed in evidence.json.

This closes only the finite guarded-port contract after publication. Public full-fixture integration, actual resource sampling, host-clock measurements, native-addon loading, actor supervision and benchmark acceptance remain open. Wrapper disposal does not certify external actor or fixture cleanup. Durability remains limited to case boundaries; no within-final-interval checkpoint claim is added. Future wall measurements must include the same instrumentation across comparators.

Product source remains e78fb59dd37f3c8fab007af59a57cff6dcfd633f. The compatibility ledger remains unchanged at 277 entries and 1,057 pins, SHA-256 09957d93a0020a88510b35d7518394b6290d77fea6c99e8d938bfa92aa3e1257. The recorded 735.324 ms performance issue and the full 37 groups, 131 clauses, exactly three exclusions plus approved extras remain incomplete.

The archive verifier reads saved data only. It does not import proof modules or establish source-origin authentication, live custody or cleanup authority. Large fixtures, actual native hashing and performance execution still require a separate concrete implementation and launch review.
