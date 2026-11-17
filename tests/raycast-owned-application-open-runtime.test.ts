import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import fs, { appendFileSync, lstatSync, mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { syncBuiltinESMExports } from 'node:module'
import { join } from 'node:path'
import { EventEmitter } from 'node:events'
import { test } from 'node:test'
import { runInNewContext } from 'node:vm'
// @ts-expect-error First-party JavaScript runtime helper is intentionally absent for RED.
import * as runtime from '../scripts/raycast-owned-application-open-runtime.mjs'
// @ts-expect-error First-party bundle sealing helper.
import { fingerprintMacBundle } from '../scripts/raycast-private-bundle.mjs'

const hash = (bytes: Buffer | string) => createHash('sha256').update(bytes).digest('hex')
const directoryIdentity = (path: string) => { const s = lstatSync(path); return { path, dev: s.dev, ino: s.ino, uid: s.uid, mode: s.mode & 0o777 } }

test('a prepared native viewer is admitted only with its original private root, sealed bundle and pinned receipt', t => {
  const root = realpathSync(mkdtempSync('/tmp/raycast-packaged-desktop.noindex-'))
  const evidence = realpathSync(mkdtempSync('/tmp/owned-application-open-receipts-'))
  t.after(() => { rmSync(root, { recursive: true, force: true }); rmSync(evidence, { recursive: true, force: true }) })
  const app = join(root, 'owned-viewer', 'TockLauncher File Check.app'), executable = join(app, 'Contents', 'MacOS', 'Electron')
  mkdirSync(join(app, 'Contents', 'MacOS'), { recursive: true, mode: 0o700 })
  writeFileSync(executable, 'Unit fixture, never executable as an application.\n', { mode: 0o700 })
  const proof = { schema: 'owned-application-open-preparation/v1', home: process.env.HOME, appLaunched: false,
    nativeAcceptance: false, root: directoryIdentity(root),
    viewer: { app, executable, identity: directoryIdentity(app), bundle: fingerprintMacBundle(app), signatureVerified: true } }
  let sequence = 0
  const receipt = (value: unknown) => {
    const path = join(evidence, 'prepared-' + ++sequence + '.json'), bytes = JSON.stringify(value) + '\n'
    writeFileSync(path, bytes, { mode: 0o600, flag: 'wx' }); return { path, sha256: hash(bytes) }
  }
  const pinned = receipt(proof)
  const admitted = runtime.readOwnedApplicationOpenPreparation(pinned.path, pinned.sha256)
  assert.equal(admitted.root.path, root); assert.equal(admitted.viewer.executable, executable)
  const originalBytes = fs.readFileSync(pinned.path), receiptInode = String(lstatSync(pinned.path).ino)
  const originalStat = fs.fstatSync, originalRead = fs.readSync, originalReadAll = fs.readFileSync
  const descriptors = new Set<number>(); let grew = false, readBytes = 0
  t.mock.method(fs, 'fstatSync', (...args: Parameters<typeof fs.fstatSync>) => {
    const stat = Reflect.apply(originalStat, fs, args) as ReturnType<typeof fs.fstatSync>
    if (String(stat.ino) === receiptInode) {
      descriptors.add(args[0])
      if (!grew) { grew = true; appendFileSync(pinned.path, Buffer.alloc(256 * 1024)) }
    }
    return stat
  })
  t.mock.method(fs, 'readSync', (...args: Parameters<typeof fs.readSync>) => {
    const count = Reflect.apply(originalRead, fs, args) as number
    if (descriptors.has(args[0])) readBytes += count
    return count
  })
  t.mock.method(fs, 'readFileSync', (...args: Parameters<typeof fs.readFileSync>) => {
    const bytes = Reflect.apply(originalReadAll, fs, args) as Buffer | string
    if (typeof args[0] === 'number' && descriptors.has(args[0])) readBytes += Buffer.byteLength(bytes)
    return bytes
  })
  syncBuiltinESMExports()
  try {
    assert.throws(() => runtime.readOwnedApplicationOpenPreparation(pinned.path, pinned.sha256))
    assert.equal(grew, true)
    assert.ok(readBytes <= 128 * 1024 + 1, `A growing receipt exceeded its read cap: ${readBytes}`)
  } finally {
    t.mock.restoreAll(); syncBuiltinESMExports(); writeFileSync(pinned.path, originalBytes)
  }
  assert.throws(() => runtime.readOwnedApplicationOpenPreparation(pinned.path, 'f'.repeat(64)), /changed|digest/u)
  for (const patch of [{ appLaunched: true }, { nativeAcceptance: true }, { root: { ...proof.root, ino: proof.root.ino + 1 } },
    { viewer: { ...proof.viewer, app: app + '-foreign.app' } }, { viewer: { ...proof.viewer, signatureVerified: false } }]) {
    const other = receipt({ ...proof, ...patch })
    assert.throws(() => runtime.readOwnedApplicationOpenPreparation(other.path, other.sha256))
  }
  const linked = join(evidence, 'linked.json'); symlinkSync(pinned.path, linked)
  assert.throws(() => runtime.readOwnedApplicationOpenPreparation(linked, pinned.sha256))
  writeFileSync(join(root, 'unexpected.txt'), 'Owned test intrusion')
  assert.throws(() => runtime.readOwnedApplicationOpenPreparation(pinned.path, pinned.sha256), /root|contents|prepared/u)
  rmSync(join(root, 'unexpected.txt'))
  writeFileSync(executable, 'Changed unit fixture')
  assert.throws(() => runtime.readOwnedApplicationOpenPreparation(pinned.path, pinned.sha256), /bundle|changed/u)
})

test('the passive native observer preserves the original pipe return, arguments and bounded frame order', () => {
  const writes: unknown[][] = [], receivers: unknown[] = []
  class OriginalChild {
    pid = 471
    spawnargs = ['/owned/tockteam-user-raycast-Unit1/child.mjs']
    stdout = new EventEmitter()
    stdin = { writable: true, write: function (this: unknown, ...args: unknown[]) { receivers.push(this); writes.push(args); return false } }
  }
  const child = new OriginalChild()
  const owner = { pid: 900, execPath: '/owned/TockTeam Desktop', argv: ['electron', '--tockteam-launcher-owned-application-open-proof'],
    getBuiltinModule: () => ({ ChildProcess: OriginalChild }), _getActiveHandles: () => [child] }
  const observe = (pid?: number) => runInNewContext('(' + runtime.observeOwnedApplicationOpen.toString() + ')(' + (pid ?? '') + ')', { process: owner }) as
    { requests: Array<{ requestId: string }>; replies: Array<{ succeeded: boolean }>; outcomes: Array<{ succeeded: boolean }> }
  observe(child.pid)
  const frame = { type: 'native', extensionId: 'owned-application-open-proof', sessionId: 'session-a', revision: 0, eventId: 'action-0', requestId: 'native-1',
    kind: 'openApplication', target: '/owned/document.txt', application: { kind: 'path', value: '/owned/Viewer.app' } }
  const request = JSON.stringify(frame) + '\n'
  child.stdout.emit('data', request.slice(0, 17)); child.stdout.emit('data', request.slice(17))
  const reply = JSON.stringify({ type: 'native-result', revision: 0, eventId: 'action-0', requestId: 'native-1', succeeded: true }) + '\n'
  const callback = () => {}
  assert.equal(child.stdin.write(reply, callback), false)
  assert.deepEqual(writes, [[reply, callback]]); assert.equal(receivers[0], child.stdin)
  child.stdout.emit('data', JSON.stringify({ type: 'outcome', extensionId: frame.extensionId, sessionId: 'session-a', revision: 0, eventId: 'action-0', succeeded: true, message: '' }) + '\n')
  let state = observe()
  assert.equal(state.requests[0]!.requestId, 'native-1'); assert.equal(state.replies[0]!.succeeded, true); assert.equal(state.outcomes[0]!.succeeded, true)
  for (let index = 0; index < 20; index++) child.stdout.emit('data', request)
  state = observe(); assert.equal(state.requests.length, 6)
  assert.throws(() => observe(child.pid), /Invalid application-open observer owner/u)
})

test('the native observer refuses an absent original child, a non-proof process and an unapproved viewer start', async () => {
  const owner = { pid: 900, execPath: '/owned/TockTeam Desktop', argv: ['electron'], getBuiltinModule: () => ({ ChildProcess: class {} }), _getActiveHandles: () => [] }
  const arm = () => runInNewContext('(' + runtime.observeOwnedApplicationOpen.toString() + ')(471)', { process: owner })
  assert.throws(arm, /Invalid application-open observer owner/u)
  owner.argv.push('--tockteam-launcher-owned-application-open-proof')
  assert.throws(arm, /Original application-open child is unavailable/u)
  await assert.rejects(runtime.startOwnedApplicationViewer({ approved: false }), /explicit effect approval/u)
})
