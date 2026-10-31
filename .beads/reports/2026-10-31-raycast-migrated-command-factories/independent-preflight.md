# Migrated Command Factories Preflight Review

Scope: read-only source review of the three exact first-party CPU selectors, before execution. No tests, builds, app/native/provider execution, or process/PID queries were run.

## Pins

- `tests/user-raycast-detail-link.test.ts` — SHA-256 `c31dc81ea426d2a5bbad8f1b331a5b44850a954a41cb5cde4eb888e4e62df839`
- `tests/user-raycast-markdown-links-child.test.ts` — SHA-256 `0127ef9282a9a01641a1feaa37e88cbe0daca27b47adca8dd63c46521f1bdaab`
- `tests/user-raycast-navigation.test.ts` — SHA-256 `c9e917766724e72c18bb94e970205aaa64b3bb8675feb1866c42bf34a2a15fc6`

## Findings

**Launch blockers: 0.** The factories build a synthetic local extension and run it through the first-party Node manager. Each fixture installs `observeSpawnedChildren(t)`, captures the actual spawned `ChildProcess` when the manager starts or reports messages, and asserts retirement after `manager.close()`; no assertion performs cleanup by PID, and none of these files calls numeric `process.kill`, `spawn`, or `execFile` directly.

There is no Markdown image syntax in these files, so authored Markdown cannot enter the resource-pool image fetch path. The link cases use `.invalid` URL destinations through injected `openWebURL` callbacks; the callbacks record/hold/fail locally and do not open a browser or fetch the URL. The generated command sources override `global.fetch` to throw. Navigation tests supply a throwing fake clipboard callback and assert native-effect paths remain unused/rejected. The compatibility API route in the Detail-link test injects a fake `native` callback; it does not execute a bundled provider, browser, account, or native adapter.

Generated scripts use temporary fixture directories and have teardown registered before startup. The manager is closed before the retained-child retirement assertion and root cleanup; the Markdown-link and Detail-link fixtures use `finally` for root removal, while navigation removes the root after its retirement assertions (preserving it if those assertions fail).

## Decision

Safe to admit these three exact Node/JSDOM first-party selectors under the stated boundary. This is a static side-effect preflight only; no runtime outcome is asserted.
