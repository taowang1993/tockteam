# Dynamic Action Submenus

Issue: tockteam-qwzg.8.9.32. Backend source checkpoint only; nested UI integration, current build and owned installed proof remain in progress. The whole goal remains open.

The modern and legacy submenu APIs now retain declared options, project stable opaque submenu IDs and inert image/shortcut data, and keep callbacks in the trusted child. Open/search share the existing bounded non-native field lane, current owner/session/revision checks, ten-second deadline and four explicit non-admission retries. Neither callback acquires an accepted Action or native mutation slot. Static title/children-only submenus retain their existing grouping projection.

Fresh backend command: pinned Node24.20.0 --test --test-reporter=tap --test-concurrency=1 tests/user-raycast-action-submenu.test.ts tests/user-raycast-submenu-events.test.ts tests/user-raycast-field-retry-manager.test.ts. **35 passed, 0 failed/skipped**, terminal exit0; full tsc --noEmit exit0. See backend-final-02.tap and backend-checkpoint.json. Tests prove modern/legacy lazy open, async Unicode search, reopening, defaults and malformed options, absent callback/replay/owner/stale rejection, clipboard denial, and a deterministic real Child-to-Manager non-admission/retry with exactly one callback and unchanged request identity. Busy/stale rejections leave the next sequence reusable.

The public pre-implementation run had four old static cases passing, one specific unsupported-filtering failure and one fixture syntax failure. The latter is not behavioral RED. The first green attempt exposed that same malformed embedded fixture plus a TypeScript exact-optional Map type error. Root corrected the fixture brace, latest-frame default and normalized icon assertion; new fixtures are syntax-compiled without execution before launching. Original outputs remain unmodified.

## Review

Two confirmed findings, both resolved; all three review references applied by Root and independent reviewer.

1. **P2 — Canonical Request IDs.** A final line terminator could pass the regular expression. The parser now requires equality with the canonical spelling; newline, CR and Unicode separators are rejected in public validator tests. No native-authority bypass was found.
2. **P2 — Retry Coverage.** The submenu-specific retry path lacked deterministic proof. A private real-pipe wrapper now holds the first admitted input until a newer child patch, then verifies one explicit retry, unchanged ID, one callback, replay rejection and sequence reuse. Its descendant remains in the owned process group; fixture close and group-retirement assertions pass.

No app, account, pasteboard, Keychain or OS-input effects were used. Per-test temporary roots and child groups retired. The shared run-temp directory is still owned for the ongoing source batch. Historical source and signed-package evidence do not become current installed proof from this checkpoint.
