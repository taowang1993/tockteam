import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { createUserRaycastBuildWorkspaceStore, type UserRaycastBuildWorkspaceLease } from '../src/user-raycast-build-workspaces.ts'

test('a re-entering callback cannot borrow another operation coordination capability', t => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-recovery-coordination-')), temporaryRoot = join(root, 'temporary')
  mkdirSync(temporaryRoot, { mode: 0o700 }); t.after(() => rmSync(root, { recursive: true, force: true }))
  let lease: UserRaycastBuildWorkspaceLease | undefined, reenter = false, borrowed: boolean | undefined
  const store = createUserRaycastBuildWorkspaceStore({ registryRoot: join(root, 'registry'), temporaryRoot, ownerPid: process.pid, randomId: () => {
    if (reenter) {
      try { lease!.assertCurrent(); borrowed = true } catch { borrowed = false }
    }
    return randomBytes(16).toString('hex')
  } })
  lease = store.create({ digest: '5'.repeat(64), command: 'run', title: 'Coordination Fixture' })
  const snapshot = store.inspectRecovery(lease.id)
  reenter = true
  const claim = store.claimRecovery(snapshot)
  assert.equal(borrowed, false)
  claim.assertCurrent(); claim.cancel(); lease.assertCurrent()
})
