import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join, resolve } from 'node:path'
import { after, test, type TestContext } from 'node:test'
import { stop } from 'esbuild'
// @ts-expect-error First-party private runtime builder.
import { buildUserRaycast } from '../scripts/user-raycast-build.mjs'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import { UserRaycastManager, type UserRaycastMessage } from '../src/user-raycast-manager.ts'
import type { UserRaycastEvent } from '../src/user-raycast-contract.ts'
import { fileIconPNG } from './fixtures/user-raycast-file-icon.ts'
import { observeSpawnedChildren, type CapturedChildRetirement } from './fixtures/user-raycast-child-retirement.ts'

type Node = { type: string; props: Record<string, unknown>; children: Array<Node | string> }
const nodes = (node: Node): Node[] => [node, ...node.children.flatMap(child => typeof child === 'string' ? [] : nodes(child))]
after(() => stop())
async function fixture(t: TestContext, source: string, mode: 'view' | 'menu-bar' = 'menu-bar', options: Pick<ConstructorParameters<typeof UserRaycastManager>[0], 'copyText' | 'applicationLookup'> & { delayMenuClickUntilRender?: boolean; delayToastActionUntilRender?: boolean; beforeStart?: () => void } = {}) {
  const children = observeSpawnedChildren(t), receipts: CapturedChildRetirement[] = []
  const root = mkdtempSync(join(tmpdir(), 'tockteam-menu-api-')), runtime = join(root, 'runtime'), folder = join(root, 'source'), owner = { webContentsId: 73 }, install = new UserRaycastInstall(join(root, 'installed'))
  const { delayMenuClickUntilRender, delayToastActionUntilRender, beforeStart, ...providers } = options
  // A real pipe wrapper delays a previously admitted click until the child has rendered again.
  // It preserves input order: the held click is forwarded before the newer acknowledgement.
  const delayed = delayMenuClickUntilRender || delayToastActionUntilRender
  const exitMarker = join(root, 'command-exited')
  const nodePath = delayed ? join(root, 'delayed-input.cjs') : process.execPath
  if (delayed) writeFileSync(nodePath, `#!${process.execPath}
const {spawn}=require('node:child_process'),fs=require('node:fs'),path=require('node:path'),readline=require('node:readline');
const child=spawn(${JSON.stringify(process.execPath)},process.argv.slice(2),{stdio:['pipe','pipe','pipe']});
process.once('SIGTERM',()=>child.stdin.end());
child.stdout.pipe(process.stdout);child.stderr.pipe(process.stderr);
child.on('exit',code=>{
  if(code===0)fs.writeFileSync(${JSON.stringify(exitMarker)},'ok',{flag:'wx'});
  process.exit(code??1);
});
let held,delayed=false,queued=[];
readline.createInterface({input:child.stdout}).on('line',line=>{if(${!!delayToastActionUntilRender}&&held&&JSON.parse(line).type==='patch'){child.stdin.write(JSON.stringify(held)+'\\n');held=undefined;for(const input of queued)child.stdin.write(input+'\\n');queued=[]}});
readline.createInterface({input:process.stdin}).on('line',line=>{const message=JSON.parse(line);
if(!delayed&&message.type==='event'&&message.kind===${JSON.stringify(delayToastActionUntilRender ? 'toastAction' : 'menuAction')}){held=message;delayed=true;fs.writeFileSync(path.join(process.env.TMPDIR,'release-click'),'1');return}
if(${!!delayToastActionUntilRender}&&held){queued.push(line);return}
if(held&&message.type==='menu-projection-ack'&&message.revision>held.revision){child.stdin.write(JSON.stringify(held)+'\\n');held=undefined}
child.stdin.write(line+'\\n')}).on('close',()=>child.stdin.end());
`, { mode: 0o700 })
  const messages: UserRaycastMessage[] = [], errors: string[] = []
  const manager = new UserRaycastManager({ install, runtime, nodePath, artifact: resolve('plugins/trusted-raycast/vendor/google-translate.tar'),
    onMessage: (_owner, message) => {
      messages.push(message)
      if (message.type === 'toast' && message.feedbackKind === 'toast' && typeof message.sessionId === 'string' && typeof message.toastId === 'string' && Number.isSafeInteger(message.toastRevision) && (message.toastOperation === 'show' || message.toastOperation === 'update' || message.toastOperation === 'hide')) {
        manager.send(owner, { sessionId: message.sessionId, revision: message.revision, eventId: 'toast-presentation', kind: 'toastApplied', toastId: message.toastId, toastRevision: message.toastRevision!, toastOperation: message.toastOperation, disposition: 'applied' })
      }
    }, onError: (_owner, error) => errors.push(error.message),
    copyText: () => { throw Error('Native effects prohibited') }, openWebURL: () => { throw Error('Native effects prohibited') },
    ...providers,
  })
  t.after(async () => {
    await manager.close()
    for (const receipt of receipts) {
      receipt.assertRetired()
      t.diagnostic(`Retired SDK fixture child: ${receipt.pid}`)
    }
    const cleanExit = !delayed || existsSync(exitMarker)
    rmSync(root, { recursive: true })
    assert.equal(existsSync(root), false)
    t.diagnostic(`Removed SDK fixture root: ${basename(root)}`)
    assert.ok(cleanExit, 'The input relay must wait for a clean command exit')
  })
  await buildUserRaycast(runtime); mkdirSync(folder)
  writeFileSync(join(folder, 'package.json'), JSON.stringify({ name: 'menu-api-fixture', title: 'Menu API Fixture', commands: [{ name: 'run', mode }] }))
  if (mode === 'menu-bar') writeFileSync(join(folder, 'icon.png'), readFileSync(resolve('assets/icon.png')))
  // The owner signals the relay and then the command. Let stdin EOF shut down
  // the command so the second signal cannot interrupt its coverage write.
  const waitForEOF = delayed ? "process.on('SIGTERM', () => {});" : ''
  writeFileSync(join(folder, 'run.js'), `${waitForEOF}const React=require('react'),api=require('@raycast/api');global.fetch=()=>{throw Error('Network prohibited')};\n${source}`)
  const selected = install.prepare(folder, 'run'); install.approve(selected.digest); install.enable()
  beforeStart?.()
  const opening = manager.start(owner); if (manager.childPid) receipts.push(children.capture(manager.childPid)); await opening
  const latest = () => messages.findLast(message => message.type === 'ready' || message.type === 'patch')!
  const wait = async (predicate: () => boolean) => { const deadline = performance.now() + 4000; while (!predicate() && !errors.length && performance.now() < deadline) await new Promise(resolve => setTimeout(resolve, 5)); assert.deepEqual(errors, []); assert.ok(predicate(), 'Menu fixture did not settle') }
  const send = (event: unknown) => manager.send(owner, event as UserRaycastEvent)
  const item = (title: string) => { const value = nodes(latest().root as Node).find(node => node.type === 'raycast-menu-item' && node.props.title === title); assert.ok(value, title); return value }
  const click = async (title: string, clickType: 'left-click' | 'right-click', succeeded = true) => {
    const frame = latest(), eventId = String(item(title).props.actionEventId), matching = () => messages.filter(message => message.type === 'outcome' && message.eventId === eventId && message.revision === frame.revision)
    const completed = matching().length
    send({ sessionId: frame.sessionId, revision: frame.revision, eventId, kind: 'menuAction', clickType })
    await wait(() => matching().length > completed)
    assert.equal(messages.findLast(message => message.type === 'outcome')!.succeeded, succeeded)
  }
  return { manager, owner, messages, errors, latest, wait, send, item, click }
}

