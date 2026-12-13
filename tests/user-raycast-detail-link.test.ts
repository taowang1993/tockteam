import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { after, test, type TestContext } from 'node:test'
import { stop } from 'esbuild'
// @ts-expect-error First-party private runtime builder.
import { buildUserRaycast } from '../scripts/user-raycast-build.mjs'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import { UserRaycastManager, type UserRaycastMessage, type UserRaycastOwner } from '../src/user-raycast-manager.ts'
import { observeSpawnedChildren, type CapturedChildRetirement } from './fixtures/user-raycast-child-retirement.ts'
type Node = { type: string; props: Record<string, unknown>; children: Array<Node | string> }
const nodes = (node: Node): Node[] => [node, ...node.children.flatMap(child => typeof child === 'string' ? [] : nodes(child))]
after(() => stop())
async function fixture(t: TestContext, source: string, openWebURL?: (owner: UserRaycastOwner, url: string) => Promise<void> | void) {
  t.signal.throwIfAborted()
  const processes = observeSpawnedChildren(t), retirements = new Map<number, CapturedChildRetirement>()
  const root = mkdtempSync(join(tmpdir(), 'tockteam-detail-link-')), runtime = join(root, 'host'), folder = join(root, 'source'), owner = { webContentsId: 17 }
  const install = new UserRaycastInstall(join(root, 'installed')), messages: UserRaycastMessage[] = [], errors: string[] = [], groups = new Set<number>()
  const handlers = openWebURL === undefined ? {} : { openWebURL }
  const manager = new UserRaycastManager({ install, runtime, nodePath: process.execPath, artifact: resolve('plugins/trusted-raycast/vendor/google-translate.tar'), ...handlers,
    onMessage: (_owner, message) => { rememberChild(); messages.push(message) }, onError: (_owner, error) => errors.push(error.message), copyText: () => { throw Error('Clipboard prohibited') } })
  const rememberChild = () => { const pid = manager.childPid; if (pid) { groups.add(pid); retirements.set(pid, processes.capture(pid)) } }
  t.after(async () => { try { await manager.close(); for (const pid of groups) { const child = retirements.get(pid); assert.ok(child); child.assertRetired({ group: true }) } t.diagnostic(`Stopped link fixture groups: ${[...groups].join(', ')}`) } finally { rmSync(root, { recursive: true, force: true }) } })
  await buildUserRaycast(runtime)
  t.signal.throwIfAborted()
  mkdirSync(folder)
  writeFileSync(join(folder, 'package.json'), JSON.stringify({ name: 'detail-link-fixture', title: 'Offline Link', commands: [{ name: 'show', mode: 'view' }] }))
  writeFileSync(join(folder, 'show.js'), `const React=require('react');const { Detail, List, Action, ActionPanel, OpenInBrowserAction, open, useNavigation }=require('@raycast/api');global.fetch=()=>{throw Error('Network prohibited')};\n${source}`)
  const chosen = install.prepare(folder, 'show'); install.approve(chosen.digest); install.enable()
  const opening = manager.start(owner); rememberChild(); await opening
  const latest = () => messages.findLast(message => message.type === 'ready' || message.type === 'patch')!
  const wait = async (check: () => boolean) => { const until = performance.now() + 3000; while (!check() && !errors.length && performance.now() < until) await new Promise(resolve => setTimeout(resolve, 5)); assert.deepEqual(errors, []); assert.ok(check(), 'Link fixture did not reach expected state') }
  const invoke = (text: string) => { const frame = latest(), node = nodes(frame.root as Node).find(node => node.props.text === text || node.props.title === text), from = messages.length; assert.ok(node?.props.actionEventId, 'Missing owned Link/action: ' + text); manager.send(owner, { sessionId: frame.sessionId, revision: frame.revision, eventId: String(node.props.actionEventId), kind: 'action' }); return { frame, node, from } }
  const outcome = async (run: ReturnType<typeof invoke>, succeeded: boolean) => { await wait(() => messages.slice(run.from).some(message => message.type === 'outcome' && message.eventId === run.node.props.actionEventId && message.revision === run.frame.revision)); assert.equal(messages.findLast(message => message.type === 'outcome')?.succeeded, succeeded) }
  return { manager, owner, latest, wait, invoke, outcome, messages, errors }
}

