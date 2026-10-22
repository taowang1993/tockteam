# Approved Mac Build-Tool Recovery

The missing build tools were restored from the locked dependency versions after human approval on October 23, 2026. This completes only Beads task tockteam-qwzg.7.8.1. The private package and full compatibility goal remain unfinished.

Confirmed findings: **0** in the recovered checkpoint. The earlier verification-control finding remains tracked separately by tockteam-qwzg.7.8.2.

The repair preserved ten original dependency directories under the private recovery root before replacement. All 2,433 selected input records, 692 compatibility source pins and 206 prior output pins match. Complete original dist and staged-runtime digests are unchanged; Node remains9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a.

The integrity-pinned pnpm11.21.0 CLI confirmed install scripts disabled and automatic exec installs disabled. The offline frozen install restored cached package data but could not finish because registry metadata was absent; the subsequent approved online frozen install passed without changing locked versions. No supply-chain policy was bypassed.

Electron42.3.0 was restored from its existing Mac archive, whose SHA-256 matched the official release SHASUMS256.txt. Its entire content/mode/link-target tree digest29b802fbf862ec65c7498a359e6463e19e3381809d75b3f38c6941806e7f1549 exactly matches the pre-loss snapshot. Electron and its installer were not executed.

All six recovery tool-run receipts record stopped owned groups and no remaining observed descendants. Their identifiers are retired; they were not re-probed. Independent mechanical review passed with no findings. Two setup corrections (an importer indentation parser and the checksum binary-marker parser) are preserved as setup failures, not passing tests or product bugs.

Verification commands:

```sh
.stage/node-runtime/bin/node /tmp/raycast-recovery-run-20261023-a.mjs install-online /Users/taowang/projects/tockteam/.stage/node-runtime/bin/node /Users/taowang/projects/tockteam/.cache/raycast-recovery-20261023.noindex/bootstrap/package/bin/pnpm.cjs install --frozen-lockfile --ignore-scripts --ignore-pnpmfile --reporter append-only
.stage/node-runtime/bin/node /tmp/raycast-recovery-restore-electron-20261023-a.mjs
.stage/node-runtime/bin/node /tmp/raycast-recovery-run-20261023-a.mjs noemit /Users/taowang/projects/tockteam/.stage/node-runtime/bin/node /Users/taowang/projects/tockteam/node_modules/typescript/bin/tsc --noEmit
```

Private backup and raw evidence:

```text
/Users/taowang/projects/tockteam/.cache/raycast-recovery-20261023.noindex
```

No app, product native module, helper, extension, account or installed-app verification was performed. No package acceptance or full-goal completion is claimed.
