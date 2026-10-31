# Process-Cleanup Migration Review (2026-10-31)

## Scope and method

Static, read-only AST inventory of TypeScript/JavaScript under `tests/`, `src/`, and `scripts/` in `/Users/taowang/projects/tockteam`; review of the five current test diffs, the two tracer-custody files, the frozen descendants fixture, and the shared helper fence. The inventory includes `tests/user-raycast-process-descendants.test.ts` at SHA-256 `983301bc2764dbca45e7ee0c32879c13cad5d2eed5847c8a1c400fb233f0b375` and the helper at SHA-256 `5120b49a5184d213d50b58d2a52e6b4fea8c04d0effba38caca2148a265cad1f`.

AST inventory commands (staged Node; no tests/build/OS/process commands):

```sh
/Users/taowang/projects/tockteam/.stage/node-runtime/bin/node /Users/taowang/Documents/Codex/2026-10-31/read/work/tockteam-process-cleanup-caller-inventory-v5.mjs
/Users/taowang/projects/tockteam/.stage/node-runtime/bin/node /Users/taowang/Documents/Codex/2026-10-31/read/work/tockteam-process-cleanup-caller-inventory-v5-finalize.mjs
```

The final per-file inventory is `/Users/taowang/Documents/Codex/2026-10-31/read/work/tockteam-process-cleanup-caller-inventory-v5-final-20261031.json`, SHA-256 `bac72b7a9ef117653018f50040f40d2e5e124ad59874f246df29da256b8cc63b`. It covers 1,625 current source files, with 327 containing relevant calls; each included file has a current SHA-256 pin.

No tests, build, GUI/native execution, process census, PID query, or signal was performed by this reviewer. Parent reports the helper's public VM regression at 13/13 after a prior 12/13 RED.

## Confirmed findings

1. **P2 — 57 test files request group cleanup without registering raw-spawn children as detached.** The AST found 79 literal `stopOwnedChild(..., true)` calls; 71 call sites occur in files with raw `child_process` spawn aliases and no `spawnOwnedChild` import or `trackOwnedChild` call. This affects 57 files, including 44 `user-raycast-svg-*-native.test.ts` files. The shared helper requires registration at spawn to authorize descendant/group cleanup; fallback tracking uses `detached: false`, so it can stop the root but cannot prove group ownership. Migrate each fixture’s spawn seam to the shared spawn wrapper, or immediately register the actual returned handle with `{ detached: true }` before fallible setup. Example: `tests/user-raycast-svg-layout-native.test.ts:76`.

2. **P2 — the test suite still has many stale numeric liveness/retirement assertions and direct signals.** AST found 286 `process.kill(pid, 0)` calls in tests: 255 classified `assert.throws(...ESRCH)` retirement assertions and 10 `assert.doesNotThrow` liveness assertions. It also found 249 test calls targeting negative PGIDs, including 234 signal-zero probes and 15 actual negative-group signals. These assertions/signals use numeric IDs without retained lifetime ownership. After awaited `stopOwnedChild(actualHandle, ..., true)` succeeds, use its final-absence proof. For held-close tests, assert that the retained close promise is still pending; if descendant identity itself is under test, use a controlled census fixture.

3. **Resolved before this review’s GO decision — helper final-fence ambiguity for unknown birth.** The earlier predicate could release custody when a saved descendant PID appeared in final census with birth `-` after leaving the original PGID. Parent reproduced it in a public VM (12 pass / 1 fail) and committed the fix in `5120b49…cad1f`: a present saved PID with unavailable birth now fences; a known different birth is treated as the prior lifetime’s absence; matching birth still fences regardless of changed metadata. Static inspection confirms the current predicate implements that rule.

## Frozen fixture and test-diff review

The frozen descendants fixture is **GO for the exact first-party Node selector only**. It uses a retained real `ChildProcess`, a UUID-authenticated loopback socket, bounded root output and leaf ACK parsing, a two-connection cap, and four sequential TERM-ignore combinations. It verifies actual root close and the authenticated leaf socket close, and retries cleanup only against the same handle with bounded attempts. Its child environment is explicit (preserves `HOME`/`TMP*`, strips `NODE_OPTIONS` and `NODE_PATH`); there is no direct numeric PID call, app/native launch, or filesystem mutation. The 7-second-from-spawn assertion with a 5-second readiness bound is timing-sensitive under unusually slow startup, but the helper path is bounded and children have an 8-second self-exit fallback; this is not a blocker for the first-party selector.

The five diffs in `tests/desktop-package-notices.test.ts`, `tests/trusted-raycast-artifact-admission.test.ts`, `tests/trusted-raycast-can-i-use-source.test.ts`, `tests/trusted-raycast-tracer-failure.test.ts`, and `tests/user-raycast-application-helper.test.ts` have no confirmed issue after fixing the tracer test’s broad ENOENT catch. The extracted `tests/fixtures/trusted-raycast-tracer-custody.ts` helper and `tests/trusted-raycast-tracer-custody.test.ts` are consistent with the ownership boundary: metadata is mandatory, only a strict private workspace path is checked, and no PID lookup, signal, or cleanup action is hidden in the fixture. Parent reports those exact selectors passed; this reviewer did not rerun them.

## References applied

All three review references were applied: simplification (shared ownership APIs and focused fixture seams), security/hardening (retained child handles, bounded identity checks, no PID-based authority, strict private-path custody), and performance (static AST traversal only; no global scan or runtime process census).

## Limitations

The inventory covers host AST only. It excludes `.beads`, `upstream`, and `node_modules`; it does not recursively parse JavaScript embedded in command strings/templates. Import aliasing and direct calls are AST-derived. Dynamic/injected stop helpers still require following their creator, and rows are not proof a test actually spawns a descendant. The 57-file registration issue was manually traced against same-file raw spawn/import metadata; no tests were run by this reviewer.