test('the public menu API preserves generic sections, submenus, separators and inert presentation without exposing callbacks', { timeout: 15000 }, async t => {
  const f = await fixture(t, `exports.default=()=>{if(typeof api.MenuBarExtra.Submenu!=='function'||typeof api.MenuBarExtra.Separator!=='function')throw Error('Missing generic MenuBarExtra groups');return React.createElement(api.MenuBarExtra,{title:'Status 李',tooltip:'Status Help',icon:api.Icon.Circle,isLoading:true},React.createElement(api.MenuBarExtra.Section,{title:'Commands'},React.createElement(api.MenuBarExtra.Item,{title:'Owned Item',subtitle:'Secondary Text',tooltip:'Item Help',shortcut:{macOS:{modifiers:['cmd','shift'],key:'r'}},isAlternate:true,onAction:async()=>{}})),React.createElement(api.MenuBarExtra.Separator),React.createElement(api.MenuBarExtra.Submenu,{title:'More'},React.createElement(api.MenuBarExtra.Item,{title:'Static Item'})),React.createElement(api.MenuBarExtra.Submenu,{title:'Empty'}))}`)
  const tree = nodes(f.latest().root as Node), menu = tree.find(node => node.type === 'raycast-menu-bar')!, item = f.item('Owned Item')
  assert.deepEqual(menu.props, { title: 'Status 李', tooltip: 'Status Help', icon: 'circle-16', isLoading: true })
  assert.deepEqual(menu.children.map(child => (child as Node).type), ['raycast-menu-section', 'raycast-menu-separator', 'raycast-menu-submenu', 'raycast-menu-submenu'])
  assert.equal(item.props.subtitle, 'Secondary Text'); assert.equal(item.props.tooltip, 'Item Help'); assert.equal(item.props.isAlternate, true)
  assert.deepEqual(JSON.parse(item.props.shortcut as string), { macOS: { modifiers: ['cmd', 'shift'], key: 'r' } })
  assert.equal(typeof item.props.actionEventId, 'string'); assert.equal(Object.hasOwn(f.item('Static Item').props, 'actionEventId'), false)
  assert.equal(JSON.stringify(f.latest().root).includes('onAction'), false)
})

