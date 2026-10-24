# Remember Only Clearly Identified Forms

The October 25 user choice is implemented at source commit `337328dd8b2ecbc1dde2a035a6b638335bb1cd5b`. Command-root Forms retain their existing identity when mounted Form order is stable. Pushed screens remember automatic `storeValue` choices only when their entire pushed ancestry has explicit bounded React keys. An unidentified screen, including a keyed child under an unidentified ancestor, keeps live edits and submission but uses declared defaults on reentry and restart. Existing valid and malformed form snapshots are preserved byte-for-byte.

This is the macOS source-policy checkpoint for Beads `tockteam-qwzg.8.3.5.6`. Tinycast remains the behavior reference at revision `6fc6aa1b909ca24e3cd25e35c078a7c808ca34a9`, SDK 2.0.3, document SHA-256 `e7ffaf9168d5f3f4f0085ae94d3e58ae7385a03349ec1d42af7c91dffff44aab`. The full goal and broader Forms requirement remain incomplete.

## Confirmed Finding

Total confirmed findings: **1**. Remaining introduced findings after review: **0**.

1. **P2 — Unidentified pushed Forms could reuse automatic remembered values.** In `src/trusted-raycast-compat-api.ts`, a pushed screen without a complete keyed ancestry fell through to the command-root legacy identity. Another screen could restore or replace those choices. Every pushed screen now receives a private identified-or-unidentified scope; unidentified scopes skip automatic cache initialization, reads and writes. Live values and callbacks continue to work. **Fixed and verified** by four intended public failing cases before implementation, the complete persistence suite, wider affected checks and an independent acceptance run. This does not restrict explicit storage operations performed by trusted extension code.

## Verification

- Corrected RED: 8 selected tests, 4 passed and 4 failed on the intended legacy writes. The runner rejected an earlier uppercase placeholder before launch; an initial mixed RED also contained an unrelated projection assertion. Those are recorded as setup corrections, not product findings.
- Initial complete persistence GREEN: 22/22. Parent review corrected three latent fixture assumptions before GREEN; the final affected run includes the strengthened cold-restart checks.
- Final affected check: **222 total, 221 passed, 1 explicit optional skip, 0 failed or cancelled**, across 23 files. Independent read-only acceptance: **9/9**. These selections overlap and are not additive.
- TypeScript noEmit passed. React Doctor 0.9.18 reported the same 3 error candidates and 1 warning before and after, all outside changed lines, with **0 new candidates**. No clean lint result, numeric score comparison or tool update is claimed.
- Review applied the code simplification, security and performance references. No new dependency, public export, IPC or native authority was added.

Exact final affected verification command (the JSON proof preserves the expanded 23-file argument list):

```sh
.stage/node-runtime/bin/node /tmp/raycast-recovery-run-20261023-a.mjs form-policy-affected-green-20261025 /usr/bin/env TMPDIR=/private/var/tmp/tt-root-20261024.noindex-cbp4th TMP=/private/var/tmp/tt-root-20261024.noindex-cbp4th TEMP=/private/var/tmp/tt-root-20261024.noindex-cbp4th /Users/taowang/projects/tockteam/.stage/node-runtime/bin/node --test --test-concurrency=4 --test-timeout=90000 tests/user-raycast-form-*.test.ts tests/user-raycast-navigation*.test.ts tests/trusted-raycast-can-i-use-preference-form.test.ts tests/trusted-raycast-kaomoji-runtime.test.ts tests/user-raycast-image-api.test.ts
```

Exact final typecheck command:

```sh
/usr/bin/env TMPDIR=/private/var/tmp/tt-root-20261024.noindex-cbp4th TMP=/private/var/tmp/tt-root-20261024.noindex-cbp4th TEMP=/private/var/tmp/tt-root-20261024.noindex-cbp4th /Users/taowang/projects/tockteam/.stage/node-runtime/bin/node node_modules/typescript/bin/tsc --noEmit --pretty false
```

## Build and Custody

The bounded macOS source build and quick stage passed at `337328dd8b2ecbc1dde2a035a6b638335bb1cd5b`: **2452 source inputs**, **205 root output files**, and **292383 stage entries** were checked. Inputs and the entire stage stayed unchanged; exactly seven expected root outputs changed. Staged Node stayed pinned at `9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a`. This is one fresh build, with no reproducibility claim.

The seven changed outputs are `dist/user-raycast/api.mjs` and `build.json`/`child.mjs` under each of `dist/trusted-raycast`, `dist/trusted-raycast-can-i-use` and `dist/trusted-raycast-kaomoji`. The pre-build and post-build custody checks preserve **4432 unrelated tracked files**, the Tinycast reference and the frozen runner. All **14** owned runs reached terminal cleanup with no live observed descendants, timeout or SecurityAgent event. HOME was preserved. User profiles, installed applications and account/native effects were not changed; nothing was pushed.

## Remaining Acceptance

Stable mounted Form order remains required at the command root and within identified screens. Conditional remount/reordering and speculative or aborted Form trees are not established stable identities. Actual browser/Desktop screenshots, installed/native behavior, real extension/provider checks and human acceptance remain open. The required supported extended-display guard and owned CDP tool are unavailable in this session, so no graphical launch or screenshot was attempted. No markup or styling changed.

The separate menu-lifetime choice remains unanswered. The previous full root-suite result and private packages retain their earlier source checkpoints and have not been promoted to this source. Restart **development Electron** to load the refreshed build; the installed application is unchanged.

Machine-readable proof: [2026-10-25-raycast-form-identity.json](2026-10-25-raycast-form-identity.json), SHA-256 `1c5786b78daa1a0024abc6ea778a573908814ce5afca743a560224cad1fda9b3`. The proof pins source, complete build snapshots, run receipts and logs; large stage snapshots stay in the private noindex evidence directory.
