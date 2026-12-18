// Run from the source root with the verified addon and an empty, supervised scratch directory.
import { createHash, randomUUID } from 'node:crypto'
import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'
import { mkdirSync, lstatSync, readFileSync, readdirSync, renameSync, writeFileSync } from 'node:fs'
import { join, dirname, resolve } from 'node:path'
import assert from 'node:assert/strict'
import { locations } from './paths.mjs'

const [parent, binary, expectedHash] = process.argv.slice(2)
assert.equal(resolve(parent), parent)
assert.ok(lstatSync(parent).isDirectory())
assert.deepEqual(readdirSync(parent), [])
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex')
const bridge = sha256(readFileSync(binary))
assert.equal(bridge, expectedHash)
const addon = createRequire(import.meta.url)(binary)
assert.equal(addon.abiVersion, 6)
const { UserRaycastInstallCatalog } = await import(pathToFileURL(resolve('src/user-raycast-catalog.ts')))
const { captureRosterFixture } = await import(pathToFileURL(resolve('scripts/user-raycast-roster-saved-state.mjs')))
const paths = locations(parent, 'tockteam-user-raycast-roster-' + randomUUID() + '.noindex')
const levels = paths.map(p => p.split('/').length - 1), lengths = paths.map(p => Buffer.byteLength(p))
assert.deepEqual(levels, [7, 13])
assert.deepEqual(lengths, [227, 227])
const carriers = paths.map(p => dirname(dirname(p)))
let side = 0
const catalog = () => new UserRaycastInstallCatalog({root: paths[side], legacyRoot: join(dirname(paths[side]), 'legacy')})
const expected = []
async function populate(count) {
  const source = join(parent, 'source')
  mkdirSync(source, { mode: 0o700 })
  const seed = catalog()
  const icon = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+Xq9sAAAAASUVORK5CYII=', 'base64')
  writeFileSync(join(source, 'icon.png'), icon)
  const commands = Array.from({ length: 125 }, (_, index) => ({
    name: 'bench' + String(index).padStart(3, '0'), title: 'Benchmark Command ' + index, mode: index === 0 ? 'menu-bar' : 'view',
    ...(index === 0 ? { arguments: [{ name: 'query', type: 'text', required: true }] } : {}),
  }))
  for (const command of commands) writeFileSync(join(source, command.name + '.js'), 'throw Error("Fixture must never run")')
  for (let i = 0; i < count; i++) {
    const name = 'benchmark-' + String(i).padStart(3, '0'), title = 'Saved ' + name
    writeFileSync(join(source, 'package.json'), JSON.stringify({ name, title, author: 'Fixture Author', commands }))
    const candidate = await seed.prepare(source, commands[0].name)
    const { id, install } = await seed.approve(candidate.digest)
    install.enable()
    const launch = { arguments: { query: 'Synthetic query 李 ' + name } }
    install.activateMenu(commands[0].name, launch, candidate.digest)
    install.updateMenuButton(candidate.extensionId, commands[0].name, candidate.digest, launch, {
      type: 'root', props: {}, children: [{ type: 'raycast-menu-bar', props: { title, icon: 'Circle' }, children: [] }],
    })
    expected.push({ id, title, launch, digest: candidate.digest })
  }
}
mkdirSync(dirname(paths[0]), {recursive: true, mode: 0o700})
mkdirSync(dirname(carriers[1]), {recursive: true, mode: 0o700})
await populate(64)
const fixture = captureRosterFixture(dirname(paths[0]))
const records = []
function move(to) {
  if (side === to) return
  renameSync(carriers[side], carriers[to])
  side = to
}
async function sample(which, count, round, native) {
  move(which)
  const rows = expected.slice(0, count), observed = []
  let batches = 0, walks = 0
  const walk = native ? path => {
    walks++
    return addon.walkSavedMenuDirectory(path)
  } : undefined
  const finish = await catalog().prepareFinalSavedMenuSnapshots(rows.map(r => r.id), jobs => {
    assert.equal(jobs.length, 8)
    batches++
    const task = addon.startSavedMenuBatch(jobs)
    assert.equal(typeof task.ready, 'function')
    return task
  }, () => true, walk)
  assert.equal(walks, native ? 1 + 2 * count : 0)
  walks = 0
  assert.equal(batches, count / 8)
  const cpu = process.threadCpuUsage()
  const start = performance.now()
  const accepted = finish((id, snapshot) => { observed.push([id, snapshot]); return true })
  const ms = performance.now() - start
  const spent = process.threadCpuUsage(cpu)
  assert.equal(walks, native ? 1 + 4 * count : 0)
  assert.equal(accepted, true)
  assert.equal(observed.length, count)
  observed.forEach(([id, s], i) => {
    const want = rows[i]
    assert.equal(id, want.id)
    assert.ok(s?.enabled && !s.error)
    assert.equal(s.candidate.digest, want.digest)
    assert.equal(s.records.length, 1)
    const record = s.records[0]
    assert.equal(record.digest, want.digest)
    assert.equal(record.command, 'bench000')
    assert.equal(record.button.title, want.title)
    assert.equal(record.launch.arguments.query, want.launch.arguments.query)
  })
  if (round >= 0) records.push({round, native, walks, count, depth: levels[side], batches, ms, cpuMs: (spent.user + spent.system) / 1000})
}
for (const which of [0, 1]) {
  for (const native of [false, true]) await sample(which, 64, -1, native)
  assert.equal(captureRosterFixture(dirname(paths[side])).sha256, fixture.sha256)
}
for (let round = 0; round < 8; round++) {
  const order = round % 2 ? [1, 0] : [0, 1]
  const sizes = round % 2 ? [64, 32, 16, 8] : [8, 16, 32, 64]
  for (const size of sizes) for (const which of order) {
    for (const native of (round % 4 < 2 ? [false, true] : [true, false])) await sample(which, size, round, native)
  }
}
move(0)
assert.deepEqual(captureRosterFixture(dirname(paths[0])), fixture)
console.log(JSON.stringify({bridge, node: process.version, levels, lengths, inventory: fixture.sha256, totals: fixture.totals, records}))
