import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { chmodSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { isAbsolute, join, sep } from 'node:path'
import { test } from 'node:test'
import { runInNewContext } from 'node:vm'
import { userRaycastMenuButton } from '../src/user-raycast-menu.ts'
import { userRaycastMenuSymbol } from '../src/user-raycast-menu-symbol.ts'
import { UserRaycastIcon } from '../src/user-raycast-image-constants.ts'

// @ts-expect-error Packaged SDK Toast proof helpers are implemented in JavaScript.
const { createSdkToastMenuObserver, prepareSdkToastMenuProof, runSdkToastMenuProof } = await import('../scripts/raycast-sdk-toast-proof-scene.mjs')
const { JSDOM } = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))('jsdom')

type ObserverSnapshot = Readonly<{
  toastMutations: number
  matchingFeedbackMutations: number
  notificationMutations: number
  toastNodes: number
  matchingFeedbackNodes: number
  sameDocument: boolean
  overflow: boolean
}>
type Observer = Readonly<{ snapshot(): ObserverSnapshot; stop(): ObserverSnapshot }>

function observerFixture(body = '') {
  const dom = new JSDOM('<!doctype html><html><head></head><body>' + body + '</body></html>', { runScripts: 'outside-only' })
  const observer = dom.window.eval(`(${createSdkToastMenuObserver.toString()})()`) as Observer
  return { dom, document: dom.window.document, observer }
}

const observerFields = ['toastMutations', 'matchingFeedbackMutations', 'notificationMutations'] as const

test('SDK Toast Menu preparation creates one enabled menu-bar command and its owned icon', { timeout: 5000 }, async t => {
  const temporary = mkdtempSync(join(realpathSync(tmpdir()), 'tockteam-sdk-toast-menu-proof-'))
  chmodSync(temporary, 0o700)
  const root = realpathSync(temporary)
  assert.equal(root, temporary)
  const rootIdentity = lstatSync(root)
  const fixture = join(root, 'fixture'), userData = join(root, 'user-data')
  const assertPrivateRoot = (path: string) => {
    const stat = lstatSync(path)
    assert.equal(stat.isDirectory(), true)
    assert.equal(stat.isSymbolicLink(), false)
    if (process.getuid) assert.equal(stat.uid, process.getuid())
    assert.equal(stat.mode & 0o7777, 0o700)
    assert.equal(realpathSync(path), path)
  }
  t.after(() => {
    const current = lstatSync(root)
    assert.equal(current.dev, rootIdentity.dev)
    assert.equal(current.ino, rootIdentity.ino)
    assertPrivateRoot(root)
    rmSync(root, { recursive: true, force: false })
  })
  mkdirSync(fixture, { mode: 0o700 }); mkdirSync(userData, { mode: 0o700 })
  chmodSync(fixture, 0o700); chmodSync(userData, 0o700)
  assertPrivateRoot(root); assertPrivateRoot(fixture); assertPrivateRoot(userData)

  const prepared = await prepareSdkToastMenuProof(fixture, userData)
  const pkg = JSON.parse(readFileSync(join(fixture, 'package.json'), 'utf8'))
  assert.deepEqual(pkg.commands, [{ name: 'menu', title: 'Check Silent Menu Toast', mode: 'menu-bar', icon: 'assets/menu.png' }])
  assert.deepEqual(prepared.identity.commands, ['menu'])
  assert.equal(prepared.identity.extensionId, 'sdk-toast-proof')
  assert.match(prepared.identity.digest, /^[a-f0-9]{64}$/u)
  assert.equal(prepared.install.status().installed, true)
  assert.equal(prepared.install.status().enabled, true)
  const icon = join(fixture, 'assets/menu.png'), iconStat = lstatSync(icon)
  assert.equal(iconStat.isFile(), true)
  assert.equal(iconStat.isSymbolicLink(), false)
  assert.ok(iconStat.size > 0)
  assert.ok(readFileSync(icon).equals(readFileSync(join(fixture, 'icon.png'))))

  mkdirSync(prepared.support, { mode: 0o700 })
  const source = readFileSync(join(fixture, 'menu.js'), 'utf8')
  let loading = true, effectRegistered = 0
  const effects: (() => void)[] = []
  const React = {
    useState: (initial: boolean) => [loading ?? initial, (next: boolean) => { loading = next }],
    useRef: (current: unknown) => ({ current }),
    useEffect: (effect: () => void) => { effectRegistered++; effects.push(effect) },
    createElement: (type: unknown, props: Record<string, unknown>) => ({ type, props: { ...props }, children: [] }),
  }
  const api = { environment: { extensionName: 'sdk-toast-proof', commandName: 'menu', commandMode: 'menu-bar', launchType: 'userInitiated', supportPath: prepared.support },
    Icon: UserRaycastIcon, MenuBarExtra: 'MenuBarExtra', Toast: { Style: { Animated: 'Animated', Failure: 'Failure' } } }
  const fs = {
    realpathSync: (path: string) => { assert.equal(path, prepared.support); return realpathSync(path) },
    lstatSync: (path: string) => { assert.equal(path, prepared.support); return lstatSync(path) },
  }
  const path = { isAbsolute, sep }
  const timers = { setTimeout: () => { throw new Error('Deferred Toast effect must not run') } }
  const exports: { default?: () => { type: unknown; props: Record<string, unknown>; children: unknown[] } } = {}
  const requireStub = (name: string) => {
    if (name === 'node:assert/strict') return assert
    if (name === 'node:fs') return fs
    if (name === 'node:path') return path
    if (name === 'react') return React
    if (name === '@raycast/api') return api
    if (name === 'node:timers/promises') return timers
    throw new Error('Unexpected generated fixture import: ' + name)
  }
  const fixtureGlobal: Record<string, unknown> = {}
  runInNewContext(source, { exports, require: requireStub, process: { getuid: () => lstatSync(prepared.support).uid }, global: fixtureGlobal })
  assert.equal(typeof exports.default, 'function')
  const loadingElement = exports.default!()
  assert.equal(loadingElement.type, api.MenuBarExtra)
  assert.equal(loadingElement.props.isLoading, true)
  assert.equal(userRaycastMenuSymbol(loadingElement.props.icon), 'circle')
  const menuRoot = (element: typeof loadingElement) => ({ type: 'root', props: {}, children: [{ type: 'raycast-menu-bar',
    props: { title: element.props.title, tooltip: '', icon: element.props.icon, isLoading: element.props.isLoading }, children: [] }] })
  assert.equal(userRaycastMenuButton(menuRoot(loadingElement)), undefined)
  loading = false
  const settledElement = exports.default!()
  assert.equal(settledElement.props.title, 'Silent Menu Toast')
  assert.equal(settledElement.props.icon, api.Icon.Circle)
  assert.equal(settledElement.props.isLoading, false)
  assert.equal(userRaycastMenuButton(menuRoot(settledElement))?.title, 'Silent Menu Toast')
  assert.equal(userRaycastMenuSymbol(settledElement.props.icon), 'circle')
  assert.equal(effectRegistered, 2)
  assert.equal(effects.length, 2, 'useEffect callbacks are registered but never invoked')
  assert.equal(typeof fixtureGlobal.fetch, 'function')
})

