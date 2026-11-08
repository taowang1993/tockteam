import assert from 'node:assert/strict'
import processes from 'node:child_process'
import { lstatSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire, registerHooks, syncBuiltinESMExports } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { pathToFileURL } from 'node:url'
import { UserRaycastManager } from '/Users/taowang/projects/tockteam/src/user-raycast-manager.ts'
import { UserRaycastInstall } from '/Users/taowang/projects/tockteam/src/user-raycast-install.ts'

const repo = '/Users/taowang/projects/tockteam'
const app = Object.freeze({ name: 'Private Fixture Editor', path: '/Applications/Private Fixture Editor.app', bundleId: 'test.private.editor' })

test('closing a view owner drains its held manifest default catalog and prevents launch', { timeout: 8000 }, async t => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-held-named-app-'))
  const identity = lstatSync(root), originalTmp = process.env.TMPDIR
  const source = join(root, 'source'), runtime = join(root, 'runtime')
  mkdirSync(source); mkdirSync(runtime)
  writeFileSync(join(source, 'package.json'), JSON.stringify({
    name: 'held-named-app', title: 'Held Named App',
    preferences: [{ name: 'editor', type: 'appPicker', default: app.name }],
    commands: [{ name: 'show', mode: 'view' }],
  }))
  writeFileSync(join(source, 'show.js'), 'throw Error("The cancelled command must never import")')
  const install = new UserRaycastInstall(join(root, 'install'))
  const selected = install.prepare(source, 'show')
  install.approve(selected.digest); install.enable()
  const original = readdirSync(root).sort()
  const entered = Promise.withResolvers(), release = Promise.withResolvers()
  const owner = { webContentsId: 821 }
  let heldSignal, current, reads = 0, attemptedProcesses = 0, closeReturned = false
  const forbidden = () => { attemptedProcesses++; throw Error('This cancellation proof forbids all subprocesses and signals') }
  const mocks = ['exec', 'execFile', 'execFileSync', 'execSync', 'fork', 'spawn', 'spawnSync'].map(name => t.mock.method(processes, name, forbidden))
  const signals = t.mock.method(process, 'kill', forbidden)
  syncBuiltinESMExports()
  process.env.TMPDIR = root
  const manager = new UserRaycastManager({
    install, runtime, nodePath: process.execPath, artifact: join(root, 'unused-artifact.tar'),
    applicationLookupForSession(captured, mode) {
      assert.equal(captured, owner)
      assert.equal(mode, 'view')
      return (actual, request, isCurrent, signal) => {
        assert.equal(actual, owner)
        assert.deepEqual(request, { kind: 'all' })
        assert.equal(isCurrent(), true)
        assert.equal(signal.aborted, false)
        current = isCurrent; heldSignal = signal; reads++
        entered.resolve()
        return release.promise
      }
    },
    preferenceApplication() { assert.fail('A named default uses the owned catalog') },
    onSession() { assert.fail('A cancelled default cannot produce a session') },
    onMessage() { assert.fail('A cancelled default cannot publish') },
  })
  let closing
  try {
    const opening = manager.start(owner, undefined, selected.digest, 'show')
    void opening.catch(() => {})
    await Promise.race([entered.promise, opening.then(() => assert.fail('Launch finished before the catalog'))])
    assert.equal(manager.childPid, undefined)
    assert.equal(reads, 1)
    await manager.closeOwner({ webContentsId: 822 })
    assert.equal(current(), true)
    assert.equal(heldSignal.aborted, false)
    closing = manager.closeOwner(owner).then(() => { closeReturned = true })
    await new Promise(resolve => setImmediate(resolve))
    assert.equal(heldSignal.aborted, true)
    assert.equal(current(), false)
    assert.equal(closeReturned, false, 'Close must drain the provider that still owns work')
    await assert.rejects(manager.start(owner), /busy/u)
    release.resolve([app])
    await Promise.all([assert.rejects(opening, /no longer current/u), closing])
    assert.equal(manager.childPid, undefined)
    assert.equal(attemptedProcesses, 0)
    assert.deepEqual(readdirSync(root).sort(), original)
  } finally {
    release.resolve([app])
    try { await closing; await manager.close() } finally {
      for (const mock of mocks) mock.mock.restore()
      signals.mock.restore()
      syncBuiltinESMExports()
      if (originalTmp === undefined) delete process.env.TMPDIR
      else process.env.TMPDIR = originalTmp
      const found = lstatSync(root)
      assert.ok(found.isDirectory() && !found.isSymbolicLink())
      assert.deepEqual([found.dev, found.ino, found.uid], [identity.dev, identity.ino, identity.uid])
      rmSync(root, { recursive: true })
    }
  }
})

test('the configured SDK environment retains immutable identity, creator, mode and launch type', async () => {
  const require = createRequire(join(repo, 'plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json'))
  const react = pathToFileURL(require.resolve('react')).href
  const hook = registerHooks({ resolve(specifier, context, next) {
    return specifier === 'react' ? { url: react, shortCircuit: true } : next(specifier, context)
  } })
  const api = await import(pathToFileURL(join(repo, 'src/trusted-raycast-compat-api.ts')).href + '?identity-reference-proof').finally(() => hook.deregister())
  const base = { native: async () => { throw Error('Native effects are unavailable') }, selection: async () => '', toast: () => {} }
  const supplied = { extensionName: 'fixture-extension', entryPointName: 'run', entryPointMode: 'no-view',
    ownerOrAuthorName: '  Fixture Owner 李  ', launchType: 'background', textSize: 'medium' }
  const expected = { ...supplied }
  api.configureCompatibility({ ...base, environment: supplied })
  try {
    assert.equal(Object.isFrozen(api.environment), true)
    for (const key of Object.keys(supplied)) {
      supplied[key] = 'Changed By Caller'
      assert.equal(Reflect.set(api.environment, key, 'Changed By SDK Consumer'), false)
      assert.equal(api.environment[key], expected[key])
    }
    assert.equal(api.environment.isDevelopment, false)
    assert.equal(api.environment.entryPointType, 'command')
  } finally { api.configureCompatibility(base) }
})
