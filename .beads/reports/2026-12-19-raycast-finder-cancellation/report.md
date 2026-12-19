# Finder Selection Cancellation

December 19, 2026 · `tockteam-qwzg.8.34`

**The live four-file cancellation check passed.** After the [earlier attempt](../2026-12-19-raycast-finder-timing/report.md), the operator used **Request Finder Access…** and macOS granted access. A new private copy recognized that grant without another prompt. The larger selection failed on both copies.

## Live Results

- **Initial Read** — The app returned the four intended test files, each exactly once. The driver checked the paths against the temporary samples.
- **Cancellation** — The caller cancelled during the first file URL request. The caller received the cancellation error 0.562 ms later, before the native call returned. The host stopped the helper and delivered no selection. The reader finished 64.245 ms after cancellation.
- **Late Reply** — The driver delayed forwarding a second cancellation to the host so Finder could finish a real read. The caller received the cancellation error in 0.160 ms. The driver then started a new lookup and delivered the old four-file response under its original request ID. The new lookup was still pending 25 ms later.
- **Fresh Read** — A separate helper returned all four expected files to the new lookup in 3.675 seconds. All four helper processes exited.

## Confirmed Finding

One confirmed issue remains open.

1. **Medium — 24-File Selection Fails.** Neither copy returned the selection when the driver selected all 24 test files. Each read completed 18 native send and return pairs, one for the selection and 17 for file URLs. Neither read delivered a partial list. Both stopped before the cancellation step. The second helper reported `unavailable`. The affected path runs through [the selection reader](../../../src/user-raycast-finder-selection.h) and [the native helper](../../../src/user-raycast-applications.m). Reproduced twice. No fix or timeout change was applied.

The reader took 4.073 and 4.070 seconds overall, with 3.540 and 3.606 seconds elapsing before the first native send. This is consistent with the four-second native deadline. The measurements include helper startup and teardown and do not establish which operation consumed the time. The next diagnostic is to measure startup, Finder target validation and permission checks separately.

## Scope and Verification

Both ad hoc signed copies came from `f84b497d` and matched by bundle, application archive and helper hashes. Only the temporary build included the [two timing statements](../2026-12-19-raycast-finder-timing/timing.patch) around `AESendMessage`. The app used the production selection lookup, reader and helper with the system Finder. The driver controlled message delivery inside the app process. The public extension SDK path and release build still need separate verification.

The driver verified foreground Finder at each step. Window screenshots captured the selected sample rows. The [saved record](record.json) includes screenshot hashes and event timings without local paths. Both runs retired their processes and removed their installations, profiles, test files and builds. No production source changed.

All 37 focused tests, four timing checks and three prompt checks passed. The focused command in each private build was

```sh
node --test --test-concurrency=3 --test-reporter=tap \
  tests/user-raycast-finder-access.test.ts \
  tests/user-raycast-finder-selection-api.test.ts \
  tests/user-raycast-finder-selection-reader.test.ts \
  tests/user-raycast-finder-selection-channel.test.ts \
  tests/user-raycast-finder-selection-native.test.ts \
  tests/user-raycast-finder-selection-runtime.test.ts \
  tests/user-raycast-application-helper.test.ts
```

Run `node replay.mjs` in this directory with Node 24 and the recorded Git revision available. The [offline check](replay.mjs) verifies timing, cancellation, delivery, cleanup records and the measurement patch without opening Finder. It expects both larger reads to have failed.
