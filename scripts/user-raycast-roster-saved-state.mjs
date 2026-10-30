import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { closeSync, constants, existsSync, fstatSync, lstatSync, openSync, readSync, readdirSync, realpathSync, rmdirSync, unlinkSync } from 'node:fs'
import { basename, dirname, isAbsolute, join, resolve } from 'node:path'

const fixtureName = /^tockteam-user-raycast-roster-[A-Za-z0-9-]+\.noindex$/u
const fileHash = bytes => createHash('sha256').update(bytes).digest('hex')
const identity = stat => ({ dev: String(stat.dev), ino: String(stat.ino), uid: String(stat.uid), mode: Number(stat.mode) })
const readFixtureFile = (path, selected) => {
  const fd = openSync(path, constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0) | (constants.O_NONBLOCK ?? 0))
  try {
    const opened = fstatSync(fd, { bigint: true })
    assert.ok(opened.isFile(), 'Fixture file type changed')
    assert.deepEqual(identity(opened), identity(selected), 'Fixture file identity changed')
    assert.equal(opened.ctimeNs, selected.ctimeNs, 'Fixture file changed before reading')
    assert.equal(opened.size, selected.size, 'Fixture file size changed')
    const limit = Number(selected.size), bytes = Buffer.allocUnsafe(limit + 1)
    let offset = 0
    while (offset <= limit) {
      const count = readSync(fd, bytes, offset, limit + 1 - offset, null)
      if (!count) break
      offset += count
    }
    assert.equal(offset, limit, 'Fixture file changed while reading')
    assert.equal(fstatSync(fd, { bigint: true }).ctimeNs, selected.ctimeNs, 'Fixture file changed while reading')
    return bytes.subarray(0, offset)
  } finally { closeSync(fd) }
}

/** A removal receipt for a fresh benchmark root or one of its direct source directories. */
export function captureRosterFixture(root) {
  assert.ok(isAbsolute(root) && resolve(root) === root, 'Require an absolute fixture path')
  const owner = fixtureName.test(basename(root)) ? root : dirname(root)
  assert.ok(fixtureName.test(basename(owner)) && (owner === root || /^source-(?:[0-9]{3}|legacy)$/u.test(basename(root))), 'Refuse a nonfixture directory')
  const ownerStat = lstatSync(owner, { bigint: true }), canonicalOwner = realpathSync(owner)
  assert.ok(ownerStat.isDirectory() && !ownerStat.isSymbolicLink() && ownerStat.uid === BigInt(process.getuid()) && (Number(ownerStat.mode) & 0o077) === 0, 'Fixture owner directory changed')
  const canonical = realpathSync(root)
  assert.equal(canonical, owner === root ? canonicalOwner : join(canonicalOwner, basename(root)), 'Fixture source traverses a link')
  const entries = [], totals = { files: 0, directories: 0, bytes: 0, symlinks: 0 }
  const visit = (relative, depth) => {
    assert.ok(depth <= 24 && entries.length < 100000, 'Fixture exceeds its inventory bounds')
    const path = join(root, relative), stat = lstatSync(path, { bigint: true })
    assert.equal(stat.isSymbolicLink(), false, 'Unexpected fixture link; preserving data')
    const entry = { path: relative, ...identity(stat), ctimeNs: String(stat.ctimeNs) }
    if (stat.isDirectory()) {
      entries.push({ ...entry, kind: 'directory' }); totals.directories++
      for (const name of readdirSync(path).sort()) visit(join(relative, name), depth + 1)
    } else {
      assert.ok(stat.isFile() && stat.size <= 16n * 1024n * 1024n, 'Unexpected or oversized fixture file')
      const bytes = readFixtureFile(path, stat)
      assert.equal(BigInt(bytes.length), stat.size, 'Fixture changed during its inventory')
      entries.push({ ...entry, kind: 'file', bytes: bytes.length, sha256: fileHash(bytes) })
      totals.files++; totals.bytes += bytes.length
      assert.ok(totals.bytes <= 5 * 1024 * 1024 * 1024, 'Fixture exceeds its byte bound')
    }
    const after = lstatSync(path, { bigint: true })
    assert.deepEqual(identity(after), identity(stat), 'Fixture identity changed during its inventory')
    assert.equal(after.ctimeNs, stat.ctimeNs, 'Fixture changed during its inventory')
  }
  visit('', 0)
  return { root, canonical, owner: { path: owner, canonical: canonicalOwner, ...identity(ownerStat) }, entries, totals, sha256: fileHash(JSON.stringify(entries)) }
}

