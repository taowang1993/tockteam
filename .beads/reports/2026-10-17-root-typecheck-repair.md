# Root Typecheck Repair

## Result

The user explicitly approved repairs to the existing TockTutor test files while preserving their edits. `tockteam-qwzg.7.2` is verified in this working checkout: **`pnpm run typecheck` now exits 0**, after reproducing the same 15 diagnostics before changes. No diagnostics, tests or safety assertions were disabled.

The focused selection has **52 passed, 0 failed, 1 explicitly gated Playwright-library check skipped (53 total)**. This is not full root, Desktop, installed or human acceptance; the expanded Raycast plan remains incomplete and Goal mode remains inactive.

## Confirmed Findings

**Total: 4 confirmed findings, all P2 and fixed.** These are test/build contract problems, not four production-user bugs.

1. **P2 — Four capture helpers lacked TypeScript descriptions.** Impact: their static imports blocked the global code check and left inventory entries implicitly untyped. Affected: `scripts/tocktutor-{capture-artifact,graph-capture-handoff,graph-prepare-copy,graph-runtime-copy}.d.mts` and their existing tests. Added explicit descriptions matching the unchanged implementations, including identities, inventories, owned copies and the connect-only binding surface. Verification: original missing-declaration/implicit-entry diagnostics disappeared; existing file-fence/copy/alias/binding-denial tests pass. No blanket `any`, suppression or dynamic-import workaround was added.
2. **P2 — The style-input observer expected by an existing test was never wired.** Impact: the third argument was rejected by the declaration and the runtime returned no dependency observations. Affected: `scripts/tailwind.mjs`, `scripts/tailwind.d.mts`. Existing test failed RED with an empty CSS-input list; added the optional observer at the actual CSS/dependency/scanner/font read boundaries. Scanner observations are detached, and observer refusal stops the build. Existing and two new checks pass. The default and splash stylesheets are byte-identical to the preserved original helper, both with and without observation.
3. **P2 — Graph fixture accesses did not establish that their rows existed.** Impact: unchecked-index errors blocked the global code check. Affected: `tests/tocktutor-graph-queries-proof.test.ts`, `tests/tocktutor-graph-prepare-copy.test.ts`. Added an asserting fixture-row accessor and an exact one-entry tuple. The malformed receipt cases, including missing/duplicate rows and invalid births, remain unchanged in meaning and execute successfully. No non-null assertions or relaxed compiler options were used.
4. **P2 — The exact Tailwind utility census omitted two existing shared recipes.** Impact: the related style regression selection failed despite the unchanged stylesheet. Affected: `tests/tailwind.test.ts`. Added only the existing `tockteam-no-button-hints` and `tockteam-details-disclosure` names to the ordered exact census, after inspecting their definitions. The exact comparison and all other checks remain intact; no UI or stylesheet rules were changed.

## Verification

RED:

```sh
pnpm run typecheck
NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node --test --test-timeout=30000 tests/tocktutor-capture-artifact.test.ts tests/tocktutor-gallery-palette-proof.test.ts tests/tocktutor-graph-capture-handoff.test.ts tests/tocktutor-graph-prepare-copy.test.ts tests/tocktutor-graph-queries-proof.test.ts tests/tocktutor-graph-runtime-copy.test.ts
```

The code check exited 2 with the 15 recorded diagnostics. Runtime selection: 40 passed, 1 failed on the missing observer, 1 gated skip. The first broader style selection separately exposed the stale utility census; that failed run is preserved.

Final GREEN:

```sh
pnpm run typecheck
TOCKTUTOR_PALETTE_TAILWIND_BASELINE=/private/var/folders/fv/18g6fp8n0xnbycsgy4zsj7f40000gn/T/tockteam-typecheck-repair.noindex-UVAKEF/scripts/tailwind.mjs NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node --test --test-concurrency=4 --test-timeout=30000 tests/tocktutor-capture-artifact.test.ts tests/tocktutor-gallery-palette-proof.test.ts tests/tocktutor-graph-capture-handoff.test.ts tests/tocktutor-graph-prepare-copy.test.ts tests/tocktutor-graph-queries-proof.test.ts tests/tocktutor-graph-runtime-copy.test.ts tests/tailwind.test.ts tests/tailwind-observer.test.ts tests/user-raycast-search-dropdown-build.test.ts
```

The standalone style comparison also ran the preserved original and current helpers against the same working inputs, observed and unobserved:

- Default: 1,749,434 bytes, SHA-256 `dbc5218fdf7ca255cf85f288fd1b74ea7911e29039aa4d4df9c8e23f1f7e3a22`.
- Splash-only: 1,538,548 bytes, SHA-256 `425c68f9d2379a342be8dd45aecd1049a755b353fbe9fcaa14de4597e4286e93`.
- Both produced 88 observations and exact original CSS bytes. These are correctness comparisons, not performance measurements.

Parent review applied all three mandatory references: simplification, security/hardening and performance. No independent review is claimed for this small repair. No browser or GUI was launched; these changes do not alter visible UI, so no replacement screenshot was needed. Earlier screenshots/proofs were not rewritten or silently promoted to new acceptance.

## Custody

Originals and logs are preserved privately:

```text
/private/var/folders/fv/18g6fp8n0xnbycsgy4zsj7f40000gn/T/tockteam-typecheck-repair.noindex-UVAKEF
```

The six pre-existing tests and four implementation helpers were untracked before this repair. They remain untracked; adding their whole contents would stage the user's unrelated work. The two exact test repair deltas are saved separately, without importing their baselines into Git:

```text
/Users/taowang/projects/tockteam/.beads/reports/2026-10-17-typecheck-untracked-test-repairs.patch
```

That zero-context patch is an audit artifact against the preserved originals, not a command to overwrite the current tests. The tracked Tailwind test's unrelated quote/trash changes were excluded from the index; only the two utility-census edits were staged. No inherited Main/launcher changes, TockTutor sources, generated outputs, gallery assets, profiles, credentials or app installations were staged or overwritten.

## Remaining Verification

Full root tests/build/staging and all other compatibility/release gates remain open. Follow-up under `tockteam-qwzg.7.3` now runs the unchanged installer from an exclusive disposable workspace with a local recording pnpm fixture, not a real package install in this dirty checkout. It verifies the exact current Node/local entry/cwd and `-C plugins/tocktutor install --frozen-lockfile` arguments on success and tool failure. `NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node --test --test-timeout=20000 tests/tocktutor-build-manifest.test.ts` passed all **5** checks; fresh typecheck still exits 0. The old real-installer hazard was deliberately not executed as RED because it could modify user-owned files. This is test isolation only, not proof of a real package installation. Full root/build/stage remains reserved for the coordinated final barrier in the expanded plan. The inherited Host-polling audit `.7.1`, native dialogs, real-extension/account approvals, full Desktop/installed composition and human acceptance remain separate requirements.
