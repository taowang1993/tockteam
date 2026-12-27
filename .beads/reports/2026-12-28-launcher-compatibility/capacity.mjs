// Offline acceptance fixture. The generated commands are data and must never execute.
import assert from 'node:assert/strict'
import {
  appendFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  truncateSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { readUserRaycastBuildOutput } from '../../../src/user-raycast-build-output.ts'
import { digestFiles, readFiles, UserRaycastInstall } from '../../../src/user-raycast-install.ts'
import { writeUserRaycastFiles } from '../../../src/user-raycast-file-modes.ts'

const commands = [
  { name: 'view', mode: 'view' },
  { name: 'silent', mode: 'no-view' },
  { name: 'menu', mode: 'menu-bar' },
]
const metadata = { name: 'capacity-test', title: 'Capacity Test', commands }
const manifest = Buffer.from(JSON.stringify({ ...metadata, icon: 'icon.png' }))
const icon = readFileSync(new URL('../../../assets/icon.png', import.meta.url))
const body = Buffer.from('throw new Error("Review must not run a command")\n')
const maxBytes = 16 * 1024 * 1024 - 4096
const extraFiles = 127 - commands.length - 3 // Approved manifest, asset and menu icon
const bodyBytes = maxBytes - manifest.length - 2 * icon.length - extraFiles - 2 * body.length

function setup(t) {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-capacity-'))
  t.after(() => {
    rmSync(root, { recursive: true, force: true })
    assert.equal(existsSync(root), false)
  })
  const dir = join(root, 'sdk')
  const assets = join(dir, 'assets')
  mkdirSync(assets, { recursive: true })
  writeFileSync(join(dir, 'package.json'), manifest)
  writeFileSync(join(assets, 'icon.png'), icon)
  for (let i = 0; i < extraFiles; i++) writeFileSync(join(assets, i + '.bin'), Buffer.from([i]))
  for (const command of commands) writeFileSync(join(dir, command.name + '.js'), body)
  const large = join(dir, 'view.js')
  appendFileSync(large, Buffer.alloc(bodyBytes - body.length, 32))
  const read = () =>
    readUserRaycastBuildOutput(
      dir,
      commands.map((c) => c.name),
      manifest,
    )
  const bundle = read()
  assert.equal(bundle.size, 127)
  assert.equal(
    [...bundle.values()].reduce((n, b) => n + b.length, 0),
    maxBytes,
  )
  assert.deepEqual(bundle.get('icon.png'), icon)
  const folder = join(root, 'built')
  writeUserRaycastFiles(folder, bundle)
  return { root, large, assets, read, bundle, folder }
}

test('all three modes survive an exact-limit install, cold read and snapshot', (t) => {
  const { root, bundle, folder } = setup(t)
  const where = join(root, 'install')
  const install = new UserRaycastInstall(where)
  const reviewed = install.prepare(folder, 'menu')
  assert.equal(reviewed.digest, digestFiles(bundle))
  install.approve(reviewed.digest)
  assert.equal(install.status().enabled, false)
  install.enable()
  const cold = new UserRaycastInstall(where)
  const saved = readFiles(join(where, 'current'))
  assert.equal(saved.size, 128)
  assert.deepEqual(JSON.parse(saved.get('selection.json')), reviewed)
  for (const { name, mode } of commands) {
    const dir = join(root, 'snapshot-' + name)
    const command = cold.snapshotTo(dir, name)
    assert.equal(command.command, name)
    assert.equal(command.mode ?? 'view', mode)
    assert.equal(command.digest, reviewed.digest)
    assert.equal(digestFiles(readFiles(dir)), reviewed.digest)
  }
  assert.equal(cold.status().enabled, true)
  assert.equal(cold.menuRecords().length, 0)
  assert.equal(cold.noViewRefreshRecords().length, 0)
})

test('one more byte or file preserves the staged review, current approval, private data and recovery', (t) => {
  const { root, large, assets, read, bundle, folder } = setup(t)
  const where = join(root, 'install')
  const install = new UserRaycastInstall(where)
  const old = join(root, 'old')
  mkdirSync(old)
  writeFileSync(join(old, 'package.json'), JSON.stringify(metadata))
  const approvals = []
  for (const version of [1, 2]) {
    writeFileSync(join(old, 'view.js'), '// local version ' + version)
    const { digest } = install.prepare(old, 'view')
    approvals.push(digest)
    install.approve(digest)
  }
  install.enable()
  const privateData = join(where, 'private-fixture.json')
  const original = JSON.stringify({ favorite: '京都' })
  writeFileSync(privateData, original)
  const review = install.prepare(folder, 'silent')
  const snapshot = install.status()
  assert.equal(snapshot.candidate.digest, review.digest)
  assert.equal(snapshot.digest, approvals[1])
  assert.equal(snapshot.hasPrevious, true)
  assert.equal(snapshot.enabled, true)
  const check = () => {
    assert.deepEqual(new UserRaycastInstall(where).status(), snapshot)
    assert.equal(readFileSync(privateData, 'utf8'), original)
  }

  appendFileSync(large, ' ')
  assert.throws(read, /installable file or byte bound/)
  truncateSync(large, bodyBytes)
  check()
  // Empty data isolates the count ceiling from the byte ceiling.
  const extra = join(assets, 'extra.bin')
  writeFileSync(extra, '')
  assert.throws(read, /installable file or byte bound/)
  rmSync(extra)
  assert.equal(digestFiles(read()), digestFiles(bundle))
  check()
  const builtCommand = join(folder, 'view.js')
  appendFileSync(builtCommand, ' ')
  assert.throws(() => install.prepare(folder, 'silent'), /room for selection metadata/)
  truncateSync(builtCommand, bodyBytes)
  check()
  writeFileSync(join(folder, 'assets', 'extra.bin'), '')
  assert.throws(() => install.prepare(folder, 'silent'), /room for selection metadata/)
  check()
  install.recoverPrevious()
  assert.equal(install.status().digest, approvals[0])
  assert.equal(install.status().enabled, false)
  assert.equal(readFileSync(privateData, 'utf8'), original)
})
