import assert from 'node:assert/strict'
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import fs from 'node:fs'
import { syncBuiltinESMExports } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test, type TestContext } from 'node:test'
import { createUserRaycastBuildWorkspaceStore } from '../src/user-raycast-build-workspaces.ts'

let sequence = 0
type ActorState = 'none' | 'pending' | 'running' | 'stopped' | 'not-started'
function fixture(t: TestContext, actorState: ActorState = 'stopped', withHistory = false) {
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'tockteam-build-retirement-boundary-')))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const registryRoot = join(root, 'registry'), temporaryRoot = join(root, 'temporary')
  mkdirSync(temporaryRoot, { mode: 0o700 })
  const store = createUserRaycastBuildWorkspaceStore({ registryRoot, temporaryRoot, ownerPid: process.pid,
    randomId: () => (++sequence).toString(16).padStart(32, '0') })
  const lease = store.create({ digest: 'a'.repeat(64), command: 'run', title: 'Private Retirement Fixture' })
  if (withHistory) { const tool = lease.beginTool('build'); tool.notStarted() }
  lease.release()
  const claim = store.claimRecovery(store.inspectRecovery(lease.id))
  const actor = actorState === 'none' ? undefined : claim.beginActor()
  if (actor && (actorState === 'running' || actorState === 'stopped')) actor.spawned(23456)
  if (actor && actorState === 'stopped') actor.stopped()
  if (actor && actorState === 'not-started') actor.notStarted()
  const entry = join(registryRoot, 'entries', lease.id), actorDirectory = join(registryRoot, `recovery-actor-${lease.id}`)
  return { root, registryRoot, temporaryRoot, store, lease, claim, actor, entry, actorDirectory,
    claimPath: join(registryRoot, `recovery-claim-${lease.id}.json`), holding: actor ? join(temporaryRoot, `tockteam-raycast-quarantine-v1-${lease.id}-${actor.id}`) : undefined }
}
const refused = /Build workspace ownership changed or is unavailable/u
const retire = (f: ReturnType<typeof fixture>) => f.claim.retireRemoved()
const contents = (directory: string) => readdirSync(directory).sort().map(name => [name, readFileSync(join(directory, name))])

test('retirement requires an active stopped actor, source absence, and the original fixed holding path', t => {
  for (const phase of ['none', 'pending', 'running', 'not-started'] as const) {
    const f = fixture(t, phase)
    rmSync(f.lease.workspace, { recursive: true })
    assert.throws(() => retire(f), refused, `${phase} actor state`)
  }

  const canceled = fixture(t)
  canceled.claim.cancel(); rmSync(canceled.lease.workspace, { recursive: true })
  assert.throws(() => retire(canceled), refused, 'A canceled claim cannot retire its entry')

  const present = fixture(t)
  assert.throws(() => retire(present), refused, 'The source must already be absent')
  present.claim.cancel()
  assert.equal(existsSync(present.entry), true, 'Ordinary cancel before retirement keeps the original entry')
  assert.equal(existsSync(join(present.entry, 'identity.json')), true)
})

test('reappeared source paths, dangling links, and holding canaries refuse retirement without mutation', t => {
  const reappeared = fixture(t)
  rmSync(reappeared.lease.workspace, { recursive: true })
  mkdirSync(reappeared.lease.workspace, { mode: 0o700 })
  writeFileSync(join(reappeared.lease.workspace, 'canary'), 'preserve source canary')
  assert.throws(() => retire(reappeared), refused)
  assert.equal(readFileSync(join(reappeared.lease.workspace, 'canary'), 'utf8'), 'preserve source canary')

  const dangling = fixture(t)
  rmSync(dangling.lease.workspace, { recursive: true })
  symlinkSync(join(dangling.root, 'missing-target'), dangling.lease.workspace)
  assert.throws(() => retire(dangling), refused)
  assert.equal(lstatSync(dangling.lease.workspace).isSymbolicLink(), true)

  const holding = fixture(t)
  rmSync(holding.lease.workspace, { recursive: true })
  mkdirSync(holding.holding!, { mode: 0o700 }); writeFileSync(join(holding.holding!, 'canary'), 'preserve holding canary')
  assert.throws(() => retire(holding), refused)
  assert.equal(readFileSync(join(holding.holding!, 'canary'), 'utf8'), 'preserve holding canary')
})

