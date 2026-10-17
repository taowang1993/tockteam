import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { after, test, type TestContext } from 'node:test'
import { Script } from 'node:vm'
import { stop } from 'esbuild'
// @ts-expect-error First-party private runtime builder.
import { buildUserRaycast } from '../scripts/user-raycast-build.mjs'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import { UserRaycastManager, type UserRaycastMessage } from '../src/user-raycast-manager.ts'

type Node = { type: string; props: Record<string, unknown>; children: Array<Node | string> }
const nodes = (node: Node): Node[] => [node, ...node.children.flatMap(child => typeof child === 'string' ? [] : nodes(child))]
// A selector, not launch/ownership authority. Native runner ownership is checked separately.
const ownedRoot = process.env.TOCKTEAM_OWNED_CHECK_ROOT
const controlled = { skip: process.platform === 'darwin' && ownedRoot?.includes('.noindex-') ? false : 'Requires a separately authorized owned verification run', timeout: 30000 }
after(() => stop())
const choices = `React.createElement(Collection.Dropdown.Section,{title:'Languages'},React.createElement(Collection.Dropdown.Item,{value:'fr',title:'French'}),React.createElement(Collection.Dropdown.Item,{value:'en',title:'English',keywords:['British']}))`
// Startup residency lets the supported owner observe every child; it is not performance evidence.
function command(props = '', body = '', actions = '', options = choices): string {
  return `Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,1500);const React=require('react');const{List,Grid,Detail,Action,ActionPanel,Clipboard,useNavigation}=require('@raycast/api');global.fetch=()=>{throw Error('Network prohibited')};exports.default=function Show(){const[changes,setChanges]=React.useState([]),[query,setQuery]=React.useState(''),[grid,setGrid]=React.useState(false);const Collection=grid?Grid:List;${body};return React.createElement(Collection,{searchBarAccessory:Collection.Dropdown({id:'language',tooltip:'Language',onChange:async value=>{setChanges(old=>[...old,value])}${props ? ','+props : ''},children:${options}}),actions:React.createElement(ActionPanel,null,React.createElement(Action,{title:'Switch Collection',onAction:()=>setGrid(old=>!old)}),${actions || 'null'})},React.createElement(Collection.Item,{id:'result',title:JSON.stringify({changes,query,grid})}))};`
}
async function fixture(t: TestContext) {
  const root = mkdtempSync(join(ownedRoot!, 'search-dropdown-')), runtime = join(root, 'runtime'), install = new UserRaycastInstall(join(root, 'installed')), owner = { webContentsId: 39 }
  const messages: UserRaycastMessage[] = [], errors: string[] = [], effects: string[] = []
  const manager = new UserRaycastManager({ install, runtime, nodePath: process.execPath, artifact: resolve('plugins/trusted-raycast/vendor/google-translate.tar'), onMessage: (_owner, message) => messages.push(message), onError: (_owner, error) => errors.push(error.message), copyText: () => { effects.push('copy') } })
  t.after(async () => { await manager.close(); t.diagnostic(`Fixture retained at ${root}; whole native tree cleanup is checked by the supported owner.`) })
  await buildUserRaycast(runtime)
  let sourceSequence = 0
  const select = (code: string, extensionId = 'search-dropdown-fixture', name = 'show') => {
    new Script(code, { filename: `${extensionId}/${name}.js` })
    const source = join(root, `source-${++sourceSequence}`); mkdirSync(source)
    writeFileSync(join(source, 'package.json'), JSON.stringify({ name: extensionId, title: 'Offline Search Dropdown', commands: [{ name, mode: 'view' }] })); writeFileSync(join(source, name+'.js'), code)
    const chosen = install.prepare(source, name); install.approve(chosen.digest); install.enable()
  }
  const latest = () => messages.findLast(message => message.type === 'ready' || message.type === 'patch')!
  const tree = () => nodes(latest().root as Node)
  const dropdown = () => tree().find(node => node.type === 'raycast-dropdown')!
  const value = () => JSON.parse(String(tree().find(node => node.props.id === 'result')!.props.title)) as { changes: string[]; query: string; grid: boolean }
  const wait = async (check: () => boolean) => { const end = performance.now()+5000; while (!check() && !errors.length && performance.now()<end) await new Promise(resolve=>setTimeout(resolve,5)); assert.deepEqual(errors,[]); assert.ok(check(), 'Dropdown state not reached: '+JSON.stringify(messages.slice(-2))) }
  const edit = (next: string, kind: 'fieldChanged' | 'fieldSearchChanged' = 'fieldChanged', field = dropdown()) => { const frame=latest(); return manager.send(owner,{sessionId:frame.sessionId,revision:frame.revision,eventId:String(field.props.fieldEventId),requestId:`edit-${messages.length}-${next.length}`,kind,value:next}) }
  const act = async (title: string) => {
    const frame=latest(), action=tree().find(node=>node.type==='raycast-action'&&node.props.title===title); assert.ok(action,title)
    const after=messages.length,eventId=String(action.props.actionEventId);manager.send(owner,{sessionId:frame.sessionId,revision:frame.revision,eventId,kind:'action'})
    const outcome=()=>messages.slice(after).find(message=>message.type==='outcome'&&message.revision===frame.revision&&message.eventId===eventId)
    await wait(()=>!!outcome());assert.equal(outcome()!.succeeded,true,outcome()!.message)
  }
  const open = async (expected?: string) => { errors.length=0; await manager.start(owner); await wait(()=>!!dropdown() && (expected === undefined ? dropdown().props.seedSelection === true : dropdown().props.value === expected)) }
  return { root, manager, owner, select, open, latest, tree, dropdown, value, wait, edit, act, effects, errors, messages }
}