export function removeRosterFixture(root, expected) {
  assert.equal(root, expected.root, 'Fixture receipt belongs to a different path')
  const actual = captureRosterFixture(root)
  assert.deepEqual(actual, expected, 'Fixture contents or identity changed; preserving data')
  const directories = new Map(expected.entries.filter(entry => entry.kind === 'directory').map(entry => [entry.path, entry]))
  const checkDirectory = relative => {
    const selected = directories.get(relative), stat = lstatSync(join(root, relative), { bigint: true })
    assert.ok(selected && stat.isDirectory() && !stat.isSymbolicLink(), 'Fixture directory changed; preserving data')
    assert.deepEqual(identity(stat), identity(selected), 'Fixture directory identity changed; preserving data')
  }
  const checkAncestors = relative => {
    checkDirectory('')
    let parent = dirname(relative)
    while (parent !== '.') { checkDirectory(parent); parent = dirname(parent) }
  }
  // Never recurse over a newly discovered entry. Unexpected additions make rmdir
  // fail and remain available; each selected leaf is checked again before unlink.
  for (const selected of expected.entries.filter(entry => entry.kind === 'file')) {
    checkAncestors(selected.path)
    const path = join(root, selected.path), stat = lstatSync(path, { bigint: true })
    assert.ok(stat.isFile() && !stat.isSymbolicLink(), 'Fixture file changed; preserving data')
    assert.deepEqual(identity(stat), identity(selected), 'Fixture file identity changed; preserving data')
    assert.equal(String(stat.ctimeNs), selected.ctimeNs, 'Fixture file changed; preserving data')
    assert.equal(Number(stat.size), selected.bytes, 'Fixture file changed; preserving data')
    unlinkSync(path)
  }
  for (const relative of [...directories.keys()].sort((a, b) => b.split('/').length - a.split('/').length || b.length - a.length)) {
    if (relative) checkAncestors(relative)
    checkDirectory(relative)
    rmdirSync(join(root, relative))
  }
  assert.equal(existsSync(root), false, 'Fixture path was recreated after removal; preserving data')
  return { removed: true, verifiedIdentity: true, verifiedContents: true, inventorySha256: expected.sha256, ...actual.totals }
}

export const SAVED_MENU_COMMAND = 'bench000'
export const SAVED_VIEW_COMMAND = 'bench001'
export const savedRosterPreferences = [
  { name: 'savedLabel', type: 'textfield', title: 'Saved Label', default: 'Benchmark' },
  { name: 'enabled', type: 'checkbox', title: 'Enabled', label: 'Use Saved Values', default: true },
]

export function savedRosterCommands(commands) {
  return commands.map((command, index) => ({ ...command,
    ...(index === 0 ? { mode: 'menu-bar', interval: '24h', arguments: [{ name: 'query', type: 'text', title: 'Query', required: true }] } : {}),
    ...(index < 2 ? { preferences: [{ name: 'savedQuery', type: 'textfield', title: 'Saved Query', default: 'Default Query' }] } : {}),
  }))
}

// 125 ASCII values of 510 bytes fit under the real 64 KiB metadata-store quota.
const subtitle = (extensionId, command) => `${extensionId}/${command}: ${'Saved command metadata '.repeat(32)}`.slice(0, 510)
const savedValues = extensionId => ({ savedLabel: `Saved Label ${extensionId} 李`, enabled: true, savedQuery: 'Saved preference query '.repeat(40) })
const button = extensionId => ({ type: 'root', props: {}, children: [
  { type: 'raycast-menu-bar', props: { title: `Saved ${extensionId}`, tooltip: 'Saved Menu Help', icon: 'Circle' }, children: [] },
] })

