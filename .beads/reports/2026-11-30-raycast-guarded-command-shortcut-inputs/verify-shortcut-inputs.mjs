import assert from 'node:assert/strict'
import childProcess, { execFileSync } from 'node:child_process'
import { hash } from 'node:crypto'
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire, syncBuiltinESMExports } from 'node:module'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { setTimeout as delay } from 'node:timers/promises'
import { UserRaycastInstallCatalog } from '/private/var/tmp/tockteam-cancel-release.noindex-jm1891x1/source/src/user-raycast-catalog.ts'
import { UserRaycastManager } from '/private/var/tmp/tockteam-cancel-release.noindex-jm1891x1/source/src/user-raycast-manager.ts'
import { observeSpawnedChildren } from '/private/var/tmp/tockteam-cancel-release.noindex-jm1891x1/source/tests/fixtures/user-raycast-child-retirement.ts'
import {
  createUserRaycastLauncherSearch, USER_RAYCAST_SEARCH_HANDLER, USER_RAYCAST_SEARCH_SOURCE,
} from '/private/var/tmp/tockteam-cancel-release.noindex-jm1891x1/source/src/user-raycast-launcher-search.ts'

const here = import.meta.dirname
const fixture = join(here, 'fixture')
const product = 'ca191eed16a16ede94571a8e86d8207de3748f96'
const source = '/private/var/tmp/tockteam-cancel-release.noindex-jm1891x1/source'
const seal = '/private/var/tmp/tockteam-cancel-release.noindex-jm1891x1/accepted-package.json'
const sha = bytes => hash('sha256', bytes)
const checkOwned = (path, type) => {
  assert.equal(realpathSync(path), path)
  const stat = lstatSync(path)
  assert.ok(!stat.isSymbolicLink() && stat.uid === process.getuid())
  assert.equal(type === 'dir' ? stat.isDirectory() : stat.isFile(), true)
  if (type === 'file') assert.equal(stat.nlink, 1)
  return stat
}
const pin = path => {
  checkOwned(path, 'file')
  const bytes = readFileSync(path)
  return { path, bytes: bytes.length, sha256: sha(bytes) }
}
const readVerified = reference => {
  assert.deepEqual(pin(reference.path), reference)
  return readFileSync(reference.path)
}
assert.equal(checkOwned(here, 'dir').mode & 0o777, 0o700)
assert.equal(checkOwned(fixture, 'dir').mode & 0o777, 0o700)
assert.equal(process.env.HOME, '/Users/taowang')
const packageReceipt = pin(seal)
assert.equal(packageReceipt.sha256, '7b4fddabee85244b5ec343d47e9bfe43b2f1af872150fa3a42d6d6837c5f01a8')
const packageFacts = JSON.parse(readVerified(packageReceipt))
assert.equal(packageFacts.product, product)
assert.equal(packageFacts.adHoc, true)
assert.equal(packageFacts.signatureVerified, true)
assert.equal(packageFacts.launched, false)
assert.equal(packageFacts.bundle.sha256, 'f50679255e4893b132491b6ea3be8eac44cbf0e49f118cd524fb00869cb7fd1d')
assert.equal(packageFacts.archive.path, join(packageFacts.app, 'Contents/Resources/app.asar'))
assert.equal(packageFacts.archive.sha256, 'e2b017cf0cb594b9ede1d28a8b0f8079ad71204664c2d4fb89eb4bc85b1a9417')
checkOwned(packageFacts.app, 'dir')
assert.deepEqual(pin(packageFacts.archive.path), packageFacts.archive)

const sourceRequire = createRequire(join(source, 'package.json'))
const asar = createRequire(sourceRequire.resolve('electron-builder'))('@electron/asar')
const components = [
  'dist/main.js', 'dist/launcher-preload.cjs', 'dist/launcher.html', 'dist/launcher.js',
  'dist/launcher.css', 'dist/user-raycast/api.mjs', 'dist/user-raycast/child.mjs', 'dist/trusted-raycast/artifact.tar',
]
const members = Object.fromEntries(components.map(name => {
  const expected = packageFacts.members[name]
  const bytes = asar.extractFile(packageFacts.archive.path, name)
  assert.deepEqual([bytes.length, sha(bytes)], [expected.bytes, expected.sha256], name)
  return [name, expected]
}))
assert.deepEqual(pin(packageFacts.packagedStageFiles['node-runtime/bin/node'].path),
  packageFacts.packagedStageFiles['node-runtime/bin/node'])
