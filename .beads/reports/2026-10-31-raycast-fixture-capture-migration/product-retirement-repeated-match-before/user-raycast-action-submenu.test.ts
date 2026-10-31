import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { after, test, type TestContext } from 'node:test'
import { stop } from 'esbuild'
// @ts-expect-error First-party private runtime builder.
import { buildUserRaycast } from '../scripts/user-raycast-build.mjs'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import { UserRaycastManager, type UserRaycastMessage } from '../src/user-raycast-manager.ts'
import { observeSpawnedChildren, type CapturedChildRetirement } from './fixtures/user-raycast-child-retirement.ts'
type Node = { type: string; props: Record<string, unknown>; children: Array<Node | string> }
const nodes = (node: Node): Node[] => [node, ...node.children.flatMap(child => typeof child === 'string' ? [] : nodes(child))]
after(() => stop())
async function fixture(t: TestContext, source: string) {
  const processes = observeSpawnedChildren(t), retirements = new Map<number, CapturedChildRetirement>()
  const root = mkdtempSync(join(tmpdir(), 'tockteam-action-submenu-')), runtime = join(root, 'runtime'), folder = join(root, 'source'), owner = { webContentsId: 23 }
  const install = new UserRaycastInstall(join(root, 'installed')), messages: UserRaycastMessage[] = [], errors: string[] = [], groups = new Set<number>(), effects: string[] = []
  const manager = new UserRaycastManager({ install, runtime, nodePath: process.execPath, artifact: resolve('plugins/trusted-raycast/vendor/google-translate.tar'),
    onMessage: (_owner, message) => { rememberChild(); messages.push(message) }, onError: (_owner, error) => errors.push(error.message),
    copyText: (_owner, text) => { effects.push(text); throw Error('Clipboard prohibited') }, openWebURL: (_owner, url) => { effects.push(url); throw Error('Browser prohibited') } })
  const rememberChild = () => { const pid = manager.childPid; if (pid) { groups.add(pid); if (!retirements.has(pid)) retirements.set(pid, processes.capture(pid)) } }
  t.after(async () => { try { await manager.close(); for (const pid of groups) { const child = retirements.get(pid); assert.ok(child); child.assertRetired({ group: true }) } t.diagnostic(`Stopped submenu fixture groups: ${[...groups].join(', ')}`) } finally { rmSync(root, { recursive: true, force: true }) } })
  await buildUserRaycast(runtime); mkdirSync(folder)
  writeFileSync(join(folder, 'package.json'), JSON.stringify({ name: 'action-submenu-fixture', title: 'Offline Action Submenu', commands: [{ name: 'show', mode: 'view' }] }))
  writeFileSync(join(folder, 'show.js'), `const React=require('react');const { Detail, Action, ActionPanel, ActionPanelSubmenu, useNavigation }=require('@raycast/api');global.fetch=()=>{throw Error('Network prohibited')};\n${source}`)
  const chosen = install.prepare(folder, 'show'); install.approve(chosen.digest); install.enable()
  const opening = manager.start(owner); rememberChild(); await opening
  const latest = () => messages.findLast(message => message.type === 'ready' || message.type === 'patch')!
  const wait = async (check: () => boolean) => { const until = performance.now() + 3000; while (!check() && !errors.length && performance.now() < until) await new Promise(resolve => setTimeout(resolve, 5)); assert.deepEqual(errors, []); assert.ok(check(), 'Submenu fixture did not reach expected state') }
  const invoke = (title: string) => { const frame = latest(), node = nodes(frame.root as Node).find(node => node.type === 'raycast-action' && node.props.title === title), from = messages.length; assert.ok(node?.props.actionEventId, 'Missing owned action: ' + title); manager.send(owner, { sessionId: frame.sessionId, revision: frame.revision, eventId: String(node.props.actionEventId), kind: 'action' }); return { frame, node, from } }
  const outcome = async (run: ReturnType<typeof invoke>) => { await wait(() => messages.slice(run.from).some(message => message.type === 'outcome' && message.eventId === run.node.props.actionEventId && message.revision === run.frame.revision)); assert.equal(messages.findLast(message => message.type === 'outcome')?.succeeded, true) }
  return { manager, owner, latest, wait, invoke, outcome, messages, effects }
}