test('SDK Toast Menu observer ignores unrelated hidden attributes', t => {
  const { dom, document, observer } = observerFixture()
  t.after(() => { observer.stop(); dom.window.close() })
  const baseline = observer.snapshot()
  assert.equal(baseline.sameDocument, true)
  assert.equal(baseline.overflow, false)
  for (const key of observerFields) assert.equal(baseline[key], 0)
  document.body.setAttribute('hidden', '')
  const after = observer.snapshot()
  assert.equal(after.sameDocument, true)
  assert.equal(after.overflow, false)
  for (const key of observerFields) assert.equal(after[key], 0)
  assert.equal(after.toastNodes, 0)
  assert.equal(after.matchingFeedbackNodes, 0)
})

test('SDK Toast Menu observer counts a toast appended, updated, and removed in one turn', t => {
  const { dom, document, observer } = observerFixture()
  t.after(() => { observer.stop(); dom.window.close() })
  const article = document.createElement('article')
  article.setAttribute('data-toast-id', 'transient-toast')
  document.body.append(article)
  article.setAttribute('data-toast-id', 'updated-transient-toast')
  article.remove()

  const result = observer.snapshot()
  assert.equal(result.sameDocument, true)
  assert.equal(result.overflow, false)
  assert.ok(result.toastMutations > 0)
  assert.equal(result.notificationMutations, 0)
  assert.equal(result.toastNodes, 0)
  assert.equal(result.matchingFeedbackMutations, 0)
  assert.equal(result.matchingFeedbackNodes, 0)
})

test('SDK Toast Menu observer counts matching live-region text that appears and clears in one turn', t => {
  const { dom, document, observer } = observerFixture()
  t.after(() => { observer.stop(); dom.window.close() })
  const status = document.createElement('div')
  status.setAttribute('role', 'status')
  document.body.append(status)
  status.textContent = 'Menu Toast Must Stay Hidden'
  status.textContent = ''

  const result = observer.snapshot()
  assert.equal(result.sameDocument, true)
  assert.equal(result.overflow, false)
  assert.ok(result.matchingFeedbackMutations > 0, 'the transient feedback must be counted even though it is gone at snapshot time')
  assert.equal(result.notificationMutations, 0)
  assert.equal(result.toastMutations, 0)
  assert.equal(result.matchingFeedbackNodes, 0)
  assert.equal(result.toastNodes, 0)
})

test('SDK Toast Menu observer stops counting mutations after disconnect', t => {
  const { dom, document, observer } = observerFixture()
  t.after(() => dom.window.close())
  const stopped = observer.stop()
  const before = Object.fromEntries(observerFields.map(key => [key, stopped[key]]))
  const article = document.createElement('article')
  article.setAttribute('data-toast-id', 'after-disconnect')
  document.body.append(article)
  const after = observer.snapshot()
  assert.deepEqual(Object.fromEntries(observerFields.map(key => [key, after[key]])), before)
  assert.equal(after.toastNodes, 1)
})

