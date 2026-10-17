# Raycast Public API Fixture Census

## Scope and Findings

`tockteam-qwzg.8.4.2` refreshes only the explicit import census in the existing public legacy-alias safety fixture. No production API, permission, dependency, renderer, build/stage or native behavior changed.

**Confirmed findings: 1; fixed and verified.** Parent review applied simplification, security/hardening and performance checks.

1. **[P2] The obsolete six-input census blocked every alias check.** `tests/user-raycast-action-aliases.test.ts` rejected the current twelve-input API bundle in its shared setup. An isolated run reproduced that one setup failure across all 17 tests; these were not 17 alias implementation defects. The fixture now explicitly names the six additional independently owned helpers: clipboard, common shortcuts, file validation, launch data, private reads and unavailable-service errors. These are current API imports, not extra test-time grants. The exact graph comparison, per-input pre/post byte and identity tuples, exact five external modules, private React 19 provenance, callback noninvocation, one-MiB ceilings and cleanup remain unchanged. Status: fixed; the aliases and related SDK regressions pass.

## Verification

```sh
NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node --test --test-isolation=none --test-timeout=15000 tests/user-raycast-action-aliases.test.ts tests/user-raycast-common-shortcuts.test.ts tests/user-raycast-files.test.ts tests/user-raycast-clipboard-api.test.ts tests/user-raycast-launch-input.test.ts tests/user-raycast-launch-context.test.ts
```

Result: **45 passed, 0 failed, 0 skipped; exit 0**, including all 17 legacy alias checks. Node **24.20.0**. The exact graph has twelve first-party inputs and unchanged externals `node:crypto`, `node:http`, `node:path`, `node:url`, `react`. Compiled API SHA-256: `5fc4e76894f8581f23337a058b71b617d48f31aef22e1a259842296451e03ef0`.

The private React 19 extraction remains 27 files / 237,477 bytes from the already pinned approved artifact. No selected extension module, native callback, account, clipboard, Keychain or GUI was executed. Cleanup checked the API checksum and all twelve unchanged source tuples before removing the identity-bound fixture. The worker **61761** subsequently returned ESRCH and its fixture directory is absent.

`pnpm run typecheck` was rerun and exits **2**, retaining exactly **15 unrelated diagnostics in six TockTutor/Graph test files**. No Raycast/source diagnostic was added. The gate is not waived; shared full tests/build/staging/installed checks remain open.

Private red/green/typecheck logs:

```text
/var/folders/fv/18g6fp8n0xnbycsgy4zsj7f40000gn/T/tockteam-raycast-takeover.noindex-Ionb21
```

Durable source census and cleanup result:

```text
/Users/taowang/projects/tockteam/.beads/reports/2026-10-17-raycast-api-fixture.json
```

This narrow maintenance result does not complete the expanded SDK, native-dialog, real-extension, full Desktop/installed or human-acceptance gates. Nothing was pushed and no historical proof or baseline was overwritten.
