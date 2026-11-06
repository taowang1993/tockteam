# Clipboard Bridge Ownership Review

Reviewed the two-file diff and saved receipts with the correctness/simplification, security/hardening, and performance review references. Final pins:

- `scripts/user-raycast-clipboard-build.mjs` — 3,758 bytes, SHA-256 `8a9c008ba43f45e2f1a8103ff09d3c7481d7f5dc85ff61b869eed4e9e280e9e8`
- `tests/user-raycast-clipboard-write-native.test.ts` — 21,311 bytes, SHA-256 `28a680455363adb5dc5e4e99bab5788ac335e667e89d318012bcd4a4e355e293`

## Findings

**0 current material findings.** The only builder change adds the actual `ChildProcess` as the optional second `onProcess` argument; the existing PID remains first, so existing one-argument observers remain compatible. The test retains the exact handles for the compiler, four image workers, CPU-limit probe, GC probe, and observer child, then checks group retirement with the existing public helper. The builder’s observer-failure path stops and retires its compiler before reporting failure.

The old observer test failed because it could not prove the compiler handle was recorded. The current observer check passes, verifies empty output, confirms the compiler group retired, and removes its private root only after the outer child is also retired. In the full bridge test, seven expected handles must be present and publicly retired before the identity-checked root is removed. On incomplete proof or cleanup, the root is preserved.

## Review

- **Correctness and simplification:** The first PID callback argument is preserved. The saved AST check reports all seven pure test names/callback bodies and the CPU/GC probe scripts unchanged. The full test still checks universal ABI version 3, paste ABI version 1, plain-Node refusal, worker image preparation, CPU-limit enforcement, and receipt recovery.
- **Security and hardening:** Numeric PID liveness probes were replaced with retained-handle retirement checks. Children are registered before later assertions can fail; cleanup attempts every recorded handle. The test remains confined to private build output and fixture inputs; it does not enter the system Clipboard/Pasteboard or an application.
- **Performance:** The callback adds no payload work or extra polling. Existing output, timeout, worker CPU, and GC bounds remain in place.

## Saved Verification Reviewed

The exact test run passed **11/11**, with no skips or cancellations; the separate `tsc --noEmit` run exited 0. The worker CPU probe ended with `SIGXCPU`; four image workers and the GC probe were publicly retired, and all seven expected handles passed the cleanup check. All 23 pinned inputs remained unchanged. I reviewed the saved receipts and did not rerun tests or compilation.

These checks cover the first-party private bridge and its owned Node workers. The GC case demonstrates receipt-capacity recovery within the test's own Node process; it does not establish host application GC behavior or actual system Clipboard/Pasteboard effects.
