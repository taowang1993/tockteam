# Scoped Vendor Source Paths

Commit `09f0a56c` admits `@` in bounded relative filenames at GitHub intake, Git fallback and private copying. Package IDs, source-folder IDs, traversal/separator/depth/count/byte/link/mode checks and explicit build/run approval remain unchanged. The existing first-party fixtures preserve exact inert `vendor/@scope/utility/index.ts` bytes through all three paths.

Total confirmed findings: **1**, fixed; **0 open confirmed findings** after independent review.

1. **P2 — Scoped vendor folders were rejected.** Affected: `src/user-raycast-registry.ts`, `src/user-raycast-git-source.ts` and `src/user-raycast-file-modes.ts`. The pinned Google Translate source includes `vendor/@iamtraction-translate`, so its review failed before any code ran. **Fixed and verified** by three character-allowlist changes. Public first-party RED failed all three paths; helper GREEN passed **5/5**, parent related checks **106/106**, independent **7/7**, and noEmit exited **0**. Counts overlap.

```sh
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs source-vendor-regression-20261020-a --test --test-concurrency=4 --test-timeout=90000 tests/user-raycast-source-identity.test.ts tests/user-raycast-registry.test.ts tests/user-raycast-git-fallback.test.ts tests/user-raycast-source-build.test.ts tests/user-raycast-source-output.test.ts tests/user-raycast-source-helper-runtime.test.ts tests/user-raycast-helper-source-modes.test.ts tests/user-raycast-ipc.test.ts tests/user-raycast-install.test.ts tests/user-raycast-catalog.test.ts tests/user-raycast-build.test.ts tests/user-raycast-renderer.test.ts tests/launcher-preload-bridge.test.ts
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs source-vendor-types-20261020-a node_modules/typescript/bin/tsc --noEmit --pretty false
```

All three review references were applied; no introduced finding remains. The parent rechecked the minimal diff and retained failure/recovery, symlink, mode and cancellation regressions. An owned loopback metadata review of the full pinned source now accepts both Google Translate commands and the VS Code alias. Overall it accepts **11/13** matrix selections; Spotify and Linear remain blocked by the separate source-file cap. This is inert source-admission evidence, not boot/render/action/effect proof.

The parent vendor runs have **2 wrappers and 6 ESRCH probes**, plus one absent printed fixture root. The separate static-input review has its own recorded wrapper/root and removed root. Helper/reviewer one-time probes and internal fake-tool cleanup are recorded in JSON; no historical IDs were re-probed. The ledger remains **574 matching pins / 37 groups**, with full completion and audit false. No real SDK/extension/native/GUI/account/Keychain, product build/stage/install, dependency change or push occurred. Installed Electron is unchanged; restart after a later permitted updated build/install.