test('public Detail Metadata Link retains its URL privately and awaits one owned Host acknowledgement', { timeout: 10000 }, async t => {
  const calls: Array<{ owner: UserRaycastOwner; url: string }> = []; let release!: () => void
  const held = new Promise<void>(resolve => { release = resolve })
  const f = await fixture(t, `exports.default=()=>{if(typeof Detail.Metadata.Link!=='function'||Detail.Metadata.Link!==List.Item.Detail.Metadata.Link)throw Error('Missing public shared Detail.Metadata.Link');return React.createElement(Detail,{markdown:'Body',metadata:React.createElement(Detail.Metadata,null,React.createElement(Detail.Metadata.Link,{title:'Website',text:'<img>Literal Link',target:'https://example.invalid/article?x=1#part'}))})}`, async (owner, url) => { calls.push({ owner, url }); await held })
  t.after(() => release())
  const projection = JSON.stringify(f.latest().root), link = nodes(f.latest().root as Node).find(node => node.type === 'raycast-detail-link')!
  assert.ok(link); assert.deepEqual(Object.keys(link.props).sort(), ['actionEventId', 'text', 'title'])
  assert.equal(projection.includes('example.invalid'), false); assert.equal(Object.hasOwn(link.props, 'onAction'), false); assert.deepEqual(calls, [])
  assert.throws(() => f.manager.send({ webContentsId: 18 }, { sessionId: f.latest().sessionId, revision: f.latest().revision, eventId: String(link.props.actionEventId), kind: 'action' }), /owner/)
  const run = f.invoke('<img>Literal Link'); await f.wait(() => calls.length === 1)
  assert.deepEqual(calls, [{ owner: f.owner, url: 'https://example.invalid/article?x=1#part' }])
  assert.equal(f.messages.some(message => message.type === 'outcome'), false, 'Action success must wait for the Host')
  release(); await f.outcome(run, true); assert.equal(calls.length, 1)
})

test('selected open and both browser Action names acknowledge success and reject unavailable or failed adapters', { timeout: 15000 }, async t => {
  const calls: string[] = []; let rejected = true
  const f = await fixture(t, `exports.default=()=>React.createElement(Detail,{markdown:'Body',actions:React.createElement(ActionPanel,null,
    React.createElement(Action,{title:'Open API',onAction:()=>open('HTTP://EXAMPLE.INVALID/api')}),
    React.createElement(Action.OpenInBrowser,{title:'Open Action',url:'https://example.invalid/action'}),
    React.createElement(OpenInBrowserAction,{title:'Legacy Browser',url:'https://example.invalid/legacy'}))})`, (_owner, url) => { calls.push(url); if (rejected) throw Error('Fixture browser rejected') })
  const failed = f.invoke('Open API'); await f.outcome(failed, false); assert.match(f.messages.findLast(message => message.type === 'outcome')!.message!, /Fixture browser rejected/)
  rejected = false; for (const title of ['Open API', 'Open Action', 'Legacy Browser']) await f.outcome(f.invoke(title), true)
  assert.deepEqual(calls, ['http://example.invalid/api', 'http://example.invalid/api', 'https://example.invalid/action', 'https://example.invalid/legacy'])
  const unavailable = await fixture(t, `exports.default=()=>React.createElement(Detail,{actions:React.createElement(ActionPanel,null,React.createElement(Action,{title:'Missing Adapter',onAction:()=>open('https://example.invalid')}))})`)
  await unavailable.outcome(unavailable.invoke('Missing Adapter'), false); assert.match(unavailable.messages.findLast(message => message.type === 'outcome')!.message!, /Browser.*unavailable/i)
})