test('menu buttons, rows and submenus retain public ImageLike artwork and their owned actions', { timeout: 15000 }, async t => {
  const icon = { source: { light: fileIconPNG, dark: fileIconPNG }, mask: 'circle', tintColor: { light: '#123456', dark: '#abcdef', adjustContrast: false } }
  const f = await fixture(t, `exports.default=()=>React.createElement(api.MenuBarExtra,{title:'Artwork',icon:${JSON.stringify(icon)}},React.createElement(api.MenuBarExtra.Submenu,{title:'More',icon:${JSON.stringify(icon)}},React.createElement(api.MenuBarExtra.Item,{title:'Run',icon:${JSON.stringify(icon)},onAction:()=>api.updateCommandMetadata({subtitle:'Image Action'})})))`)
  for (const value of nodes(f.latest().root as Node).filter(node => ['raycast-menu-bar', 'raycast-menu-item', 'raycast-menu-submenu'].includes(node.type))) {
    assert.equal(value.props.iconLight, fileIconPNG)
    assert.equal(value.props.iconDark, fileIconPNG)
    assert.equal(value.props.iconMask, 'circle')
    assert.equal(Object.hasOwn(value.props, 'icon'), false)
  }
  await f.click('Run', 'right-click')
})

test('only current menu handles receive exact left/right click events and asynchronous rejection remains a real failure', { timeout: 15000 }, async t => {
  const f = await fixture(t, `exports.default=()=>{const[last,setLast]=React.useState('Ready');return React.createElement(api.MenuBarExtra,{title:last},React.createElement(api.MenuBarExtra.Item,{title:'Click',onAction:async event=>{if(Object.keys(event).join(',')!=='type')throw Error('Unexpected menu authority');await new Promise(resolve=>setTimeout(resolve,30));setLast(event.type)}}),React.createElement(api.MenuBarExtra.Item,{title:'Reject',onAction:async()=>{throw Error('Menu Callback Rejected')}}),React.createElement(api.MenuBarExtra.Item,{title:'Static'}))}`)
  const before = f.latest(), handle = String(f.item('Click').props.actionEventId)
  const pending = f.click('Click', 'right-click')
  assert.throws(() => f.send({ sessionId: before.sessionId, revision: before.revision, eventId: handle, kind: 'action' }), /busy/)
  await pending; await f.wait(() => nodes(f.latest().root as Node).some(node => node.props.title === 'right-click'))
  assert.throws(() => f.send({ sessionId: before.sessionId, revision: before.revision, eventId: handle, kind: 'menuAction', clickType: 'left-click' }), /stale/)
  const frame = f.latest()
  for (const clickType of ['middle-click', 'right', null, { type: 'right-click' }]) assert.throws(() => f.send({ sessionId: frame.sessionId, revision: frame.revision, eventId: handle, kind: 'menuAction', clickType }), /stale|invalid/)
  assert.throws(() => f.send({ sessionId: 'other-session', revision: frame.revision, eventId: handle, kind: 'menuAction', clickType: 'left-click' }), /stale/)
  assert.throws(() => f.send({ sessionId: frame.sessionId, revision: frame.revision, eventId: 'action-not-owned', kind: 'menuAction', clickType: 'left-click' }), /stale|invalid/)
  assert.equal(Object.hasOwn(f.item('Static').props, 'actionEventId'), false)
  await f.click('Reject', 'left-click', false); assert.match(f.messages.findLast(message => message.type === 'outcome')!.message!, /Menu Callback Rejected/)
  await f.click('Click', 'left-click'); await f.wait(() => nodes(f.latest().root as Node).some(node => node.props.title === 'left-click'))
})

