# Saved Menu Bulk Policy Before Parity

Parent: 7c37c15a545e8bd69fbf8aff4871beed519de76e. Work issue: `tockteam-qwzg.8.13.8.1.9.2.3.16.3` remains in progress.

The private work driver now rechecks the sealed and restored setup policy immediately after comparison preparation and before untimed parity. Preparation can yield and can fail. Parity requires the same policy snapshot observed at setup ready. Guarded disposal still runs before transport drain and cannot be skipped by a resource or work refusal.

- RED: One fixed Node test runner, one file, two synthetic cases. Child exit 1 with one intended failure: the changed ledger was followed by one call to fake parity, where zero was expected. Initial resource refusal without an owner passed. Raw TAP is preserved. The strict wrapper retained exit 2 because it expected a quoted scalar instead of the actual reporter's YAML block. Root and the subsequent independent reviewer verified the exact saved TAP separately. A prior argv-only launcher invocation exited at its first argument check before any child or writes. It was retired separately.
- GREEN: Same two cases, same fixed runtime and test bytes. Launcher and child exit 0, two passed, zero failed. Changing the ledger blocks parity and all requests, preserves the first error through a failing work-settled notification, and still disposes. A synthetic reading one byte below 512 MiB refuses before owner creation and disposes the ownerless guard.
- Both physical test runners are terminal. No actual fixture, real resource sampling, native load, comparison case or timing ran. No packaging or performance conclusion follows from these tests.

Next: review the separately drafted full child, native-load gate, parent supervisor, and evidence validation. Keep setup status on bounded stdout; acknowledge only the 19 comparison requests on the existing checkpoint channel. Exact full-profile scope, real resource admission, a single full matrix, and actual actor, fixture and evidence retirement are still required. Wider goal remains open.