test('Detail links remain bound to their mounted screen and retired sessions cannot open them', { timeout: 10000 }, async t => {
  const calls: string[] = []
  const f = await fixture(t, `const link=()=>React.createElement(Detail.Metadata,null,React.createElement(Detail.Metadata.Link,{title:'Website',text:'Root Website',target:'https://example.invalid/root'}));function Child(){const navigation=useNavigation();return React.createElement(Detail,{markdown:'Child',actions:React.createElement(ActionPanel,null,React.createElement(Action,{title:'Pop',onAction:navigation.pop}))})}exports.default=()=>{const navigation=useNavigation();return React.createElement(Detail,{metadata:link(),actions:React.createElement(ActionPanel,null,React.createElement(Action,{title:'Push',onAction:()=>navigation.push(React.createElement(Child))}))})}`, (_owner, url) => { calls.push(url) })
  const root = f.latest(), link = nodes(root.root as Node).find(node => node.type === 'raycast-detail-link')!
  await f.outcome(f.invoke('Push'), true); assert.equal(JSON.stringify(f.latest().root).includes('Root Website'), false)
  assert.throws(() => f.manager.send(f.owner, { sessionId: root.sessionId, revision: f.latest().revision, eventId: String(link.props.actionEventId), kind: 'action' }), /stale/)
  assert.deepEqual(calls, []); await f.outcome(f.invoke('Pop'), true); await f.outcome(f.invoke('Root Website'), true)
  assert.deepEqual(calls, ['https://example.invalid/root']); await f.manager.close()
  assert.throws(() => f.manager.send(f.owner, { sessionId: root.sessionId, revision: f.latest().revision, eventId: String(link.props.actionEventId), kind: 'action' }), /stale/); assert.equal(calls.length, 1)
})

test('open rejects unavailable files, unsupported URI targets and application overrides without issuing a browser effect', { timeout: 10000 }, async t => {
  const calls: string[] = [], targets = ['file:///tmp/file', 'com.raycast://extension', 'javascript:alert(1)', 'https://user:password@example.invalid', 'https://example.invalid/\npath', 'https:example.invalid', 'https://example.invalid/' + 'x'.repeat(4096)]
  const f = await fixture(t, `const urls=${JSON.stringify(targets)};exports.default=()=>React.createElement(Detail,{actions:React.createElement(ActionPanel,null,...urls.map((url,i)=>React.createElement(Action,{key:i,title:'Invalid '+i,onAction:()=>open(url)})),React.createElement(Action,{title:'Other App',onAction:()=>open('https://example.invalid','/Applications/Other.app')}))})`, (_owner, url) => { calls.push(url) })
  for (let i = 0; i < targets.length; i++) { await f.outcome(f.invoke('Invalid ' + i), false); assert.match(f.messages.findLast(message => message.type === 'outcome')!.message!, i === 0 ? /File opening is unavailable/ : /HTTP\(S\)/) }
  await f.outcome(f.invoke('Other App'), false); assert.match(f.messages.findLast(message => message.type === 'outcome')!.message!, /application/); assert.deepEqual(calls, [])
})

test('invalid Link URLs and forged or active-target projections never acquire browser authority', { timeout: 45_000 }, async t => {
  const calls: string[] = []
  for (const target of ['file:///tmp/file', 'https://user:secret@example.invalid', 'https://example.invalid/\tpath']) await assert.rejects(fixture(t, `exports.default=()=>React.createElement(Detail,{metadata:React.createElement(Detail.Metadata,null,React.createElement(Detail.Metadata.Link,{title:'Website',text:'Website',target:${JSON.stringify(target)}}))})`, (_owner, url) => { calls.push(url) }), /Invalid Detail Web link/)
  for (const props of ["{title:'Website',text:'Website',actionEventId:'action-1'}", "{title:'Website',text:'Website'}", "{title:'Website',text:'Website',url:'https://example.invalid',onAction:()=>{}}"])
    await assert.rejects(fixture(t, `exports.default=()=>React.createElement(Detail,{metadata:React.createElement(Detail.Metadata,null,React.createElement('raycast-detail-link',${props}))})`, (_owner, url) => { calls.push(url) }), /caller-supplied Detail link handle|Invalid extension projection/)
  assert.deepEqual(calls, [])
})

test('a command cannot open a browser during initial rendering without a current action', { timeout: 10000 }, async t => {
  const calls: string[] = []
  const f = await fixture(t, `exports.default=()=>{const [status,setStatus]=React.useState('Waiting');React.useEffect(()=>{open('https://example.invalid').then(()=>setStatus('Incorrect success'),error=>setStatus(error.message))},[]);return React.createElement(Detail,{markdown:status})}`, (_owner, url) => { calls.push(url) })
  await f.wait(() => JSON.stringify(f.latest().root).includes('current approved action')); assert.deepEqual(calls, [])
})