test('SDK Toast Menu observer reports when the observed document root is replaced', t => {
  const { dom, document, observer } = observerFixture()
  t.after(() => { observer.stop(); dom.window.close() })
  const replacement = document.createElement('html')
  replacement.innerHTML = '<head></head><body><p>Replacement</p></body>'
  document.documentElement.replaceWith(replacement)
  assert.equal(observer.snapshot().sameDocument, false)
})

test('SDK Toast Menu observer marks excessive mutation churn as inconclusive', t => {
  const { dom, document, observer } = observerFixture()
  t.after(() => { observer.stop(); dom.window.close() })
  for (let i = 0; i < 4097; i++) document.body.setAttribute('data-proof-churn', String(i))
  assert.equal(observer.snapshot().overflow, true)
})

test('SDK Toast Menu observer ignores idempotent hidden writes to the empty notification region', t => {
  const { dom, document, observer } = observerFixture('<section aria-label="Extension Notifications" hidden></section>')
  t.after(() => { observer.stop(); dom.window.close() })
  document.querySelector('section').hidden = true
  const result = observer.snapshot()
  assert.equal(result.notificationMutations, 0)
  assert.equal(result.toastMutations, 0)
})

test('SDK Toast Menu proof rejects changes in the notification region', async t => {
  const { dom, document, observer } = observerFixture('<section aria-label="Extension Notifications" hidden></section>')
  t.after(() => dom.window.close())
  document.querySelector('section').textContent = 'Unexpected Notification'
  assert.ok(observer.snapshot().notificationMutations > 0)
  let disposed = false
  const page = { evaluateHandle: async () => ({
    evaluate: async (fn: (value: Observer) => unknown) => fn(observer),
    dispose: async () => { disposed = true },
  }) }
  await assert.rejects(runSdkToastMenuProof(page, { fixtures: {},
    phase: () => assert.fail('The dirty observer must be rejected before starting a command'),
    activeChildren: () => [], shot: async () => {}, signal: new AbortController().signal,
  }), /notificationMutations/u)
  assert.equal(disposed, true)
})

test('SDK Toast Menu proof releases the loading command before requiring its settled button', { timeout: 25000 }, async t => {
  const root = mkdtempSync(join(realpathSync(tmpdir()), 'tockteam-sdk-toast-menu-proof-'))
  chmodSync(root, 0o700)
  const rootIdentity = lstatSync(root)
  t.after(() => {
    const current = lstatSync(root)
    assert.equal(current.dev, rootIdentity.dev)
    assert.equal(current.ino, rootIdentity.ino)
    assert.equal(realpathSync(root), root)
    rmSync(root, { recursive: true, force: false })
  })
  const fixture = join(root, 'fixture'), userData = join(root, 'user-data')
  mkdirSync(fixture, { mode: 0o700 }); mkdirSync(userData, { mode: 0o700 })
  const fixtures = await prepareSdkToastMenuProof(fixture, userData)
  mkdirSync(fixtures.support, { recursive: true, mode: 0o700 })
  const marker = 'Continue Owned Toast\n'
  const completion = { originalHandle: true, shown: true, updated: true, hidden: true, callbacks: 0 }
  for (const name of ['menu-ready', 'show-ready', 'update-ready']) writeFileSync(join(fixtures.support, name), marker)
  writeFileSync(join(fixtures.support, 'menu-toast.json'), JSON.stringify(completion) + '\n')
  let opened = false, disposed = false
  const saved = { command: 'menu', digest: fixtures.identity.digest, launch: {} }
  const settled = { ...saved, button: { title: 'Silent Menu Toast', tooltip: '', icon: 'circle-16' } }
  fixtures.install = { menuRecords: () => existsSync(join(fixtures.support, 'release-hide')) ? [settled] : [saved] }
  const { dom, observer } = observerFixture()
  t.after(() => { observer.stop(); dom.window.close() })
  const page = {
    evaluateHandle: async () => ({ evaluate: async (fn: (value: Observer) => unknown) => fn(observer), dispose: async () => { disposed = true } }),
    locator: () => ({ fill: async () => {}, waitFor: async () => {}, press: async () => { opened = true } }),
  }
  const captures: string[] = []
  const result = await runSdkToastMenuProof(page, { fixtures, phase: () => {},
    activeChildren: () => opened && !existsSync(join(fixtures.support, 'release-hide')) ? [123] : [],
    shot: async (name: string) => {
      assert.equal(existsSync(join(fixtures.support, 'release-show')), true)
      assert.equal(existsSync(join(fixtures.support, 'release-hide')), false)
      captures.push(name)
    }, signal: new AbortController().signal,
  })
  assert.deepEqual(result.readyMenu, saved)
  assert.deepEqual(result.savedMenu, settled)
  assert.deepEqual(captures, ['packaged-sdk-toast-menu-show-suppressed.png', 'packaged-sdk-toast-menu-update-suppressed.png'])
  assert.equal(result.ownerRetiredNormally, true)
  assert.equal(disposed, true)
})