test('32 accepted menu actions settle in order with independent awaited native results and explicit saturation', { timeout: 15000 }, async t => {
  const firstRead = Promise.withResolvers<unknown>(), nativeStarted = Promise.withResolvers<void>(), nativeResult = Promise.withResolvers<void>()
  let reads = 0; const copies: string[] = []
  const f = await fixture(t, `exports.default=()=>{const[count,setCount]=React.useState(0);return React.createElement(api.MenuBarExtra,{title:String(count)},React.createElement(api.MenuBarExtra.Item,{title:'Run',onAction:async event=>{setCount(value=>value+1);await api.getApplications();await api.Clipboard.copy(event.type)}}))}`, 'menu-bar', {
    applicationLookup: () => ++reads === 1 ? firstRead.promise : [],
    copyText: async (_owner, text) => { copies.push(text); if (copies.length === 1) { nativeStarted.resolve(); await nativeResult.promise } },
  })
  const frame = f.latest(), event = { sessionId: frame.sessionId, revision: frame.revision, eventId: f.item('Run').props.actionEventId, kind: 'menuAction', clickType: 'left-click' }
  const expected = Array.from({ length: 32 }, (_, index) => index % 2 ? 'right-click' : 'left-click')
  for (const clickType of expected) f.send({ ...event, clickType })
  assert.throws(() => f.send(event), /queue.*full/i)
  firstRead.resolve([]); await nativeStarted.promise
  assert.deepEqual(copies, ['left-click']); assert.equal(f.messages.some(message => message.type === 'outcome'), false, 'Callbacks await actual native acknowledgement')
  nativeResult.resolve()
  await f.wait(() => f.messages.filter(message => message.type === 'outcome').length === 32)
  assert.deepEqual(copies, expected); assert.ok(f.messages.filter(message => message.type === 'outcome').every(message => message.succeeded))
  await f.click('Run', 'right-click'); assert.equal(copies.length, 33, 'Capacity recovers after accepted work settles')
  await f.wait(() => nodes(f.latest().root as Node).some(node => node.props.title === '33'))
})

test('a rejected queued callback releases only its own action and later accepted clicks still complete', { timeout: 15000 }, async t => {
  const gate = Promise.withResolvers<unknown>(); let reads = 0; const copies: string[] = []
  const f = await fixture(t, `exports.default=()=>React.createElement(api.MenuBarExtra,{title:'Queue'},React.createElement(api.MenuBarExtra.Item,{title:'Run',onAction:async event=>{await api.getApplications();if(event.type==='right-click')throw Error('Controlled queue rejection');await api.Clipboard.copy('Later Action')}}))`, 'menu-bar', {
    applicationLookup: () => ++reads === 1 ? gate.promise : [], copyText: (_owner, text) => { copies.push(text) },
  })
  const frame = f.latest(), event = { sessionId: frame.sessionId, revision: frame.revision, eventId: f.item('Run').props.actionEventId, kind: 'menuAction' }
  f.send({ ...event, clickType: 'right-click' }); f.send({ ...event, clickType: 'left-click' }); gate.resolve([])
  await f.wait(() => f.messages.filter(message => message.type === 'outcome').length === 2)
  const outcomes = f.messages.filter(message => message.type === 'outcome')
  assert.deepEqual(outcomes.map(message => message.succeeded), [false, true]); assert.match(outcomes[0]!.message!, /Controlled queue rejection/)
  assert.deepEqual(copies, ['Later Action'])
})

