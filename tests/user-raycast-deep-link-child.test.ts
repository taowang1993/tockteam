import assert from 'node:assert/strict'
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { test } from 'node:test'
import { runInNewContext } from 'node:vm'
import ts from 'typescript'
// @ts-expect-error Existing first-party fake-Main binding proof helper.
import { commandLinkMainBinding } from '../scripts/user-raycast-deep-link-proof.mjs'
import { parseUserRaycastDeepLink } from '../src/user-raycast-deep-link.ts'
import type { UserRaycastCommandLaunch } from '../src/user-raycast-launch.ts'
import type { UserRaycastMessage } from '../src/user-raycast-manager.ts'
import { UserRaycastInstallCatalog } from '../src/user-raycast-catalog.ts'
import { commandOwnerFixture } from './fixtures/user-raycast-command-owner.ts'

const definitions = [
  { name: 'query', type: 'text', required: true },
  { name: 'secret', type: 'password', required: true },
  { name: 'category', type: 'dropdown', required: true, data: [{ title: 'Code', value: 'code' }, { title: 'Writing', value: 'writing' }] },
]
const values = { query: '  query 雪  ', secret: 'Fixture Only Password', category: 'code' }
const fallbackText = '  fallback 雪  '

async function fixture(t: Parameters<typeof commandOwnerFixture>[0]) {
  const f = await commandOwnerFixture(t, "exports.default=()=>React.createElement(api.List,null,React.createElement(api.List.Item,{title:'Preserved Primary'}))", 'view', {}, 'owner-fixture')
  const catalog = new UserRaycastInstallCatalog({ root: join(f.root, 'catalog'), legacyRoot: join(f.root, 'installed') })
  const source = join(f.root, 'deep-link-target')
  mkdirSync(source)
  writeFileSync(join(source, 'package.json'), JSON.stringify({ name: 'owner-fixture', author: 'Fixture Author', title: 'Deep Link Proof', commands: [
    { name: 'source', mode: 'view' }, { name: 'view', mode: 'view', arguments: definitions },
    { name: 'background', mode: 'no-view', arguments: definitions }, { name: 'menu', mode: 'menu-bar', arguments: definitions },
  ] }))
  const check = (launchType: string) => `if(props.launchType!==${JSON.stringify(launchType)}||JSON.stringify(props.arguments)!==${JSON.stringify(JSON.stringify(values))}||props.fallbackText!==${JSON.stringify(fallbackText)})throw Error('Deep-link inputs changed')`
  writeFileSync(join(source, 'source.js'), "const React=require('react'),api=require('@raycast/api');global.fetch=()=>{throw Error('Network prohibited')};exports.default=()=>React.createElement(api.List,null,React.createElement(api.List.Item,{title:'Preserved Primary'}))")
  writeFileSync(join(source, 'view.js'), `const React=require('react'),api=require('@raycast/api');global.fetch=()=>{throw Error('Network prohibited')};exports.default=function View(props){${check('userInitiated')};return React.createElement(api.List,null,React.createElement(api.List.Item,{id:'deep-link-proof',title:'Deep Link View Accepted'}))}`)
  writeFileSync(join(source, 'background.js'), `const api=require('@raycast/api');global.fetch=()=>{throw Error('Network prohibited')};exports.default=async function Background(props){${check('background')};await api.updateCommandMetadata({subtitle:'Deep Link Background Accepted'})}`)
  writeFileSync(join(source, 'menu.js'), `const React=require('react'),api=require('@raycast/api');global.fetch=()=>{throw Error('Network prohibited')};exports.default=function Menu(props){${check('userInitiated')};return React.createElement(api.MenuBarExtra,{title:'Deep Link Menu Accepted'})}`)
  copyFileSync(resolve('assets/icon.png'), join(source, 'icon.png'))
  const candidate = f.install.prepare(source, 'source')
  f.install.approve(candidate.digest); f.install.enable()

  // Keep a second enabled install with the same extension slug to prove exact author resolution.
  const alternateSource = join(f.root, 'alternate-target')
  mkdirSync(alternateSource)
  writeFileSync(join(alternateSource, 'package.json'), JSON.stringify({ name: 'owner-fixture', author: 'Other Author', title: 'Must Not Run', commands: [{ name: 'view', mode: 'view' }] }))
  writeFileSync(join(alternateSource, 'view.js'), "throw Error('Wrong extension namespace was imported')")
  const alternate = await catalog.prepare(alternateSource, 'view')
  const alternateInstall = await catalog.approve(alternate.digest)
  alternateInstall.install.enable()
  await catalog.select(alternateInstall.id, alternate.digest)

  const state = { visible: false, focused: false, showCount: 0, prepareCount: 0, onQuestion: () => {}, dialogs: [] as Array<{ parent: unknown; options: Record<string, unknown> }>, decisions: [] as Array<() => Promise<{ response: number }>> }
  const window = { webContents: { id: 61, isDestroyed: () => false }, isDestroyed: () => false,
    isVisible: () => state.visible, isFocused: () => state.focused }
  const context = {
    UserRaycastCommandLaunchError: (await import('../src/user-raycast-launch.ts')).UserRaycastCommandLaunchError,
    quitting: false, trustedRaycastDenyEffectsProofEnabled: false, userRaycastSourceBusy: false,
    userRaycastCatalog: catalog, userRaycast: f.owner, userRaycastSelection: { busy: false, preferencesOpen: false },
    launcherController: {
      prepare: async (current: () => boolean) => { state.prepareCount++; assert.equal(current(), true); return window },
      show: async (current: () => boolean) => { assert.equal(current(), true); state.visible = true; state.focused = true; state.showCount++ },
      retainForDialog: (ownerId: number) => { assert.equal(ownerId, 61); let released = false; return () => { released = true; assert.equal(released, true) } },
    },
    launcherOwnerGeneration: 1, launcherOwnerReady: Promise.resolve(),
    BrowserWindow: { getAllWindows: () => [window] }, launcherWindowRegistry: { roleOf: (candidate: unknown) => candidate === window ? 'launcher' : undefined },
    resolveUserRaycastDeepLinkTarget: (await import('../src/user-raycast-deep-link-target.ts')).resolveUserRaycastDeepLinkTarget,
    userRaycastLinkWindow: undefined,
    dialog: { showMessageBox: async (parent: unknown, options: Record<string, unknown>) => {
      state.dialogs.push({ parent, options }); state.onQuestion(); const decision = state.decisions.shift(); return decision ? decision() : { response: 1 }
    } },
    restoreUserRaycastMenus: f.restoreMenus,
  }
  const openSource = ts.transpileModule(`${commandLinkMainBinding('openUserRaycastDeepLink')}\nopenUserRaycastDeepLink`, { compilerOptions: { target: ts.ScriptTarget.ES2024 } }).outputText
  const open = runInNewContext(openSource, Object.assign(context, { Error })) as (intent: UserRaycastCommandLaunch, signal: AbortSignal) => Promise<void>
  const link = (command: string, launchType: 'userInitiated' | 'background' = 'userInitiated') => {
    const query = new URLSearchParams({ arguments: JSON.stringify(values), fallbackText, launchType })
    return parseUserRaycastDeepLink(`tockteam://extensions/Fixture%20Author/owner-fixture/${command}?${query}`)!
  }
  return { ...f, catalog, context, open, link, state, candidate, window, managementId: alternateInstall.id }
}

