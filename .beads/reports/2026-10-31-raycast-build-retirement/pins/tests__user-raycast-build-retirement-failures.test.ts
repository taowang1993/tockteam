import assert from 'node:assert/strict'
import fs, { existsSync, fstatSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { syncBuiltinESMExports } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test, type TestContext } from 'node:test'
import { createUserRaycastBuildWorkspaceStore } from '../src/user-raycast-build-workspaces.ts'

const refused = /Build workspace ownership changed or is unavailable/u
const native = { unlinkSync: fs.unlinkSync, rmdirSync: fs.rmdirSync, fsyncSync: fs.fsyncSync }
function patch(changes: Partial<typeof native>, action: () => void) {
  try { Object.assign(fs, changes); syncBuiltinESMExports(); action() }
  finally { Object.assign(fs, native); syncBuiltinESMExports() }
}
function fixture(t: TestContext) {
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'tockteam-retirement-failure-')))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const registryRoot = join(root, 'registry'), temporaryRoot = join(root, 'temporary')
  mkdirSync(temporaryRoot, { mode: 0o700 })
  const options = { registryRoot, temporaryRoot, ownerPid: process.pid }
  const store = createUserRaycastBuildWorkspaceStore(options)
  const lease = store.create({ digest: 'e'.repeat(64), command: 'run', title: 'Metadata Failure Fixture' })
  const tool = lease.beginTool('build'); tool.notStarted(); lease.release()
  const claim = store.claimRecovery(store.inspectRecovery(lease.id)), actor = claim.beginActor()
  actor.spawned(23456); actor.stopped()
  // This private fixture simulates completed data removal; it never probes the recorded fake actor.
  rmSync(lease.workspace, { recursive: true })
  const entriesRoot = join(registryRoot, 'entries'), entry = join(entriesRoot, lease.id)
  const actorDirectory = join(registryRoot, `recovery-actor-${lease.id}`), claimPath = join(registryRoot, `recovery-claim-${lease.id}.json`)
  const holding = join(temporaryRoot, `tockteam-raycast-quarantine-v1-${lease.id}-${actor.id}`)
  const at = (fd: number, path: string) => { const opened = fstatSync(fd, { bigint: true }), selected = lstatSync(path, { bigint: true }); return opened.dev === selected.dev && opened.ino === selected.ino }
  return { root, options, store, lease, claim, entry, entriesRoot, actorDirectory, claimPath, holding, registryRoot, at }
}
const contents = (path: string) => readdirSync(path).sort().map(name => [name, readFileSync(join(path, name))])
function complete(f: ReturnType<typeof fixture>) {
  assert.equal(existsSync(f.entry), false); assert.equal(existsSync(f.actorDirectory), false); assert.equal(existsSync(f.claimPath), false)
  assert.equal(existsSync(join(f.registryRoot, `recovery-lock-${f.lease.id}`)), false)
}

test('a failed entry sync after successful unlink resumes from the retained remaining set', t => {
  const f = fixture(t)
  let unlinked: string | undefined, injected = false
  patch({
    unlinkSync: path => { native.unlinkSync(path); if (!unlinked && String(path).startsWith(f.entry + '/')) unlinked = String(path) },
    fsyncSync: fd => {
      if (unlinked && !injected && f.at(fd, f.entry)) { injected = true; throw Error('Fixture entry sync failed after unlink') }
      native.fsyncSync(fd)
    },
  }, () => { assert.throws(() => f.claim.retireRemoved(), refused); assert.equal(injected, true) })
  assert.equal(existsSync(unlinked!), false); assert.equal(existsSync(join(f.entry, 'identity.json')), true)
  assert.throws(() => f.claim.cancel(), refused)
  assert.equal(existsSync(f.claimPath), true); assert.equal(readdirSync(f.actorDirectory).length, 3)
  f.claim.retireRemoved(); complete(f)
})

function failEntriesSync(f: ReturnType<typeof fixture>) {
  let removed = false, injected = false
  patch({
    rmdirSync: (...args) => { native.rmdirSync(...args); if (String(args[0]) === f.entry) removed = true },
    fsyncSync: fd => {
      if (removed && !injected && f.at(fd, f.entriesRoot)) { injected = true; throw Error('Fixture entries-parent sync failed') }
      native.fsyncSync(fd)
    },
  }, () => { assert.throws(() => f.claim.retireRemoved(), refused); assert.equal(removed, true); assert.equal(injected, true) })
  assert.equal(existsSync(f.entry), false); assert.equal(existsSync(f.claimPath), true)
}

test('successful entry rmdir is retained before its failed parent sync and can retry without a new entry', t => {
  const f = fixture(t); failEntriesSync(f)
  assert.throws(() => f.claim.cancel(), refused)
  f.claim.retireRemoved(); complete(f)
})

