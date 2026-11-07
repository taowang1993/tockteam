import assert from 'node:assert/strict'
import { constants, closeSync, fsyncSync, fstatSync, lstatSync, mkdirSync, openSync, readFileSync, writeFileSync, writeSync } from 'node:fs'
import { createHash, randomUUID } from 'node:crypto'
import { dirname, join, relative, resolve, sep } from 'node:path'
import { pathToFileURL } from 'node:url'
import test from 'node:test'
import { captureRosterFixture, removeRosterFixture } from '/Users/taowang/projects/tockteam/scripts/user-raycast-roster-saved-state.mjs'
import { emitRestoreTimingProbe } from './saved-menu-restore-probe-copy.mjs'

const repo = '/Users/taowang/projects/tockteam'
const work = '/Users/taowang/Documents/Codex/2026-10-31/read/work'
assert.equal(process.execPath, join(repo, '.stage/node-runtime/bin/node'))
assert.equal(process.version, 'v24.20.0')
assert.equal(process.versions.modules, '137')
assert.equal(process.env.NODE_OPTIONS, undefined)

const commandBytes = "throw new Error('Restore probe command must remain inert')\n"
const iconPath = join(repo, 'assets/icon.png')
const iconBytes = readFileSync(iconPath)
assert.equal(iconBytes.length, 23740)
assert.equal(createHash('sha256').update(iconBytes).digest('hex'), '6d71ab68d14fa45a73cf454bb23fc42dd7779101a56edf9ce7e18d7b44d0bd69')

const button = title => ({ type: 'root', props: {}, children: [{
  type: 'raycast-menu-bar', props: { title, tooltip: 'Restore Probe', icon: 'Circle' }, children: [],
}] })

const sha256 = bytes => createHash('sha256').update(bytes).digest('hex')
const bundleFiles = ['icon.png', 'package.json', 'run.js']
const probeFiles = ['restore-timing-instance.mjs', 'user-raycast-catalog.ts', 'user-raycast-desktop-menus.ts', 'user-raycast-install.ts']
const fixtureNames = [['menu-alpha', 'Alpha Button'], ['menu-zeta', 'Zeta Button']]
const manifest = name => JSON.stringify({ name, title: `Restore Probe ${name}`,
  author: 'Fixture Author', commands: [{ name: 'run', mode: 'menu-bar' }] })

function sealReceipt(state, emitted) {
  const receipt = captureRosterFixture(state.root)
  assert.deepEqual(receipt.owner, state.receipt.owner)
  const files = receipt.entries.filter(row => row.kind === 'file')
  const expected = [
    ...probeFiles.map(name => join('probe', name)),
    ...fixtureNames.flatMap(([name]) => bundleFiles.map(file => join(`source-${name}`, file))),
    ...['catalog.v1.json', 'pending.v1.json', 'selected.v1.json'].map(name => join('catalog', name)),
    'catalog/review/member.v1.json',
    ...[...bundleFiles, 'selection.json'].map(name => join('catalog/review/stage', name)),
  ]
  for (const { id, candidate } of state.view.installs) {
    assert.match(id, /^[a-f0-9]{64}$/u)
    const directory = join('catalog', id)
    expected.push(join(directory, 'member.v1.json'), join(directory, 'trust.json'),
      join(directory, 'state', `${candidate.extensionId}.json.menu-commands.v1.json`),
      ...[...bundleFiles, 'selection.json'].map(name => join(directory, 'current', name)))
  }
  assert.deepEqual(files.map(row => row.path).sort(), expected.sort(), 'Setup created exactly the admitted leaves')
  const directories = new Set([''])
  for (const name of expected) {
    for (let parent = dirname(name); parent !== '.'; parent = dirname(parent)) directories.add(parent)
  }
  assert.deepEqual(receipt.entries.filter(row => row.kind === 'directory').map(row => row.path).sort(), [...directories].sort())
  assert.deepEqual(receipt.entries.filter(row => row.path === 'probe' || row.path.startsWith('probe/')), emitted)
  for (const [name] of fixtureNames) {
    for (const [file, bytes] of [['icon.png', iconBytes], ['package.json', manifest(name)], ['run.js', commandBytes]]) {
      assert.equal(files.find(row => row.path === join(`source-${name}`, file)).sha256, sha256(bytes))
    }
  }
  state.receipt = receipt
}

