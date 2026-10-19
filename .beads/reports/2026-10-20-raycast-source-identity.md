# Independent Package and Source Identity

Commits `f298d436` and `b227f7cc` keep a package's declared name separate from its selected repository folder. The existing candidate shape retains the exact canonical GitHub revision/folder URL, while package identity comes from matching manifest and lock names. Cold inspection derives review fields from the staged source. The builder repeats identity and provenance checks before tools run. Existing same-name candidates, bundled IDs and installed data are unchanged.

## Findings

Total confirmed findings: **1**, fixed and regression-verified; **0 open confirmed findings** in this slice.

1. **P2 — Source folder was treated as package identity.** Affected: `src/user-raycast-registry.ts`, `src/user-raycast-source-build.ts` and the source DTO in `src/user-raycast-contract.ts`. The pinned Google Translate folder declares package `translate`; the VS Code folder declares `visual-studio-code`. Equality rejected their metadata before building. **Fixed** by retaining source provenance independently, validating package/lock identity, and sharing the finite URL grammar. Public first-party RED failed 0/2 before source changes; final review and build fixtures pass.

## Verification

Broader related checks passed **106/106** at production commit `f298d436`. After adding line-terminator rejection assertions, final focused checks passed **8/8**, independent checks **8/8**, and final noEmit exited **0**. Counts overlap. The final test change adds assertions; the production source is unchanged from the broader run.

```sh
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs source-identity-regression-20261020-a --test --test-concurrency=4 --test-timeout=90000 tests/user-raycast-source-identity.test.ts tests/user-raycast-registry.test.ts tests/user-raycast-git-fallback.test.ts tests/user-raycast-source-build.test.ts tests/user-raycast-source-output.test.ts tests/user-raycast-source-helper-runtime.test.ts tests/user-raycast-helper-source-modes.test.ts tests/user-raycast-ipc.test.ts tests/user-raycast-install.test.ts tests/user-raycast-catalog.test.ts tests/user-raycast-build.test.ts tests/user-raycast-renderer.test.ts tests/launcher-preload-bridge.test.ts
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs source-identity-final-20261020-a --test --test-concurrency=2 --test-timeout=90000 tests/user-raycast-source-identity.test.ts tests/user-raycast-registry.test.ts tests/user-raycast-source-build.test.ts tests/user-raycast-ipc.test.ts
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs source-identity-types-20261020-b node_modules/typescript/bin/tsc --noEmit --pretty false
```

The first-party loopback/fake SDK test proves cold review, unsafe name/path/revision and metadata rejection, last-review recovery, separate package/source identity, fake build output provenance and an unapproved installation candidate. No actual SDK, downloaded extension or command ran. A mismatched-lock check also failed before its added pre-tool guard; its missing fake-tool error is recorded separately from the original identity RED.

All three review references were applied. A suspected trailing-line-break finding was **retracted**: pinned Node rejects LF, CR, U+2028 and U+2029 with the existing guards. The new negative cases passed before any production change for that suspicion. They remain regression checks; this is not another confirmed bug.

An owned loopback review of the inert pinned VS Code source now accepts its distinct name. Google Translate still encounters the separate `vendor/@iamtraction-translate` path restriction; this slice does not claim its full source admission or any command behavior. Large source-roster bounds and all actual third-party build/native/GUI/installed/real-command proofs remain open.

## Cleanup and Scope

The parent source-identity receipts record **9 wrappers, 27 ESRCH probes and 7 absent printed fixture roots**. Independent reviewer wrapper/group probes are in JSON. The separate static-input review wrapper is recorded separately; old identities were not re-probed. Test fixtures assert their own fake tool/group cleanup. No complete historical descendant journal is claimed.

The ledger contains **572 matching pins and 37 unique groups**, with completion and full-audit flags false. No dependency, account/Keychain/native/GUI/screenshot, product build/stage/install or push occurred. Only Beads `tockteam-qwzg.8.13.12` closes at this finite source scope. Installed Electron is unchanged; restart it after a later permitted updated build/install.
