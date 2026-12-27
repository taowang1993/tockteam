// Run with Node 24 from the repository. Only synthetic extensions and an in-memory keyboard.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setImmediate } from 'node:timers/promises'
import { LauncherPersistenceRepository } from '../../../src/launcher-persistence.ts'
import { createLauncherCommandShortcutStore } from '../../../src/launcher-command-shortcut-store.ts'
import { createLauncherCommandShortcutRegistrations } from '../../../src/launcher-command-shortcut-registrations.ts'
import { createLauncherCommandSettingsRetirement } from '../../../src/launcher-command-settings-retirement.ts'
import { resolveLauncherShortcut } from '../../../src/launcher-window-controller.ts'
import { UserRaycastInstallCatalog } from '../../../src/user-raycast-catalog.ts'
import { createUserRaycastLauncherSearch } from '../../../src/user-raycast-launcher-search.ts'

const sample = 'example-only-no-storage-289'
const key = 'searchEngine.commandShortcuts'
const id = binding => 'user-raycast:' + binding.installationId + ':' + binding.command
const always = () => true
const choices = bindings => ({
  favorites: [...bindings.map(id), 'other:favorite'],
  'general.hotkey': 'Control+Shift+F9',
  'general.hotkey.enabled': false,
  'searchEngine.excludedItems': [...bindings.map(id), 'other:hidden'],
  'searchEngine.commandAliases': bindings.map(({ installationId, command, accelerator }) =>
    ({ installationId, command, alias: 'Alias ' + accelerator.at(-1) })),
  'searchEngine.extensionAppearances': bindings.map(({ installationId }) =>
    ({ installationId, symbol: 'star.fill', tint: 'amber' })),
})

