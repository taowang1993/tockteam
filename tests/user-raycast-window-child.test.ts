import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join, resolve } from 'node:path'
import { test, type TestContext } from 'node:test'
import { stop } from 'esbuild'
import { observeSpawnedChildren, type CapturedChildRetirement } from './fixtures/user-raycast-child-retirement.ts'
// @ts-expect-error First-party private runtime builder.
import { buildUserRaycast } from '../scripts/user-raycast-build.mjs'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import { UserRaycastManager, type UserRaycastMessage } from '../src/user-raycast-manager.ts'
import type { UserRaycastWindowCloseProvider } from '../src/user-raycast-window-contract.ts'

const artifact = resolve('plugins/trusted-raycast/vendor/google-translate.tar')
const owner = Object.freeze({ webContentsId: 814 })
const options = Object.freeze({ clearRootSearch: true, popToRootType: 'immediate' as const })

async function fixture(t: TestContext, mode: 'view' | 'no-view' | 'menu-bar', code: (root: string) => string, closeMainWindow?: UserRaycastWindowCloseProvider) {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-raycast-window-child-'))
  const source = join(root, 'source'), runtime = join(root, 'runtime')
  const install = new UserRaycastInstall(join(root, 'installed')), messages: UserRaycastMessage[] = [], errors: Error[] = []
  const children = observeSpawnedChildren(t), retirements = new Set<CapturedChildRetirement>()
  let manager!: UserRaycastManager
  t.after(async () => {
    try {
      await manager?.close()
      for (const receipt of retirements) receipt.assertRetired()
      rmSync(root, { recursive: true, force: true })
      assert.equal(existsSync(root), false, 'The exact temporary fixture root is removed')
      for (const receipt of retirements) t.diagnostic(`Retired owned effect fixture child: ${receipt.pid}`)
      t.diagnostic(`Removed owned effect fixture root: ${basename(root)}`)
    } finally { await stop() }
  })
  await buildUserRaycast(runtime)
  mkdirSync(source)
  if (mode === 'menu-bar') writeFileSync(join(source, 'icon.png'), readFileSync(resolve('assets/icon.png')))
  writeFileSync(join(source, 'package.json'), JSON.stringify({ name: 'window-close-fixture', title: 'Window Close Fixture', commands: [{ name: 'run', mode }] }))
  writeFileSync(join(source, 'run.js'), code(root))
  const candidate = install.prepare(source, 'run'); install.approve(candidate.digest); install.enable()
  manager = new UserRaycastManager({ install, runtime, nodePath: process.execPath, artifact,
    onMessage: (_actualOwner, message) => { messages.push(message) },
    onError: (_actualOwner, error) => errors.push(error),
    onSession: () => { if (manager.childPid) retirements.add(children.capture(manager.childPid)) },
    presentHud: async () => ({ closed: Promise.resolve(), close: () => {} }),
    ...(closeMainWindow ? { closeMainWindow } : {}),
  })
  return { root, source, runtime, install, candidate, manager, messages, errors }
}

const closeCode = (root: string, requested = options, name = 'continued') => `const fs=require('node:fs'),api=require('@raycast/api');global.fetch=()=>{throw Error('Network prohibited')};exports.default=async()=>{try{await api.closeMainWindow(${JSON.stringify(requested)});fs.writeFileSync(${JSON.stringify(join(root, name))},'continued');await api.showHUD('Close Accepted')}catch(error){fs.writeFileSync(${JSON.stringify(join(root, name))},'error:'+error.message);await api.showHUD('Close Failed')}}`
const until = async (f: Awaited<ReturnType<typeof fixture>>, predicate: () => boolean, message: string) => {
  const deadline = Date.now() + 5000
  while (!predicate() && Date.now() < deadline) await new Promise(resolve => setTimeout(resolve, 10))
  assert.ok(predicate(), `${message}; messages: ${JSON.stringify(f.messages)}`)
}