async function fixture(t, { maxSpans = 2048, onUpdate } = {}) {
  const root = join(work, `tockteam-user-raycast-roster-${randomUUID()}.noindex`)
  mkdirSync(root, { mode: 0o700 })
  const rootStat = lstatSync(root, { bigint: true })
  assert.ok(rootStat.isDirectory() && !rootStat.isSymbolicLink())
  assert.equal(String(rootStat.uid), String(process.getuid()))
  assert.equal(Number(rootStat.mode) & 0o7777, 0o700)

  const state = { root, receipt: captureRosterFixture(root), view: undefined, catalog: undefined, ids: [] }
  t.after(() => {
    if (state.view) state.view.menus.close()
    const actual = captureRosterFixture(root)
    assert.deepEqual(actual, state.receipt, 'Unexpected fixture changes are preserved')
    const removed = removeRosterFixture(root, state.receipt)
    assert.equal(removed.removed, true)
    assert.equal(removed.verifiedIdentity, true)
    t.diagnostic(JSON.stringify({ fixtureRoot: root, fixtureRemoved: true, entries: state.receipt.entries.length, bytes: state.receipt.totals.bytes }))
  })

  const emitted = emitRestoreTimingProbe(root, state.receipt.owner, maxSpans)
  for (const key of ['catalogPath', 'menusPath', 'timingPath', 'installPath']) {
    assert.equal(typeof emitted[key], 'string')
    assert.ok(resolve(emitted[key]) === emitted[key] && emitted[key].startsWith(root + sep), `${key} must remain inside the owned fixture`)
  }
  const copiedReceipt = captureRosterFixture(root)
  assert.deepEqual(copiedReceipt.owner, state.receipt.owner)
  const copied = copiedReceipt.entries.filter(row => row.path !== '')
  assert.deepEqual(copied.map(row => row.path).sort(), ['probe', ...probeFiles.map(name => join('probe', name))].sort())

  const [catalogModule, menusModule, installModule, timingModule] = await Promise.all([
    import(pathToFileURL(emitted.catalogPath).href),
    import(pathToFileURL(emitted.menusPath).href),
    import(pathToFileURL(emitted.installPath).href),
    import(pathToFileURL(emitted.timingPath).href),
  ])
  assert.equal(typeof catalogModule.UserRaycastInstallCatalog, 'function')
  assert.equal(typeof menusModule.createUserRaycastDesktopMenus, 'function')
  assert.equal(typeof installModule.UserRaycastInstall, 'function')
  assert.equal(typeof timingModule.probe?.report, 'function')
  const catalog = new catalogModule.UserRaycastInstallCatalog({ root: join(root, 'catalog'), legacyRoot: join(root, 'legacy') })
  state.catalog = catalog

  const installs = []
  for (const [name, title] of fixtureNames) {
    const source = join(root, `source-${name}`)
    mkdirSync(source, { mode: 0o700 })
    const options = { flag: 'wx', mode: 0o600 }
    writeFileSync(join(source, 'package.json'), manifest(name), options)
    writeFileSync(join(source, 'run.js'), commandBytes, options)
    writeFileSync(join(source, 'icon.png'), iconBytes, options)
    const candidate = await catalog.prepare(source, 'run')
    const approved = await catalog.approve(candidate.digest)
    approved.install.enable()
    const launch = { arguments: {} }
    approved.install.activateMenu('run', launch, candidate.digest)
    approved.install.updateMenuButton(candidate.extensionId, 'run', candidate.digest, launch, button(title))
    installs.push({ id: approved.id, candidate })
  }
  state.ids = installs.map(entry => entry.id)

  const natives = [], calls = { open: 0, send: 0, tracking: 0, errors: [] }
  const menus = menusModule.createUserRaycastDesktopMenus({
    catalog,
    createNative: (click, tracking) => {
      const record = { click, tracking, snapshots: [], closes: 0 }
      natives.push(record)
      return {
        update(serialized) {
          record.snapshots.push(JSON.parse(serialized))
          onUpdate?.(record)
        },
        close() { record.closes++ },
      }
    },
    icon: bytes => bytes,
    open: async () => { calls.open++ },
    send: () => { calls.send++ },
    onTracking: () => { calls.tracking++ },
    onError: error => { calls.errors.push(error) },
  })
  state.view = { menus, natives, calls, probe: timingModule.probe, installs }
  sealReceipt(state, copied)
  return state
}

