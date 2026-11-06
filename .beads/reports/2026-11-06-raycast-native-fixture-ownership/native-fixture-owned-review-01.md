# Native Fixture Ownership Review

Reviewed the five pinned test wrappers against the saved `66bdb44f` baselines and the owned native-source closure, applying the correctness/simplification, security/hardening, and performance review references. Final source pins are recorded in `native-fixture-owned-final-source-pins-01.json`. I did not rerun tests or compilation; the verification section records the saved receipts I checked.

## Findings

**0 current material findings.** Two draft issues were corrected before the final run:

1. Incomplete process-handle recording now blocks success-path cleanup and preserves the private fixture root.
2. Every runner attaches a rejection observer immediately after creating its completion promise, before any setup assertion can throw. The normal `Promise.race` still awaits the original promise.

The inert fault check changed from five unhandled startup rejections on the saved originals to zero on the final helpers. Cleanup stubs received the same retained child handle. The extracted helper paths made no real OS process-control calls or native executions; the outer harness performed metadata I/O.

## Review

- **Correctness and simplification:** The changes are confined to process ownership and teardown. Existing fixture inputs, assertions, and native helper bodies remain unchanged. Each started compiler/runner/reader is retained, stopped when needed, checked with `hasOwnedChildRetired(child, { group: true })`, and required to appear in the recording before the private root can be removed.
- **Security and hardening:** The wrappers no longer probe numeric PIDs or process groups. They use the exact child handles returned by the owned-spawn API. A failed assertion, incomplete recording, or cleanup error keeps the private root. The retirement claim is limited to the registered owned group; it does not claim adoption or discovery of unrelated processes.
- **Performance:** The changes add only bounded per-child retirement checks; they do not add polling loops, process enumeration, or payload work.

## Verification and Limits

The exact five-fixture run passed **5/5**, with no skips or cancellations; the separate `tsc --noEmit` run exited 0. The five private roots were removed after their recorded child handles were publicly retired. The final source pins matched the run receipts.

Coverage remains fixture-specific: Finder selection exercised 47 injected cases; raster checks covered 324 metadata vectors, 12 transforms, and 16 dimension cases (not compressed-pixel decoding); reconciliation covered 7 fake-data cases; Paste covered 11 injected cases; SVG style covered 58 Foundation presentation vectors without font lookup, image decoding, or drawing. This review does not establish live Finder/Pasteboard behavior, app/UI behavior, or broader native fidelity.
