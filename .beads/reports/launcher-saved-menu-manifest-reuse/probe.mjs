import assert from 'node:assert/strict'
import fs, { lstatSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs'
import { createHash, randomUUID } from 'node:crypto'
import { syncBuiltinESMExports } from 'node:module'
import { tmpdir } from 'node:os'
import { basename, dirname, join } from 'node:path'
import { performance } from 'node:perf_hooks'
import { UserRaycastInstallCatalog } from './src/user-raycast-catalog.ts'
import { UserRaycastInstall } from './src/user-raycast-install.ts'
import { createUserRaycastDesktopMenus } from './src/user-raycast-desktop-menus.ts'
import { captureRosterFixture, removeRosterFixture } from './scripts/user-raycast-roster-saved-state.mjs'

const count = 64
const root = join(realpathSync(tmpdir()), 'tockteam-user-raycast-roster-' + randomUUID() + '.noindex')
assert.ok(fs.statfsSync(dirname(root)).bavail * fs.statfsSync(dirname(root)).bsize >= 12 * 1024 ** 3)
assert.equal(process.version, 'v24.20.0')
mkdirSync(root, { mode: 0o700 })
const owner = lstatSync(root, { bigint: true })
const source = join(root, 'source-000')
const catalogRoot = join(root, 'catalog')
const catalog = new UserRaycastInstallCatalog({ root: catalogRoot, legacyRoot: join(root, 'legacy') })
const hash = bytes => createHash('sha256').update(bytes).digest('hex')
const originalOpen = fs.openSync
const originalParse = JSON.parse
const originalSnapshots = UserRaycastInstall.savedMenuSnapshots
const originalInspect = UserRaycastInstall.prototype.inspectSavedMenuSnapshot
let fixture, active
const measurements = []
try {
  mkdirSync(source, { mode: 0o700 })
  const icon = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+Xq9sAAAAASUVORK5CYII=', 'base64')
  writeFileSync(join(source, 'icon.png'), icon)
  const commands = Array.from({ length: 125 }, (_, index) => ({
    name: 'bench' + String(index).padStart(3, '0'), title: 'Benchmark Command ' + index, mode: index === 0 ? 'menu-bar' : 'view',
    ...(index === 0 ? { arguments: [{ name: 'query', type: 'text', required: true }] } : {}),
  }))
  for (const command of commands) writeFileSync(join(source, command.name + '.js'), 'throw Error("Fixture must never run")')
  const byManifest = new Map()
  const expectedTitles = []
  for (let i = 0; i < count; i++) {
    const name = 'benchmark-' + String(i).padStart(3, '0')
    const title = 'Saved ' + name
    const manifest = Buffer.from(JSON.stringify({ name, title, author: 'Fixture Author', commands }))
    writeFileSync(join(source, 'package.json'), manifest)
    const candidate = await catalog.prepare(source, commands[0].name)
    const { id, install } = await catalog.approve(candidate.digest)
    install.enable()
    const launch = { arguments: { query: 'Synthetic query 李 ' + name } }
    install.activateMenu(commands[0].name, launch, candidate.digest)
    install.updateMenuButton(candidate.extensionId, commands[0].name, candidate.digest, launch, {
      type: 'root', props: {}, children: [{ type: 'raycast-menu-bar', props: { title, icon: 'Circle' }, children: [] }],
    })
    byManifest.set(join(catalogRoot, id, 'current', 'package.json'), [candidate.digest, manifest, icon])
    expectedTitles.push(title)
  }
  fixture = captureRosterFixture(root)
  assert.ok(fixture.totals.files < 9000 && fixture.totals.bytes < 2 * 1024 ** 2)
  const originalFinal = catalog.finalSavedMenuSnapshots.bind(catalog)
  let sample
  catalog.finalSavedMenuSnapshots = function* (...args) {
    active = sample
    sample.start = performance.now()
    try { yield* originalFinal(...args) }
    finally { sample.catalogEnd = performance.now(); active = undefined }
  }
  UserRaycastInstall.savedMenuSnapshots = function (...args) {
    active.installStart = performance.now()
    try { return originalSnapshots.apply(this, args) }
    finally { active.installEnd = performance.now() }
  }
  UserRaycastInstall.prototype.inspectSavedMenuSnapshot = function (...args) {
    if (active && active.firstInspect === undefined) active.firstInspect = performance.now()
    return originalInspect.apply(this, args)
  }
  fs.openSync = function (path, ...args) {
    if (active && typeof path === 'string') {
      const leaf = basename(path)
      const receipt = leaf.endsWith('.menu-commands.v1.json') ? 'menu-commands.v1.json' : leaf
      if (['catalog.v1.json', 'member.v1.json', 'trust.json', 'selection.json', 'menu-commands.v1.json'].includes(receipt))
        active.receiptOpens[receipt] = (active.receiptOpens[receipt] ?? 0) + 1
    }
    return originalOpen(path, ...args)
  }
  JSON.parse = function (input, ...args) {
    if (active && typeof input === 'string' && input.startsWith('{"name":"benchmark-') && input.includes('"author":"Fixture Author","commands":[')) active.manifestParses++
    return originalParse(input, ...args)
  }
  syncBuiltinESMExports()
  for (let repetition = 0; repetition < 8; repetition++) {
    sample = { receiptOpens: {}, batches: [], manifestParses: 0 }
    const handles = []
    const menus = createUserRaycastDesktopMenus({
      catalog,
      icon: bytes => bytes,
      readSavedMenuBatch(jobs) {
        const start = performance.now()
        assert.equal(jobs.length, 8)
        const results = jobs.map(([, files]) => {
          assert.equal(files.length, 127)
          const key = files.find(file => file.at(-1) === 1)[0]
          const row = byManifest.get(key)
          assert.ok(row)
          return row
        })
        sample.batches.push([start, performance.now()])
        return results
      },
      createNative() {
        const handle = { closes: 0 }
        handles.push(handle)
        return { update(wire) { assert.equal(handle.wire, undefined); handle.wire = JSON.parse(wire) }, close() { handle.closes++ } }
      },
      open() { throw Error('Opening is out of scope') },
      send() { throw Error('Sending is out of scope') },
      onTracking() { throw Error('Tracking is out of scope') },
      onError(error) { throw error },
    })
    const wallStart = performance.now()
    try { assert.equal(await menus.restore(), true) }
    finally { menus.close() }
    assert.equal(sample.batches.length, 8)
    assert.deepEqual(handles.map(handle => handle.wire.title).sort(), expectedTitles)
    assert.ok(handles.every(handle => handle.closes === 1 && handle.wire.placeholder && handle.wire.rows.length === 1 && handle.wire.rows[0].title === 'Loading…'))
    const wires = handles.map(({ wire: { generation, ...wire } }) => wire)
    const batchTime = sample.batches.reduce((sum, [start, end]) => sum + end - start, 0)
    const lastBatch = sample.batches.at(-1)[1]
    const measures = {
      catalogBefore: sample.installStart - sample.start,
      planning: lastBatch - sample.installStart - batchTime,
      revisionAndSelection: sample.firstInspect - lastBatch,
      savedStateAndIdentity: sample.installEnd - sample.firstInspect,
      catalogAfterAndController: sample.catalogEnd - sample.installEnd,
      simulatedPort: batchTime,
      finalBeforePublication: sample.catalogEnd - sample.start,
      restoreAndCloseWall: performance.now() - wallStart,
    }
    measurements.push({ measures, receiptOpens: sample.receiptOpens, manifestParses: sample.manifestParses, wireSha256: hash(JSON.stringify(wires)) })
  }
} finally {
  UserRaycastInstall.savedMenuSnapshots = originalSnapshots
  UserRaycastInstall.prototype.inspectSavedMenuSnapshot = originalInspect
  fs.openSync = originalOpen
  JSON.parse = originalParse
  syncBuiltinESMExports()
  const current = lstatSync(root, { bigint: true })
  assert.equal(current.dev, owner.dev)
  assert.equal(current.ino, owner.ino)
  fixture ??= captureRosterFixture(root)
  const cleanup = removeRosterFixture(root, fixture)
  console.log(JSON.stringify({ version: process.version, cleanup, measurements }))
}