function assertNoCallbacks(view) {
  assert.deepEqual({ open: view.calls.open, send: view.calls.send, tracking: view.calls.tracking, errors: view.calls.errors },
    { open: 0, send: 0, tracking: 0, errors: [] })
}

function assertSuccessfulTiming(report, expectedSnapshots) {
  assert.equal(report.status, 'complete')
  assert.equal(report.fault, null)
  assert.equal(report.publicationStarted, true)
  assert.equal(report.catalogCalls, expectedSnapshots)
  assert.equal(report.timings.final.count, 1)
  assert.equal(report.timings.catalog.count, expectedSnapshots)
  assert.equal(report.timings.files.count, expectedSnapshots)
  assert.equal(report.timings.digest.count, expectedSnapshots)
  const exclusive = Object.values(report.timings).reduce((sum, timing) => sum + timing.exclusiveMs, 0)
  for (const timing of Object.values(report.timings)) {
    assert.ok(Number.isFinite(timing.exclusiveMs) && timing.exclusiveMs >= 0)
    assert.ok(Number.isFinite(timing.inclusiveMs) && timing.inclusiveMs >= timing.exclusiveMs)
  }
  assert.ok(Math.abs(exclusive - report.timings.final.inclusiveMs) <= 1e-6, 'Nested exclusive time partitions the final span')
}

test('two saved menus restore with complete checked snapshot and digest timing', async t => {
  const state = await fixture(t)
  const restoring = state.view.menus.restore()
  assert.equal(state.view.natives.length, 0, 'Restore yields before publishing any native controller')
  assert.equal(await restoring, true)
  const report = state.view.probe.report('restored', 2)
  assertSuccessfulTiming(report, 2)
  assert.deepEqual(state.view.natives.map(record => record.snapshots.at(-1)?.title).sort(), ['Alpha Button', 'Zeta Button'])
  assert.deepEqual(state.view.natives.map(record => record.closes), [0, 0])
  assertNoCallbacks(state.view)
  state.view.menus.close()
  assert.deepEqual(state.view.natives.map(record => record.closes), [1, 1])
})

