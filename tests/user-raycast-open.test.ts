import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { Script, runInNewContext } from 'node:vm'
import ts from 'typescript'
import { tmpdir } from 'node:os'
import { basename, join, resolve } from 'node:path'
import { after, test, type TestContext } from 'node:test'
import { stop } from 'esbuild'
// @ts-expect-error First-party private runtime builder.
import { buildUserRaycast } from '../scripts/user-raycast-build.mjs'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import { UserRaycastManager, type UserRaycastMessage } from '../src/user-raycast-manager.ts'
import { inertUserRaycastHudPresenter } from './fixtures/user-raycast-hud.ts'
import { requestUserRaycastFileOpen } from '../src/user-raycast-open.ts'
import { observeSpawnedChildren, type CapturedChildRetirement } from './fixtures/user-raycast-child-retirement.ts'

type ViewNode = { type: string; props: Record<string, unknown>; children: Array<ViewNode | string> }
const nodes = (node: ViewNode): ViewNode[] => [node, ...node.children.flatMap(child => typeof child === 'string' ? [] : nodes(child))]
type OpenFile = (path: string, isCurrent: () => boolean) => void | Promise<void>
after(() => stop())
async function fixture(t: TestContext, source: string, openFile?: OpenFile | false) {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-local-open-')), runtime = join(root, 'runtime'), folder = join(root, 'command'), fixturePath = join(root, 'Private Note #1.txt')
  const owner = { webContentsId: 29 }, install = new UserRaycastInstall(join(root, 'installed'))
  const observer = observeSpawnedChildren(t), retirements = new Set<CapturedChildRetirement>()
  const messages: UserRaycastMessage[] = [], errors: string[] = [], opens: string[] = [], otherEffects: string[] = []
  const manager = new UserRaycastManager({ install, runtime, nodePath: process.execPath, artifact: resolve('plugins/trusted-raycast/vendor/google-translate.tar'),
    presentHud: inertUserRaycastHudPresenter,
    onSession: () => { if (manager.childPid) retirements.add(observer.capture(manager.childPid)) },
    onMessage: (_owner, message) => { messages.push(message) }, onError: (_owner, error) => errors.push(error.message),
    ...(openFile === false ? {} : { openFile: async (actualOwner: { webContentsId: number }, path: string, isCurrent: () => boolean) => { assert.deepEqual(actualOwner, owner); assert.equal(isCurrent(), true); opens.push(path); await openFile?.(path, isCurrent) } }),
    copyText: (_owner, text) => { otherEffects.push(text) }, openWebURL: (_owner, url) => { otherEffects.push(url) }, showInFinder: (_owner, path) => { otherEffects.push(path) },
  })
  t.after(async () => {
    await manager.close()
    for (const receipt of retirements) {
      receipt.assertRetired()
      t.diagnostic(`Retired owned effect fixture child: ${receipt.pid}`)
    }
    assert.deepEqual(otherEffects, [])
    rmSync(root, { recursive: true })
    assert.equal(existsSync(root), false)
    t.diagnostic(`Removed owned effect fixture root: ${basename(root)}`)
  })
  await buildUserRaycast(runtime); mkdirSync(folder); writeFileSync(fixturePath, 'Private fixture only')
  writeFileSync(join(folder, 'package.json'), JSON.stringify({ name: 'local-open-fixture', title: 'Offline Local Open Requests', commands: [{ name: 'run', mode: 'view' }] }))
  const code = `const React=require('react');const api=require('@raycast/api');const {List,Detail,Action,ActionPanel,open,showHUD,Clipboard,Form}=api;global.fetch=()=>{throw Error('Network prohibited')};const fixturePath=${JSON.stringify(fixturePath)};\n${source}`
  new Script(code, { filename: 'first-party-local-open-fixture.js' })
  writeFileSync(join(folder, 'run.js'), code)
  const selected = install.prepare(folder, 'run'); install.approve(selected.digest); install.enable()
  await manager.start(owner)
  const latest = () => messages.findLast(message => message.type === 'ready' || message.type === 'patch')!
  const wait = async (check: () => boolean, expectedError?: RegExp) => { const end = performance.now() + 3000; while (!check() && (!errors.length || expectedError) && performance.now() < end) await new Promise(resolve => setTimeout(resolve, 5)); if (!expectedError) assert.deepEqual(errors, []); else for (const error of errors) assert.match(error, expectedError); assert.ok(check(), `Expected local-open state; actual ${JSON.stringify(messages)}`) }
  const begin = (label: string) => { const frame = latest(), eventId = String(nodes(frame.root as ViewNode).find(node => node.type === 'raycast-action' && node.props.title === label)?.props.actionEventId), after = messages.length; assert.notEqual(eventId, 'undefined'); manager.send(owner, { sessionId: frame.sessionId, revision: frame.revision, eventId, kind: 'action' }); return { frame, eventId, after } }
  const outcome = async ({ frame, eventId, after }: ReturnType<typeof begin>, succeeded = true) => { const find = () => messages.slice(after).find(message => message.type === 'outcome' && message.eventId === eventId && message.revision === frame.revision); await wait(() => !!find()); const result = find()!; assert.equal(result.succeeded, succeeded, result.message); return result }
  return { manager, owner, messages, errors, latest, wait, begin, outcome, fixturePath, folder, opens, invoke: async (label: string, succeeded = true) => outcome(begin(label), succeeded) }
}