function assertPasswordNotPublished(messages: readonly UserRaycastMessage[]): void {
  const wire = JSON.stringify(messages)
  assert.equal(wire.includes(values.secret), false)
}

test('a view link resolves the exact author, keeps the approved primary, normalizes view mode, and starts the real child with private values', { timeout: 30000 }, async t => {
  const f = await fixture(t)
  await f.open(f.link('view', 'background'), new AbortController().signal)
  const first = await f.wait(message => message.type === 'ready' || message.type === 'error')
  assert.equal(first.type, 'ready', first.type === 'error' ? first.message : '')
  assert.match(JSON.stringify(first.root), /Deep Link View Accepted/)
  assert.equal((first.root as { props: { searchText: string } }).props.searchText, fallbackText)
  assert.equal(f.state.prepareCount, 1); assert.equal(f.state.showCount, 1)
  assert.equal(f.catalog.selected().id, f.managementId)
  assert.equal(f.install.launchInfo()!.command, 'source')
  assert.equal(f.install.launchInfo()!.digest, f.candidate.digest)
  assert.equal(f.nativeCalls(), 0); assert.deepEqual(f.errors, [])
  assertPasswordNotPublished(f.messages)
})

test('a background no-view link starts its real child without showing or forwarding a view', { timeout: 30000 }, async t => {
  const f = await fixture(t)
  await f.open(f.link('background', 'background'), new AbortController().signal)
  const result = await f.waitRuntime(message => message.type === 'metadata' && message.subtitle === 'Deep Link Background Accepted')
  assert.equal(result.type, 'metadata'); assert.equal(result.command, 'background')
  assert.equal(f.state.prepareCount, 1); assert.equal(f.state.showCount, 0)
  assert.equal(f.messages.some(message => message.type === 'ready'), false)
  assert.equal(f.catalog.selected().id, f.managementId); assert.equal(f.install.launchInfo()!.command, 'source')
  assert.equal(f.nativeCalls(), 0); assert.deepEqual(f.errors, [])
  assertPasswordNotPublished(f.messages)
})