test('identical-byte entry, claim, and actor replacements cannot be adopted by retirement', t => {
  const replaceSame = (path: string, displaced: string) => {
    const bytes = readFileSync(path)
    renameSync(path, displaced); writeFileSync(path, bytes, { mode: 0o600 })
    return bytes
  }
  for (const target of ['entry-file', 'activity-file', 'entry-directory', 'claim', 'actor'] as const) {
    const f = fixture(t, 'stopped', true)
    rmSync(f.lease.workspace, { recursive: true })
    if (target === 'entry-file') replaceSame(join(f.entry, 'identity.json'), join(f.root, 'displaced-identity.json'))
    if (target === 'activity-file') replaceSame(join(f.entry, 'tool-1-not-started.json'), join(f.root, 'displaced-activity.json'))
    if (target === 'entry-directory') {
      const identity = readFileSync(join(f.entry, 'identity.json'))
      renameSync(f.entry, join(f.root, 'displaced-entry'))
      mkdirSync(f.entry, { mode: 0o700 }); writeFileSync(join(f.entry, 'identity.json'), identity, { mode: 0o600 })
      writeFileSync(join(f.entry, 'canary'), 'replacement entry')
    }
    if (target === 'claim') replaceSame(f.claimPath, join(f.root, 'displaced-claim.json'))
    if (target === 'actor') replaceSame(join(f.actorDirectory, 'stopped.json'), join(f.root, 'displaced-stopped.json'))
    const entryBefore = contents(f.entry), actorBefore = contents(f.actorDirectory), claimBefore = readFileSync(f.claimPath)
    assert.throws(() => retire(f), refused, target)
    assert.deepEqual(contents(f.entry), entryBefore); assert.deepEqual(contents(f.actorDirectory), actorBefore)
    assert.deepEqual(readFileSync(f.claimPath), claimBefore)
    if (target === 'entry-directory') assert.equal(readFileSync(join(f.entry, 'canary'), 'utf8'), 'replacement entry')
  }
})

test('an unexpected original entry member blocks retirement and remains intact', t => {
  const f = fixture(t, 'stopped', true)
  rmSync(f.lease.workspace, { recursive: true })
  const canary = join(f.entry, 'unowned-member')
  writeFileSync(canary, 'preserve entry member', { mode: 0o600 })
  assert.throws(() => retire(f), refused)
  assert.equal(readFileSync(canary, 'utf8'), 'preserve entry member')
  assert.equal(existsSync(join(f.entry, 'identity.json')), true)
})

test('partial entry retirement fences ordinary cancel until the same claim can retry', t => {
  const f = fixture(t, 'stopped', true)
  rmSync(f.lease.workspace, { recursive: true })
  const originalUnlink = fs.unlinkSync
  let removedActivity = false, injected = false
  try {
    fs.unlinkSync = ((path: fs.PathLike) => {
      const selected = String(path)
      if (selected.startsWith(f.entry + '/') && selected.endsWith('tool-1-not-started.json')) {
        const result = originalUnlink(path)
        removedActivity = true
        return result
      }
      if (removedActivity && selected === join(f.entry, 'identity.json') && !injected) {
        injected = true
        throw Error('Fixture interruption before the final identity retirement')
      }
      return originalUnlink(path)
    }) as typeof fs.unlinkSync
    syncBuiltinESMExports()
    assert.throws(() => retire(f), error => {
      assert.match((error as Error).message, refused)
      assert.match(String((error as Error).cause), /Fixture interruption/u)
      return true
    })
    assert.equal(removedActivity, true)
    assert.equal(existsSync(join(f.entry, 'identity.json')), true)
    assert.throws(() => f.claim.cancel(), refused, 'Cancel cannot undo a partial entry retirement')
    assert.doesNotThrow(() => retire(f), 'The same creator may retry after the injected interruption is removed')
  } finally {
    fs.unlinkSync = originalUnlink
    syncBuiltinESMExports()
  }
  assert.equal(existsSync(f.entry), false)
  assert.equal(existsSync(f.actorDirectory), false)
  assert.equal(existsSync(f.claimPath), false)
})

test('completed retirement removes only its exact metadata and repeated calls do not remove a replacement', t => {
  const f = fixture(t, 'stopped', true)
  rmSync(f.lease.workspace, { recursive: true })
  retire(f)
  assert.equal(existsSync(f.entry), false)
  assert.equal(existsSync(f.actorDirectory), false)
  assert.equal(existsSync(f.claimPath), false)

  mkdirSync(f.entry, { mode: 0o700 }); writeFileSync(join(f.entry, 'replacement-canary'), 'preserve replacement')
  assert.doesNotThrow(() => retire(f))
  assert.equal(readFileSync(join(f.entry, 'replacement-canary'), 'utf8'), 'preserve replacement')
  assert.equal(existsSync(f.actorDirectory), false)
  assert.equal(existsSync(f.claimPath), false)
})
