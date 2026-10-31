# Searchable Command Nickname Foundation

The user selected **Include the Extra Controls** on October 30. The added scope
is recorded in `.beads/plans/2026-10-30-launcher-command-controls.md` and Beads
`tockteam-qwzg.10`. The existing macOS 37 groups, 131 clauses and three exclusions
remain unchanged; full completion and acceptance remain false.

This checkpoint completes only `tockteam-qwzg.10.1.1`: a bounded settings/search
foundation. Up to 512 installation/command nicknames live in the existing launcher
settings owner, separately from provider index and extension SDK storage. Both
existing engines find nicknames while retaining original titles, provider aliases
and exact action payloads. Exact nicknames work at the strictest search threshold.
Settings reopen/reset and replacement are covered; a nickname change retires an
in-flight search without rescanning providers. Generic renderer setting updates
cannot write this internal setting. Runtime settings now have 104 keys; the
reviewed 100-row upstream catalog and its golden digest are unchanged.

Total confirmed development findings: **2**, both fixed before this checkpoint.

1. **P2 — An in-flight search could return an old nickname after an edit.**
   Path: `src/launcher-core-search.ts`. A public delayed-provider regression
   failed with “Missing expected rejection.” Targeted core invalidation now
   rejects the stale search; the regression passes.
2. **P2 — Nickname-only settings were marked as requiring provider discovery.**
   Path: `src/launcher-setting-keys.ts`. Independent review identified avoidable
   full-provider work. A public predicate regression failed `true !== false`
   before removal of that flag and passes afterward. Core invalidation remains.

The initial settings regression failed because the setting key was not accepted;
the initial search regression returned no nickname match. The schema's first
valid-snapshot regression also failed before implementation. Parent final focused
selection passed **61/61**, with no failures, skips or cancellations:

```sh
.stage/node-runtime/bin/node --test tests/launcher-command-aliases.test.ts tests/launcher-command-alias-persistence.test.ts tests/launcher-command-alias-search.test.ts tests/launcher-settings-contract.test.ts tests/launcher-core-search.test.ts tests/launcher-settings-i18n.test.ts tests/launcher-favorite-search.test.ts tests/launcher-fallback-persistence.test.ts tests/user-raycast-root-search.test.ts
.stage/node-runtime/bin/node node_modules/typescript/bin/tsc --noEmit --pretty false
git diff --check
```

TypeScript and whitespace checks exited 0. Parent and independent reviews applied
code simplification, security/hardening and performance references; the independent
final review found zero remaining foundation findings and reran **53/53** focused
checks. Its default `node` command was not a separately sealed staged-runtime run.

React Doctor 0.9.18 was updated and invoked with
`npx -y react-doctor@latest . --verbose --diff`; exit 0 selected eight workspace
projects and skipped their unchanged source. It did not select the root launcher,
so this is not an effective root score/lint gate. No score regression conclusion
is drawn. The global package tool was pnpm 12.15.0; the repository's pinned
package manager was not changed.

The nickname editor, current-target save API, uninstall cleanup and actual
Desktop/visual/installed acceptance remain under `tockteam-qwzg.10.1`. No product
build, stage refresh, app launch or installed-app update occurred in this
checkpoint. The required extended-display tool is unavailable in this session.
No live screenshot or finished UI flow is claimed. The existing 735.324 ms
saved-menu pause and full compatibility/native/provider/release/human gates stay
open. No performance speedup, account authority or new exclusion is claimed.
