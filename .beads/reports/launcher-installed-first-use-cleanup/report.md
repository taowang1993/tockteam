# Installed First-Use Process Cleanup

Commit **bbf5c701** routes macOS installed first-use cleanup through the child owner already used by the guarded launcher. The verifier samples descendants while the app runs and before shutdown. The final scan only reports residue, and the verifier requires the original child owner's retirement receipt before it releases the disposable root. Repeating successful cleanup returns the same receipt without another scan. [Verifier](/Users/taowang/projects/tockteam/scripts/launcher-installed-smoke.mjs:332)

The previous path had **one** confirmed finding.

1. **P2**. A matching command or private-folder marker could authorize a signal to an unrelated numeric process group. The simulated old path attempted TERM and KILL against both unrelated groups. It also missed a real descendant that had detached before the root exited. The fixed path reported the unrelated processes without signaling them and retired the owned descendant through its original owner. It refused a clean scan without verified retirement. [Failing Fixture](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-next-acceptance.noindex-xWI35O/installed-ownership-red.tap) · [Regression Cases](/Users/taowang/projects/tockteam/tests/launcher-guarded-process-cleanup.test.ts:174)

All **104** focused checks and TypeScript passed. An independent review applied the simplification, security and performance references and found **zero** remaining issues in this change. A live private Node fixture verified that a detached descendant outlived its leader, stopped through the retained owner and left no residue. The fixture directory was removed. The full standard Electron first-use flow and the other legacy verifier paths still need their own acceptance. [Passing Tests](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-next-acceptance.noindex-xWI35O/installed-ownership-final.tap) · [Live Node Receipt](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-next-acceptance.noindex-xWI35O/installed-ownership-live-node.json)

## Verification Commands

```sh
cd /Users/taowang/projects/tockteam
env -i HOME=/Users/taowang PATH=/usr/bin:/bin LANG=C LC_ALL=C \
  NODE_DISABLE_COMPILE_CACHE=1 JITI_FS_CACHE=false \
  TMPDIR=/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-next-acceptance.noindex-xWI35O/tmp \
  .stage/node-runtime/bin/node --test --test-concurrency=4 --test-timeout=30000 --test-reporter=tap \
  tests/launcher-guarded-process-cleanup.test.ts tests/launcher-installed-first-use.test.ts \
  tests/launcher-integration.test.ts tests/launcher-packaged.test.ts tests/launcher-hidden-main-presentation.test.ts \
  tests/trusted-raycast-focus-proof-client.test.ts tests/user-raycast-process-ownership.test.ts \
  tests/user-raycast-process-descendants.test.ts
env -i HOME=/Users/taowang PATH=/usr/bin:/bin LANG=C LC_ALL=C NODE_DISABLE_COMPILE_CACHE=1 \
  .stage/node-runtime/bin/node node_modules/typescript/bin/tsc --noEmit --pretty false
```