async function phase({ root, step, bindings = [], digest, stale }) {
  const profile = join(root, 'profile'), marker = join(root, 'imported')
  const catalog = new UserRaycastInstallCatalog({ root: join(root, 'catalog'), legacyRoot: join(root, 'legacy') })
  const repo = await LauncherPersistenceRepository.open({ userDataPath: profile, secureStorageAvailable: false })
  const queue = { run: operation => operation(), signal: () => new AbortController().signal, changed: () => {} }
  const store = createLauncherCommandShortcutStore(repo, queue)
  const keys = new Map(), errors = [], launches = []
  const registrations = createLauncherCommandShortcutRegistrations({
    globalShortcut: {
      isRegistered: name => keys.has(name),
      register: (name, callback) => { assert(!keys.has(name)); keys.set(name, callback); return true },
      unregister: name => assert(keys.delete(name)),
    },
    async execute(binding, current) {
      const target = search.resolve(await action(binding, current))
      assert(current())
      assert.equal(target.installationId, binding.installationId)
      assert.equal(target.command, binding.command)
      const { install, command, digest } = target
      assert.throws(() => install.prepareCommandLaunch(command, {}, digest))
      const prepared = install.prepareCommandLaunch(command, { arguments: { secret: sample } }, digest)
      assert.equal(prepared.launch.arguments.secret, sample)
      launches.push({ id: id(binding), digest })
    },
    onError: error => errors.push(error),
  })
  const search = createUserRaycastLauncherSearch(() => catalog, {
    readFallbacks: () => [], writeFallbacks: () => assert.fail('Unexpected fallback write'),
    onIndexedItems(items) {
      const ready = new Set(items.map(item => item.id))
      registrations.synchronize(store.read(), binding => ready.has(id(binding)))
    },
  })
  async function action(binding, current) {
    const row = await search.shortcutRow(binding, current)
    assert.equal(row.id, id(binding))
    return { ...row.defaultAction, sourceExtension: row.sourceExtension, isDefaultAction: true }
  }
  async function stage(name, version) {
    const dir = join(root, name)
    mkdirSync(dir, { recursive: true })
    writeFileSync(join(dir, 'package.json'), JSON.stringify({ name, version, title: name, commands: [{
      name: 'run', mode: 'view', title: 'Same Command', arguments: [
        { name: 'secret', type: 'password', placeholder: 'Test Passphrase', required: true },
      ],
    }] }))
    writeFileSync(join(dir, 'run.js'), "require('node:fs').writeFileSync(" + JSON.stringify(marker) + ", 'unexpected')")
    return (await catalog.prepare(dir, 'run')).digest
  }
  async function check(expected) {
    // A saved compatibility value must survive independently of the fixed Mac accelerator.
    assert.equal(resolveLauncherShortcut('darwin'), 'Option+Space')
    const settings = { ...choices(bindings), [key]: bindings }
    for (const [k, value] of Object.entries(settings)) assert.deepEqual(repo.getSetting(k), value, k)
    await search.loadIndexedItems()
    assert.equal(search.lastError, undefined)
    assert.deepEqual(registrations.states().map(row => row.status), expected)
    assert.deepEqual([...keys.keys()].sort(), bindings.filter((_, i) => expected[i] === 'registered').map(b => b.accelerator).sort())
    const backup = join(root, 'backup-' + step + '.json')
    await repo.exportSettingsToPath(backup)
    const saved = JSON.parse(readFileSync(backup, 'utf8'))
    for (const [k, value] of Object.entries(settings)) assert.deepEqual(saved[k], value, k)
  }
  try {
    if (step === 'save') {
      for (const [name, accelerator] of [['fixture-one', 'Control+Shift+J'], ['fixture-two', 'Control+Shift+K']]) {
        const candidate = await stage(name, '1.0.0')
        const result = await catalog.approve(candidate)
        result.install.enable()
        bindings.push({ installationId: result.id, command: 'run', accelerator })
        digest ??= candidate
      }
      assert.notEqual(bindings[0].installationId, bindings[1].installationId)
      await repo.updateSettings(choices(bindings))
      await store.write(bindings, always, [])
      await assert.rejects(store.write([], always, []), /changed/i)
      await check(['registered', 'registered'])
    } else if (step === 'replace') {
      await check(['registered', 'registered'])
      const [first, other] = bindings
      stale = await action(first, always)
      const hit = keys.get(first.accelerator)
      hit(); hit()
      await setImmediate()
      assert.deepEqual(launches, [{ id: id(first), digest }])
      assert.equal(catalog.selected().id, other.installationId)
      const candidate = await stage('fixture-one', '2.0.0')
      assert.notEqual(candidate, digest)
      assert.equal(search.resolve(stale).digest, digest)
      catalog.installation(first.installationId).disable()
      await check(['inactive', 'registered'])
      await assert.rejects(search.shortcutRow(first, always), /unavailable/)
      const updated = await catalog.approve(candidate)
      assert.equal(updated.id, first.installationId)
      assert.throws(() => search.resolve(stale), /changed|unavailable/i)
      hit()
      await setImmediate()
      assert.equal(launches.length, 1)
      digest = candidate
    } else if (step === 'retire') {
      await check(['inactive', 'registered'])
      const [first] = bindings
      catalog.reviewSelection(first.installationId, digest).install.enable()
      await check(['registered', 'registered'])
      assert.throws(() => search.resolve(stale), /changed|unavailable/i)
      await assert.rejects(search.shortcutRow({ ...first, command: 'missing' }, always), /unavailable/)
      const hit = keys.get(first.accelerator)
      hit()
      await setImmediate()
      assert.deepEqual(launches, [{ id: id(first), digest }])
      const retirement = createLauncherCommandSettingsRetirement(repo, queue)
      await retirement.retireInstallation(first.installationId, always, () => catalog.remove(first.installationId))
      bindings = bindings.slice(1)
      await check(['registered'])
      hit()
      await setImmediate()
      assert.equal(launches.length, 1)
    } else {
      assert.equal(step, 'survive')
      await check(['registered'])
      const [other] = bindings
      const hit = keys.get(other.accelerator)
      registrations.setPaused(true)
      hit()
      registrations.setPaused(false)
      hit()
      await setImmediate()
      assert.deepEqual(launches, [])
      const last = keys.get(other.accelerator)
      last()
      await setImmediate()
      assert.deepEqual(launches, [{ id: id(other), digest: search.resolve(await action(other, always)).digest }])
      await registrations.close()
      last()
      await setImmediate()
      assert.equal(launches.length, 1)
    }
    return { bindings, digest, stale }
  } finally {
    try { await registrations.close() } finally { await repo.close() }
    assert.equal(keys.size, 0)
    assert.deepEqual(errors, [])
    assert(!existsSync(marker))
    for (const name of readdirSync(root, { recursive: true, withFileTypes: true })) {
      if (name.isFile()) assert(!readFileSync(join(name.parentPath, name.name)).includes(sample), name.name)
    }
  }
}

if (process.argv[2] === '--phase') {
  const config = JSON.parse(readFileSync(0, 'utf8'))
  assert.equal(config.root, process.cwd())
  process.stdout.write(JSON.stringify(await phase(config)))
} else {
  const root = mkdtempSync(join(realpathSync(tmpdir()), 'shortcut-review-'))
  try {
    let state = {}
    for (const step of ['save', 'replace', 'retire', 'survive']) {
      const child = spawnSync(process.execPath, [import.meta.filename, '--phase'], {
        cwd: root, input: JSON.stringify({ ...state, root, step }), timeout: 30_000, encoding: 'utf8',
      })
      if (child.error) throw child.error
      assert.equal(child.status, 0, child.stderr)
      state = JSON.parse(child.stdout)
      console.log(step, 'passed')
    }
  } finally {
    rmSync(root, { force: true, recursive: true })
    assert(!existsSync(root))
  }
}
