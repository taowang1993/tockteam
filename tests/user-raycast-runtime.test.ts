import assert from 'node:assert/strict'
import childProcess, { type ChildProcess, type SpawnOptions } from 'node:child_process'
import { existsSync, mkdtempSync, mkdirSync, writeFileSync, rmSync, readFileSync } from 'node:fs'
import { syncBuiltinESMExports } from 'node:module'
import { tmpdir } from 'node:os'
import { basename, join, resolve } from 'node:path'
import { test } from 'node:test'
// @ts-expect-error First-party build helper is JavaScript.
import { buildUserRaycast } from '../scripts/user-raycast-build.mjs'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import { UserRaycastManager, type UserRaycastMessage } from '../src/user-raycast-manager.ts'
import { hasOwnedChildRetired } from '../src/user-raycast-process.ts'
import { colorPickerMenu } from '../src/user-raycast-menu.ts'
import { inertUserRaycastHudPresenter } from './fixtures/user-raycast-hud.ts'
import { observeSpawnedChildren, type CapturedChildRetirement } from './fixtures/user-raycast-child-retirement.ts'

const artifact = resolve('plugins/trusted-raycast/vendor/google-translate.tar')
const manifest = { name: 'example-list', title: 'Example List', commands: [{ name: 'browse', title: 'Browse', mode: 'view' }] }
const source = `const React = require('react'); const { List, Action, ActionPanel } = require('@raycast/api');
exports.default = function Browse() { return React.createElement(List, { onSearchTextChange() {} }, React.createElement(List.Item, { title: 'Pinned Item', actions: React.createElement(ActionPanel, null, React.createElement(Action.CopyToClipboard, { title: 'Copy Item', content: 'Pinned Item' })) })) }`
const owner = { webContentsId: 17 }

test('a failed child stop retains cleanup ownership and blocks another extension until retry succeeds', async t => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-user-raycast-stop-retry-'))
  const folder = join(root, 'source')
  const proof = join(root, 'workspace.txt')
  mkdirSync(folder)
  writeFileSync(join(folder, 'package.json'), JSON.stringify(manifest))
  writeFileSync(join(folder, 'browse.js'), `require('node:fs').writeFileSync(${JSON.stringify(proof)}, process.cwd());\n${source}`)
  const runtime = join(root, 'host')
  const install = new UserRaycastInstall(join(root, 'installed'))
  const messages: any[] = []
  const manager = new UserRaycastManager({ install, runtime, nodePath: process.execPath, artifact, onMessage: (_owner, message) => messages.push(message) })
  const children: ChildProcess[] = []
  const realSpawn = childProcess.spawn
  const spawn = t.mock.method(childProcess, 'spawn', ((file: string, args: readonly string[], options: SpawnOptions) => {
    const child = realSpawn(file, args, options)
    if (file === process.execPath && typeof options?.cwd === 'string' && options.detached
      && args[0] === join(options.cwd, 'child.mjs')) children.push(child)
    return child
  }) as typeof childProcess.spawn)
  syncBuiltinESMExports()
  let restoreSignal: (() => void) | undefined
  try {
    await buildUserRaycast(runtime)
    const candidate = install.prepare(folder, 'browse')
    install.approve(candidate.digest); install.enable()
    await manager.start(owner)
    const [child] = children
    assert.ok(child?.pid)
    assert.equal(manager.childPid, child.pid)
    const workspace = readFileSync(proof, 'utf8')
    const ready = messages.find(message => message.type === 'ready')
    assert.ok(ready)
    const action = JSON.stringify(ready.root).match(/"actionEventId":"([^"]+)"/)
    assert.ok(action)
    const stopFailure = Object.assign(new Error('Fixture stop failure'), { code: 'EIO' })
    const failingSignal = t.mock.method(child, 'kill', () => { throw stopFailure })
    restoreSignal = () => failingSignal.mock.restore()
    await assert.rejects(manager.close(), error => error instanceof AggregateError && error.errors.includes(stopFailure))
    assert.equal(manager.childPid, child.pid, 'the command remains owned until its process group is gone')
    assert.equal(child.exitCode, null)
    assert.equal(child.signalCode, null)
    assert.ok(existsSync(workspace), 'a live child keeps its runtime files')
    await assert.rejects(manager.start(owner), /busy/i)
    assert.throws(() => manager.send(owner, { revision: ready.revision, eventId: action[1]!, kind: 'action' }), /stale/i)
    await manager.closeOwner({ webContentsId: owner.webContentsId + 1 })
    assert.equal(manager.childPid, child.pid)
    restoreSignal()
    restoreSignal = undefined
    await manager.closeOwner(owner)
    assert.equal(manager.childPid, undefined)
    assert.equal(existsSync(workspace), false)
    assert.equal(hasOwnedChildRetired(child, { group: true }), true)
    await manager.start(owner)
    const next = children[1]
    assert.ok(next?.pid, 'a successful cleanup permits the next run')
    assert.equal(manager.childPid, next.pid)
  } finally {
    restoreSignal?.()
    spawn.mock.restore()
    syncBuiltinESMExports()
    await manager.close()
    for (const child of children) assert.equal(hasOwnedChildRetired(child, { group: true }), true)
    rmSync(root, { recursive: true, force: true })
  }
})

