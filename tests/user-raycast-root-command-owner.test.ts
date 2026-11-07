import assert from 'node:assert/strict'
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { test } from 'node:test'
import { runInNewContext } from 'node:vm'
import ts from 'typescript'
// @ts-expect-error First-party unchanged Main binding helper.
import { rootSearchMainBindings } from '../scripts/user-raycast-root-search-proof.mjs'
import { LauncherActionStore, launcherActionCompletion } from '../src/launcher-actions.ts'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import { createUserRaycastLauncherSearch, USER_RAYCAST_SEARCH_HANDLER, USER_RAYCAST_FALLBACK_HANDLER } from '../src/user-raycast-launcher-search.ts'
import { USER_RAYCAST_SHORTCUT_HANDLER } from '../src/launcher-command-shortcut-intents.ts'
import { commandOwnerFixture } from './fixtures/user-raycast-command-owner.ts'

test('an explicit installed command launches independently of management selection with exact inputs', { timeout: 20000 }, async t => {
  const f = await commandOwnerFixture(t, "throw Error('The management selection must never run')")
  const source = join(f.root, 'root-source'); mkdirSync(source); copyFileSync(resolve('assets/icon.png'), join(source, 'icon.png'))
  const commands = ['view', 'no-view', 'menu-bar'].map((mode, index) => ({ name: 'target-' + index, mode, arguments: [{ name: 'query', type: 'text', required: true }, { name: 'secret', type: 'password' }, { name: 'category', type: 'dropdown', data: [{ value: 'notes' }] }] }))
  writeFileSync(join(source, 'package.json'), JSON.stringify({ name: 'root-command-fixture', title: 'Root Command Fixture', commands }))
  const values = { query: '  Étude 李 🙂  ', secret: 'Not a Real Password', category: 'notes' }
  for (const command of commands) writeFileSync(join(source, command.name + '.js'), `const React=require('react'),api=require('@raycast/api');global.fetch=()=>{throw Error('Network prohibited')};exports.default=${command.mode === 'no-view' ? 'async ' : ''}props=>{if(JSON.stringify(props.arguments)!==${JSON.stringify(JSON.stringify(values))}||props.launchType!=='userInitiated'||props.launchContext!==undefined||props.fallbackText!==undefined)throw Error('Wrong root command inputs');${command.mode === 'no-view' ? "await api.updateCommandMetadata({subtitle:'Root Input Received'});" : `return React.createElement(api.${command.mode === 'menu-bar' ? 'MenuBarExtra' : 'List'},${command.mode === 'menu-bar' ? "{title:'Root Menu'}" : "null,React.createElement(api.List.Item,{title:'Root View'})"});`}}`)
  const catalog = f.catalog, selected = await catalog.prepare(source, commands[0]!.name), applied = await catalog.approve(selected.digest), install = applied.install
  install.enable(); await catalog.select('legacy', f.selected.digest)
  const provider = createUserRaycastLauncherSearch(() => catalog)
  const sourceCode = ts.transpileModule(`(${rootSearchMainBindings('execute')})`, { compilerOptions: { target: ts.ScriptTarget.ES2024 } }).outputText
  const execute = runInNewContext(sourceCode, { USER_RAYCAST_SEARCH_HANDLER, USER_RAYCAST_SHORTCUT_HANDLER, launcherActionCompletion, userRaycastSearch: provider, userRaycast: f.owner, userRaycastSelection: { busy: false }, userRaycastSourceBusy: false, quitting: false, restoreUserRaycastMenus: f.restoreMenus, assertDesktopPresentationAllowed() {} })
  const store = new LauncherActionStore({ execute }), actionOwner = { role: 'launcher' as const, webContentsId: 61 }
  for (const command of commands) {
    const row = (await provider.loadIndexedItems()).find(row => row.id.endsWith(':' + command.name))!
    const published = store.publish({ items: [row], owner: actionOwner })
    await store.invoke({ owner: actionOwner, actionId: published.items[0]!.defaultAction.actionId, commandInput: { arguments: values } })
    if (command.mode === 'no-view') await f.waitRuntime(message => message.type === 'metadata' && message.extensionId === selected.extensionId && message.command === command.name)
    else await f.waitRuntime(message => message.type === 'ready' && message.extensionId === selected.extensionId)
    await f.owner.close()
    assert.equal(f.install.launchInfo()!.command, 'source'); assert.equal(install.launchInfo()!.command, commands[0]!.name)
  }
  assert.equal(install.menuRecords()[0]?.command, commands[2]!.name)
  assert.equal(f.nativeCalls(), 0); assert.deepEqual(f.errors, [])
  const before = f.managers.length; install.disable()
  await assert.rejects(f.owner.startInstalledCommand({ webContentsId: 61 }, install, commands[0]!.name, { arguments: values }, selected.digest), /disabled|enabled|available|approved/i)
  assert.equal(f.managers.length, before)
})