test('a recreated entry after failed parent sync is preserved and keeps the original claim fence', t => {
  const f = fixture(t); failEntriesSync(f)
  mkdirSync(f.entry, { mode: 0o700 }); writeFileSync(join(f.entry, 'canary'), 'preserve recreated entry')
  const actors = contents(f.actorDirectory), claim = readFileSync(f.claimPath)
  assert.throws(() => f.claim.retireRemoved(), refused); assert.throws(() => f.claim.cancel(), refused)
  assert.equal(readFileSync(join(f.entry, 'canary'), 'utf8'), 'preserve recreated entry')
  assert.deepEqual(contents(f.actorDirectory), actors); assert.deepEqual(readFileSync(f.claimPath), claim)
})

test('an unlink that succeeds and then throws remains ambiguous and cannot adopt missing metadata', t => {
  const f = fixture(t)
  let injected = false
  patch({ unlinkSync: path => {
    native.unlinkSync(path)
    if (!injected && String(path).startsWith(f.entry + '/')) { injected = true; throw Error('Fixture unlink threw after success') }
  } }, () => { assert.throws(() => f.claim.retireRemoved(), refused); assert.equal(injected, true) })
  const remaining = contents(f.entry), actors = contents(f.actorDirectory), claim = readFileSync(f.claimPath)
  assert.throws(() => f.claim.retireRemoved(), refused); assert.throws(() => f.claim.cancel(), refused)
  assert.deepEqual(contents(f.entry), remaining); assert.deepEqual(contents(f.actorDirectory), actors); assert.deepEqual(readFileSync(f.claimPath), claim)
  const fresh = createUserRaycastBuildWorkspaceStore(f.options)
  assert.throws(() => fresh.inspectRecovery(f.lease.id), refused, 'A new reader cannot reconstruct the lost creator progress')
})

test('an entry rmdir that succeeds then throws never grants actor or claim retirement on retry', t => {
  const f = fixture(t)
  let injected = false
  patch({ rmdirSync: (...args) => {
    native.rmdirSync(...args)
    if (String(args[0]) === f.entry) { injected = true; throw Error('Fixture rmdir threw after success') }
  } }, () => { assert.throws(() => f.claim.retireRemoved(), refused); assert.equal(injected, true) })
  const actors = contents(f.actorDirectory), claim = readFileSync(f.claimPath)
  assert.equal(existsSync(f.entry), false); assert.throws(() => f.claim.retireRemoved(), refused)
  assert.deepEqual(contents(f.actorDirectory), actors); assert.deepEqual(readFileSync(f.claimPath), claim)
})

test('a holding folder reappearing during entry retirement stops subsequent metadata deletion', t => {
  const f = fixture(t)
  let injected = false
  patch({ unlinkSync: path => {
    native.unlinkSync(path)
    if (!injected && String(path).startsWith(f.entry + '/')) {
      injected = true; mkdirSync(f.holding, { mode: 0o700 }); writeFileSync(join(f.holding, 'canary'), 'preserve new holding')
    }
  } }, () => { assert.throws(() => f.claim.retireRemoved(), refused); assert.equal(injected, true) })
  assert.equal(existsSync(join(f.entry, 'identity.json')), true); assert.equal(readdirSync(f.actorDirectory).length, 3)
  assert.equal(existsSync(f.claimPath), true); assert.equal(readFileSync(join(f.holding, 'canary'), 'utf8'), 'preserve new holding')
})

test('a holding folder reappearing during actor retirement keeps the remaining actor files and claim', t => {
  const f = fixture(t)
  let injected = false
  patch({ unlinkSync: path => {
    native.unlinkSync(path)
    if (!injected && String(path).startsWith(f.actorDirectory + '/')) {
      injected = true; mkdirSync(f.holding, { mode: 0o700 }); writeFileSync(join(f.holding, 'canary'), 'preserve actor-stage holding')
    }
  } }, () => { assert.throws(() => f.claim.retireRemoved(), refused); assert.equal(injected, true) })
  const actors = contents(f.actorDirectory), claim = readFileSync(f.claimPath)
  assert.equal(existsSync(f.entry), false); assert.equal(actors.length, 2)
  assert.throws(() => f.claim.retireRemoved(), refused)
  assert.deepEqual(contents(f.actorDirectory), actors); assert.deepEqual(readFileSync(f.claimPath), claim)
  assert.equal(readFileSync(join(f.holding, 'canary'), 'utf8'), 'preserve actor-stage holding')
})

test('a terminal claim-unlink sync retry never removes a newer claim at the same path', t => {
  const f = fixture(t)
  let unlinked = false, injected = false
  patch({
    unlinkSync: path => { native.unlinkSync(path); if (String(path) === f.claimPath) unlinked = true },
    fsyncSync: fd => {
      if (unlinked && !injected && f.at(fd, f.registryRoot)) { injected = true; throw Error('Fixture final registry sync failed') }
      native.fsyncSync(fd)
    },
  }, () => { assert.throws(() => f.claim.retireRemoved(), refused); assert.equal(unlinked, true); assert.equal(injected, true) })
  complete(f)
  writeFileSync(f.claimPath, 'preserve newer claim', { mode: 0o600, flag: 'wx' })
  f.claim.retireRemoved(); f.claim.retireRemoved()
  assert.equal(readFileSync(f.claimPath, 'utf8'), 'preserve newer claim')
  assert.equal(existsSync(f.entry), false); assert.equal(existsSync(f.actorDirectory), false)
})