test('a menu link does not import or save before Yes, then starts and saves only the reviewed exact inputs', { timeout: 30000 }, async t => {
  const f = await fixture(t), no = Promise.withResolvers<{ response: number }>(), yes = Promise.withResolvers<{ response: number }>()
  const firstQuestion = Promise.withResolvers<void>(), secondQuestion = Promise.withResolvers<void>()
  f.state.onQuestion = () => { firstQuestion.resolve() }
  f.state.decisions.push(() => no.promise)
  const declined = f.open(f.link('menu'), new AbortController().signal)
  let accepted: Promise<void> | undefined
  void declined.catch(() => {})
  try {
    await Promise.race([firstQuestion.promise, declined.then(() => { throw Error('Menu confirmation did not open') })])
    const question = f.state.dialogs[0]!
    assert.equal(question.parent, f.window)
    assert.equal(f.managers.length, 0); assert.equal(f.install.menuRecords().length, 0)
    assert.equal(JSON.stringify(question.options).includes(values.secret), false)
    assert.equal(JSON.stringify(question.options).includes(fallbackText), false)
    no.resolve({ response: 1 }); await declined
    assert.equal(f.managers.length, 0); assert.equal(f.install.menuRecords().length, 0)

    f.state.decisions.push(() => yes.promise)
    f.state.onQuestion = () => { secondQuestion.resolve() }
    accepted = f.open(f.link('menu'), new AbortController().signal)
    void accepted.catch(() => {})
    await Promise.race([secondQuestion.promise, accepted.then(() => { throw Error('Second menu confirmation did not open') })])
    assert.equal(f.managers.length, 0); assert.equal(f.install.menuRecords().length, 0)
    yes.resolve({ response: 0 }); await accepted
    await f.waitRuntime(message => message.type === 'ready' && JSON.stringify(message.root).includes('raycast-menu-bar'))
    const saved = f.install.menuRecords().find(record => record.command === 'menu')
    assert.ok(saved)
    assert.deepEqual(saved.launch.arguments, values)
    assert.equal(saved.launch.fallbackText, fallbackText)
    assert.equal(f.catalog.selected().id, f.managementId); assert.equal(f.install.launchInfo()!.command, 'source')
    assert.equal(f.nativeCalls(), 0); assert.deepEqual(f.errors, [])
    assertPasswordNotPublished(f.messages)
  } finally { no.resolve({ response: 1 }); yes.resolve({ response: 1 }); await Promise.allSettled([declined, accepted]) }
})