test('List and Grid share a directly called, section-aware default and a single owned initialization callback', controlled, async t => {
  const f=await fixture(t); f.select(command()); await f.open(); await f.wait(()=>f.dropdown().props.seedSelection===true)
  assert.equal(f.dropdown().props.value,'fr'); assert.deepEqual(f.value().changes,[])
  await f.edit('fr'); assert.deepEqual(f.value().changes,['fr'])
  await f.edit('en'); assert.equal(f.dropdown().props.value,'en'); assert.deepEqual(f.value().changes,['fr','en'])
  const old = f.dropdown(); await f.act('Switch Collection'); await f.wait(()=>f.dropdown().props.seedSelection===true)
  assert.equal(f.tree().some(node=>node.type==='raycast-grid'),true); assert.notEqual(f.dropdown().props.fieldEventId,old.props.fieldEventId)
  assert.equal(f.dropdown().props.value,'fr', 'Replacing the collection remounts its uncontrolled dropdown'); assert.deepEqual(f.value().changes,['fr','en'])
  await assert.rejects(Promise.resolve().then(()=>f.edit('en','fieldChanged',old)),/stale|invalid/)
  await f.edit('fr'); assert.deepEqual(f.value().changes,['fr','en','fr']); assert.deepEqual(f.effects,[])
})

test('child-only delayed choices initialize once and explicit defaults are used only when present', controlled, async t => {
  const f=await fixture(t)
  const body=`const choicesRef=React.useRef(null);const Choices=React.useMemo(()=>React.forwardRef(function Choices(_,ref){const[loaded,setLoaded]=React.useState(false);React.useImperativeHandle(ref,()=>({load:()=>setLoaded(true)}));return loaded?${choices}:null}),[])`
  f.select(command("defaultValue:'missing'",body,`React.createElement(Action,{title:'Load Choices',onAction:()=>choicesRef.current.load()})`,`React.createElement(Choices,{ref:choicesRef})`))
  await f.open(''); assert.equal(f.dropdown().props.seedSelection,false); await f.act('Load Choices'); await f.wait(()=>f.dropdown().props.seedSelection===true)
  assert.equal(f.dropdown().props.value,'fr'); assert.deepEqual(f.value().changes,[]); await f.edit('fr'); assert.deepEqual(f.value().changes,['fr'])
})