test('the real child awaits the exact host acknowledgement and close provider before continuing', { timeout: 30000 }, async t => {
  const importedName = 'continued'
  const providerReady = Promise.withResolvers<void>(), providerApplied = Promise.withResolvers<void>(), closeProvider = Promise.withResolvers<void>()
  const f = await fixture(t, 'no-view', root => closeCode(root), async (actualOwner, origin, request, current, signal, applyCloseOptions) => {
    assert.equal(actualOwner.webContentsId, owner.webContentsId)
    assert.equal(current(), true); assert.equal(signal.aborted, false)
    assert.deepEqual(request, options); assert.equal((origin as { launchType: string }).launchType, 'userInitiated')
    providerReady.resolve()
    await applyCloseOptions()
    providerApplied.resolve()
    await closeProvider.promise
  })
  t.after(() => closeProvider.resolve())
  const manager = f.manager
  const opening = manager.start(owner)
  await opening
  await until(f, () => f.messages.some(message => message.type === 'window-close' || message.type === 'outcome'), 'The SDK close request or outcome arrives')
  const first = f.messages.find(message => message.type === 'window-close' || message.type === 'outcome')!
  assert.equal(first.type, 'window-close', `SDK close must reach the host before command completion`)
  assert.equal(first.windowRequestId, 'window-1')
  assert.deepEqual(first.windowOptions, options)
  assert.equal(existsSync(join(f.root, importedName)), false, 'The child is held at the awaited window close')
  await manager.send(owner, { sessionId: first.sessionId, revision: first.revision, eventId: 'window-close', kind: 'windowApplied', windowRequestId: first.windowRequestId!, disposition: 'applied' })
  await providerApplied.promise
  assert.equal(existsSync(join(f.root, importedName)), false, 'The child also waits for the Host closer to finish')
  closeProvider.resolve()
  await until(f, () => f.messages.some(message => message.type === 'outcome'), 'Command outcome arrives after the close provider settles')
  assert.equal(existsSync(join(f.root, importedName)), true)
  assert.equal(await (await import('node:fs/promises')).readFile(join(f.root, importedName), 'utf8'), 'continued')
  assert.deepEqual(f.errors, [])
  await providerReady.promise
})

function findAction(root: unknown, title: string): { eventId: string } | undefined {
  if (!root || typeof root !== 'object') return
  const node = root as { props?: { title?: string; actionEventId?: string }; children?: unknown[] }
  if (node.props?.title === title && typeof node.props.actionEventId === 'string') return { eventId: node.props.actionEventId }
  for (const child of node.children ?? []) { const found = findAction(child, title); if (found) return found }
}

test('a suspended caller resumes its view action after the close acknowledgement and provider finish', { timeout: 30000 }, async t => {
  const suspended = { clearRootSearch: false, popToRootType: 'suspended' as const }, marker = 'suspended-result'
  const gate = Promise.withResolvers<void>(), applied = Promise.withResolvers<void>()
  const f = await fixture(t, 'view', root => `const React=require('react'),api=require('@raycast/api'),fs=require('node:fs');global.fetch=()=>{throw Error('Network prohibited')};exports.default=()=>{const [text,setText]=React.useState('Ready');return React.createElement(api.Detail,{markdown:text,actions:React.createElement(api.ActionPanel,null,React.createElement(api.Action,{title:'Close Window',onAction:async()=>{await api.closeMainWindow(${JSON.stringify(suspended)});fs.writeFileSync(${JSON.stringify(join(root, marker))},'continued');setText('Suspended Continued')}}))})}`,
    async (_owner, origin, request, current, signal, apply) => {
      assert.equal((origin as { launchType: string }).launchType, 'userInitiated'); assert.deepEqual(request, suspended); assert.equal(current(), true); assert.equal(signal.aborted, false)
      await apply(); applied.resolve(); await gate.promise
    })
  t.after(() => gate.resolve())
  await f.manager.start(owner)
  const ready = f.messages.find(message => message.type === 'ready')!
  const action = findAction(ready.root, 'Close Window')
  assert.ok(action, 'The real view child publishes its user action')
  await f.manager.send(owner, { kind: 'action', eventId: action.eventId, revision: ready.revision, sessionId: ready.sessionId })
  await until(f, () => f.messages.some(message => message.type === 'window-close'), 'Suspended close request arrives')
  const frame = f.messages.find(message => message.type === 'window-close')!
  assert.deepEqual(frame.windowOptions, suspended)
  await f.manager.send(owner, { sessionId: frame.sessionId, revision: frame.revision, eventId: 'window-close', kind: 'windowApplied', windowRequestId: frame.windowRequestId!, disposition: 'applied' })
  await applied.promise
  assert.equal(existsSync(join(f.root, marker)), false)
  gate.resolve()
  await until(f, () => f.messages.some(message => message.type === 'patch' && JSON.stringify(message.root).includes('Suspended Continued')), 'Suspended caller continues after close')
  assert.equal(await (await import('node:fs/promises')).readFile(join(f.root, marker), 'utf8'), 'continued')
  const outcome = () => f.messages.find(message => message.type === 'outcome' && message.eventId === action.eventId)
  await until(f, () => outcome() !== undefined, 'The suspended action finishes after updating the view')
  assert.equal(outcome()?.succeeded, true, 'The suspended action succeeds')
  assert.equal(f.manager.childPid !== undefined, true, 'The suspended view actor remains alive')
})