test('a hung closed-menu action loses its authority after sixty seconds and stops its owned child', { timeout: 15000 }, async t => {
  const f = await fixture(t, `exports.default=()=>React.createElement(api.MenuBarExtra,{title:'Deadline'},React.createElement(api.MenuBarExtra.Item,{title:'Wait',onAction:()=>new Promise(()=>{})}))`)
  const frame = f.latest(), receipt = observeSpawnedChildren(t).capture(f.manager.childPid!)
  t.mock.timers.enable({ apis: ['setTimeout'] })
  try {
    f.send({ sessionId: frame.sessionId, revision: frame.revision, eventId: f.item('Wait').props.actionEventId, kind: 'menuAction', clickType: 'left-click' })
    t.mock.timers.tick(59999)
    assert.deepEqual(f.errors, []); assert.equal(f.manager.menuActive, true)
    t.mock.timers.tick(1)
    assert.deepEqual(f.errors, ['Extension menu work timed out'])
    assert.equal(f.manager.menuActive, false, 'Timeout revokes input before waiting for teardown')
    assert.throws(() => f.send({ sessionId: frame.sessionId, revision: frame.revision, eventId: f.item('Wait').props.actionEventId, kind: 'menuAction', clickType: 'left-click' }), /stale/)
  } finally { t.mock.timers.reset() }
  await f.manager.close()
  assert.equal(f.manager.childPid, undefined); receipt.assertRetired({ group: true })
})

test('a loading public menu expires even when open, while a settled idle public menu has no work deadline', { timeout: 15000 }, async t => {
  const loading = await fixture(t, `exports.default=()=>React.createElement(api.MenuBarExtra,{title:'Loading',isLoading:true})`, 'menu-bar', { beforeStart: () => t.mock.timers.enable({ apis: ['setTimeout'] }) })
  try {
    loading.manager.setMenuTracking(loading.owner, loading.latest().sessionId, true)
    t.mock.timers.tick(59999); assert.deepEqual(loading.errors, [])
    t.mock.timers.tick(1); assert.deepEqual(loading.errors, ['Extension menu work timed out'])
  } finally { t.mock.timers.reset() }
  await loading.manager.close()
  const idle = await fixture(t, `exports.default=()=>React.createElement(api.MenuBarExtra,{title:'Settled'})`, 'menu-bar', { beforeStart: () => t.mock.timers.enable({ apis: ['setTimeout'] }) })
  try {
    t.mock.timers.tick(120000); assert.deepEqual(idle.errors, []); assert.equal(idle.manager.menuActive, true)
    idle.manager.setMenuTracking(idle.owner, idle.latest().sessionId, true)
    t.mock.timers.tick(120000); assert.deepEqual(idle.errors, []); assert.equal(idle.manager.menuActive, true)
  } finally { t.mock.timers.reset() }
})

