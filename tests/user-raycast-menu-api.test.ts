import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { after, test, type TestContext } from 'node:test'
import { stop } from 'esbuild'
// @ts-expect-error First-party private runtime builder.
import { buildUserRaycast } from '../scripts/user-raycast-build.mjs'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import { UserRaycastManager, type UserRaycastMessage } from '../src/user-raycast-manager.ts'
import type { UserRaycastEvent } from '../src/user-raycast-contract.ts'

type Node = { type: string; props: Record<string, unknown>; children: Array<Node | string> }
const nodes = (node: Node): Node[] => [node, ...node.children.flatMap(child => typeof child === 'string' ? [] : nodes(child))]
after(() => stop())
async function fixture(t: TestContext, source: string, mode: 'view' | 'menu-bar' = 'menu-bar') {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-menu-api-')), runtime = join(root, 'runtime'), folder = join(root, 'source'), owner = { webContentsId: 73 }, install = new UserRaycastInstall(join(root, 'installed'))
  const messages: UserRaycastMessage[] = [], errors: string[] = [], groups = new Set<number>()
  const manager = new UserRaycastManager({ install, runtime, nodePath: process.execPath, artifact: resolve('plugins/trusted-raycast/vendor/google-translate.tar'),
    onMessage: (_owner, message) => { if (manager.childPid) groups.add(manager.childPid); messages.push(message) }, onError: (_owner, error) => errors.push(error.message),
    copyText: () => { throw Error('Native effects prohibited') }, openWebURL: () => { throw Error('Native effects prohibited') },
  })
  t.after(async () => { try { await manager.close(); for (const pid of groups) assert.throws(() => process.kill(-pid, 0), /ESRCH/); t.diagnostic('Stopped menu API fixture groups: ' + [...groups].join(', ')) } finally { rmSync(root, { recursive: true, force: true }) } })
  await buildUserRaycast(runtime); mkdirSync(folder)
  writeFileSync(join(folder, 'package.json'), JSON.stringify({ name: 'menu-api-fixture', title: 'Menu API Fixture', commands: [{ name: 'run', mode }] }))
  if (mode === 'menu-bar') writeFileSync(join(folder, 'icon.png'), readFileSync(resolve('assets/icon.png')))
  writeFileSync(join(folder, 'run.js'), `const React=require('react'),api=require('@raycast/api');global.fetch=()=>{throw Error('Network prohibited')};\n${source}`)
  const selected = install.prepare(folder, 'run'); install.approve(selected.digest); install.enable()
  await manager.start(owner); if (manager.childPid) groups.add(manager.childPid)
  const latest = () => messages.findLast(message => message.type === 'ready' || message.type === 'patch')!
  const wait = async (predicate: () => boolean) => { const deadline = performance.now() + 4000; while (!predicate() && !errors.length && performance.now() < deadline) await new Promise(resolve => setTimeout(resolve, 5)); assert.deepEqual(errors, []); assert.ok(predicate(), 'Menu fixture did not settle') }
  const send = (event: unknown) => manager.send(owner, event as UserRaycastEvent)
  const item = (title: string) => { const value = nodes(latest().root as Node).find(node => node.type === 'raycast-menu-item' && node.props.title === title); assert.ok(value, title); return value }
  const click = async (title: string, clickType: 'left-click' | 'right-click', succeeded = true) => {
    const frame = latest(), eventId = String(item(title).props.actionEventId); send({ sessionId: frame.sessionId, revision: frame.revision, eventId, kind: 'menuAction', clickType })
    await wait(() => messages.some(message => message.type === 'outcome' && message.eventId === eventId && message.revision === frame.revision))
    assert.equal(messages.findLast(message => message.type === 'outcome')!.succeeded, succeeded)
  }
  return { manager, owner, messages, latest, wait, send, item, click }
}

test('the public menu API preserves generic sections, submenus, separators and inert presentation without exposing callbacks', { timeout: 15000 }, async t => {
  const f = await fixture(t, `exports.default=()=>{if(typeof api.MenuBarExtra.Submenu!=='function'||typeof api.MenuBarExtra.Separator!=='function')throw Error('Missing generic MenuBarExtra groups');return React.createElement(api.MenuBarExtra,{title:'Status 李',tooltip:'Status Help',icon:'Circle',isLoading:true},React.createElement(api.MenuBarExtra.Section,{title:'Commands'},React.createElement(api.MenuBarExtra.Item,{title:'Owned Item',subtitle:'Secondary Text',tooltip:'Item Help',shortcut:{macOS:{modifiers:['cmd','shift'],key:'r'}},isAlternate:true,onAction:async()=>{}})),React.createElement(api.MenuBarExtra.Separator),React.createElement(api.MenuBarExtra.Submenu,{title:'More'},React.createElement(api.MenuBarExtra.Item,{title:'Static Item'})),React.createElement(api.MenuBarExtra.Submenu,{title:'Empty'}))}`)
  const tree = nodes(f.latest().root as Node), menu = tree.find(node => node.type === 'raycast-menu-bar')!, item = f.item('Owned Item')
  assert.deepEqual(menu.props, { title: 'Status 李', tooltip: 'Status Help', icon: 'Circle', isLoading: true })
  assert.deepEqual(menu.children.map(child => (child as Node).type), ['raycast-menu-section', 'raycast-menu-separator', 'raycast-menu-submenu', 'raycast-menu-submenu'])
  assert.equal(item.props.subtitle, 'Secondary Text'); assert.equal(item.props.tooltip, 'Item Help'); assert.equal(item.props.isAlternate, true)
  assert.deepEqual(JSON.parse(item.props.shortcut as string), { macOS: { modifiers: ['cmd', 'shift'], key: 'r' } })
  assert.equal(typeof item.props.actionEventId, 'string'); assert.equal(Object.hasOwn(f.item('Static Item').props, 'actionEventId'), false)
  assert.equal(JSON.stringify(f.latest().root).includes('onAction'), false)
})

test('only current menu handles receive exact left/right click events and asynchronous rejection remains a real failure', { timeout: 15000 }, async t => {
  const f = await fixture(t, `exports.default=()=>{const[last,setLast]=React.useState('Ready');return React.createElement(api.MenuBarExtra,{title:last},React.createElement(api.MenuBarExtra.Item,{title:'Click',onAction:async event=>{if(Object.keys(event).join(',')!=='type')throw Error('Unexpected menu authority');await new Promise(resolve=>setTimeout(resolve,30));setLast(event.type)}}),React.createElement(api.MenuBarExtra.Item,{title:'Reject',onAction:async()=>{throw Error('Menu Callback Rejected')}}),React.createElement(api.MenuBarExtra.Item,{title:'Static'}))}`)
  const before = f.latest(), handle = String(f.item('Click').props.actionEventId)
  const pending = f.click('Click', 'right-click')
  assert.throws(() => f.send({ sessionId: before.sessionId, revision: before.revision, eventId: handle, kind: 'menuAction', clickType: 'left-click' }), /busy/)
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
