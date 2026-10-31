# Child-Retirement Receipt Review (2026-10-31)

## Result

Static review found no remaining blocker in the finite `.12.2.1.1` change. The read-only receipt is keyed by the exact `ChildProcess` object in the helper WeakMap and requires observed `close`, completed stop, and `groupStopped` when group proof is requested. Receipt reads do not stop, query, signal, or mutate process state. The test observer retains actual returned handles, rejects duplicate PID mappings, reuses one observer per `TestContext`, rejects a second active context, and restores the `spawn` mock plus ESM builtin bindings. Both manager-backed callers await `manager.close()` and then assert the exact handle’s group receipt; there is no after-close stop or OS PID probe in the assertion path.

All three review references were applied: simplification (one shared ownership receipt and a reusable observer), security/hardening (exact-object provenance, actual close and successful group proof, fake process calls fenced from OS effects), and performance (constant-time WeakMap receipt lookup; no extra process census).

## Final routine corrections

- `FakeChild.pid` is now an explicit field assigned in its constructor. This avoids Node strip-only TypeScript rejecting a parameter property; fake behavior is unchanged.
- The test uses the retained `rootOnly` fake for `.close()` and `.killSignals`, rather than calling fixture-only members on the returned `ChildProcess`-typed handle.

## Paths and pins

- `scripts/trusted-raycast-process.mjs` — `1b1bf3722d49a7d6d8c938061ecf9e6dbee7cee0a8abcf0fba0bdafd84631981`
- `src/user-raycast-process.ts` — `15d942c3676df64e8cd5505592b6b016affbb6de531c38e43819e5bd1b21d1a4`
- `tests/fixtures/user-raycast-process-ownership.mjs` — `921446f4033f4b308f8db0d32197d0dc7b2b06f93e232e418eb2ed5384335c73`
- `tests/user-raycast-process-ownership.test.ts` — `c89028ff5cec7891ec631c84b17f76a2245fa50cbf900a9f240b4b53651a96f6`
- `tests/fixtures/user-raycast-child-retirement.ts` — `0cb83d23a28f8a49c3c9afce8b189aef79d49b3883eb6f0bfc4ae94f9ea87ab1`
- `tests/user-raycast-child-retirement.test.ts` — `80cac8220b92649a0b17f0a14f50e690a541bb1dcfab17064ed7966db1abc5f7`
- `tests/user-raycast-action-push.test.ts` — `60754b3b690a00aaa97d31dc8d0d7620f95ab174e7f30adb2dd840141796b66d`
- `tests/user-raycast-action-submenu.test.ts` — `74aa31946df6326db4c62ef87e4956368b5f03d2040fda69c213f2cbbe2e4402`

Parent-reported verification: 15 core receipt cases plus 6 integrated cases (26 outer checks); observer 3/3; Action Push/Submenu 8/8 with 22 command-root proof diagnostics; 11 before/after input pins unchanged; staged TypeScript exit 0. I did not run tests or process/PID queries. This review does not close the broader legacy caller migration.
