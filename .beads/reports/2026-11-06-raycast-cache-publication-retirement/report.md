# Cache Publication Child Retirement

The cache publication fixtures now terminate their retained child handles and verify the existing exact-child group retirement proof. The focused14-check publication suite and direct TypeScript noEmit both passed. All11 private interruption workers reached their retirement diagnostics.

Confirmed findings:1, fixed.

1. **P2 — Retired Numeric Group Checks.** tests/user-raycast-cache-publication.test.ts used negative numeric PGIDs for interruption and queried groups after cleanup. Identifier reuse could make these operations refer to another process. Both parent interruption signals now use child.kill, and three post-stop checks assert hasOwnedChildRetired(child, { group: true }). Existing stopOwnedChild cleanup remains in the body and finally.

Root verified an exact prescribed transformation against Git parent8c357221: all generated worker literals, test names, storage/crash checkpoints and non-lifecycle assertions are byte-identical. The workers spawn no descendants; full group cleanup remains required by the retirement assertion. All three review references were applied; independent review found0 material issues.

No artificial RED was added for this test-only mechanical migration. Fresh actual verification used the exact staged Node and only tests/user-raycast-cache-publication.test.ts, with --test --test-concurrency=4 --test-timeout=60000. TypeScript used node_modules/typescript/bin/tsc --noEmit --pretty false. Raw commands, exits and outputs are archived here. No product source/build, GUI, native-addon benchmark, accounts, or completed human steps changed. Broader numeric-identifier classification and generic cleanup-caller migration remain open in .10.5.12.2.1.5.