test('open API accepts a local file through a private acknowledged Host request', async t => {
  const f = await fixture(t, `exports.default=()=>React.createElement(List,null,React.createElement(List.Item,{title:'Root',actions:React.createElement(ActionPanel,null,React.createElement(Action,{title:'Open File',onAction:async()=>{await open(fixturePath);await showHUD('File Accepted')}}))}));`)
  await f.invoke('Open File')
  assert.deepEqual(f.opens, [f.fixturePath])
  assert.ok(f.messages.some(message => message.type === 'toast' && message.title === 'File Accepted'))
  assert.equal(JSON.stringify(f.latest().root).includes(f.fixturePath), false)
  assert.equal(readFileSync(f.fixturePath, 'utf8'), 'Private fixture only')
})

test('the isolated Main file adapter denies proof mode, owner loss and stale leases before dispatch', async t => {
  // Inspect only this first-party factory, not the application entry or any native operation.
  const source = ts.createSourceFile('main.ts', readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8'), ts.ScriptTarget.ES2024, true)
  const expressions: string[] = []
  const visit = (node: ts.Node): void => {
    if (ts.isNewExpression(node) && node.expression.getText(source) === 'UserRaycastManager') {
      const options = node.arguments?.[0]
      if (options && ts.isObjectLiteralExpression(options)) for (const property of options.properties) if (ts.isPropertyAssignment(property) && property.name.getText(source) === 'openFile') expressions.push(property.initializer.getText(source))
    }
    ts.forEachChild(node, visit)
  }
  visit(source); assert.equal(expressions.length, 1, 'The Desktop owner must provide one finite file-open adapter')
  const compiled = ts.transpileModule(`(command => (${expressions[0]}))`, { compilerOptions: { target: ts.ScriptTarget.ES2024, module: ts.ModuleKind.CommonJS } }).outputText
  const root = mkdtempSync(join(tmpdir(), 'tockteam-local-open-main-')), path = join(root, 'Private Note.txt')
  t.after(() => rmSync(root, { recursive: true, force: true })); writeFileSync(path, 'Private fixture only')
  let windowClosed = false, contentsClosed = false, current = true, ownerId = 29
  const calls: string[] = [], context = { trustedRaycastDenyEffectsProofEnabled: false, requestUserRaycastFileOpen,
    userRaycast: { menuActive: true }, // A different menu cannot keep a foreground owner alive.
    BrowserWindow: { getAllWindows: () => [{ isDestroyed: () => windowClosed, webContents: { id: ownerId, isDestroyed: () => contentsClosed } }] },
    openDesktopPath: async (target: string) => { calls.push(target); return '' },
  }
  const adapter = runInNewContext(compiled, context)(Object.freeze({ mode: 'view' })) as (owner: { webContentsId: number }, path: string, isCurrent: () => boolean) => Promise<void>
  const owner = { webContentsId: 29 }, lease = () => current
  context.trustedRaycastDenyEffectsProofEnabled = true; await assert.rejects(adapter(owner, path, lease), /unavailable/); context.trustedRaycastDenyEffectsProofEnabled = false
  windowClosed = true; await assert.rejects(adapter(owner, path, lease), /unavailable/); windowClosed = false
  contentsClosed = true; await assert.rejects(adapter(owner, path, lease), /unavailable/); contentsClosed = false
  ownerId = 99; await assert.rejects(adapter(owner, path, lease), /unavailable/); ownerId = 29
  current = false; await assert.rejects(adapter(owner, path, lease), /unavailable/); current = true
  assert.deepEqual(calls, [])
  const pending = adapter(owner, path, lease); windowClosed = true; await assert.rejects(pending, /no longer current/); windowClosed = false
  await adapter(owner, path, lease); assert.deepEqual(calls, [path])
  windowClosed = true; const menu = runInNewContext(compiled, context)(Object.freeze({ mode: 'menu-bar' })) as typeof adapter; await menu(owner, path, lease); assert.deepEqual(calls, [path, path])
  current = false; await assert.rejects(menu(owner, path, lease), /unavailable/); assert.deepEqual(calls, [path, path])
  assert.equal(readFileSync(path, 'utf8'), 'Private fixture only')
})

for (const [name, input] of [
  ['absolute path', 'fixturePath'], ['local file URL', 'require("node:url").pathToFileURL(fixturePath).href'],
  ['relative path', '"./Relative #1.txt"'], ['folder', 'require("node:path").dirname(fixturePath)'],
] as const) test(`current and legacy Open actions normalize a ${name} and preserve the callback target`, async t => {
  const f = await fixture(t, `const input=${input};const make=(Component,title)=>React.createElement(Component,{title,target:input,shortcut:{modifiers:['cmd'],key:'o'},onOpen:async target=>{if(target!==input)throw Error('Public target value changed');await showHUD('Callback Accepted')}});
    exports.default=()=>React.createElement(List,null,React.createElement(List.Item,{title:'Root',actions:React.createElement(ActionPanel,null,make(Action.Open,'Current'),make(api.OpenAction,'Legacy'))}));`)
  assert.equal(JSON.stringify(f.latest().root).includes(f.fixturePath), false)
  assert.equal(nodes(f.latest().root as ViewNode).find(node => node.props.title === 'Current')!.props.shortcut, JSON.stringify({ modifiers: ['cmd'], key: 'o' }))
  await f.invoke('Current'); await f.invoke('Legacy')
  assert.equal(f.opens.length, 2); assert.equal(f.opens[0], f.opens[1])
  if (name === 'relative path') assert.ok(f.opens[0]!.startsWith('/') && f.opens[0]!.endsWith('/Relative #1.txt'))
  else assert.equal(f.opens[0], name === 'folder' ? resolve(f.fixturePath, '..') : f.fixturePath)
  assert.equal(f.messages.filter(message => message.type === 'toast' && message.title === 'Callback Accepted').length, 2)
})

test('local Open callbacks wait for Host acknowledgement and async callback failures never replay dispatch', async t => {
  let release = () => {}, holding = true
  const f = await fixture(t, `exports.default=()=>React.createElement(List,null,React.createElement(List.Item,{title:'Root',actions:React.createElement(ActionPanel,null,
    React.createElement(Action.Open,{title:'Open',target:fixturePath,onOpen:()=>showHUD('Callback Accepted')}),
    React.createElement(api.OpenAction,{title:'Callback Error',target:fixturePath,onOpen:async()=>{await Promise.resolve();throw Error('Open callback failed')}}))}));`, () => holding ? new Promise<void>(resolve => { release = resolve }) : undefined)
  const pending = f.begin('Open')
  try { await f.wait(() => f.opens.length === 1); assert.equal(f.messages.slice(pending.after).some(message => message.type === 'outcome' || message.type === 'toast'), false); assert.throws(() => f.begin('Open'), /busy/) }
  finally { holding = false; release() }
  await f.outcome(pending)
  assert.equal(f.messages.filter(message => message.type === 'toast' && message.title === 'Callback Accepted').length, 1)
  assert.match((await f.invoke('Callback Error', false)).message!, /Open callback failed/)
  assert.deepEqual(f.opens, [f.fixturePath, f.fixturePath]); await f.invoke('Open')
  assert.equal(f.messages.filter(message => message.type === 'toast' && message.title === 'Callback Accepted').length, 2)
})

test('failed and unavailable file opening suppress success callbacks and permit a fresh healthy action', async t => {
  let failing = true
  const source = `exports.default=()=>React.createElement(List,null,React.createElement(List.Item,{title:'Root',actions:React.createElement(ActionPanel,null,React.createElement(Action.Open,{title:'Open',target:fixturePath,onOpen:()=>showHUD('Callback Accepted')}))}));`
  const f = await fixture(t, source, () => { if (failing) throw Error('Fake file opening refused') })
  assert.match((await f.invoke('Open', false)).message!, /Fake file opening refused/)
  assert.equal(f.messages.some(message => message.type === 'toast'), false)
  failing = false; await f.invoke('Open'); assert.deepEqual(f.opens, [f.fixturePath, f.fixturePath])
  const unavailable = await fixture(t, source, false)
  assert.match((await unavailable.invoke('Open', false)).message!, /File opening is unavailable/)
  assert.deepEqual(unavailable.opens, []); assert.equal(unavailable.messages.some(message => message.type === 'toast'), false)
})

test('invalid local targets and explicit applications fail before dispatch or success callbacks', async t => {
  const f = await fixture(t, `const targets=['',null,undefined,{},Buffer.from(fixturePath),'\\0bad','/tmp/\\ud800','/'+ '字'.repeat(1366),new URL('file:///tmp/a'),'file://remote.invalid/a','file:///tmp/a%2Fb','file:///tmp/a%00b','javascript:alert(1)','com.raycast://extension','https:example.invalid','https://user:secret@example.invalid','https://example.invalid/\\npath'];
    exports.default=()=>React.createElement(List,null,React.createElement(List.Item,{title:'Root',actions:React.createElement(ActionPanel,null,
      ...targets.map((target,index)=>React.createElement(Action.Open,{key:index,title:'Invalid '+index,target,onOpen:()=>showHUD('Must Not Run')})),
      ...['com.example.App',{name:'App',path:'/Applications/Fake.app'}].map((application,index)=>React.createElement(api.OpenAction,{key:'app'+index,title:'App '+index,target:fixturePath,application,onOpen:()=>showHUD('Must Not Run')})))}));`)
  for (let index = 0; index < 17; index++) await f.invoke(`Invalid ${index}`, false)
  for (let index = 0; index < 2; index++) assert.match((await f.invoke(`App ${index}`, false)).message!, /application/)
  assert.deepEqual(f.opens, []); assert.equal(f.messages.some(message => message.type === 'toast'), false)
})

test('leading whitespace does not turn an unsupported URI into a local file-opening request', async t => {
  const f = await fixture(t, `const targets=[' https://example.invalid/','\\tjavascript:alert(1)','\\nfile:///tmp/not-opened'];exports.default=()=>React.createElement(List,null,React.createElement(List.Item,{title:'Root',actions:React.createElement(ActionPanel,null,...targets.map((target,index)=>React.createElement(Action.Open,{key:index,title:'URI '+index,target,onOpen:()=>showHUD('Must Not Run')})))}));`)
  for (let index = 0; index < 3; index++) assert.match((await f.invoke(`URI ${index}`, false)).message!, /HTTP\(S\)/)
  assert.deepEqual(f.opens, []); assert.equal(f.messages.some(message => message.type === 'toast'), false)
})

test('browser convenience actions do not gain local-file authority', async t => {
  const f = await fixture(t, `exports.default=()=>React.createElement(Detail,{actions:React.createElement(ActionPanel,null,
    React.createElement(Action.OpenInBrowser,{title:'Browser',url:fixturePath,onOpen:()=>showHUD('Must Not Run')}),
    React.createElement(api.OpenInBrowserAction,{title:'Legacy Browser',url:require('node:url').pathToFileURL(fixturePath).href,onOpen:()=>showHUD('Must Not Run')}))});`)
  for (const label of ['Browser', 'Legacy Browser']) assert.match((await f.invoke(label, false)).message!, /HTTP\(S\)/)
  assert.deepEqual(f.opens, []); assert.equal(f.messages.some(message => message.type === 'toast'), false)
})

test('a field callback cannot acquire file-opening authority', async t => {
  const f = await fixture(t, `exports.default=()=>React.createElement(Form,null,React.createElement(Form.TextField,{id:'value',title:'Value',onChange:()=>open(fixturePath)}),React.createElement(ActionPanel,null,React.createElement(Action,{title:'Healthy',onAction:()=>showHUD('Healthy')})));`)
  const frame = f.latest(), field = nodes(frame.root as ViewNode).find(node => node.type === 'raycast-text-field')!
  await assert.rejects(Promise.resolve(f.manager.send(f.owner, { sessionId: frame.sessionId, revision: frame.revision, eventId: String(field.props.fieldEventId), requestId: 'file-field-1', kind: 'fieldChanged', value: 'Reject' })), /File opening requires a current approved action/)
  assert.deepEqual(f.opens, []); await f.invoke('Healthy')
})

test('a local Open callback cannot acquire a second native-effect slot', async t => {
  const f = await fixture(t, `exports.default=()=>React.createElement(List,null,React.createElement(List.Item,{title:'Root',actions:React.createElement(ActionPanel,null,React.createElement(Action.Open,{title:'Open',target:fixturePath,onOpen:()=>Clipboard.copy('Must Not Copy')}))}));`)
  f.begin('Open'); await f.wait(() => f.errors.length > 0, /Unowned native extension request/); assert.deepEqual(f.opens, [f.fixturePath])
})

test('closing the owner during a filesystem check prevents file dispatch and callbacks', async t => {
  let release = () => {}, completed: Promise<void> | undefined, lease: (() => boolean) | undefined
  const dispatched: string[] = []
  const f = await fixture(t, `exports.default=()=>React.createElement(List,null,React.createElement(List.Item,{title:'Root',actions:React.createElement(ActionPanel,null,React.createElement(Action.Open,{title:'Open',target:fixturePath,onOpen:()=>showHUD('Must Not Run')}))}));`, (path, isCurrent) => {
    lease = isCurrent
    completed = requestUserRaycastFileOpen(path, { isCurrent, checkExists: () => new Promise<void>(resolve => { release = resolve }), openPath: async target => { dispatched.push(target); return '' } })
    return completed
  })
  const pending = f.begin('Open')
  try { await f.wait(() => completed !== undefined); await f.manager.closeOwner(f.owner); assert.equal(lease!(), false) }
  finally { release() }
  await assert.rejects(completed!, /no longer current/); assert.deepEqual(dispatched, [])
  assert.equal(f.messages.some(message => message.type === 'toast' || message.type === 'outcome' && message.eventId === pending.eventId && message.revision === pending.frame.revision), false)
})

test('timed-out filesystem work cannot borrow a later action or call onOpen', async t => {
  let release = () => {}, completed: Promise<void> | undefined, lease: (() => boolean) | undefined
  const dispatched: string[] = []
  const f = await fixture(t, `const timeout=global.setTimeout;global.setTimeout=(callback,ms,...args)=>timeout(callback,ms===10000?25:ms,...args);
    exports.default=()=>React.createElement(List,null,React.createElement(List.Item,{title:'Root',actions:React.createElement(ActionPanel,null,React.createElement(Action.Open,{title:'Open',target:fixturePath,onOpen:()=>showHUD('Must Not Run')}),React.createElement(Action,{title:'Healthy',onAction:()=>showHUD('Healthy')}))}));`, (path, isCurrent) => {
    lease = isCurrent
    completed = requestUserRaycastFileOpen(path, { isCurrent, checkExists: () => new Promise<void>(resolve => { release = resolve }), openPath: async target => { dispatched.push(target); return '' } })
    return completed
  })
  const pending = f.begin('Open')
  try { await f.wait(() => completed !== undefined); assert.match((await f.outcome(pending, false)).message!, /File opening timed out/); assert.equal(lease!(), false); await f.invoke('Healthy'); assert.equal(lease!(), false) }
  finally { release() }
  await assert.rejects(completed!, /no longer current/); assert.deepEqual(dispatched, [])
  assert.equal(f.messages.some(message => message.type === 'toast' && message.title === 'Must Not Run'), false)
})

test('file dispatch acknowledges neither a retired owner nor a success callback after native work already started', async t => {
  let release = () => {}, completed: Promise<void> | undefined
  const dispatched: string[] = []
  const f = await fixture(t, `exports.default=()=>React.createElement(List,null,React.createElement(List.Item,{title:'Root',actions:React.createElement(ActionPanel,null,React.createElement(Action.Open,{title:'Open',target:fixturePath,onOpen:()=>showHUD('Must Not Run')}))}));`, (path, isCurrent) => {
    completed = requestUserRaycastFileOpen(path, { isCurrent, checkExists: async () => {}, openPath: target => { dispatched.push(target); return new Promise<string>(resolve => { release = () => resolve('') }) } })
    return completed
  })
  f.begin('Open')
  try { await f.wait(() => dispatched.length === 1); await f.manager.closeOwner(f.owner) } finally { release() }
  await assert.rejects(completed!, /no longer current/); assert.deepEqual(dispatched, [f.fixturePath])
  assert.equal(f.messages.some(message => message.type === 'outcome' || message.type === 'toast'), false)
})

test('ambient work cannot borrow the current action file-opening slot', async t => {
  const f = await fixture(t, `const fs=require('node:fs');const ambient=setInterval(()=>{if(fs.existsSync(fixturePath+'.ambient')){clearInterval(ambient);void open(fixturePath).then(()=>showHUD('Must Not Run'),()=>showHUD('Ambient Denied'))}},5);
    const release=()=>new Promise(resolve=>{const timer=setInterval(()=>{if(fs.existsSync(fixturePath+'.finish')){clearInterval(timer);resolve()}},5)});
    exports.default=()=>React.createElement(List,null,React.createElement(List.Item,{title:'Root',actions:React.createElement(ActionPanel,null,React.createElement(Action,{title:'Open',onAction:async()=>{await showHUD('Holding');await release();await open(fixturePath);await showHUD('Owned Accepted')}}))}));`)
  const pending = f.begin('Open')
  try { await f.wait(() => f.messages.some(message => message.type === 'toast' && message.title === 'Holding')); writeFileSync(f.fixturePath+'.ambient', 'Private trigger'); await f.wait(() => f.messages.some(message => message.type === 'toast' && message.title === 'Ambient Denied')); assert.deepEqual(f.opens, []) }
  finally { writeFileSync(f.fixturePath+'.finish', 'Private release') }
  await f.outcome(pending); assert.deepEqual(f.opens, [f.fixturePath]); assert.equal(f.messages.some(message => message.type === 'toast' && message.title === 'Must Not Run'), false)
})

test('an accepted local Open survives its own projection update but stale owners and events do not', async t => {
  const f = await fixture(t, `exports.default=function(){const[hidden,setHidden]=React.useState(false);return React.createElement(List,null,React.createElement(List.Item,{title:hidden?'Updated':'Root',actions:hidden?undefined:React.createElement(ActionPanel,null,React.createElement(Action,{title:'Open',onAction:async()=>{setHidden(true);await showHUD('Updated');await open(fixturePath)}}))}));};`)
  const frame = f.latest(), eventId = String(nodes(frame.root as ViewNode).find(node => node.type === 'raycast-action')!.props.actionEventId)
  assert.throws(() => f.manager.send({ webContentsId: 99 }, { sessionId: frame.sessionId, revision: frame.revision, eventId, kind: 'action' }), /owner is stale/)
  assert.throws(() => f.manager.send(f.owner, { sessionId: 'another-session', revision: frame.revision, eventId, kind: 'action' }), /owner is stale/)
  assert.deepEqual(f.opens, []); await f.invoke('Open'); assert.deepEqual(f.opens, [f.fixturePath]); assert.ok(f.latest().revision > frame.revision)
  assert.throws(() => f.manager.send(f.owner, { sessionId: frame.sessionId, revision: frame.revision, eventId, kind: 'action' }), /stale/)
})

test('Back cannot approve file opening from a navigation return callback', async t => {
  const f = await fixture(t, `function Target(){return React.createElement(List,null,React.createElement(List.Item,{title:'Target'}))}exports.default=()=>React.createElement(List,null,React.createElement(List.Item,{title:'Root',actions:React.createElement(ActionPanel,null,React.createElement(Action.Push,{title:'Push',target:React.createElement(Target),onPop:()=>open(fixturePath)}))}));`)
  await f.invoke('Push'); const frame = f.latest(), eventId = String((frame.root as ViewNode).props.navigationEventId)
  f.manager.send(f.owner, { sessionId: frame.sessionId, revision: frame.revision, eventId, kind: 'action' })
  await f.wait(() => f.errors.length > 0, /Unowned native extension request/); assert.deepEqual(f.opens, [])
})

for (const [label, forged] of [
  ['relative path', `{path:'relative.txt'}`], ['non-normalized path', `{path:'/tmp/../a'}`],
  ['ill-formed Unicode', `{path:'/tmp/\\ud800'}`], ['oversized path', `{path:'/'+ '字'.repeat(1366)}`],
  ['extra URL', `{path:fixturePath,url:'https://example.invalid/'}`], ['wrong event', `{path:fixturePath,eventId:'action-999999'}`],
  ['wrong revision', `{path:fixturePath,revision:event.revision+1}`], ['oversized request ID', `{path:fixturePath,requestId:'x'.repeat(129)}`],
] as const) test(`forged file-opening transport with ${label} is rejected before reaching the adapter`, async t => {
  const f = await fixture(t, `process.stdin.on('data',bytes=>{const event=JSON.parse(String(bytes));if(event.type==='event'&&event.kind==='action')process.stdout.write(JSON.stringify({type:'native',extensionId:process.env.TOCKTEAM_USER_RAYCAST_ID,sessionId:process.env.TOCKTEAM_USER_RAYCAST_SESSION,revision:event.revision,eventId:event.eventId,requestId:'forged-file',kind:'openFile',...${forged}})+'\\n')});
    exports.default=()=>React.createElement(List,null,React.createElement(List.Item,{title:'Root',actions:React.createElement(ActionPanel,null,React.createElement(Action,{title:'Open',onAction:()=>new Promise(()=>{})}))}));`)
  f.begin('Open'); await f.wait(() => f.errors.length > 0, /Unowned native extension request/); assert.deepEqual(f.opens, [])
})

test('queued file-opening work is revoked if the action reports completion before dispatch', async t => {
  const f = await fixture(t, `process.stdin.on('data',bytes=>{const event=JSON.parse(String(bytes));if(event.type==='event'&&event.kind==='action'){const base={extensionId:process.env.TOCKTEAM_USER_RAYCAST_ID,sessionId:process.env.TOCKTEAM_USER_RAYCAST_SESSION,revision:event.revision,eventId:event.eventId};process.stdout.write(JSON.stringify({...base,type:'native',requestId:'retired-file',kind:'openFile',path:fixturePath})+'\\n'+JSON.stringify({...base,type:'outcome',succeeded:true,message:''})+'\\n')}});
    exports.default=()=>React.createElement(List,null,React.createElement(List.Item,{title:'Root',actions:React.createElement(ActionPanel,null,React.createElement(Action,{title:'Open',onAction:()=>new Promise(()=>{})}))}));`)
  await f.invoke('Open'); await new Promise(resolve => setImmediate(resolve)); assert.deepEqual(f.opens, [])
})

test('the file Host checks existing fixtures without changing bytes and hides native failure details', async t => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-local-open-host-')); t.after(() => rmSync(root, { recursive: true, force: true }))
  const file = join(root, 'Private Note.txt'), folder = join(root, 'Folder'), link = join(root, 'Link')
  writeFileSync(file, 'Private fixture only'); mkdirSync(folder); symlinkSync(file, link)
  const calls: string[] = [], options = { isCurrent: () => true, openPath: async (path: string) => { calls.push(path); return '' } }
  for (const path of [file, folder, link]) await requestUserRaycastFileOpen(path, options)
  assert.deepEqual(calls, [file, folder, link]); assert.equal(readFileSync(file, 'utf8'), 'Private fixture only')
  await assert.rejects(requestUserRaycastFileOpen(join(root, 'Missing'), options), /^Error: File-opening target is unavailable$/)
  assert.deepEqual(calls, [file, folder, link])
  for (const openPath of [async () => 'Could not open '+file, async () => { throw Error('Private error: '+file) }, async () => undefined as unknown as string]) {
    await assert.rejects(requestUserRaycastFileOpen(file, { ...options, openPath }), /^Error: File opening was not accepted$/)
  }
  assert.equal(readFileSync(file, 'utf8'), 'Private fixture only')
})

test('the file Host validates bounded canonical paths and owner leases before filesystem work', async () => {
  let checked = 0
  const calls: string[] = [], options = { isCurrent: () => true, checkExists: async () => { checked++ }, openPath: async (path: string) => { calls.push(path); return '' } }
  for (const path of ['relative', '/tmp/../a', '/tmp//a', '/tmp/a\0b', '/tmp/\ud800', `/${'字'.repeat(1366)}`]) await assert.rejects(requestUserRaycastFileOpen(path, options), /Invalid file-opening target/)
  await assert.rejects(requestUserRaycastFileOpen('/tmp/file', { ...options, isCurrent: () => false }), /unavailable/)
  assert.equal(checked, 0); assert.deepEqual(calls, [])
  await requestUserRaycastFileOpen('/tmp/file', options); assert.equal(checked, 1); assert.deepEqual(calls, ['/tmp/file'])
})