test('controlled values override defaults and async edits/searches retain ownership without native authority', controlled, async t => {
  const f=await fixture(t)
  f.select(command("value:selected,defaultValue:'fr',onChange:async value=>{await new Promise(resolve=>setTimeout(resolve,25));setSelected(value);setChanges(old=>[...old,value])},onSearchTextChange:async value=>{await Promise.resolve();setQuery(value)},filtering:false", "const[selected,setSelected]=React.useState('en')"))
  await f.open('en'); assert.equal(f.dropdown().props.value,'en'); assert.equal(f.dropdown().props.seedSelection,false)
  await f.edit('fr'); assert.equal(f.dropdown().props.value,'fr'); assert.deepEqual(f.value().changes,['fr'])
  await f.edit('French','fieldSearchChanged'); assert.equal(f.value().query,'French'); assert.equal(f.dropdown().props.value,'fr')
  assert.deepEqual(f.effects,[])
})

test('opt-in remembered values survive cold starts and remain isolated by extension and command', controlled, async t => {
  const f=await fixture(t), code=command('storeValue:true')
  f.select(code); await f.open(); await f.wait(()=>f.dropdown().props.seedSelection===true); await f.edit('en'); await f.manager.close()
  await f.open(); await f.wait(()=>f.dropdown().props.seedSelection===true); assert.equal(f.dropdown().props.value,'en'); await f.manager.close()
  f.select(code,'search-dropdown-fixture','other'); await f.open(); await f.wait(()=>f.dropdown().props.seedSelection===true); assert.equal(f.dropdown().props.value,'fr'); await f.manager.close()
  f.select(code,'other-dropdown-fixture'); await f.open(); await f.wait(()=>f.dropdown().props.seedSelection===true); assert.equal(f.dropdown().props.value,'fr')
})

test('failed callbacks are acknowledged, retry works and field callbacks cannot borrow native mutation authority', controlled, async t => {
  const f=await fixture(t)
  f.select(command("onChange:async value=>{if(value==='en')throw Error('Choice Rejected');if(value==='copy')await Clipboard.copy('prohibited');setChanges(old=>[...old,value])}"))
  await f.open(); await assert.rejects(Promise.resolve(f.edit('en')),/Choice Rejected/)
  await f.edit('fr'); assert.deepEqual(f.value().changes,['fr']); await assert.rejects(Promise.resolve(f.edit('copy')),/current approved action/); assert.deepEqual(f.effects,[])
})

test('leaving the screen retires old dropdown handles and Back keeps the mounted selection', controlled, async t => {
  const f=await fixture(t)
  f.select(command('', '', `React.createElement(Action.Push,{title:'Push Child',target:React.createElement(Detail,{markdown:'Child'})})`))
  await f.open(); await f.edit('en'); const old=f.dropdown(); await f.act('Push Child')
  await assert.rejects(Promise.resolve().then(()=>f.edit('fr','fieldChanged',old)),/stale|invalid/)
  const frame=f.latest(),eventId=String((frame.root as Node).props.navigationEventId),after=f.messages.length
  f.manager.send(f.owner,{sessionId:frame.sessionId,revision:frame.revision,eventId,kind:'action'});await f.wait(()=>f.messages.slice(after).some(message=>message.type==='outcome'))
  assert.equal(f.dropdown().props.value,'en'); assert.deepEqual(f.effects,[])
})

test('owner close rejects a pending dropdown search and never transfers it to a replacement command', controlled, async t => {
  const f=await fixture(t);f.select(command('onSearchTextChange:()=>new Promise(()=>{})'));await f.open()
  const pending=Promise.resolve(f.edit('waiting','fieldSearchChanged'));const refused=assert.rejects(pending,/closed/)
  await new Promise(resolve=>setImmediate(resolve));await f.manager.closeOwner(f.owner);await refused;assert.equal(f.manager.childPid,undefined);assert.deepEqual(f.effects,[])
})
