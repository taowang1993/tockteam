import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { createHash, randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { types } from 'node:util'
import { test } from 'node:test'
import { createSnapshotProgressParentPort } from './saved-menu-worker-progress-parent-port.mjs'
import { encodeSnapshotCheckpoint } from './saved-menu-snapshot-progress.mjs'

function actorWithInjectedPorts(ports) {
  const source = readFileSync(new URL('./saved-menu-comparison-ipc-fixture.mjs', import.meta.url), 'utf8')
  const imports = source.match(/^import [^\n]+\n/gmu)
  assert.equal(imports.length, 8)
  const base = "const base = fileURLToPath(new URL('.', import.meta.url))"
  assert.equal(source.split(base).length, 2)
  const exported = 'export async function runComparisonIpcActor('
  assert.equal(source.split(exported).length, 2)
  const body = source.replace(/^import [^\n]+\n/gmu, '')
    .replace(base, 'const base = sourceDirectory')
    .replace(exported, 'async function runComparisonIpcActor(')
  assert.equal(body.includes('import.meta'), false)
  // Run the actual helper body in the same realm, with no native spawn, filesystem,
  // or process port. Synthetic PIDs below are data and are never queried.
  const instantiate = new Function('assert', 'spawn', 'createHash', 'randomUUID', 'fs', 'join', 'types',
    'createSnapshotProgressParentPort', 'process', 'sourceDirectory', body + '\nreturn runComparisonIpcActor')
  return instantiate(assert, ports.spawn, createHash, randomUUID, ports.fs, join, types,
    createSnapshotProgressParentPort, ports.process, '/comparison-in-memory')
}

test('a remembered startup fault refuses actor release and checkpoint writes', async () => {
  const ownerSha256 = 'a'.repeat(64), root = '/comparison-in-memory/checkpoints'
  const directories = new Map(), diagnostics = [], quiescence = [], releases = [], signals = []
  const parentPid = 40000, childPid = 40001
  let writes = 0, ended = false
  const fs = {
    mkdirSync(path) { assert.equal(directories.has(path), false); directories.set(path, { dev: 1, ino: 3, uid: 501, mode: 0o40700 }) },
    rmdirSync(path) { assert.equal(directories.delete(path), true) },
    lstatSync(path) {
      const value = directories.get(path)
      if (!value) { const error = new Error('Synthetic missing directory'); error.code = 'ENOENT'; throw error }
      return { ...value, isDirectory: () => true, isSymbolicLink: () => false }
    },
    realpathSync: path => path,
    readdirSync(path) { assert.equal(directories.has(path), true); return [] },
  }
  const child = new EventEmitter()
  child.pid = childPid; child.stdout = new EventEmitter(); child.stderr = new EventEmitter()
  const close = signal => {
    if (ended) return
    ended = true
    queueMicrotask(() => { child.emit('exit', signal ? null : 0, signal); child.emit('close', signal ? null : 0, signal) })
  }
  child.kill = signal => { signals.push(signal); close(signal); return true }
  child.send = (packet, callback) => {
    if (packet.type === 'captured') {
      releases.push(packet)
      const { type, ...identity } = packet
      child.emit('message', { schemaVersion: 1, type: 'snapshot-progress-request', ...identity,
        requestSequence: 0, stage: 'before-case', metadata: { comparator: 'current-node', round: 0 } })
      callback(null)
      close(null)
    } else {
      assert.equal(packet.type, 'snapshot-progress-ack')
      callback(null)
    }
    return true
  }
  const spawn = (executable, args, options) => {
    assert.equal(executable, '/Users/taowang/projects/tockteam/.stage/node-runtime/bin/node')
    assert.equal(args[0], '/comparison-in-memory/saved-menu-comparison-ipc-child.mjs')
    assert.equal(options.shell, false); assert.equal(options.detached, false)
    const listening = { type: 'listening', phase: 'ipc-proof', childPid, parentPid, ownerSha256: args[1], channelId: args[2] }
    queueMicrotask(() => {
      child.emit('spawn')
      child.emit('message', { ...listening })
      // Both messages precede the continuation of the fulfilled readiness promise.
      child.emit('message', { ...listening })
    })
    return child
  }
  const processPort = { pid: parentPid, getuid: () => 501, env: { HOME: '/in-memory-home' } }
  const actor = actorWithInjectedPorts({ spawn, fs, process: processPort })
  const context = { root, owner: { path: root, dev: 1, ino: 2, uid: 501, mode: 0o40700 },
    requireQuiescent(check) { quiescence.push(check) } }
  const t = { diagnostic(text) { diagnostics.push(JSON.parse(text)) } }
  await assert.rejects(actor(t, context, 'saved', ownerSha256, (stage, metadata) => {
    writes++
    const content = encodeSnapshotCheckpoint({ sequence: 0, stage, ownerSha256, metadata })
    return { path: join(root, 'snapshot-progress-000.json'), sequence: 0, bytes: content.length,
      sha256: createHash('sha256').update(content).digest('hex') }
  }), error => {
    assert.equal(error.code, 'ERR_ASSERTION'); assert.equal(error.expected, undefined)
    assert.equal(error.actual.type, 'listening'); assert.equal(error.actual.phase, 'ipc-proof')
    return true
  })
  assert.equal(directories.size, 0)
  assert.equal(quiescence.length, 1); assert.equal(quiescence[0](), true)
  const cleanup = diagnostics.find(record => record.event === 'progress-ipc-actor-cleanup')
  assert.equal(cleanup.closed, true); assert.equal(cleanup.listenersRemoved, true); assert.equal(cleanup.temporaryRemoved, true)
  assert.equal(cleanup.releaseCallbackRetired, true); assert.equal(cleanup.stopCallbackRetired, true)
  assert.equal(signals.length <= 1, true); assert.equal(signals.every(signal => signal === 'SIGTERM'), true)
  assert.equal(releases.length, 0, 'A remembered actor fault must prevent the captured release')
  assert.equal(writes, 0, 'A remembered actor fault must prevent checkpoint writes')
})