const untilError = async (errors: string[]) => { const until = performance.now() + 3000; while (!errors.length && performance.now() < until) await new Promise(resolve => setTimeout(resolve, 5)); assert.equal(errors.length, 1) }
const rawRequestFixture = (change: string, finish = false) => `process.stdin.on('data',bytes=>{const event=JSON.parse(String(bytes).trim());if(event.type!=='event'||event.kind!=='action')return;const base={type:'native',extensionId:process.env.TOCKTEAM_USER_RAYCAST_ID,sessionId:process.env.TOCKTEAM_USER_RAYCAST_SESSION,revision:event.revision,eventId:event.eventId,requestId:'native-fixture',kind:'openWeb',url:'https://example.invalid'};process.stdout.write(JSON.stringify(${change})+'\\n'${finish ? "+JSON.stringify({type:'outcome',extensionId:base.extensionId,sessionId:base.sessionId,revision:event.revision,eventId:event.eventId,succeeded:true,message:''})+'\\n'" : ''})});exports.default=()=>React.createElement(Detail,{actions:React.createElement(ActionPanel,null,React.createElement(Action,{title:'Request',onAction:()=>new Promise(()=>{})}))})`

test('malformed native Web requests are rejected independently at the Host boundary', { timeout: 45_000 }, async t => {
  const calls: string[] = []
  for (const change of ["{...base,url:'file:///tmp/file'}", "{...base,url:'https://user:secret@example.invalid'}", "{...base,url:'https://example.invalid/'+ 'x'.repeat(4096)}", "{...base,kind:'other'}", "{...base,path:'/tmp/file'}", "{...base,requestId:''}", "{...base,eventId:'action-999'}", "{...base,revision:event.revision+1}", "{...base,sessionId:'wrong'}"]) {
    const f = await fixture(t, rawRequestFixture(change), (_owner, url) => { calls.push(url) }); f.invoke('Request'); await untilError(f.errors)
    assert.match(f.errors[0]!, /Unowned native extension request|Invalid extension message identity/); await f.manager.close()
  }
  assert.deepEqual(calls, [])
})

test('queued Web effects lose authority if the action finishes before the adapter runs', { timeout: 10000 }, async t => {
  const calls: string[] = [], f = await fixture(t, rawRequestFixture('base', true), (_owner, url) => { calls.push(url) })
  await f.outcome(f.invoke('Request'), true); await new Promise(resolve => setImmediate(resolve)); assert.deepEqual(calls, [])
})

test('only one native request is admitted per action', { timeout: 10000 }, async t => {
  const calls: string[] = [], f = await fixture(t, `exports.default=()=>React.createElement(Detail,{actions:React.createElement(ActionPanel,null,React.createElement(Action,{title:'Twice',onAction:async()=>{await open('https://example.invalid/first');await open('https://example.invalid/second')}}))})`, (_owner, url) => { calls.push(url) })
  f.invoke('Twice'); await untilError(f.errors); assert.match(f.errors[0]!, /Unowned native extension request/); assert.deepEqual(calls, ['https://example.invalid/first'])
})

test('closing the owner drops late browser acknowledgements', { timeout: 10000 }, async t => {
  const calls: string[] = []; let release!: () => void; const held = new Promise<void>(resolve => { release = resolve }); t.after(() => release())
  const f = await fixture(t, `exports.default=()=>React.createElement(Detail,{metadata:React.createElement(Detail.Metadata,null,React.createElement(Detail.Metadata.Link,{title:'Website',text:'Website',target:'https://example.invalid'}))})`, async (_owner, url) => { calls.push(url); await held })
  f.invoke('Website'); await f.wait(() => calls.length === 1); await f.manager.closeOwner(f.owner); const count = f.messages.length
  release(); await new Promise(resolve => setImmediate(resolve)); assert.equal(f.messages.length, count); assert.equal(f.messages.some(message => message.type === 'outcome'), false)
})