test('packaged Desktop includes the first-party user extension host outside ASAR', () => {
  const packageManifest = JSON.parse(readFileSync(resolve('package.json'), 'utf8')) as { build: { asarUnpack: string[]; files: string[] } }
  assert.ok(packageManifest.build.asarUnpack.includes('dist/user-raycast/**'))
  assert.ok(packageManifest.build.files.includes('dist/user-raycast/**'))
  assert.match(readFileSync(resolve('scripts/build.mjs'), 'utf8'), /await buildUserRaycast\(join\(dist, 'user-raycast'\)\)/)
})

test('an extension cannot request a native effect before a user-owned action', async t => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-user-raycast-unowned-'))
  const folder = join(root, 'source')
  mkdirSync(folder)
  writeFileSync(join(folder, 'package.json'), JSON.stringify(manifest))
  writeFileSync(join(folder, 'browse.js'), `process.stdout.write(JSON.stringify({ type: 'native', extensionId: process.env.TOCKTEAM_USER_RAYCAST_ID, sessionId: process.env.TOCKTEAM_USER_RAYCAST_SESSION, revision: 0, eventId: 'forged', requestId: 'native-1', kind: 'copy', text: 'must-not-copy' }) + '\\n'); exports.default = function Browse() { return null }`)
  try {
    const runtime = join(root, 'host')
    await buildUserRaycast(runtime)
    const install = new UserRaycastInstall(join(root, 'installed'))
    const selected = install.prepare(folder, 'browse')
    install.approve(selected.digest); install.enable()
    const copied: string[] = []
    const manager = new UserRaycastManager({ install, runtime, nodePath: process.execPath, artifact, onMessage: () => {}, copyText: (_owner, text) => { copied.push(text) } })
    t.after(async () => manager.close())
    await assert.rejects(manager.start(owner), /unowned|exited/i)
    assert.deepEqual(copied, [])
    assert.equal(manager.childPid, undefined)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('an approved no-view command gets private storage, defaults, feedback and one fixture copy', async t => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-user-raycast-no-view-'))
  const runtime = join(root, 'host')
  const install = new UserRaycastInstall(join(root, 'installed'))
  const messages: any[] = []
  const copied: string[] = []
  const manager = new UserRaycastManager({ install, runtime, nodePath: process.execPath, artifact, presentHud: inertUserRaycastHudPresenter, onMessage: (_owner, message) => messages.push(message), copyText: (_owner, text) => { copied.push(text) } })
  t.after(async () => manager.close())
  try {
    await buildUserRaycast(runtime)
    for (const extensionId of ['first-uuid', 'second-uuid']) {
      const folder = join(root, extensionId)
      mkdirSync(folder)
      writeFileSync(join(folder, 'package.json'), JSON.stringify({ name: extensionId, title: extensionId, preferences: [{ name: 'defaultAction', default: 'copy' }, { name: 'prefix', default: `${extensionId}-pref` }], commands: [{ name: 'generate', title: 'Generate UUIDs', mode: 'no-view' }, { name: 'generateV5', title: 'Generate V5', mode: 'no-view' }] }))
      writeFileSync(join(folder, 'generate.js'), `const {Clipboard,LocalStorage,getPreferenceValues,showHUD}=require('@raycast/api'); exports.default=async ({arguments:args})=>{if(getPreferenceValues().defaultAction!=='copy'||getPreferenceValues().prefix!=='${extensionId}-pref'||Object.keys(args).length)throw Error('Invalid preferences or arguments');const prior=await LocalStorage.getItem('history');const count=Number(prior??'0')+1;await LocalStorage.setItem('history',String(count));await Clipboard.copy('${extensionId}-'+count);await showHUD('Copied UUID')}`)
      const selected = install.prepare(folder)
      assert.equal((selected as { mode?: string }).mode, 'no-view')
      install.approve(selected.digest); install.enable()
      for (let index = 0; index < (extensionId === 'first-uuid' ? 2 : 1); index++) {
        const before = messages.length
        await manager.start(owner)
        const deadline = Date.now() + 5000
        while ((!messages.slice(before).some(message => message.type === 'outcome') || manager.childPid) && Date.now() < deadline) await new Promise(resolve => setTimeout(resolve, 10))
        const outcome = messages.slice(before).find(message => message.type === 'outcome')
        assert.equal(outcome?.succeeded, true)
        assert.equal(outcome?.eventId, 'run')
        await manager.close()
        assert.equal(manager.childPid, undefined)
        assert.ok(messages.slice(before).some(message => message.type === 'toast' && message.title === 'Copied UUID'))
      }
    }
    assert.deepEqual(copied, ['first-uuid-1', 'first-uuid-2', 'second-uuid-1'])
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('an unconfigured no-view Paste fails visibly and cancellation stops the owned child', async t => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-user-raycast-cancel-'))
  const runtime = join(root, 'host')
  const install = new UserRaycastInstall(join(root, 'installed'))
  const messages: any[] = []
  const children = observeSpawnedChildren(t), retirements = new Set<CapturedChildRetirement>()
  const manager = new UserRaycastManager({ install, runtime, nodePath: process.execPath, artifact, onMessage: (_owner, message) => messages.push(message),
    onSession: () => { if (manager.childPid) retirements.add(children.capture(manager.childPid)) } })
  try {
    await buildUserRaycast(runtime)
    for (const [extensionId, script] of [
      ['unsupported-api', `const {Clipboard}=require('@raycast/api');exports.default=async()=>Clipboard.paste('not admitted')`],
      ['pending-command', `exports.default=async()=>new Promise(()=>{})`],
    ] as const) {
      const folder = join(root, extensionId)
      mkdirSync(folder)
      writeFileSync(join(folder, 'package.json'), JSON.stringify({ name: extensionId, title: extensionId, commands: [{ name: 'run', title: 'Run', mode: 'no-view' }] }))
      writeFileSync(join(folder, 'run.js'), script)
      const selected = install.prepare(folder)
      install.approve(selected.digest); install.enable()
      await manager.start(owner)
      const pid = manager.childPid
      assert.ok(pid)
      const receipt = children.capture(pid)
      if (extensionId === 'unsupported-api') {
        const deadline = Date.now() + 5000
        while (!messages.some(message => message.type === 'outcome') && Date.now() < deadline) await new Promise(resolve => setTimeout(resolve, 10))
        const outcome = messages.find(message => message.type === 'outcome')
        assert.equal(outcome?.succeeded, false)
        assert.match(outcome?.message ?? '', /Paste is unavailable/i)
      }
      await manager.closeOwner(owner)
      assert.equal(manager.childPid, undefined)
      receipt.assertRetired()
    }
  } finally {
    await manager.close()
    for (const receipt of retirements) {
      receipt.assertRetired()
      t.diagnostic(`Retired SDK fixture child: ${receipt.pid}`)
    }
    rmSync(root, { recursive: true })
    assert.equal(existsSync(root), false)
    t.diagnostic(`Removed SDK fixture root: ${basename(root)}`)
  }
})

test('an approved menu command projects saved colors, refreshes and copies only after an owned action', async t => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-user-raycast-menu-'))
  const folder = join(root, 'source'), runtime = join(root, 'host')
  mkdirSync(folder)
  writeFileSync(join(folder, 'package.json'), JSON.stringify({ name: 'color-picker', title: 'Color Picker', commands: [{ name: 'menu-bar', mode: 'menu-bar' }] }))
  writeFileSync(join(folder, 'icon.png'), readFileSync(resolve('assets/icon.png')))
  writeFileSync(join(folder, 'menu-bar.js'), `const React=require('react');const {MenuBarExtra,Clipboard,Cache}=require('@raycast/api');exports.default=function Command(){const cache=React.useMemo(()=>new Cache(),[]);const saved=React.useSyncExternalStore(cache.subscribe,()=>cache.get('history')??'[]');const changed=JSON.parse(saved).length>0;return React.createElement(MenuBarExtra,{icon:'EyeDropper'},React.createElement(MenuBarExtra.Item,{title:'Pick Color',onAction:()=>{throw Error('unsupported native picker')}}),React.createElement(MenuBarExtra.Section,{title:'Favorites'},React.createElement(MenuBarExtra.Item,{title:'#FF6363',onAction:()=>Clipboard.copy('#FF6363')})),React.createElement(MenuBarExtra.Section,{title:'Recent Colors'},React.createElement(MenuBarExtra.Item,{title:changed?'#334455':'#112233',onAction:async event=>{if(event?.type!=='left-click')throw Error('Menu action was not a left click');cache.set('history',JSON.stringify(['#334455']));await new Promise(resolve=>setTimeout(resolve,50))}})))}`)
  const install = new UserRaycastInstall(join(root, 'installed'))
  const copied: string[] = [], messages: any[] = []
  const children = observeSpawnedChildren(t), retirements = new Set<CapturedChildRetirement>()
  const manager = new UserRaycastManager({ install, runtime, nodePath: process.execPath, artifact,
    onMessage: (_owner, message) => messages.push(message), copyText: (_owner, text) => { copied.push(text) },
    onSession: () => { if (manager.childPid) retirements.add(children.capture(manager.childPid)) } })
  try {
    await buildUserRaycast(runtime)
    const selected = install.prepare(folder, 'menu-bar')
    await assert.rejects(manager.start(owner), /not enabled|approved/i)
    install.approve(selected.digest)
    await assert.rejects(manager.start(owner), /not enabled/i)
    install.enable()
    await manager.start(owner)
    const first = children.capture(manager.childPid)
    const ready = messages.find(message => message.type === 'ready')
    assert.ok(ready)
    assert.match(JSON.stringify(ready.root), /#112233/, `Menu render failed: ${JSON.stringify(messages)}`)
    assert.deepEqual(manager.menuIcon().subarray(0, 8), readFileSync(resolve('assets/icon.png')).subarray(0, 8))
    const invoke = (message: any, title: string) => {
      let clicked: string | undefined
      const menu = colorPickerMenu(message.root, eventId => { manager.send(owner, { revision: message.revision, eventId, kind: 'action' }); clicked = eventId })
      const item = menu.flatMap(entry => entry.submenu ?? []).find(entry => entry.label === title)
      assert.ok(item?.click, `Missing saved color ${title}`)
      item.click(); assert.ok(clicked); return clicked
    }
    const firstAction = invoke(ready, '#112233'), deadline = Date.now() + 5000
    const outcome = (revision: number, eventId: string) => messages.find(message => message.type === 'outcome' && message.revision === revision && message.eventId === eventId)
    while ((!messages.some(message => message.type === 'patch') || !outcome(ready.revision, firstAction)) && Date.now() < deadline) await new Promise(resolve => setTimeout(resolve, 10))
    assert.equal(outcome(ready.revision, firstAction)?.succeeded, true, JSON.stringify(messages))
    const patch = messages.findLast(message => message.type === 'patch')
    assert.ok(patch)
    assert.match(JSON.stringify(patch.root), /#334455/)
    const copyAction = invoke(patch, '#FF6363'), copyDeadline = Date.now() + 5000
    while ((copied.length === 0 || !outcome(patch.revision, copyAction)) && Date.now() < copyDeadline) await new Promise(resolve => setTimeout(resolve, 10))
    assert.equal(outcome(patch.revision, copyAction)?.succeeded, true)
    assert.deepEqual(copied, ['#FF6363'])
    await manager.closeOwner(owner)
    assert.ok(manager.childPid, 'the explicitly activated menu outlives a dismissed launcher')
    await manager.close()
    assert.equal(manager.childPid, undefined)
    assert.throws(() => manager.menuIcon(), /menu|active/i)
    first.assertRetired()
    // Cache now owns a separate durable backend; prove persistence through a cold command, not legacy private JSON.
    const reopenedAt = messages.length
    await manager.start(owner)
    const reopened = messages.slice(reopenedAt).find(message => message.type === 'ready')
    assert.ok(reopened); assert.match(JSON.stringify(reopened.root), /#334455/)
    await manager.close(); assert.equal(manager.childPid, undefined)
  } finally {
    await manager.close()
    for (const receipt of retirements) {
      receipt.assertRetired()
      t.diagnostic(`Retired SDK fixture child: ${receipt.pid}`)
    }
    rmSync(root, { recursive: true })
    assert.equal(existsSync(root), false)
    t.diagnostic(`Removed SDK fixture root: ${basename(root)}`)
  }
})

test('a selected local List stays inert until approved and enabled, then runs in an owned child', async t => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-user-raycast-test-'))
  const folder = join(root, 'source')
  mkdirSync(folder)
  writeFileSync(join(folder, 'package.json'), JSON.stringify(manifest))
  writeFileSync(join(folder, 'browse.js'), source)
  const runtime = join(root, 'built-host')
  const children = observeSpawnedChildren(t)
  let manager: UserRaycastManager | undefined, retirement: CapturedChildRetirement | undefined
  try {
    await buildUserRaycast(runtime)
    const install = new UserRaycastInstall(join(root, 'installed'))
    const candidate = install.prepare(folder, 'browse')
    const messages: unknown[] = []
    const copied: string[] = []
    manager = new UserRaycastManager({ install, runtime, nodePath: process.execPath, artifact,
      onMessage: (_owner, message) => messages.push(message), copyText: (_owner, text) => { copied.push(text) },
      onSession: () => { if (manager?.childPid) retirement = children.capture(manager.childPid) } })
    await assert.rejects(manager.start(owner), /not enabled|not approved/i)
    assert.equal(manager.childPid, undefined)
    install.approve(candidate.digest)
    await assert.rejects(manager.start(owner), /not enabled/i)
    install.enable()
    await manager.start(owner)
    const ready = messages.find((message: any) => message.type === 'ready') as any
    assert.ok(ready, 'child projected a List')
    assert.match(JSON.stringify(ready.root), /Pinned Item/)
    const action = JSON.stringify(ready.root).match(/"actionEventId":"([^"]+)"/)
    assert.ok(action)
    const activeManager = manager
    assert.throws(() => activeManager.send({ webContentsId: 18 }, { revision: ready.revision, eventId: action[1]!, kind: 'action' }), /owner/i)
    manager.send(owner, { revision: ready.revision, eventId: action[1]!, kind: 'action' })
    await new Promise<void>((yes, no) => { const until = setTimeout(() => no(new Error('No action outcome')), 2000); const check = setInterval(() => { if (messages.some((message: any) => message.type === 'outcome')) { clearInterval(check); clearTimeout(until); yes() } }, 10) })
    assert.equal((messages.find((message: any) => message.type === 'outcome') as any).succeeded, true)
    assert.deepEqual(copied, ['Pinned Item'])
    await manager.closeOwner(owner)
    assert.equal(manager.childPid, undefined)
    assert.ok(retirement)
    retirement.assertRetired()
    install.disable()
    await assert.rejects(manager.start(owner), /not enabled/i)
  } finally {
    await manager?.close()
    if (retirement) {
      retirement.assertRetired()
      t.diagnostic(`Retired SDK fixture child: ${retirement.pid}`)
    }
    rmSync(root, { recursive: true })
    assert.equal(existsSync(root), false)
    t.diagnostic(`Removed SDK fixture root: ${basename(root)}`)
  }
})

test('a refused unawaited Open reports failure and keeps the extension usable', { timeout: 30000 }, async t => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-user-raycast-open-refusal-'))
  const folder = join(root, 'source'), runtime = join(root, 'host')
  const install = new UserRaycastInstall(join(root, 'installed'))
  const children = observeSpawnedChildren(t)
  const messages: UserRaycastMessage[] = []
  const errors: string[] = []
  const target = '/private/Fixture Project', application = '/private/Fixture Editor.app'
  const refusal = 'The fixture editor refused the project'
  let openCount = 0
  const manager = new UserRaycastManager({
    install, runtime, nodePath: process.execPath, artifact,
    onMessage: (_owner, message) => messages.push(message),
    onError: (_owner, error) => errors.push(error.message),
    openApplication: (actual, path, selected, current) => {
      assert.deepEqual(actual, owner)
      assert.equal(current(), true)
      assert.equal(path, target)
      assert.deepEqual(selected, { kind: 'path', value: application })
      openCount++
      throw new Error(refusal)
    },
  })
  let child: CapturedChildRetirement | undefined
  try {
    await buildUserRaycast(runtime)
    mkdirSync(folder)
    writeFileSync(join(folder, 'package.json'), JSON.stringify(manifest))
    writeFileSync(join(folder, 'browse.js'), `const React = require('react')
const { Detail, Action, ActionPanel, open } = require('@raycast/api')
const show = React.createElement
const launch = () => open('file:///private/Fixture%20Project', { name: 'Fixture Editor', path: ${JSON.stringify(application)} })
exports.default = function Browse() {
  const [message, setMessage] = React.useState('Ready')
  return show(Detail, { markdown: message, actions: show(ActionPanel, null,
    show(Action, { title: 'Open Project', onAction: () => { void launch() } }),
    show(Action, { title: 'Handle Refusal', onAction: async () => {
      try { await launch() } catch (error) { setMessage(error.message) }
    } })
  ) })
}`)
    const selected = install.prepare(folder, 'browse')
    install.approve(selected.digest); install.enable()
    await manager.start(owner)
    assert.ok(manager.childPid)
    child = children.capture(manager.childPid)
    type Node = { props?: { title?: string; actionEventId?: string; markdown?: string }; children?: Array<Node | string> }
    const walk = (node: Node): Node[] => [node, ...(node.children ?? []).flatMap(child => typeof child === 'string' ? [] : walk(child))]
    const latest = () => messages.findLast(message => message.root)!
    const invoke = async (title: string) => {
      const view = latest()
      const eventId = walk(view.root as Node).find(node => node.props?.title === title)?.props?.actionEventId
      assert.ok(eventId)
      const after = messages.length
      manager.send(owner, { kind: 'action', sessionId: view.sessionId, revision: view.revision, eventId })
      const outcome = () => messages.slice(after).find(message => message.type === 'outcome' && message.eventId === eventId)
      const deadline = Date.now() + 5000
      while (!outcome() && !errors.length && Date.now() < deadline) await new Promise(resolve => setTimeout(resolve, 15))
      assert.ok(outcome(), JSON.stringify(errors))
      return outcome()!
    }
    const unawaited = await invoke('Open Project')
    assert.equal(unawaited.succeeded, false)
    assert.match(unawaited.message ?? '', /fixture editor refused the project/)
    const handled = await invoke('Handle Refusal')
    assert.equal(handled.succeeded, true)
    assert.ok(walk(latest().root as Node).some(node => node.props?.markdown === refusal))
    assert.deepEqual(errors, [])
    assert.equal(openCount, 2)
  } finally {
    await manager.close()
    child?.assertRetired()
    rmSync(root, { recursive: true, force: false })
  }
})

test('a refused unawaited Open fails a no-view run without ending the worker unexpectedly', { timeout: 30000 }, async t => {
  for (const scheduled of [false, true]) {
    await t.test(scheduled ? 'a later caught refusal in a scheduled run preserves an earlier ignored refusal' : 'an editor refusal during a user run', async t => {
      const root = mkdtempSync(join(tmpdir(), 'tockteam-user-raycast-open-no-view-'))
      const folder = join(root, 'source'), runtime = join(root, 'host')
      const install = new UserRaycastInstall(join(root, 'installed'))
      const children = observeSpawnedChildren(t)
      const messages: UserRaycastMessage[] = [], errors: string[] = []
      const url = 'https://example.invalid/open-fixture'
      const refusal = 'The fixture browser refused the URL'
      let nativeCalls = 0, child: CapturedChildRetirement | undefined
      const manager = new UserRaycastManager({
        install, runtime, nodePath: process.execPath, artifact, backgroundRefresh: scheduled,
        onMessage: (_owner, message) => messages.push(message),
        onError: (_owner, error) => errors.push(error.message),
        onSession: () => { if (manager.childPid) child = children.capture(manager.childPid) },
        openWebURL: (actual, target) => {
          assert.deepEqual(actual, owner)
          assert.equal(target, url)
          nativeCalls++
          throw new Error(refusal)
        },
      })
      try {
        await buildUserRaycast(runtime)
        mkdirSync(folder)
        writeFileSync(join(folder, 'package.json'), JSON.stringify({ ...manifest, commands: [{ name: 'browse', mode: 'no-view' }] }))
        const command = scheduled
          ? `exports.default = async () => { void open(${JSON.stringify(url)}); try { await open('https://example.invalid/second') } catch {} }`
          : `exports.default = () => { void open(${JSON.stringify(url)}) }`
        writeFileSync(join(folder, 'browse.js'), `const { open } = require('@raycast/api'); ${command}`)
        const selected = install.prepare(folder, 'browse')
        install.approve(selected.digest); install.enable()
        await manager.start(owner, { launchType: scheduled ? 'background' : 'userInitiated' })
        assert.ok(child)
        const outcome = () => messages.find(message => message.type === 'outcome' && message.eventId === 'run')
        const deadline = Date.now() + 5000
        while (!outcome() && !errors.length && Date.now() < deadline) await new Promise(resolve => setTimeout(resolve, 15))
        assert.equal(outcome()?.succeeded, false)
        assert.match(outcome()?.message ?? '', scheduled ? /Automatic refresh cannot perform this action/ : /fixture browser refused the URL/)
        await manager.close()
        assert.deepEqual(errors, [])
        assert.equal(nativeCalls, scheduled ? 0 : 1)
      } finally {
        await manager.close()
        child?.assertRetired()
        rmSync(root, { recursive: true, force: false })
      }
    })
  }
})