/** Seed only owned synthetic stores through the same public authentication/persistence APIs as Desktop. */
export async function seedSavedRosterState(targets, activeCount, ensureCurrent) {
  let subtitleRecords = 0, preferenceNamespaces = 0, savedMenuRecords = 0
  for (const [index, target] of targets.entries()) {
    ensureCurrent()
    const { install, extensionId, digest, builtCount } = target
    for (let commandIndex = 0; commandIndex < builtCount; commandIndex++) {
      ensureCurrent()
      const command = `bench${String(commandIndex).padStart(3, '0')}`
      install.updateCommandMetadata(extensionId, command, digest, { subtitle: subtitle(extensionId, command) })
      subtitleRecords++
      if ((commandIndex + 1) % 16 === 0) { await new Promise(resolve => setImmediate(resolve)); ensureCurrent() }
    }
    const preferences = install.preferences(SAVED_VIEW_COMMAND, digest)
    const saved = install.updatePreferences(SAVED_VIEW_COMMAND, digest, preferences.revision, savedValues(extensionId))
    assert.deepEqual(saved.values, savedValues(extensionId)); preferenceNamespaces++
    if (index < activeCount) {
      const launch = { arguments: { query: `Saved Query ${extensionId} 李` }, fallbackText: `Saved Fallback ${extensionId}`,
        launchContext: { source: 'Owned benchmark', savedText: 'Saved context '.repeat(100) } }
      install.activateMenu(SAVED_MENU_COMMAND, launch, digest)
      install.updateMenuButton(extensionId, SAVED_MENU_COMMAND, digest, launch, button(extensionId))
      install.updateMenuRefresh(SAVED_MENU_COMMAND, digest, launch, { lastRun: Date.now(), failures: 0 })
      savedMenuRecords++
    }
    assert.equal(install.mayHaveSavedMenuState(), true)
    await new Promise(resolve => setImmediate(resolve)); ensureCurrent()
  }
  // Fresh public reads verify all functional values; no raw state JSON is manufactured.
  for (const [index, target] of targets.entries()) {
    ensureCurrent()
    const inventory = target.install.inventory()
    assert.equal(inventory?.enabled, true)
    const built = inventory.commands.filter(command => command.launch)
    assert.equal(built.length, target.builtCount)
    for (const command of built) assert.equal(command.launch.subtitle, subtitle(target.extensionId, command.command))
    assert.deepEqual(target.install.preferences(SAVED_VIEW_COMMAND, target.digest).values, savedValues(target.extensionId))
    const records = target.install.menuRecords()
    assert.equal(records.length, index < activeCount ? 1 : 0)
    if (records.length) {
      assert.equal(records[0].button.title, `Saved ${target.extensionId}`)
      assert.equal(records[0].launch.arguments.query, `Saved Query ${target.extensionId} 李`)
      assert.equal(records[0].refresh.failures, 0)
    }
    await new Promise(resolve => setImmediate(resolve)); ensureCurrent()
  }
  return { subtitleRecords, subtitleBytesPerRecord: 510, preferenceNamespaces, savedMenuRecords, valuesVerified: true }
}

/** The production controller publishes to a counting port; it never loads AppKit or runs command code. */
export async function measureSavedMenuRestore(createMenus, catalog, expectedButtons, measure) {
  const controllers = [], errors = []
  let runtimeCalls = 0
  const denyRuntime = () => { runtimeCalls++; throw Error('Saved-roster discovery must not execute command code or input callbacks') }
  const menus = createMenus({ catalog,
    createNative: () => {
      const port = { snapshots: [], closes: 0 }; controllers.push(port)
      return { update: value => port.snapshots.push(JSON.parse(value)), close: () => { port.closes++ } }
    }, icon: bytes => bytes, open: denyRuntime, send: denyRuntime, onTracking: denyRuntime,
    onError: error => errors.push(String(error)),
  })
  let observation
  try {
    observation = await measure(() => menus.restore())
    assert.equal(observation.value, true)
    assert.equal(controllers.length, expectedButtons)
    assert.equal(new Set(controllers.map(port => port.snapshots.at(-1)?.title)).size, expectedButtons)
    assert.ok(controllers.every(port => port.snapshots.at(-1)?.title.startsWith('Saved benchmark-')))
    assert.deepEqual(errors, []); assert.equal(runtimeCalls, 0)
  } finally { menus.close() }
  assert.ok(controllers.every(port => port.closes === 1), 'Every simulated native controller must close exactly once')
  return { observation, restoredButtons: controllers.length, simulatedNativeControllers: controllers.length,
    simulatedNativeClosed: controllers.filter(port => port.closes === 1).length, runtimeCalls, errors: errors.length }
}

/** Keep the real scheduler/reconciliation; replace only the future timer port so no command can become due. */
export function observeSavedRefreshScheduler(BaseScheduler) {
  const timers = new Set(), counters = { sourceMenuRecords: 0, timerArms: 0, timerCallbacks: 0 }
  class ObservedScheduler extends BaseScheduler {
    constructor(options) {
      super({ ...options,
        commands: only => {
          const source = options.commands(only)
          const observe = batch => { counters.sourceMenuRecords += batch.filter(command => command.kind !== 'no-view').length; return batch }
          if (!('next' in source)) return observe(source)
          return (function* () { try { for (const batch of source) yield observe(batch) } finally { source.return() } })()
        },
        setTimer: (callback, delay) => {
          assert.ok(Number.isFinite(delay) && delay > 0)
          counters.timerArms++
          const token = { callback: () => { counters.timerCallbacks++; callback() }, delay }; timers.add(token); return token
        },
        clearTimer: token => { assert.equal(timers.delete(token), true, 'Only the owned timer may be cleared') },
      })
    }
  }
  return { Scheduler: ObservedScheduler, counters, assertStopped: () => assert.equal(timers.size, 0, 'The refresh timer must be released') }
}