test('an unacknowledged Web effect times out as failure, never success', { timeout: 15000 }, async t => {
  const calls: string[] = [], f = await fixture(t, `exports.default=()=>React.createElement(Detail,{metadata:React.createElement(Detail.Metadata,null,React.createElement(Detail.Metadata.Link,{title:'Website',text:'Website',target:'https://example.invalid'}))})`, (_owner, url) => { calls.push(url); return new Promise<void>(() => {}) })
  const run = f.invoke('Website'), until = performance.now() + 12000
  while (!f.messages.slice(run.from).some(message => message.type === 'outcome') && !f.errors.length && performance.now() < until) await new Promise(resolve => setTimeout(resolve, 20))
  assert.deepEqual(f.errors, []); const outcome = f.messages.findLast(message => message.type === 'outcome'); assert.equal(outcome?.succeeded, false); assert.match(outcome?.message ?? '', /Browser timed out/); assert.deepEqual(calls, ['https://example.invalid/'])
})

test('browser Action success callbacks wait for acknowledgement and preserve the original URL for both public names', { timeout: 15000 }, async t => {
  const calls: string[] = []; let mode: 'fail' | 'hold' | 'succeed' = 'fail', release!: () => void
  const held = new Promise<void>(resolve => { release = resolve }); t.after(() => release())
  const f = await fixture(t, `exports.default=()=>{const [count,setCount]=React.useState(0);const callback=expected=>url=>{if(url!==expected)throw Error('Callback changed the original URL');setCount(value=>value+1)};return React.createElement(Detail,{markdown:'Callbacks: '+count,actions:React.createElement(ActionPanel,null,
    React.createElement(Action.OpenInBrowser,{title:'Current Browser',url:'HTTP://EXAMPLE.INVALID/current',onOpen:callback('HTTP://EXAMPLE.INVALID/current')}),
    React.createElement(OpenInBrowserAction,{title:'Legacy Browser',url:'https://example.invalid/legacy',onOpen:callback('https://example.invalid/legacy')}))})}`, async (_owner, url) => { calls.push(url); if (mode === 'fail') throw Error('Fixture browser rejected'); if (mode === 'hold') await held })
  const displayed = (count: number) => nodes(f.latest().root as Node).some(node => node.type === 'raycast-detail' && node.props.markdown === 'Callbacks: ' + count)
  await f.outcome(f.invoke('Current Browser'), false); assert.ok(displayed(0), 'A failed Host effect must not call onOpen')
  mode = 'hold'; const pending = f.invoke('Current Browser'); await f.wait(() => calls.length === 2)
  assert.ok(displayed(0), 'onOpen must not run before Host acknowledgement'); assert.equal(f.messages.slice(pending.from).some(message => message.type === 'outcome'), false)
  release(); await f.outcome(pending, true); await f.wait(() => displayed(1))
  mode = 'succeed'; await f.outcome(f.invoke('Legacy Browser'), true); await f.wait(() => displayed(2))
  assert.deepEqual(calls, ['http://example.invalid/current', 'http://example.invalid/current', 'https://example.invalid/legacy'])
})

test('browser callback errors fail the action without repeating its completed Host effect', { timeout: 10000 }, async t => {
  const calls: string[] = []
  const f = await fixture(t, `exports.default=()=>React.createElement(Detail,{actions:React.createElement(ActionPanel,null,
    React.createElement(Action.OpenInBrowser,{title:'Callback Failure',url:'https://example.invalid/callback',onOpen:()=>{throw Error('Fixture callback failed')}}),
    React.createElement(Action.OpenInBrowser,{title:'Async Callback Failure',url:'https://example.invalid/async-callback',onOpen:async()=>{await Promise.resolve();throw Error('Fixture async callback failed')}}))})`, (_owner, url) => { calls.push(url) })
  for (const title of ['Callback Failure', 'Async Callback Failure']) { await f.outcome(f.invoke(title), false); assert.match(f.messages.findLast(message => message.type === 'outcome')!.message!, /Fixture (async )?callback failed/) }
  assert.deepEqual(calls, ['https://example.invalid/callback', 'https://example.invalid/async-callback'])
  const unavailable = await fixture(t, `exports.default=()=>React.createElement(Detail,{actions:React.createElement(ActionPanel,null,React.createElement(OpenInBrowserAction,{title:'Unavailable Browser',url:'https://example.invalid',onOpen:()=>{throw Error('Unexpected success callback')}}))})`)
  await unavailable.outcome(unavailable.invoke('Unavailable Browser'), false); assert.match(unavailable.messages.findLast(message => message.type === 'outcome')!.message!, /Browser.*unavailable/i)
  const invalid = await fixture(t, `exports.default=()=>React.createElement(Detail,{actions:React.createElement(ActionPanel,null,React.createElement(Action.OpenInBrowser,{title:'Invalid Browser',url:'file:///private/invalid',onOpen:()=>{throw Error('Unexpected success callback')}}))})`, (_owner, url) => { calls.push(url) })
  await invalid.outcome(invalid.invoke('Invalid Browser'), false); assert.match(invalid.messages.findLast(message => message.type === 'outcome')!.message!, /HTTP\(S\)/); assert.equal(calls.length, 2)
})

