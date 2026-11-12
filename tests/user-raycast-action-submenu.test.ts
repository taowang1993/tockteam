import assert from 'node:assert/strict'
import { closeSync, mkdtempSync, mkdirSync, openSync, readFileSync, readSync, rmSync, writeFileSync } from 'node:fs'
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
async function fixture(t: TestContext, source: string, delaySubmenuUntilPatch = false) {
  const processes = observeSpawnedChildren(t), retirements = new Map<number, CapturedChildRetirement>()
  const root = mkdtempSync(join(tmpdir(), 'tockteam-action-submenu-')), runtime = join(root, 'runtime'), folder = join(root, 'source'), owner = { webContentsId: 23 }
  const install = new UserRaycastInstall(join(root, 'installed')), messages: UserRaycastMessage[] = [], errors: string[] = [], groups = new Set<number>(), effects: string[] = []
  const trace = join(root, 'submenu-wire.jsonl'), nodePath = delaySubmenuUntilPatch ? join(root, 'delayed-submenu.cjs') : process.execPath
  if (delaySubmenuUntilPatch) writeFileSync(nodePath, `#!${process.execPath}
const {spawn}=require('node:child_process'),fs=require('node:fs'),path=require('node:path'),readline=require('node:readline');
const child=spawn(${JSON.stringify(process.execPath)},process.argv.slice(2),{stdio:['pipe','pipe','pipe']});
let held,delayed=false;const record=value=>fs.appendFileSync(${JSON.stringify(trace)},JSON.stringify(value)+'\\n');
readline.createInterface({input:process.stdin}).on('line',line=>{const message=JSON.parse(line);
if(message.type==='event'&&(message.kind==='submenuOpened'||message.kind==='submenuSearchChanged'))record({direction:'input',message});
if(!delayed&&message.type==='event'&&message.kind==='submenuOpened'){held=message;delayed=true;fs.writeFileSync(path.join(process.env.TMPDIR,'release-submenu'),'1');return}
child.stdin.write(line+'\\n')}).on('close',()=>child.stdin.end());
readline.createInterface({input:child.stdout}).on('line',line=>{const message=JSON.parse(line);process.stdout.write(line+'\\n');
if(message.type==='field-retry')record({direction:'retry',message});
if(held&&message.type==='patch'&&message.revision>held.revision){child.stdin.write(JSON.stringify(held)+'\\n');held=undefined}});
child.stderr.pipe(process.stderr);child.on('error',()=>process.exit(1));child.on('exit',code=>process.exit(code??1));
`, { mode: 0o700 })
  const manager = new UserRaycastManager({ install, runtime, nodePath, artifact: resolve('plugins/trusted-raycast/vendor/google-translate.tar'),
    onMessage: (_owner, message) => { rememberChild(); messages.push(message) }, onError: (_owner, error) => errors.push(error.message),
    copyText: (_owner, text) => { effects.push(text); throw Error('Clipboard prohibited') }, openWebURL: (_owner, url) => { effects.push(url); throw Error('Browser prohibited') } })
  const rememberChild = () => { const pid = manager.childPid; if (pid) { groups.add(pid); retirements.set(pid, processes.capture(pid)) } }
  t.after(async () => {
    try { await manager.close(); for (const pid of groups) { const child = retirements.get(pid); assert.ok(child); child.assertRetired({ group: true }) } t.diagnostic(`Stopped submenu fixture groups: ${[...groups].join(', ')}`) }
    finally {
      try {
        if (delaySubmenuUntilPatch) {
          let fd: number | undefined, wire = ''
          try {
            fd = openSync(trace, 'r')
            const buffer = Buffer.alloc(8192)
            wire = buffer.subarray(0, readSync(fd, buffer, 0, buffer.length, 0)).toString('utf8')
          } catch { /* Setup may fail before the trace exists. */ }
          finally { if (fd !== undefined) { try { closeSync(fd) } catch { /* Diagnostics must not prevent fixture retirement. */ } } }
          t.diagnostic(JSON.stringify({ submenuRetryTrace: wire, frames: messages.slice(-16).flatMap(message =>
            message.type === 'ready' || message.type === 'patch' ? [{ type: message.type, revision: message.revision, root: String(JSON.stringify(message.root)).slice(0, 384) }] : []),
            errors: errors.slice(-8).map(message => message.slice(0, 160)) }))
        }
      } finally { rmSync(root, { recursive: true, force: true }) }
    }
  })
  await buildUserRaycast(runtime); mkdirSync(folder)
  writeFileSync(join(folder, 'package.json'), JSON.stringify({ name: 'action-submenu-fixture', title: 'Offline Action Submenu', commands: [{ name: 'show', mode: 'view' }] }))
  const code = `const React=require('react');const { Detail, Action, ActionPanel, ActionPanelSubmenu, useNavigation }=require('@raycast/api');global.fetch=()=>{throw Error('Network prohibited')};\n${source}`
  new Function(code) // Compile only, so a malformed fixture cannot masquerade as missing runtime behavior.
  writeFileSync(join(folder, 'show.js'), code)
  const chosen = install.prepare(folder, 'show'); install.approve(chosen.digest); install.enable()
  const opening = manager.start(owner); rememberChild(); await opening
  const latest = () => messages.findLast(message => message.type === 'ready' || message.type === 'patch')!
  const wait = async (check: () => boolean) => { const until = performance.now() + 3000; while (!check() && !errors.length && performance.now() < until) await new Promise(resolve => setTimeout(resolve, 5)); assert.deepEqual(errors, []); assert.ok(check(), 'Submenu fixture did not reach expected state') }
  const invoke = (title: string) => { const frame = latest(), node = nodes(frame.root as Node).find(node => node.type === 'raycast-action' && node.props.title === title), from = messages.length; assert.ok(node?.props.actionEventId, 'Missing owned action: ' + title); manager.send(owner, { sessionId: frame.sessionId, revision: frame.revision, eventId: String(node.props.actionEventId), kind: 'action' }); return { frame, node, from } }
  const outcome = async (run: ReturnType<typeof invoke>) => { await wait(() => messages.slice(run.from).some(message => message.type === 'outcome' && message.eventId === run.node.props.actionEventId && message.revision === run.frame.revision)); assert.equal(messages.findLast(message => message.type === 'outcome')?.succeeded, true) }
  return { manager, owner, latest, wait, invoke, outcome, messages, effects, trace }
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

test('undeclared submenu search props fail explicitly instead of silently discarding them', { timeout: 20000 }, async t => {
  const options = { searchText: '"Query"', searchBarPlaceholder: '"Find"' }
  for (const [key, value] of Object.entries(options)) await assert.rejects(fixture(t, `exports.default=()=>React.createElement(Detail,{actions:React.createElement(ActionPanel,null,React.createElement(ActionPanel.Submenu,{title:'More',${key}:${value}},React.createElement(Action,{title:'Child',onAction:()=>{throw Error('Must not run')}})))})`), new RegExp('Static action submenu ' + key + ' is unavailable'))
})

test('static submenu titles stay bounded and deprecated IDs do not acquire action authority', { timeout: 20000 }, async t => {
  for (const title of ['undefined', 'null', '1', '{}', JSON.stringify('💡'.repeat(4097))]) await assert.rejects(fixture(t, `exports.default=()=>React.createElement(Detail,{actions:React.createElement(ActionPanel,null,React.createElement(ActionPanelSubmenu,{title:${title}}))})`), /Invalid static action submenu title/)
  const f = await fixture(t, `exports.default=()=>React.createElement(Detail,{actions:React.createElement(ActionPanel,null,React.createElement(ActionPanelSubmenu,{title:'',id:'internal',onOpen:undefined},React.createElement(Action,{title:'<img>Literal Action',onAction:()=>{}})))})`)
  const section = nodes(f.latest().root as Node).find(node => node.type === 'raycast-action-section')!
  assert.deepEqual(section.props, { title: '' }); assert.equal(JSON.stringify(f.latest().root).includes('internal'), false)
  await f.outcome(f.invoke('<img>Literal Action')); assert.deepEqual(f.effects, [])
})

test('dynamic ActionPanel.Submenu callbacks use stable owned submenu requests', { timeout: 30000 }, async t => {
  for (const [apiName, component] of [['ActionPanel.Submenu', 'ActionPanel.Submenu'], ['ActionPanelSubmenu', 'ActionPanelSubmenu']] as const) {
    const f = await fixture(t, `const { Icon } = require('@raycast/api')
exports.default=()=>{
  const [openCount,setOpenCount]=React.useState(0), [query,setQuery]=React.useState(''), [loaded,setLoaded]=React.useState(false)
  const onOpen=()=>{setOpenCount(value=>value+1);setLoaded(true)}
  const onSearchTextChange=async value=>{await Promise.resolve();setQuery(value);setLoaded(true)}
  const Submenu=${component}
  return React.createElement(Detail,{markdown:'Open Count '+openCount,actions:React.createElement(ActionPanel,null,
    React.createElement(Submenu,{title:'More '+openCount,id:'caller-id',filtering:{keepSectionOrder:true},throttle:true,isLoading:false,icon:Icon.Star,shortcut:{modifiers:['cmd'],key:'l'},autoFocus:true,onOpen,onSearchTextChange},
      loaded?React.createElement(Action,{title:query?'Result: '+query:'Loaded Child',onAction:()=>{}}):null))})
}`)
    const submenu = (frame = f.latest()) => nodes(frame.root as Node).find(node => node.type === 'raycast-action-submenu')
    const assertProjection = (frame: ReturnType<typeof f.latest> = f.latest(), stableId?: string) => {
      const node = submenu(frame)
      assert.ok(node, `${apiName} projects a dynamic submenu node`)
      const props = node.props
      assert.match(String(props.submenuEventId), /^submenu-\d+$/u)
      if (stableId !== undefined) assert.equal(props.submenuEventId, stableId, 'The opaque submenu identity survives callback patches')
      assert.equal(props.filtering, true)
      assert.equal(props.keepSectionOrder, true)
      assert.equal(props.searchable, true)
      assert.equal(props.hasOnOpen, true)
      assert.equal(props.throttle, true)
      assert.equal(props.isLoading, false)
      assert.equal(props.autoFocus, true)
      assert.deepEqual(props.shortcut, JSON.stringify({ modifiers: ['cmd'], key: 'l' }))
      assert.equal(typeof props.iconLight, 'string', 'The declared SDK icon uses the existing image projection')
      assert.equal(Object.hasOwn(props, 'id'), false, 'Caller IDs do not enter the public projection')
      assert.equal(Object.hasOwn(props, 'onOpen'), false)
      assert.equal(Object.hasOwn(props, 'onSearchTextChange'), false)
      assert.equal(Object.hasOwn(props, 'actionEventId'), false, 'A submenu has no action handle')
      assert.equal(JSON.stringify(frame.root).includes('caller-id'), false, 'Caller IDs do not leak through child nodes')
      return String(props.submenuEventId)
    }
    const initial = f.latest(), id = assertProjection(initial)
    assert.match(JSON.stringify(initial.root), /Open Count 0/u, 'Projection does not call onOpen eagerly')
    assert.equal(nodes(initial.root as Node).some(node => node.type === 'raycast-action' && node.props.title === 'Loaded Child'), false)

    const send = async (kind: 'submenuOpened' | 'submenuSearchChanged', requestId: number, value?: string) => {
      const frame = f.latest()
      await f.manager.send(f.owner, { sessionId: frame.sessionId, revision: frame.revision, eventId: id, requestId: `submenu-request-${requestId}`, kind, ...(value === undefined ? {} : { value }) } as any)
    }
    await send('submenuOpened', 1)
    await f.wait(() => JSON.stringify(f.latest().root).includes('Open Count 1') && nodes(f.latest().root as Node).some(node => node.type === 'raycast-action' && node.props.title === 'Loaded Child'))
    assert.equal(assertProjection(), id)

    const query = '雪 café 🧭'
    await send('submenuSearchChanged', 2, query)
    await f.wait(() => nodes(f.latest().root as Node).some(node => node.type === 'raycast-action' && node.props.title === `Result: ${query}`))
    assert.equal(assertProjection(), id)

    await send('submenuOpened', 3)
    await f.wait(() => JSON.stringify(f.latest().root).includes('Open Count 2'))
    assert.equal(assertProjection(), id, 'Reopening invokes the same owned submenu')
    assert.deepEqual(f.effects, [])
  }
})

test('submenu callbacks cannot perform clipboard effects without a current approved action', { timeout: 30000 }, async t => {
  const f = await fixture(t, `const { Clipboard } = require('@raycast/api')
exports.default=()=>{
  const [openCount,setOpenCount]=React.useState(0), [query,setQuery]=React.useState('')
  const onOpen=()=>{setOpenCount(value=>value+1);return Clipboard.copy('submenu-open')}
  const onSearchTextChange=async value=>{setQuery(value);await Clipboard.copy('submenu-search:'+value)}
  return React.createElement(Detail,{markdown:'Open Count '+openCount+' Query '+query,actions:React.createElement(ActionPanel,null,
    React.createElement(ActionPanel.Submenu,{title:'More',filtering:{keepSectionOrder:true},onOpen,onSearchTextChange},
      React.createElement(Action,{title:'Child',onAction:()=>{}})))})
}`)
  const initial = f.latest(), submenu = nodes(initial.root as Node).find(node => node.type === 'raycast-action-submenu')
  assert.ok(submenu)
  const id = String(submenu.props.submenuEventId)
  assert.match(id, /^submenu-\d+$/u)
  const send = (frame: ReturnType<typeof f.latest>, requestId: number, kind: 'submenuOpened' | 'submenuSearchChanged', value?: string, eventId: string = id, revision = frame.revision) => f.manager.send(f.owner, { sessionId: frame.sessionId, revision, eventId, requestId: `submenu-request-${requestId}`, kind, ...(value === undefined ? {} : { value }) } as any)

  await assert.rejects(async () => await send(initial, 1, 'submenuOpened'), /current approved action/i)
  await assert.rejects(async () => await send(f.latest(), 2, 'submenuSearchChanged', 'forbidden query'), /current approved action/i)
  assert.deepEqual(f.effects, [], 'Neither callback reaches the clipboard provider')

  const beforeRejectedControls = JSON.stringify(f.latest().root)
  const current = f.latest()
  await assert.rejects(async () => await f.manager.send({ webContentsId: 24 }, { sessionId: current.sessionId, revision: current.revision, eventId: id, requestId: 'submenu-request-3', kind: 'submenuOpened' } as any), /owner/i)
  await assert.rejects(async () => await send(current, 4, 'submenuOpened', undefined, id, current.revision + 1), /stale|busy|revision|invalid/i)
  const missingId = { sessionId: current.sessionId, revision: current.revision, requestId: 'submenu-request-5', kind: 'submenuOpened' }
  await assert.rejects(async () => await f.manager.send(f.owner, missingId as any), /invalid|submenu|event|current approved action/i)
  await assert.rejects(async () => await f.manager.send(f.owner, { sessionId: f.latest().sessionId, revision: f.latest().revision, eventId: id, requestId: 'submenu-request-1', kind: 'submenuOpened' } as any), /request|replay|current approved action/i)

  assert.equal(JSON.stringify(f.latest().root), beforeRejectedControls, 'Rejected owner, stale, missing-ID and replayed requests do not dispatch callbacks')
  assert.deepEqual(f.effects, [])
})

test('a submenu retries explicit non-admission once with the same request and never replays an admitted callback', { timeout: 15000 }, async t => {
  const f = await fixture(t, `const fs=require('node:fs'),path=require('node:path')
exports.default=()=>{
  const [prepared,setPrepared]=React.useState(false),[count,setCount]=React.useState(0),[query,setQuery]=React.useState('')
  React.useEffect(()=>{
    const marker=path.join(process.env.TMPDIR,'release-submenu'),deadline=performance.now()+8000
    let timer
    const update=()=>{
      if(fs.existsSync(marker)){clearTimeout(timer);setPrepared(true);return}
      if(performance.now()>=deadline)throw Error('Submenu retry fixture marker was not delivered')
      timer=setTimeout(update,5)
    }
    update()
    return()=>clearTimeout(timer)
  },[])
  return React.createElement(Detail,{markdown:'Prepared '+prepared+' Count '+count+' Query '+query,actions:React.createElement(ActionPanel,null,
    React.createElement(ActionPanel.Submenu,{title:'More',onOpen:()=>setCount(value=>value+1),onSearchTextChange:value=>{setQuery(value);setCount(count=>count+1)}},
      React.createElement(Action,{title:'Child',onAction:()=>{}})))})
}`, true)
  const initial = f.latest(), submenu = nodes(initial.root as Node).find(node => node.type === 'raycast-action-submenu')!
  const identity = { sessionId: initial.sessionId, eventId: String(submenu.props.submenuEventId) }
  const first = f.manager.send(f.owner, { ...identity, revision: initial.revision, requestId: 'submenu-request-1', kind: 'submenuOpened' })
  assert.throws(() => f.manager.send(f.owner, { ...identity, revision: initial.revision, requestId: 'submenu-request-2', kind: 'submenuOpened' }), /busy/)
  await first
  await f.wait(() => JSON.stringify(f.latest().root).includes('Prepared true Count 1'))
  const wire = readFileSync(f.trace, 'utf8').trim().split('\n').map(line => JSON.parse(line))
  const inputs = wire.filter(entry => entry.direction === 'input').map(entry => entry.message)
  assert.equal(inputs.length, 2)
  assert.equal(wire.filter(entry => entry.direction === 'retry').length, 1)
  assert.equal(inputs[1].revision, inputs[0].revision + 1)
  assert.deepEqual({ ...inputs[1], revision: inputs[0].revision }, inputs[0], 'Retry changes only revision, preserving callback and request identity')
  assert.throws(() => f.manager.send(f.owner, { ...identity, revision: f.latest().revision, requestId: 'submenu-request-1', kind: 'submenuOpened' }), /replay|request/)
  await f.manager.send(f.owner, { ...identity, revision: f.latest().revision, requestId: 'submenu-request-2', kind: 'submenuOpened' })
  assert.ok(JSON.stringify(f.latest().root).includes('Count 2'), 'Busy rejection leaves the next sequence available')
  assert.throws(() => f.manager.send(f.owner, { ...identity, revision: initial.revision, requestId: 'submenu-request-3', kind: 'submenuSearchChanged', value: 'stale' }), /stale/)
  await f.manager.send(f.owner, { ...identity, revision: f.latest().revision, requestId: 'submenu-request-3', kind: 'submenuSearchChanged', value: '雪 🧭' })
  assert.ok(JSON.stringify(f.latest().root).includes('Count 3 Query 雪 🧭'), 'Stale rejection leaves the sequence available for its current callback')
  assert.deepEqual(f.effects, [])
})

test('submenu defaults separate local filtering from callback admission', { timeout: 15000 }, async t => {
  const f = await fixture(t, `exports.default=()=>{
    const [query,setQuery]=React.useState('')
    return React.createElement(Detail,{markdown:'Query '+query,actions:React.createElement(ActionPanel,null,
      React.createElement(ActionPanel.Submenu,{title:'Local',isLoading:true}),
      React.createElement(ActionPanel.Submenu,{title:'Callback',onSearchTextChange:setQuery}),
      React.createElement(ActionPanelSubmenu,{title:'Both',onSearchTextChange:setQuery,filtering:true}),
      React.createElement(ActionPanel.Submenu,{title:'Unfiltered',filtering:false}),
      React.createElement(ActionPanel.Submenu,{title:'Static',icon:undefined}))})
  }`)
  const projected = nodes(f.latest().root as Node), submenus = projected.filter(node => node.type === 'raycast-action-submenu')
  assert.deepEqual(submenus.map(node => [node.props.title, node.props.filtering, node.props.searchable]), [
    ['Local', true, false], ['Callback', false, true], ['Both', true, true], ['Unfiltered', false, false],
  ])
  for (const node of submenus) {
    assert.equal(node.props.throttle, false); assert.equal(node.props.autoFocus, false)
    assert.equal(node.props.hasOnOpen, false); assert.equal(node.props.keepSectionOrder, false)
    assert.equal(node.props.isLoading, node.props.title === 'Local')
  }
  assert.ok(projected.some(node => node.type === 'raycast-action-section' && node.props.title === 'Static'))
  const current = f.latest(), local = submenus[0]!, callback = submenus[1]!
  assert.throws(() => f.manager.send(f.owner, { sessionId: current.sessionId, revision: current.revision, eventId: String(local.props.submenuEventId), requestId: 'submenu-request-1', kind: 'submenuOpened' }), /invalid|request/)
  assert.throws(() => f.manager.send(f.owner, { sessionId: current.sessionId, revision: current.revision, eventId: String(local.props.submenuEventId), requestId: 'submenu-request-1', kind: 'submenuSearchChanged', value: 'unavailable' }), /invalid|request/)
  await f.manager.send(f.owner, { sessionId: current.sessionId, revision: current.revision, eventId: String(callback.props.submenuEventId), requestId: 'submenu-request-1', kind: 'submenuSearchChanged', value: 'Owned Query' })
  assert.ok(JSON.stringify(f.latest().root).includes('Query Owned Query'), 'Missing callback rejection consumes no sequence or action slot')
  assert.deepEqual(f.effects, [])
})

test('malformed declared submenu options fail before any callback runs', { timeout: 15000 }, async t => {
  const f = await fixture(t, `const invalid=[
    ['onOpen',null],['onSearchTextChange','callback'],['throttle',1],['isLoading',null],['autoFocus','true'],
    ['filtering',null],['filtering','true'],['filtering',{}],['filtering',[]],['filtering',{keepSectionOrder:'true'}],['filtering',{keepSectionOrder:true,extra:true}]
  ];let checked=0;
  for(const [key,value] of invalid){let refused=false;try{ActionPanel.Submenu({title:'Invalid',onOpen:()=>{throw Error('Must not execute')},[key]:value})}catch(error){if(!String(error).includes('Invalid action submenu'))throw error;refused=true}if(!refused)throw Error('Accepted invalid '+key);checked++}
  exports.default=()=>React.createElement(Detail,{markdown:'Rejected '+checked+' Invalid Options'})`)
  assert.ok(JSON.stringify(f.latest().root).includes('Rejected 11 Invalid Options'))
  assert.deepEqual(f.effects, [])
})