test('foreign tracking and a queue of accepted clicks cannot postpone a running public action deadline', { timeout: 15000 }, async t => {
  const f = await fixture(t, `exports.default=()=>React.createElement(api.MenuBarExtra,{title:'Bounded'},React.createElement(api.MenuBarExtra.Item,{title:'Wait',onAction:()=>new Promise(()=>{})}))`)
  const frame = f.latest(), event = { sessionId: frame.sessionId, revision: frame.revision, eventId: f.item('Wait').props.actionEventId, kind: 'menuAction', clickType: 'left-click' }
  let now = 0
  t.mock.method(performance, 'now', () => now)
  t.mock.timers.enable({ apis: ['setTimeout'] })
  try {
    f.send(event)
    now = 30000; t.mock.timers.tick(30000)
    for (let i = 0; i < 31; i++) f.send(event)
    f.manager.setMenuTracking({ webContentsId: 999 }, frame.sessionId, true)
    f.manager.setMenuTracking(f.owner, 'retired-session', true)
    f.manager.setMenuTracking(f.owner, frame.sessionId, 'true' as unknown as boolean)
    now = 59999; t.mock.timers.tick(29999); assert.deepEqual(f.errors, [])
    now = 60000; t.mock.timers.tick(1)
    assert.deepEqual(f.errors, ['Extension menu work timed out']); assert.equal(f.manager.menuActive, false)
  } finally { t.mock.timers.reset(); t.mock.restoreAll() }
  await f.manager.close(); assert.equal(f.manager.childPid, undefined)
})

test('timed-out native work cannot settle a replacement menu action with the same callback handle', { timeout: 15000 }, async t => {
  const native = Promise.withResolvers<void>(), started = Promise.withResolvers<void>()
  let copies = 0
  const f = await fixture(t, `exports.default=()=>React.createElement(api.MenuBarExtra,{title:'Native'},React.createElement(api.MenuBarExtra.Item,{title:'Copy',onAction:()=>api.Clipboard.copy('Fixture Only')}))`, 'menu-bar', { copyText: () => { copies++; started.resolve(); return native.promise } })
  const click = () => { const frame = f.latest(); f.send({ sessionId: frame.sessionId, revision: frame.revision, eventId: f.item('Copy').props.actionEventId, kind: 'menuAction', clickType: 'left-click' }) }
  t.mock.timers.enable({ apis: ['setTimeout'] })
  try { click(); await started.promise; t.mock.timers.tick(60000); assert.deepEqual(f.errors, ['Extension menu work timed out']) } finally { t.mock.timers.reset() }
  await f.manager.close()
  await f.manager.start(f.owner)
  const before = f.messages.filter(message => message.type === 'outcome').length
  native.resolve(); await new Promise(resolve => setImmediate(resolve))
  assert.equal(f.messages.filter(message => message.type === 'outcome').length, before)
  click()
  const deadline = performance.now() + 4000
  while (f.messages.filter(message => message.type === 'outcome').length === before && performance.now() < deadline) await new Promise(resolve => setTimeout(resolve, 5))
  assert.equal(f.messages.filter(message => message.type === 'outcome').length, before + 1)
  assert.equal(f.messages.at(-1)!.succeeded, true); assert.equal(copies, 2)
})

test('a click already admitted by the Host keeps its exact old callback when it crosses a newer render on the pipe', { timeout: 15000 }, async t => {
  const copies: string[] = []
  const f = await fixture(t, `exports.default=()=>{const[value,setValue]=React.useState('Original');React.useEffect(()=>{const timer=setInterval(()=>{if(require('node:fs').existsSync(require('node:path').join(process.env.TMPDIR,'release-click'))){clearInterval(timer);setValue('New Render')}},5);return()=>clearInterval(timer)},[]);return React.createElement(api.MenuBarExtra,{title:value},React.createElement(api.MenuBarExtra.Item,{title:'Run',onAction:()=>api.Clipboard.copy(value)}))}`, 'menu-bar', {
    delayMenuClickUntilRender: true, copyText: (_owner, text) => { copies.push(text) },
  })
  await f.click('Run', 'left-click')
  assert.deepEqual(copies, ['Original'])
  assert.ok(nodes(f.latest().root as Node).some(node => node.props.title === 'New Render'))
  await f.click('Run', 'right-click'); assert.deepEqual(copies, ['Original', 'New Render'])
})