test('browser success callbacks do not revive a closed owner or run on a timeout', { timeout: 20000 }, async t => {
  const calls: string[] = []; let release!: () => void
  const held = new Promise<void>(resolve => { release = resolve }); t.after(() => release())
  const command = `exports.default=()=>{const [count,setCount]=React.useState(0);return React.createElement(Detail,{markdown:'Callbacks: '+count,actions:React.createElement(ActionPanel,null,React.createElement(Action.OpenInBrowser,{title:'Pending Browser',url:'https://example.invalid/pending',onOpen:()=>setCount(value=>value+1)}))})}`
  const closed = await fixture(t, command, async (_owner, url) => { calls.push(url); await held })
  closed.invoke('Pending Browser'); await closed.wait(() => calls.length === 1); await closed.manager.closeOwner(closed.owner); const count = closed.messages.length
  release(); await new Promise(resolve => setImmediate(resolve)); assert.equal(closed.messages.length, count); assert.equal(closed.messages.some(message => message.type === 'outcome'), false)
  const timed = await fixture(t, command, (_owner, url) => { calls.push(url); return new Promise<void>(() => {}) }), run = timed.invoke('Pending Browser'), until = performance.now() + 12000
  while (!timed.messages.slice(run.from).some(message => message.type === 'outcome') && !timed.errors.length && performance.now() < until) await new Promise(resolve => setTimeout(resolve, 20))
  assert.deepEqual(timed.errors, []); const outcome = timed.messages.findLast(message => message.type === 'outcome'); assert.equal(outcome?.succeeded, false); assert.match(outcome?.message ?? '', /Browser timed out/)
  assert.ok(nodes(timed.latest().root as Node).some(node => node.type === 'raycast-detail' && node.props.markdown === 'Callbacks: 0')); assert.deepEqual(calls, ['https://example.invalid/pending', 'https://example.invalid/pending'])
})

test('bundled browser callbacks preserve the existing Google Translate provider route and acknowledgement', async t => {
  const { createRequire, registerHooks } = await import('node:module'), { pathToFileURL } = await import('node:url')
  const require = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url)), react = pathToFileURL(require.resolve('react')).href
  const hooks = registerHooks({ resolve(specifier, context, next) { return specifier === 'react' ? { url: react, shortCircuit: true } : next(specifier, context) } })
  const api = await import('../src/trusted-raycast-compat-api.ts').finally(() => hooks.deregister()), previous = process.env.TOCKTEAM_USER_RAYCAST_ID
  delete process.env.TOCKTEAM_USER_RAYCAST_ID
  t.after(() => { if (previous === undefined) delete process.env.TOCKTEAM_USER_RAYCAST_ID; else process.env.TOCKTEAM_USER_RAYCAST_ID = previous })
  const calls: Array<{ kind: string; url: string | undefined }> = [], callbacks: string[] = [], url = 'https://translate.google.com/?sl=auto&tl=en&text=fixture&op=translate'; let release!: () => void, failed = false
  const held = new Promise<void>(resolve => { release = resolve }); t.after(() => release())
  api.configureCompatibility({ native: async request => { calls.push({ kind: request.kind, url: request.url }); if (failed) throw Error('Fixture bundled browser rejected'); await held }, selection: async () => { throw Error('Selection prohibited') }, toast: () => { throw Error('Toast prohibited') } })
  const props = { url, onOpen: (value: string) => { callbacks.push(value) } }, action = api.Action.OpenInBrowser(props).props.onAction
  assert.ok(typeof action === 'function'); const pending = action(); await new Promise(resolve => setImmediate(resolve))
  assert.deepEqual(calls, [{ kind: 'openGoogleTranslate', url }]); assert.deepEqual(callbacks, []); release(); await pending; assert.deepEqual(callbacks, [url])
  failed = true; const legacy = api.OpenInBrowserAction(props).props.onAction; assert.ok(typeof legacy === 'function'); await assert.rejects(legacy(), /Fixture bundled browser rejected/)
  assert.deepEqual(callbacks, [url]); assert.deepEqual(calls, [{ kind: 'openGoogleTranslate', url }, { kind: 'openGoogleTranslate', url }])
})