test('closing a launcher cancels a queued menu intent before saving inputs or importing its command', { timeout: 20000 }, async t => {
  const f = await commandOwnerFixture(t, "exports.default=()=>React.createElement(api.MenuBarExtra,{title:'Held Menu',isLoading:true})", 'menu-bar')
  await f.open()
  const source = join(f.root, 'queued-source'); mkdirSync(source); copyFileSync(resolve('assets/icon.png'), join(source, 'icon.png'))
  writeFileSync(join(source, 'package.json'), JSON.stringify({ name: 'queued-root-menu', title: 'Queued Root Menu', commands: [{ name: 'menu', mode: 'menu-bar', arguments: [{ name: 'query', type: 'text' }] }] }))
  writeFileSync(join(source, 'menu.js'), "throw Error('A canceled queued command must not be imported')")
  const install = new UserRaycastInstall(join(f.root, 'queued-installed')), selected = install.prepare(source, 'menu'); install.approve(selected.digest); install.enable()
  const queued = f.owner.startInstalledCommand({ webContentsId: 61 }, install, 'menu', { arguments: { query: 'Never Save These Inputs' } }, selected.digest)
  void queued.catch(() => undefined)
  await new Promise<void>(resolve => setImmediate(resolve))
  assert.deepEqual(install.menuRecords(), []); assert.equal(f.managers.length, 1)
  f.loseWindow(); await f.owner.closeOwner({ webContentsId: 61 })
  await assert.rejects(queued, /cancelled/)
  assert.deepEqual(install.menuRecords(), []); assert.equal(f.managers.length, 1)
  assert.equal(f.owner.liveCommandCount, 1, 'The previously activated menu retains its independent lifetime')
  assert.equal(f.nativeCalls(), 0)
})

test('root fallback actions reach real view and no-view children without changing management or saved inputs', { timeout: 20000 }, async t => {
  const f = await commandOwnerFixture(t, "throw Error('The management command must not run')")
  const source = join(f.root, 'fallback-source'); mkdirSync(source)
  const commands = [{ name: 'view', mode: 'view' }, { name: 'run', mode: 'no-view', interval: '1m' }]
  writeFileSync(join(source, 'package.json'), JSON.stringify({ name: 'root-fallback-fixture', title: 'Root Fallback', commands: commands.map(command => ({ ...command, arguments: [{ name: 'query', type: 'text', required: true }] })) }))
  const input = { arguments: { query: 'Separate Argument' }, fallbackText: '  Original 李 🙂  ' }
  for (const command of commands) writeFileSync(join(source, `${command.name}.js`), `const React=require('react'),api=require('@raycast/api');global.fetch=()=>{throw Error('Network prohibited')};exports.default=${command.mode === 'no-view' ? 'async ' : ''}props=>{if(JSON.stringify(props.arguments)!==${JSON.stringify(JSON.stringify(input.arguments))}||props.fallbackText!==${JSON.stringify(input.fallbackText)}||props.launchType!=='userInitiated')throw Error('Wrong fallback input');${command.mode === 'view' ? "return React.createElement(api.List,null,React.createElement(api.List.Item,{id:'view',title:'Fallback View'}))" : "await api.updateCommandMetadata({subtitle:'Fallback No-View Received'})"}}`)
  const catalog = f.catalog, selected = await catalog.prepare(source, 'view'), { id, install } = await catalog.approve(selected.digest)
  install.enable(); await catalog.select('legacy', f.selected.digest)
  const provider = createUserRaycastLauncherSearch(() => catalog, { readFallbacks: () => commands.map(command => ({ installationId: id, command: command.name })), writeFallbacks: () => { throw Error('Launch must not change fallback settings') } })
  const code = ts.transpileModule(`(${rootSearchMainBindings('execute')})`, { compilerOptions: { target: ts.ScriptTarget.ES2024 } }).outputText
  const execute = runInNewContext(code, { USER_RAYCAST_SEARCH_HANDLER, USER_RAYCAST_FALLBACK_HANDLER, USER_RAYCAST_SHORTCUT_HANDLER, launcherActionCompletion, userRaycastSearch: provider, userRaycast: f.owner, userRaycastSelection: { busy: false }, userRaycastSourceBusy: false, quitting: false, restoreUserRaycastMenus: f.restoreMenus, assertDesktopPresentationAllowed() {} })
  const actions = new LauncherActionStore({ execute }), owner = { role: 'launcher' as const, webContentsId: 61 }
  const runFallback = async (command: typeof commands[number]) => {
    const earlier = new Set(f.runtimeMessages)
    const row = (await provider.searchFallbacks(input.fallbackText)).find(row => row.id.endsWith(':' + command.name))!, published = actions.publish({ items: [row], owner })
    await actions.invoke({ owner, actionId: published.items[0]!.defaultAction.actionId, commandInput: input })
    const message = await f.waitRuntime(message => !earlier.has(message) && message.extensionId === selected.extensionId && (command.mode === 'view' ? message.type === 'ready' : message.type === 'metadata' && message.command === command.name))
    if (command.mode === 'view') assert.equal((message.root as { props: { searchText: string } }).props.searchText, input.fallbackText)
    else {
      assert.equal(message.subtitle, 'Fallback No-View Received')
      const outcome = await f.waitRuntime(frame => frame.sessionId === message.sessionId && frame.type === 'outcome' && frame.eventId === 'run')
      assert.equal(outcome.succeeded, true)
    }
    await f.owner.close()
    assert.equal(catalog.selected().id, 'legacy')
    assert.equal(f.install.launchInfo()!.command, 'source'); assert.equal(install.launchInfo()!.command, 'view')
  }
  for (const command of commands) await runFallback(command)
  assert.equal(install.noViewRefresh('run', selected.digest).record, undefined, 'A search fallback must not create refresh inputs')
  const saved = install.setNoViewRefresh('run', selected.digest, true, { arguments: { query: 'Previously Saved Argument' } })
  const refreshFile = install.statePath(selected.extensionId) + '.command-refresh.v1.json'
  const before = readFileSync(refreshFile)
  await runFallback(commands[1]!)
  assert.deepEqual(install.noViewRefresh('run', selected.digest).record, saved)
  assert.deepEqual(readFileSync(refreshFile), before)
  assert.equal(install.menuRecords().length, 0); assert.equal(f.nativeCalls(), 0); assert.deepEqual(f.errors, [])
})