test('late authentication refusal withholds both buttons and retains only the exact changed fixture receipt', async t => {
  const state = await fixture(t)
  const before = state.receipt
  const beforeByPath = new Map(before.entries.map(entry => [entry.path, entry]))
  const originalIterator = state.catalog.iterateSavedMenuSnapshots.bind(state.catalog)
  let changedPath, changedRelative
  state.catalog.iterateSavedMenuSnapshots = function * () {
    let last
    for (const entry of originalIterator()) {
      last = entry
      yield entry
    }
    assert.ok(last)
    assert.equal(last.id, [...state.ids].sort().at(-1), 'Mutation targets the later sorted installation')
    const runtime = state.catalog.installation(last.id).runtimeDir()
    assert.equal(typeof runtime, 'string')
    changedPath = join(runtime, 'run.js')
    assert.ok(changedPath.startsWith(state.root + sep))
    changedRelative = relative(state.root, changedPath)
    const selected = beforeByPath.get(changedRelative)
    assert.ok(selected && selected.kind === 'file')
    const beforeStat = lstatSync(changedPath, { bigint: true })
    assert.ok(beforeStat.isFile() && !beforeStat.isSymbolicLink())
    assert.deepEqual({ dev: String(beforeStat.dev), ino: String(beforeStat.ino), uid: String(beforeStat.uid), mode: Number(beforeStat.mode), size: Number(beforeStat.size), ctimeNs: String(beforeStat.ctimeNs) },
      { dev: selected.dev, ino: selected.ino, uid: selected.uid, mode: selected.mode, size: selected.bytes, ctimeNs: selected.ctimeNs })
    const fd = openSync(changedPath, constants.O_WRONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK)
    const replacement = Buffer.alloc(selected.bytes, 0x58)
    const replacementHash = sha256(replacement)
    assert.notEqual(replacementHash, selected.sha256)
    try {
      const opened = fstatSync(fd, { bigint: true })
      assert.ok(opened.isFile())
      assert.deepEqual({ dev: String(opened.dev), ino: String(opened.ino), uid: String(opened.uid), mode: Number(opened.mode), size: Number(opened.size), ctimeNs: String(opened.ctimeNs) },
        { dev: selected.dev, ino: selected.ino, uid: selected.uid, mode: selected.mode, size: selected.bytes, ctimeNs: selected.ctimeNs })
      let offset = 0
      while (offset < replacement.length) {
        const written = writeSync(fd, replacement, offset, replacement.length - offset, offset)
        assert.ok(written > 0)
        offset += written
      }
      fsyncSync(fd)
    } finally { closeSync(fd) }
    const after = captureRosterFixture(state.root)
    assert.deepEqual(after.owner, before.owner)
    assert.deepEqual(after.totals, before.totals)
    for (const entry of after.entries) {
      const originalEntry = beforeByPath.get(entry.path)
      assert.ok(originalEntry)
      if (entry.path === changedRelative) {
        const unchanged = row => ({ path: row.path, dev: row.dev, ino: row.ino, uid: row.uid, mode: row.mode, kind: row.kind, bytes: row.bytes })
        assert.deepEqual(unchanged(entry), unchanged(originalEntry))
        assert.equal(entry.sha256, replacementHash)
        assert.notEqual(entry.ctimeNs, originalEntry.ctimeNs)
      } else assert.deepEqual(entry, originalEntry)
    }
    assert.notEqual(after.sha256, before.sha256)
    state.receipt = after
  }
  const restored = await state.view.menus.restore()
  assert.equal(restored, false)
  const report = state.view.probe.report('refused', 2)
  assert.equal(report.status, 'refused')
  assert.equal(report.fault, null)
  assert.equal(report.catalogCalls, 2)
  assert.equal(report.publicationStarted, false)
  const catalogs = report.spans.flatMap((span, index) => span.kind === 'catalog' ? [index] : [])
  assert.deepEqual(catalogs.map(index => report.spans.filter(span => span.parent === index).map(span => span.kind)),
    [['lookup', 'install', 'namespace'], ['lookup', 'install']])
  assert.equal(state.view.natives.length, 0)
  assertNoCallbacks(state.view)
})

test('cancelling inside the first native update retains that controller until explicit close', async t => {
  let current = true
  const state = await fixture(t, { onUpdate() { current = false } })
  assert.equal(await state.view.menus.restore(() => current), false)
  const report = state.view.probe.report('refused', 2)
  assert.equal(report.status, 'refused')
  assert.equal(report.fault, null)
  assert.equal(report.catalogCalls, 2)
  assert.equal(report.publicationStarted, true)
  assert.equal(current, false)
  assert.equal(state.view.natives.length, 1)
  assert.equal(state.view.natives[0].snapshots.length, 1)
  assert.equal(state.view.natives[0].closes, 0)
  assertNoCallbacks(state.view)
  state.view.menus.close()
  assert.equal(state.view.natives[0].closes, 1)
})

test('span overflow invalidates timing evidence while preserving successful restore', async t => {
  const state = await fixture(t, { maxSpans: 1 })
  assert.equal(await state.view.menus.restore(), true)
  const report = state.view.probe.report('restored', 2)
  assert.equal(report.status, 'invalid')
  assert.equal(report.fault, 'span-limit')
  assert.equal(report.publicationStarted, null)
  assert.equal(report.catalogCalls, 0)
  assert.equal(report.timings, null)
  assert.deepEqual(state.view.natives.map(record => record.snapshots.at(-1)?.title).sort(), ['Alpha Button', 'Zeta Button'])
  assertNoCallbacks(state.view)
  state.view.menus.close()
  assert.deepEqual(state.view.natives.map(record => record.closes), [1, 1])
})