test('public static action submenus expose both names and preserve nested child order and callbacks', { timeout: 15000 }, async t => {
  const f = await fixture(t, `exports.default=()=>{if(typeof ActionPanel.Submenu!=='function'||ActionPanelSubmenu!==ActionPanel.Submenu)throw Error('Missing public ActionPanel.Submenu or legacy alias');const [state,setState]=React.useState('Not Called');const item=title=>React.createElement(Action,{title,onAction:()=>setState(title)});return React.createElement(Detail,{markdown:state,actions:React.createElement(ActionPanel,null,item('Loose'),React.createElement(ActionPanel.Section,{title:'Outer'},React.createElement(ActionPanel.Submenu,{title:'More'},item('Grouped'),React.createElement(ActionPanelSubmenu,{title:'Older'},item('Legacy')))),React.createElement(ActionPanel.Submenu,{title:'Empty'}))})}`)
  const tree = f.latest().root as Node
  assert.deepEqual(nodes(tree).filter(node => node.type === 'raycast-action').map(node => node.props.title), ['Loose', 'Grouped', 'Legacy'])
  assert.deepEqual(nodes(tree).filter(node => node.type === 'raycast-action-section').map(node => node.props.title), ['Outer', 'More', 'Older', 'Empty'])
  for (const section of nodes(tree).filter(node => node.type === 'raycast-action-section')) assert.equal(Object.hasOwn(section.props, 'actionEventId'), false, 'Static grouping receives no effect handle')
  assert.deepEqual(f.effects, [])
  for (const title of ['Grouped', 'Legacy', 'Loose']) { await f.outcome(f.invoke(title)); await f.wait(() => (f.latest().root as Node).children.some(node => typeof node !== 'string' && node.props.markdown === title)) }
  assert.deepEqual(f.effects, [])
})

test('static submenu actions remain bound to their mounted screen and owning renderer', { timeout: 15000 }, async t => {
  const f = await fixture(t, `function Child(){const navigation=useNavigation();return React.createElement(Detail,{markdown:'Child',actions:React.createElement(ActionPanel,null,React.createElement(Action,{title:'Pop',onAction:navigation.pop}))})}exports.default=()=>{const navigation=useNavigation();const [count,setCount]=React.useState(0);return React.createElement(Detail,{markdown:'Count '+count,actions:React.createElement(ActionPanel,null,React.createElement(ActionPanel.Submenu,{title:'More'},React.createElement(Action,{title:'Grouped',onAction:()=>setCount(value=>value+1)})),React.createElement(Action,{title:'Push',onAction:()=>navigation.push(React.createElement(Child))}))})}`)
  await f.outcome(f.invoke('Grouped')); await f.wait(() => JSON.stringify(f.latest().root).includes('Count 1'))
  const root = f.latest(), action = nodes(root.root as Node).find(node => node.props.title === 'Grouped')!
  assert.throws(() => f.manager.send({ webContentsId: 24 }, { sessionId: root.sessionId, revision: root.revision, eventId: String(action.props.actionEventId), kind: 'action' }), /owner/)
  await f.outcome(f.invoke('Push')); assert.equal(JSON.stringify(f.latest().root).includes('Grouped'), false)
  assert.throws(() => f.manager.send(f.owner, { sessionId: root.sessionId, revision: f.latest().revision, eventId: String(action.props.actionEventId), kind: 'action' }), /stale/)
  await f.outcome(f.invoke('Pop')); assert.ok(JSON.stringify(f.latest().root).includes('Count 1'))
  await f.outcome(f.invoke('Grouped')); await f.wait(() => JSON.stringify(f.latest().root).includes('Count 2'))
  const current = f.latest(); await f.manager.closeOwner(f.owner)
  assert.throws(() => f.manager.send(f.owner, { sessionId: current.sessionId, revision: current.revision, eventId: String(action.props.actionEventId), kind: 'action' }), /stale/)
  assert.deepEqual(f.effects, [])
})

test('dynamic or interactive submenu requests fail explicitly instead of silently invoking or discarding them', { timeout: 20000 }, async t => {
  const options = { onOpen: '()=>{throw Error("Callback must not run")}', onSearchTextChange: '()=>{throw Error("Callback must not run")}', searchText: '"Query"', searchBarPlaceholder: '"Find"', filtering: 'true', shortcut: '{modifiers:["cmd"],key:"k"}', autoFocus: 'true', icon: '{source:"https://example.invalid/icon"}' }
  for (const [key, value] of Object.entries(options)) await assert.rejects(fixture(t, `exports.default=()=>React.createElement(Detail,{actions:React.createElement(ActionPanel,null,React.createElement(ActionPanel.Submenu,{title:'More',${key}:${value}},React.createElement(Action,{title:'Child',onAction:()=>{throw Error('Must not run')}})))})`), new RegExp('Static action submenu ' + key + ' is unavailable'))
})

test('static submenu titles stay bounded and deprecated IDs do not acquire action authority', { timeout: 20000 }, async t => {
  for (const title of ['undefined', 'null', '1', '{}', JSON.stringify('💡'.repeat(4097))]) await assert.rejects(fixture(t, `exports.default=()=>React.createElement(Detail,{actions:React.createElement(ActionPanel,null,React.createElement(ActionPanelSubmenu,{title:${title}}))})`), /Invalid static action submenu title/)
  const f = await fixture(t, `exports.default=()=>React.createElement(Detail,{actions:React.createElement(ActionPanel,null,React.createElement(ActionPanelSubmenu,{title:'',id:'internal',onOpen:undefined},React.createElement(Action,{title:'<img>Literal Action',onAction:()=>{}})))})`)
  const section = nodes(f.latest().root as Node).find(node => node.type === 'raycast-action-section')!
  assert.deepEqual(section.props, { title: '' }); assert.equal(JSON.stringify(f.latest().root).includes('internal'), false)
  await f.outcome(f.invoke('<img>Literal Action')); assert.deepEqual(f.effects, [])
})