test('public Open action names open approved Web targets and acknowledge callbacks with the original target', { timeout: 15000 }, async t => {
  const calls: string[] = []; let release!: () => void
  const held = new Promise<void>(resolve => { release = resolve }); t.after(() => release())
  const f = await fixture(t, `const {OpenAction}=require('@raycast/api');exports.default=()=>{const [count,setCount]=React.useState(0);
    if(typeof Action.Open!=='function'||typeof OpenAction!=='function')return React.createElement(Detail,{markdown:'Missing public Open actions'});
    if(OpenAction!==Action.Open)throw Error('Open alias must share its implementation');
    const callback=expected=>target=>{if(target!==expected)throw Error('Callback changed the original target');setCount(value=>value+1)};
    return React.createElement(Detail,{markdown:'Opened: '+count,actions:React.createElement(ActionPanel,null,
      React.createElement(Action.Open,{title:'Open Current',target:'HTTP://EXAMPLE.INVALID/current',onOpen:callback('HTTP://EXAMPLE.INVALID/current')}),
      React.createElement(OpenAction,{title:'Open Legacy',target:'https://example.invalid/legacy',onOpen:callback('https://example.invalid/legacy')}))})}`, async (_owner, url) => { calls.push(url); await held })
  assert.equal(JSON.stringify(f.latest().root).includes('Missing public Open actions'), false, 'API 2.0.3 declares callable Action.Open and OpenAction')
  const displayed = (count: number) => nodes(f.latest().root as Node).some(node => node.type === 'raycast-detail' && node.props.markdown === 'Opened: ' + count)
  const pending = f.invoke('Open Current'); await f.wait(() => calls.length === 1)
  assert.ok(displayed(0)); assert.equal(f.messages.slice(pending.from).some(message => message.type === 'outcome'), false)
  release(); await f.outcome(pending, true); await f.wait(() => displayed(1))
  await f.outcome(f.invoke('Open Legacy'), true); await f.wait(() => displayed(2)); assert.deepEqual(calls, ['http://example.invalid/current', 'https://example.invalid/legacy'])
})

test('Open actions report failures, allow retry and do not repeat effects when their callback rejects', { timeout: 15000 }, async t => {
  const calls: string[] = []; let rejected = true
  const f = await fixture(t, `const {OpenAction}=require('@raycast/api');exports.default=()=>{const [count,setCount]=React.useState(0);return React.createElement(Detail,{markdown:'Opened: '+count,actions:React.createElement(ActionPanel,null,
    React.createElement(Action.Open,{title:'Retry Open',target:'https://example.invalid/retry',shortcut:{modifiers:['cmd'],key:'o'},onOpen:()=>setCount(value=>value+1)}),
    React.createElement(OpenAction,{title:'Plain Open',target:'https://example.invalid/plain'}),
    React.createElement(Action.Open,{title:'Rejected Callback',target:'https://example.invalid/callback',onOpen:async()=>{await Promise.resolve();throw Error('Fixture Open callback failed')}}))})}`, (_owner, url) => { calls.push(url); if (rejected) throw Error('Fixture Open browser rejected') })
  const projection = JSON.stringify(f.latest().root), retry = nodes(f.latest().root as Node).find(node => node.props.title === 'Retry Open')!
  assert.equal(projection.includes('example.invalid'), false); assert.equal(retry.props.shortcut, JSON.stringify({ modifiers: ['cmd'], key: 'o' }))
  await f.outcome(f.invoke('Retry Open'), false); assert.match(f.messages.findLast(message => message.type === 'outcome')!.message!, /Fixture Open browser rejected/)
  assert.ok(nodes(f.latest().root as Node).some(node => node.props.markdown === 'Opened: 0'))
  rejected = false; await f.outcome(f.invoke('Retry Open'), true); await f.wait(() => nodes(f.latest().root as Node).some(node => node.props.markdown === 'Opened: 1'))
  await f.outcome(f.invoke('Plain Open'), true); await f.outcome(f.invoke('Rejected Callback'), false); assert.match(f.messages.findLast(message => message.type === 'outcome')!.message!, /Fixture Open callback failed/)
  assert.deepEqual(calls, ['https://example.invalid/retry', 'https://example.invalid/retry', 'https://example.invalid/plain', 'https://example.invalid/callback'])
})