test('an admitted Toast action retains its original callback and native slot across a Toast update and screen render', { timeout: 15000 }, async t => {
  const copies: string[] = []
  const f = await fixture(t, `exports.default=()=>{const[value,setValue]=React.useState('Original');React.useEffect(()=>{let toast;void api.showToast({title:'Toast',primaryAction:{title:'Copy',onAction:()=>api.Clipboard.copy('Original')}}).then(result=>{toast=result});const timer=setInterval(()=>{if(toast&&require('node:fs').existsSync(require('node:path').join(process.env.TMPDIR,'release-click'))){clearInterval(timer);toast.primaryAction={title:'Copy',onAction:()=>api.Clipboard.copy('Replacement')};setValue('New Render')}},5);return()=>clearInterval(timer)},[]);return React.createElement(api.List,null,React.createElement(api.List.Item,{title:value}))}`, 'view', {
    delayToastActionUntilRender: true, copyText: (_owner, text) => { copies.push(text) },
  })
  await f.wait(() => f.messages.some(message => message.type === 'toast' && message.primaryAction !== undefined))
  const original = f.messages.find(message => message.type === 'toast')!, frame = f.latest()
  f.send({ sessionId: frame.sessionId, revision: frame.revision, kind: 'toastAction', toastId: original.toastId, toastRevision: original.toastRevision, eventId: original.primaryAction!.eventId })
  await f.wait(() => copies.length === 1)
  assert.deepEqual(copies, ['Original']); assert.ok(nodes(f.latest().root as Node).some(node => node.props.title === 'New Render'))
  await f.wait(() => f.messages.some(message => message.type === 'outcome'))
  const updated = f.messages.findLast(message => message.type === 'toast')!, latest = f.latest()
  f.send({ sessionId: latest.sessionId, revision: latest.revision, kind: 'toastAction', toastId: updated.toastId, toastRevision: updated.toastRevision, eventId: updated.primaryAction!.eventId })
  await f.wait(() => copies.length === 2); assert.deepEqual(copies, ['Original', 'Replacement'])
})

for (const [name, body] of [
  ['invalid title', `return React.createElement(api.MenuBarExtra,null,React.createElement(api.MenuBarExtra.Item,{title:true}))`],
  ['caller-supplied action handle', `return React.createElement(api.MenuBarExtra,null,React.createElement(api.MenuBarExtra.Item,{title:'Static Forgery',actionEventId:'action-0'}))`],
  ['oversized title', `return React.createElement(api.MenuBarExtra,{title:'x'.repeat(513)})`],
  ['unrelated control', `return React.createElement(api.MenuBarExtra,null,React.createElement(api.List,null,React.createElement(api.List.Item,{title:'Not a Menu Item'})))`],
  ['too many rows', `return React.createElement(api.MenuBarExtra,null,...Array.from({length:257},(_,i)=>React.createElement(api.MenuBarExtra.Item,{key:i,title:'Item '+i})))`],
  ['too deep', `let child=React.createElement(api.MenuBarExtra.Item,{title:'Leaf'});for(let i=0;i<9;i++)child=React.createElement(api.MenuBarExtra.Submenu,{title:'Level '+i},child);return React.createElement(api.MenuBarExtra,null,child)`],
] as const) test(`a generic menu rejects ${name} without a native menu or action`, { timeout: 15000 }, async t => {
  await assert.rejects(fixture(t, `exports.default=()=>{${body}}`), /projection|menu/i)
})

test('a typed menu click cannot borrow an ordinary view action and ordinary callbacks retain zero arguments', { timeout: 15000 }, async t => {
  const f = await fixture(t, `exports.default=()=>{const[count,setCount]=React.useState(0);return React.createElement(api.List,{actions:React.createElement(api.ActionPanel,null,React.createElement(api.Action,{title:'Ordinary',onAction:(...args)=>{if(args.length)throw Error('Unexpected ordinary arguments');setCount(value=>value+1)}}))},React.createElement(api.List.Item,{title:'Count '+count}))}`, 'view')
  const frame = f.latest(), action = nodes(frame.root as Node).find(node => node.type === 'raycast-action')!, eventId = String(action.props.actionEventId)
  assert.throws(() => f.send({ sessionId: frame.sessionId, revision: frame.revision, eventId, kind: 'menuAction', clickType: 'right-click' }), /menu|invalid|stale/i)
  f.send({ sessionId: frame.sessionId, revision: frame.revision, eventId, kind: 'action' })
  await f.wait(() => nodes(f.latest().root as Node).some(node => node.props.title === 'Count 1'))
})