execFileSync('/usr/bin/codesign', ['--verify', '--deep', '--strict', packageFacts.app], {
  timeout: 90_000, maxBuffer: 1024 * 1024,
})

const manifest = pin(join(fixture, 'package.json'))
const manifestData = JSON.parse(readVerified(manifest))
const commands = manifestData.commands.map(({ name }) => name)
assert.deepEqual(commands, ['view', 'no-view', 'menu', 'fail'])
const fixtureFiles = ['package.json', 'icon.png', ...commands.map(name => name + '.js')].sort()
assert.deepEqual(readdirSync(fixture).sort(), fixtureFiles)
const filePins = fixtureFiles.map(name => pin(join(fixture, name)))
const owned = mkdtempSync(join(here, 'catalog-check-'))
const directory = checkOwned(owned, 'dir')
const preparations = []
const workerChecks = []
let mayHaveLiveWorker = false
const temporary = join(owned, 'tmp')
const previousTmp = process.env.TMPDIR
try {
  mkdirSync(temporary, { mode: 0o700 })
  process.env.TMPDIR = temporary
  const catalog = new UserRaycastInstallCatalog({ root: join(owned, 'catalog'), legacyRoot: join(owned, 'legacy') })
  assert.equal(catalog.entries().length, 0)
  const candidate = await catalog.prepare(fixture, 'view')
  const selected = await catalog.approve(candidate.digest)
  selected.install.enable()
  assert.equal(catalog.selected().id, selected.id)
  const provider = createUserRaycastLauncherSearch(() => catalog)
  for (const { name, mode, title } of manifestData.commands) {
    const binding = { installationId: selected.id, command: name, accelerator: 'Command+Alt+T' }
    const row = await provider.shortcutRow(binding, () => true)
    assert.equal(row.id, ['user-raycast', selected.id, name].join(':'))
    assert.equal(row.defaultAction.handlerKey, USER_RAYCAST_SEARCH_HANDLER)
    assert.equal(row.defaultAction.acceptsCommandInput, true)
    assert.equal(row.sourceExtension, USER_RAYCAST_SEARCH_SOURCE)
    const record = {
      owner: { role: 'launcher', webContentsId: 81 }, resultItemId: row.id, resultSetId: 'launcher-results:81',
      actionId: 'launcher-action:guarded-shortcut-input', expiresAt: Date.now() + 60000,
      handlerKey: row.defaultAction.handlerKey, argument: row.defaultAction.argument, isDefaultAction: true,
      sourceExtension: row.sourceExtension, acceptsCommandInput: true, hideWindowAfterInvocation: false, requiresConfirmation: false,
    }
    const resolved = provider.resolve(record)
    assert.equal(resolved.install.root, selected.install.root)
    assert.equal(resolved.installationId, selected.id)
    assert.equal(resolved.command, name)
    assert.equal(resolved.mode, mode)
    const metadata = provider.inspect(record)
    assert.equal(metadata.launch.digest, candidate.digest)
    assert.equal(metadata.fallback, false)
    assert.equal(Boolean(metadata.savesInputs), mode === 'menu-bar')
    const argumentKinds = metadata.launch.arguments.map(({ type }) => type)
    assert.deepEqual(argumentKinds, name === 'view' ? ['password'] : [])
    preparations.push({ name, mode, title, rowId: row.id, approvedDigest: candidate.digest,
      installationId: selected.id, argumentKinds, savesInputs: Boolean(metadata.savesInputs) })
  }
  const runtime = dirname(packageFacts.signedModules['child.mjs'].path)
  const artifact = join(packageFacts.archive.path + '.unpacked', 'dist/trusted-raycast/artifact.tar')
  const nodePath = packageFacts.packagedStageFiles['node-runtime/bin/node'].path
  const owner = { webContentsId: 81 }
  await test('The signed worker accepts the first-party shortcut fixture', { timeout: 30_000 }, async t => {
    const children = observeSpawnedChildren(t)
    const spawn = childProcess.spawn
    const diagnostics = new Map()
    const diagnosticProbe = t.mock.method(childProcess, 'spawn', (file, argv, options) => {
      const process = spawn(file, argv, options)
      if (file === nodePath && typeof options?.cwd === 'string' &&
          options.cwd.startsWith(temporary + '/tockteam-user-raycast-') &&
          argv[0] === join(options.cwd, 'child.mjs')) {
        const output = { stderr: '', stdout: '' }
        diagnostics.set(process.pid, output)
        process.stderr.on('data', chunk => { output.stderr = (output.stderr + chunk.toString()).slice(0, 4096) })
        process.stdout.on('data', chunk => { output.stdout = (output.stdout + chunk.toString()).slice(0, 4096) })
      }
      return process
    })
    syncBuiltinESMExports()
    try {
    for (const command of commands) {
      const messages = []
      let child
      const manager = new UserRaycastManager({
        install: selected.install, runtime, nodePath, artifact,
        onSession: () => { child = children.capture(manager.childPid) },
        onMessage: (actual, message) => { assert.deepEqual(actual, owner); messages.push(message) },
      })
      const args = command === 'view' ? { arguments: { sample: 'tockteam-test-only' } } : undefined
      mayHaveLiveWorker = true
      try {
        if (command === 'fail') {
          await assert.rejects(manager.start(owner, args, candidate.digest, command), /Extension exited/u)
          assert.equal(messages.some(message => message.type === 'ready'), false)
        } else {
          await manager.start(owner, args, candidate.digest, command)
          const ready = messages.find(message => message.type === 'ready')
          assert.ok(ready)
          if (command === 'view') assert.match(JSON.stringify(ready.root), /Shortcut View Ready/u)
          if (command === 'menu') {
            assert.equal(manager.menuActive, true)
            assert.match(JSON.stringify(ready.root), /Shortcut Menu Ready/u)
            assert.match(JSON.stringify(ready.root), /Shortcut Menu Item/u)
          }
          if (command === 'no-view') {
            const deadline = Date.now() + 4000
            while (!messages.some(message => message.type === 'outcome') && Date.now() < deadline) await delay(20)
            const completion = messages.find(message => message.type === 'outcome')
            assert.equal(completion?.eventId, 'run')
            assert.equal(completion.succeeded, true)
          }
        }
      } catch (error) {
        const output = diagnostics.get(child?.pid)
        t.diagnostic(JSON.stringify({ command, stderr: output?.stderr, outputBytes: output?.stdout.length }))
        throw error
      } finally {
        await manager.close()
        assert.ok(child)
        child.assertRetired()
        mayHaveLiveWorker = false
      }
      workerChecks.push({ command, outcome: command === 'fail' ? 'startup-rejected-before-ready' : 'expected-output',
        workerAndGroupRetired: true })
    }
    } finally {
      diagnosticProbe.mock.restore()
      syncBuiltinESMExports()
    }
  })
  assert.deepEqual(workerChecks.map(row => row.command), commands)
  assert.deepEqual(readdirSync(temporary), [])
} finally {
  if (previousTmp === undefined) delete process.env.TMPDIR
  else process.env.TMPDIR = previousTmp
  if (!mayHaveLiveWorker) {
    const current = checkOwned(owned, 'dir')
    assert.deepEqual([current.dev, current.ino], [directory.dev, directory.ino])
    rmSync(owned, { recursive: true })
  }
}
assert.equal(existsSync(owned), false)
assert.deepEqual(filePins.map(entry => pin(entry.path)), filePins)

const result = {
  schema: 'tockteam-guarded-command-shortcut-inputs/v1', product, packageReceipt,
  archive: packageFacts.archive, bundle: packageFacts.bundle, signedMainPreloadRendererAndWorker: members,
  deepStrictSignatureVerified: true, fixtureFiles: filePins, preparedTargets: preparations,
  signedWorkerChecks: workerChecks, privateCatalogRemoved: true,
  guide: pin(join(here, 'guarded-shortcut-check.md')),
  liveRequirements: ['supplied extended_display tool', 'owned app and CDP', 'fresh explicit foreground permission'],
  constructedShortcutBindingScope: 'catalog readback only',
  appLaunched: false, nativeKeysObserved: false, nativeRegistrationObserved: false,
  nativeNotificationObserved: false, currentSavedMenuRestorationMs: null,
  savedMenuRestorationBaselineMs: 735.324, wholeGoalComplete: false,
}
const receipt = join(here, 'guarded-shortcut-inputs.json')
writeFileSync(receipt, JSON.stringify(result, null, 2) + '\n', { flag: 'wx', mode: 0o600, flush: true })
console.log(JSON.stringify({ proof: pin(receipt), targets: preparations.length, signedMembers: components.length, appLaunched: false }))