test('Open convenience actions preserve unavailable-file, unsupported URI and application boundaries without success callbacks', { timeout: 15000 }, async t => {
  const calls: string[] = [], targets = ['file:///private/invalid', '/private/invalid', 'com.raycast://extension', 'javascript:alert(1)', 'https://user:secret@example.invalid', 'https://example.invalid/\npath', 'https:example.invalid', 'https://example.invalid/' + 'x'.repeat(4096)]
  const f = await fixture(t, `const {OpenAction}=require('@raycast/api');const targets=${JSON.stringify(targets)};exports.default=()=>React.createElement(Detail,{actions:React.createElement(ActionPanel,null,
    ...targets.map((target,i)=>React.createElement(i%2?OpenAction:Action.Open,{key:i,title:'Invalid Open '+i,target,onOpen:()=>{throw Error('Unexpected success callback')}})),
    React.createElement(Action.Open,{title:'Other Application',target:'https://example.invalid',application:'com.example.Other',onOpen:()=>{throw Error('Unexpected success callback')}}),
    React.createElement(OpenAction,{title:'Application Object',target:'https://example.invalid',application:{name:'Other',path:'/Applications/Other.app'},onOpen:()=>{throw Error('Unexpected success callback')}}))})`, (_owner, url) => { calls.push(url) })
  for (let i = 0; i < targets.length; i++) { await f.outcome(f.invoke('Invalid Open ' + i), false); assert.match(f.messages.findLast(message => message.type === 'outcome')!.message!, i < 2 ? /File opening is unavailable/ : /HTTP\(S\)/) }
  for (const title of ['Other Application', 'Application Object']) { await f.outcome(f.invoke(title), false); assert.match(f.messages.findLast(message => message.type === 'outcome')!.message!, /application/) }
  assert.deepEqual(calls, [])
  const unavailable = await fixture(t, `exports.default=()=>React.createElement(Detail,{actions:React.createElement(ActionPanel,null,React.createElement(Action.Open,{title:'Unavailable Open',target:'https://example.invalid',onOpen:()=>{throw Error('Unexpected success callback')}}))})`)
  await unavailable.outcome(unavailable.invoke('Unavailable Open'), false); assert.match(unavailable.messages.findLast(message => message.type === 'outcome')!.message!, /Browser.*unavailable/i)
})

test('closing an Open action owner drops its late acknowledgement and callback', { timeout: 10000 }, async t => {
  const calls: string[] = []; let release!: () => void
  const held = new Promise<void>(resolve => { release = resolve }); t.after(() => release())
  const f = await fixture(t, `exports.default=()=>{const [count,setCount]=React.useState(0);return React.createElement(Detail,{markdown:'Opened: '+count,actions:React.createElement(ActionPanel,null,React.createElement(Action.Open,{title:'Pending Open',target:'https://example.invalid/pending',onOpen:()=>setCount(value=>value+1)}))})}`, async (_owner, url) => { calls.push(url); await held })
  f.invoke('Pending Open'); await f.wait(() => calls.length === 1); await f.manager.closeOwner(f.owner); const count = f.messages.length
  release(); await new Promise(resolve => setImmediate(resolve)); assert.equal(f.messages.length, count); assert.equal(f.messages.some(message => message.type === 'outcome'), false)
})