test('a provider rejection reaches the child as a caught failure instead of a successful close', { timeout: 30000 }, async t => {
  const marker = 'provider-rejection'
  const f = await fixture(t, 'no-view', root => closeCode(root, options, marker), async (_owner, _origin, _request, _current, _signal, apply) => {
    await apply(); throw Error('Controlled window close failure')
  })
  await f.manager.start(owner)
  await until(f, () => f.messages.some(message => message.type === 'window-close' || message.type === 'outcome'), 'The child requests a window close')
  const frame = f.messages.find(message => message.type === 'window-close')!
  assert.ok(frame)
  await f.manager.send(owner, { sessionId: frame.sessionId, revision: frame.revision, eventId: 'window-close', kind: 'windowApplied', windowRequestId: frame.windowRequestId!, disposition: 'applied' })
  await until(f, () => f.messages.some(message => message.type === 'outcome'), 'Caught provider failure finishes the child command')
  assert.match(await (await import('node:fs/promises')).readFile(join(f.root, marker), 'utf8'), /^error:/u)
  assert.equal(f.messages.some(message => message.type === 'toast' && message.title === 'Close Accepted'), false)
})

test('background no-view commands cannot reach the close provider or publish a close request', { timeout: 30000 }, async t => {
  let providerCalls = 0
  const marker = 'background-result'
  const f = await fixture(t, 'no-view', root => closeCode(root, options, marker), async () => { providerCalls++ })
  await f.manager.start(owner, { launchType: 'background' })
  await until(f, () => f.messages.some(message => message.type === 'outcome'), 'Background command rejects window close and completes')
  assert.equal(providerCalls, 0)
  assert.equal(f.messages.some(message => message.type === 'window-close'), false)
  assert.match(await (await import('node:fs/promises')).readFile(join(f.root, marker), 'utf8'), /^error:/u)
})

test('menu-bar commands cannot close the main window through the native provider', { timeout: 30000 }, async t => {
  let providerCalls = 0
  const marker = 'menu-bar-rejection'
  const f = await fixture(t, 'menu-bar', root => `
    const React = require('react'), api = require('@raycast/api'), fs = require('node:fs')
    global.fetch = () => { throw Error('Network prohibited') }
    const resultFile = ${JSON.stringify(join(root, marker))}
    function publish(result) {
      // The parent watches for this file, so publish it only after the write finishes.
      fs.writeFileSync(resultFile + '.tmp', result)
      fs.renameSync(resultFile + '.tmp', resultFile)
    }
    exports.default = () => {
      React.useEffect(() => {
        api.closeMainWindow(${JSON.stringify(options)}).then(() => publish('success'), error => publish('error:' + error.message))
      }, [])
      return React.createElement(api.MenuBarExtra, { title: 'Menu Fixture' })
    }
  `, async () => { providerCalls++ })
  await f.manager.start(owner)
  await until(f, () => existsSync(join(f.root, marker)), 'Menu-bar close request is refused')
  assert.match(await (await import('node:fs/promises')).readFile(join(f.root, marker), 'utf8'), /^error:/u)
  assert.equal(providerCalls, 0)
  assert.equal(f.messages.some(message => message.type === 'window-close'), false)
})

test('owner close aborts a pending close handshake and a late acknowledgement cannot resume the child', { timeout: 30000 }, async t => {
  let signal: AbortSignal | undefined
  const started = Promise.withResolvers<void>(), marker = 'late-ack-result'
  const f = await fixture(t, 'no-view', root => closeCode(root, options, marker), async (_owner, _origin, _request, _current, currentSignal, apply) => {
    signal = currentSignal; started.resolve(); await apply()
  })
  await f.manager.start(owner)
  await until(f, () => f.messages.some(message => message.type === 'window-close'), 'Pending close request is captured')
  const frame = f.messages.find(message => message.type === 'window-close')!
  await started.promise
  await f.manager.closeOwner(owner)
  assert.equal(signal?.aborted, true)
  assert.throws(() => f.manager.send(owner, { sessionId: frame.sessionId, revision: frame.revision, eventId: 'window-close', kind: 'windowApplied', windowRequestId: frame.windowRequestId!, disposition: 'applied' }), /stale/u)
  assert.equal(existsSync(join(f.root, marker)), false, 'A stale acknowledgement cannot continue command code')
})
