import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join, resolve } from 'node:path'
import { test, type TestContext } from 'node:test'
import { runInNewContext } from 'node:vm'
import ts from 'typescript'
// @ts-expect-error First-party build helper is JavaScript.
import { buildUserRaycast } from '../scripts/user-raycast-build.mjs'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import { UserRaycastManager, type UserRaycastMessage } from '../src/user-raycast-manager.ts'
import { inertUserRaycastHudPresenter } from './fixtures/user-raycast-hud.ts'
import { isUserRaycastFilePath } from '../src/user-raycast-contract.ts'
import { requestUserRaycastFinderReveal } from '../src/user-raycast-finder.ts'
import { observeSpawnedChildren, type CapturedChildRetirement } from './fixtures/user-raycast-child-retirement.ts'

type ViewNode = { type: string; props: Record<string, unknown>; children: Array<ViewNode | string> }
const nodes = (node: ViewNode): ViewNode[] => [node, ...node.children.flatMap(child => typeof child === 'string' ? [] : nodes(child))]
type Finder = (path: string, isCurrent: () => boolean) => void | Promise<void>
async function fixture(t: TestContext, source: string, finder?: Finder | false) {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-finder-')), runtime = join(root, 'runtime'), folder = join(root, 'command'), fixturePath = join(root, 'Private Note #1.txt')
  const owner = { webContentsId: 23 }, install = new UserRaycastInstall(join(root, 'installed'))
  const observer = observeSpawnedChildren(t), retirements = new Set<CapturedChildRetirement>()
  const messages: UserRaycastMessage[] = [], errors: string[] = [], reveals: string[] = [], otherEffects: string[] = []
  const manager = new UserRaycastManager({ install, runtime, nodePath: process.execPath, artifact: resolve('plugins/trusted-raycast/vendor/google-translate.tar'),
    presentHud: inertUserRaycastHudPresenter,
    onSession: () => { if (manager.childPid) retirements.add(observer.capture(manager.childPid)) },
    onMessage: (_owner, message) => { messages.push(message) }, onError: (_owner, error) => errors.push(error.message),
    ...(finder === false ? {} : { showInFinder: async (actualOwner: { webContentsId: number }, path: string, isCurrent: () => boolean) => { assert.deepEqual(actualOwner, owner); assert.equal(isCurrent(), true); reveals.push(path); await finder?.(path, isCurrent) } }),
    copyText: (_owner, text) => { otherEffects.push(text) }, openWebURL: (_owner, url) => { otherEffects.push(url) },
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
  writeFileSync(join(folder, 'package.json'), JSON.stringify({ name: 'finder-fixture', title: 'Offline Finder Requests', commands: [{ name: 'run', mode: 'view' }] }))
  writeFileSync(join(folder, 'run.js'), `const React=require('react');const api=require('@raycast/api');const {List,Action,ActionPanel,showHUD,showInFinder,Clipboard,Form}=api;global.fetch=()=>{throw Error('Network prohibited')};const fixturePath=${JSON.stringify(fixturePath)};\n${source}`)
  const selected = install.prepare(folder, 'run'); install.approve(selected.digest); install.enable()
  await manager.start(owner)
  const latest = () => messages.findLast(message => message.type === 'ready' || message.type === 'patch')!
  const wait = async (check: () => boolean, expectedError?: RegExp) => { const end = performance.now() + 3000; while (!check() && (!errors.length || expectedError) && performance.now() < end) await new Promise(resolve => setTimeout(resolve, 5)); if (!expectedError) assert.deepEqual(errors, []); else for (const error of errors) assert.match(error, expectedError); assert.ok(check(), `Expected Finder request state; actual ${JSON.stringify(messages)}`) }
  const begin = (label: string) => { const frame = latest(), eventId = String(nodes(frame.root as ViewNode).find(node => node.type === 'raycast-action' && node.props.title === label)?.props.actionEventId), after = messages.length; assert.notEqual(eventId, 'undefined'); manager.send(owner, { sessionId: frame.sessionId, revision: frame.revision, eventId, kind: 'action' }); return { frame, eventId, after } }
  const outcome = async ({ frame, eventId, after }: ReturnType<typeof begin>, succeeded = true) => { const find = () => messages.slice(after).find(message => message.type === 'outcome' && message.eventId === eventId && message.revision === frame.revision); await wait(() => !!find()); const result = find()!; assert.equal(result.succeeded, succeeded, result.message); return result }
  return { manager, owner, messages, errors, latest, wait, begin, outcome, fixturePath, folder, reveals, invoke: async (label: string, succeeded = true) => outcome(begin(label), succeeded) }
}

test('Finder reveal API sends a bounded private request and waits for its acknowledgement', async t => {
  const f = await fixture(t, `exports.default=()=>React.createElement(List,null,React.createElement(List.Item,{title:'Root',actions:React.createElement(ActionPanel,null,React.createElement(Action,{title:'Show',onAction:async()=>{await showInFinder(fixturePath);await showHUD('Finder Accepted')}}))}));`)
  await f.invoke('Show')
  assert.deepEqual(f.reveals, [f.fixturePath])
  assert.ok(f.messages.some(message => message.type === 'toast' && message.title === 'Finder Accepted'))
  assert.equal(JSON.stringify(f.latest().root).includes(f.fixturePath), false, 'Filesystem targets stay private, not in the inert view')
})

test('current and legacy Finder actions preserve labels and shortcuts without exposing paths, then call onShow after acknowledgement', async t => {
  let release = () => {}
  const f = await fixture(t, `const make=(Component,props)=>React.createElement(Component,{...props,path:fixturePath,onShow:async path=>{if(path!==fixturePath)throw Error('Wrong callback target');await showHUD('Callback Accepted')}});
    exports.default=function(){const[ready,setReady]=React.useState(false);return React.createElement(List,null,React.createElement(List.Item,{title:'Root',actions:React.createElement(ActionPanel,null,ready?[make(Action.ShowInFinder,{key:'current',shortcut:{modifiers:['cmd'],key:'f'}}),make(api.ShowInFinderAction,{key:'legacy',title:'Legacy Finder'})]:React.createElement(Action,{title:'Validate Finder',onAction:()=>{if(typeof Action.ShowInFinder!=='function'||api.ShowInFinderAction!==Action.ShowInFinder)throw Error('Missing current or legacy Finder action');setReady(true)}}))}));};`, async () => new Promise<void>(resolve => { release = resolve }))
  await f.invoke('Validate Finder')
  const action = nodes(f.latest().root as ViewNode).find(node => node.props.title === 'Show in Finder')!
  assert.equal(action.props.shortcut, JSON.stringify({ modifiers: ['cmd'], key: 'f' }))
  assert.equal(JSON.stringify(f.latest().root).includes(f.fixturePath), false)
  const first = f.begin('Show in Finder')
  try { await f.wait(() => f.reveals.length === 1); assert.equal(f.messages.some(message => message.type === 'toast' && message.title === 'Callback Accepted' || message.type === 'outcome' && message.eventId === first.eventId && message.revision === first.frame.revision), false) }
  finally { release() }
  await f.outcome(first)
  const second = f.begin('Legacy Finder')
  try { await f.wait(() => f.reveals.length === 2); assert.equal(f.messages.filter(message => message.type === 'toast' && message.title === 'Callback Accepted').length, 1) }
  finally { release() }
  await f.outcome(second)
  assert.deepEqual(f.reveals, [f.fixturePath, f.fixturePath])
  assert.equal(f.messages.filter(message => message.type === 'toast' && message.title === 'Callback Accepted').length, 2)
})

test('private Finder path validation rejects malformed Unicode and enforces encoded-byte bounds', () => {
  for (const value of [undefined, {}, '', 'relative.txt', 'file:///tmp/a', '/tmp/\0a', '/tmp/\ud800', `/${'字'.repeat(1366)}`]) assert.equal(isUserRaycastFilePath(value), false, String(value))
  for (const value of ['/', '/tmp/Private Note #1.txt', `/${'字'.repeat(1365)}`]) assert.equal(isUserRaycastFilePath(value), true)
})

for (const [name, input, callbackCheck] of [
  ['string', 'fixturePath', 'typeof path==="string"&&path===fixturePath'],
  ['local file URL', 'require("node:url").pathToFileURL(fixturePath)', 'path instanceof URL&&require("node:url").fileURLToPath(path)===fixturePath'],
  ['UTF-8 Buffer', 'Buffer.from(fixturePath)', 'Buffer.isBuffer(path)&&path.equals(Buffer.from(fixturePath))'],
  ['relative string', '"./relative.txt"', 'path==="./relative.txt"'],
] as const) test(`Finder accepts a ${name} and retains the public callback value`, async t => {
  const f = await fixture(t, `const input=${input};exports.default=()=>React.createElement(List,null,React.createElement(List.Item,{title:'Root',actions:React.createElement(ActionPanel,null,React.createElement(Action.ShowInFinder,{title:'Show',path:input,onShow:path=>{if(!(${callbackCheck}))throw Error('Public path value changed');return showHUD('Callback Value Accepted')}}))}));`)
  await f.invoke('Show')
  assert.equal(f.reveals.length, 1)
  if (name === 'relative string') assert.ok(f.reveals[0]!.startsWith('/') && f.reveals[0]!.endsWith('/relative.txt'))
  else assert.deepEqual(f.reveals, [f.fixturePath])
  assert.equal(f.messages.filter(message => message.type === 'toast' && message.title === 'Callback Value Accepted').length, 1)
  assert.equal(JSON.stringify(f.latest().root).includes(f.fixturePath), false)
})

test('mutable Finder URL and Buffer props cannot change the requested path while acknowledgement waits', async t => {
  for (const [input, mutate, check] of [
    ['require("node:url").pathToFileURL(fixturePath)', 'input.pathname="/must-not-be-revealed"', 'path.href===original'],
    ['Buffer.from(fixturePath)', 'input.fill(120)', 'path.toString("utf8")===original'],
  ]) {
    let release = () => {}
    const f = await fixture(t, `const input=${input},original=input instanceof URL?input.href:input.toString('utf8');
      exports.default=()=>React.createElement(List,null,React.createElement(List.Item,{title:'Root',actions:React.createElement(ActionPanel,null,React.createElement(Action.ShowInFinder,{title:'Show',path:input,onShow:path=>{if(!(${check}))throw Error('Callback observed mutation');return showHUD('Snapshot Accepted')}}))}));
      const timer=setInterval(()=>{if(require('node:fs').existsSync(fixturePath+'.mutate')){clearInterval(timer);${mutate};void showHUD('Input Changed')}},5);`, async () => new Promise<void>(resolve => { release = resolve }))
    const running = f.begin('Show')
    try { await f.wait(() => f.reveals.length === 1); writeFileSync(f.fixturePath + '.mutate', 'Private mutation trigger'); await f.wait(() => f.messages.some(message => message.type === 'toast' && message.title === 'Input Changed')) }
    finally { release() }
    await f.outcome(running)
    assert.deepEqual(f.reveals, [f.fixturePath])
    assert.ok(f.messages.some(message => message.type === 'toast' && message.title === 'Snapshot Accepted'))
    await f.manager.close()
  }
})

test('invalid Finder inputs fail explicitly before any Host request or success callback', async t => {
  const f = await fixture(t, `const values=['',null,{},42,'\\0bad','/tmp/\\ud800','/'+ '字'.repeat(1366),Buffer.from([0xc3,0x28]),Buffer.alloc(4097),new URL('https://example.invalid/'),new URL('file://remote.invalid/a'),new URL('file:///tmp/a%2Fb')];
    exports.default=()=>React.createElement(List,null,React.createElement(List.Item,{title:'Root',actions:React.createElement(ActionPanel,null,values.map((path,index)=>React.createElement(Action.ShowInFinder,{key:index,title:'Invalid '+index,path,onShow:()=>showHUD('Must Not Run')})))}));`)
  for (let index = 0; index < 12; index++) await f.invoke(`Invalid ${index}`, false)
  assert.deepEqual(f.reveals, [])
  assert.equal(f.messages.some(message => message.type === 'toast' && message.title === 'Must Not Run'), false)
})

test('Finder failure suppresses onShow and a later healthy action can recover', async t => {
  let failing = true
  const f = await fixture(t, `exports.default=()=>React.createElement(List,null,React.createElement(List.Item,{title:'Root',actions:React.createElement(ActionPanel,null,React.createElement(Action.ShowInFinder,{title:'Show',path:fixturePath,onShow:()=>showHUD('Callback Accepted')}))}));`, () => { if (failing) throw Error('Finder fixture refused') })
  assert.match((await f.invoke('Show', false)).message!, /Finder fixture refused/)
  assert.equal(f.messages.some(message => message.type === 'toast' && message.title === 'Callback Accepted'), false)
  failing = false; await f.invoke('Show')
  assert.deepEqual(f.reveals, [f.fixturePath, f.fixturePath])
  assert.equal(f.messages.filter(message => message.type === 'toast' && message.title === 'Callback Accepted').length, 1)
})

test('unavailable Finder fails explicitly without calling the success callback', async t => {
  const f = await fixture(t, `exports.default=()=>React.createElement(List,null,React.createElement(List.Item,{title:'Root',actions:React.createElement(ActionPanel,null,React.createElement(Action.ShowInFinder,{title:'Show',path:fixturePath,onShow:()=>showHUD('Must Not Run')}))}));`, false)
  assert.match((await f.invoke('Show', false)).message!, /Finder is unavailable/)
  assert.deepEqual(f.reveals, []); assert.equal(f.messages.some(message => message.type === 'toast'), false)
})

test('an asynchronous onShow failure reports failure without replaying the accepted Finder request', async t => {
  const f = await fixture(t, `exports.default=()=>React.createElement(List,null,React.createElement(List.Item,{title:'Root',actions:React.createElement(ActionPanel,null,React.createElement(Action.ShowInFinder,{title:'Show',path:fixturePath,onShow:async()=>{await showHUD('Callback Started');await Promise.resolve();throw Error('Finder callback failed')}}))}));`)
  assert.match((await f.invoke('Show', false)).message!, /Finder callback failed/)
  assert.deepEqual(f.reveals, [f.fixturePath])
  assert.equal(f.messages.filter(message => message.type === 'toast' && message.title === 'Callback Started').length, 1)
})

test('a field callback cannot approve a Finder request', async t => {
  const f = await fixture(t, `exports.default=()=>React.createElement(Form,null,React.createElement(Form.TextField,{id:'value',title:'Value',onChange:()=>showInFinder(fixturePath)}),React.createElement(ActionPanel,null,React.createElement(Action,{title:'Healthy',onAction:()=>showHUD('Healthy')})));`)
  const frame = f.latest(), field = nodes(frame.root as ViewNode).find(node => node.type === 'raycast-text-field')!
  await assert.rejects(Promise.resolve(f.manager.send(f.owner, { sessionId: frame.sessionId, revision: frame.revision, eventId: String(field.props.fieldEventId), requestId: 'finder-field-1', kind: 'fieldChanged', value: 'Reject' })), /Finder requires a current approved action/)
  assert.deepEqual(f.reveals, []); await f.invoke('Healthy')
})

test('a Finder callback cannot acquire a second native-effect slot', async t => {
  const f = await fixture(t, `exports.default=()=>React.createElement(List,null,React.createElement(List.Item,{title:'Root',actions:React.createElement(ActionPanel,null,React.createElement(Action.ShowInFinder,{title:'Show',path:fixturePath,onShow:()=>Clipboard.copy('Must Not Copy')}))}));`)
  f.begin('Show'); await f.wait(() => f.errors.length > 0, /Unowned native extension request/)
  assert.deepEqual(f.reveals, [f.fixturePath])
})

test('retiring the action while a Host filesystem check waits prevents a late Finder request and onShow', async t => {
  let release = () => {}, completed: Promise<void> | undefined, lease: (() => boolean) | undefined
  const dispatched: string[] = []
  const f = await fixture(t, `exports.default=()=>React.createElement(List,null,React.createElement(List.Item,{title:'Root',actions:React.createElement(ActionPanel,null,React.createElement(Action.ShowInFinder,{title:'Show',path:fixturePath,onShow:()=>showHUD('Must Not Run')}))}));`, (path, isCurrent) => {
    lease = isCurrent
    completed = requestUserRaycastFinderReveal(path, { isCurrent, checkExists: () => new Promise<void>(resolve => { release = resolve }), showItemInFolder: target => { dispatched.push(target) } })
    return completed
  })
  const running = f.begin('Show')
  try { await f.wait(() => completed !== undefined); await f.manager.closeOwner(f.owner); assert.equal(lease!(), false) }
  finally { release() }
  await assert.rejects(completed!, /Finder action is no longer current/)
  assert.deepEqual(dispatched, []); assert.equal(f.messages.some(message => message.type === 'toast' && message.title === 'Must Not Run' || message.type === 'outcome' && message.eventId === running.eventId && message.revision === running.frame.revision), false)
  assert.throws(() => f.manager.send(f.owner, { sessionId: running.frame.sessionId, revision: running.frame.revision, eventId: running.eventId, kind: 'action' }), /stale/)
})

test('navigation Back cannot approve a Finder request from onPop', async t => {
  const f = await fixture(t, `function Target(){return React.createElement(List,null,React.createElement(List.Item,{title:'Target'}))}exports.default=()=>React.createElement(List,null,React.createElement(List.Item,{title:'Root',actions:React.createElement(ActionPanel,null,React.createElement(Action.Push,{title:'Push',target:React.createElement(Target),onPop:()=>showInFinder(fixturePath)}))}));`)
  await f.invoke('Push'); const frame = f.latest(), eventId = String((frame.root as ViewNode).props.navigationEventId)
  f.manager.send(f.owner, { sessionId: frame.sessionId, revision: frame.revision, eventId, kind: 'action' })
  await f.wait(() => f.errors.length > 0, /Unowned native extension request/); assert.deepEqual(f.reveals, [])
})

test('timed-out Finder checks cannot use a later action or call onShow', async t => {
  let release = () => {}, completed: Promise<void> | undefined, lease: (() => boolean) | undefined
  const dispatched: string[] = []
  const f = await fixture(t, `const originalTimeout=global.setTimeout;global.setTimeout=(callback,ms,...args)=>originalTimeout(callback,ms===10000?25:ms,...args);
    exports.default=()=>React.createElement(List,null,React.createElement(List.Item,{title:'Root',actions:React.createElement(ActionPanel,null,React.createElement(Action.ShowInFinder,{title:'Show',path:fixturePath,onShow:()=>showHUD('Must Not Run')}),React.createElement(Action,{title:'Healthy',onAction:()=>showHUD('Healthy Accepted')}))}));`, (path, isCurrent) => {
    lease = isCurrent
    completed = requestUserRaycastFinderReveal(path, { isCurrent, checkExists: () => new Promise<void>(resolve => { release = resolve }), showItemInFolder: target => { dispatched.push(target) } })
    return completed
  })
  const running = f.begin('Show')
  try { await f.wait(() => completed !== undefined); assert.match((await f.outcome(running, false)).message!, /Finder timed out/); assert.equal(lease!(), false); await f.invoke('Healthy'); assert.equal(lease!(), false) }
  finally { release() }
  await assert.rejects(completed!, /Finder action is no longer current/)
  assert.deepEqual(dispatched, []); assert.equal(f.messages.some(message => message.type === 'toast' && message.title === 'Must Not Run'), false)
})

test('ambient work cannot borrow the pending action Finder slot', async t => {
  const f = await fixture(t, `const fs=require('node:fs');const ambient=setInterval(()=>{if(fs.existsSync(fixturePath+'.ambient')){clearInterval(ambient);void showInFinder(fixturePath).then(()=>showHUD('Must Not Run'),()=>showHUD('Ambient Denied'))}},5);
    const release=()=>new Promise(resolve=>{const timer=setInterval(()=>{if(fs.existsSync(fixturePath+'.finish')){clearInterval(timer);resolve()}},5)});
    exports.default=()=>React.createElement(List,null,React.createElement(List.Item,{title:'Root',actions:React.createElement(ActionPanel,null,React.createElement(Action,{title:'Show',onAction:async()=>{await showHUD('Holding');await release();await showInFinder(fixturePath);await showHUD('Owned Accepted')}}))}));`)
  const running = f.begin('Show')
  try { await f.wait(() => f.messages.some(message => message.type === 'toast' && message.title === 'Holding')); writeFileSync(f.fixturePath + '.ambient', 'Private trigger'); await f.wait(() => f.messages.some(message => message.type === 'toast' && message.title === 'Ambient Denied')); assert.deepEqual(f.reveals, []) }
  finally { writeFileSync(f.fixturePath + '.finish', 'Private release') }
  await f.outcome(running); assert.deepEqual(f.reveals, [f.fixturePath]); assert.equal(f.messages.some(message => message.type === 'toast' && message.title === 'Must Not Run'), false)
})

test('an accepted Finder action keeps its slot through its own removed-button update but rejects a stale owner or event', async t => {
  const f = await fixture(t, `exports.default=function(){const[hidden,setHidden]=React.useState(false);return React.createElement(List,null,React.createElement(List.Item,{title:hidden?'Updated':'Root',actions:hidden?undefined:React.createElement(ActionPanel,null,React.createElement(Action,{title:'Show',onAction:async()=>{setHidden(true);await showHUD('Updated');await showInFinder(fixturePath)}}))}));};`)
  const frame = f.latest(), eventId = String(nodes(frame.root as ViewNode).find(node => node.type === 'raycast-action')!.props.actionEventId)
  assert.throws(() => f.manager.send({ webContentsId: 99 }, { sessionId: frame.sessionId, revision: frame.revision, eventId, kind: 'action' }), /owner is stale/)
  assert.throws(() => f.manager.send(f.owner, { sessionId: 'another-session', revision: frame.revision, eventId, kind: 'action' }), /owner is stale/)
  assert.deepEqual(f.reveals, [])
  await f.invoke('Show'); assert.deepEqual(f.reveals, [f.fixturePath]); assert.ok(f.latest().revision > frame.revision)
  assert.throws(() => f.manager.send(f.owner, { sessionId: frame.sessionId, revision: frame.revision, eventId, kind: 'action' }), /stale/)
})

for (const [label, forged] of [
  ['relative path', `{path:'relative.txt'}`],
  ['ill-formed Unicode', `{path:'/tmp/\\ud800'}`],
  ['extra target', `{path:fixturePath,url:'https://example.invalid/'}`],
  ['wrong event', `{path:fixturePath,eventId:'action-999999'}`],
  ['wrong revision', `{path:fixturePath,revision:event.revision+1}`],
  ['oversized request ID', `{path:fixturePath,requestId:'x'.repeat(129)}`],
] as const) test(`forged Finder transport with ${label} is rejected before reaching the adapter`, async t => {
  const f = await fixture(t, `process.stdin.on('data',bytes=>{const event=JSON.parse(String(bytes));if(event.type==='event'&&event.kind==='action')process.stdout.write(JSON.stringify({type:'native',extensionId:process.env.TOCKTEAM_USER_RAYCAST_ID,sessionId:process.env.TOCKTEAM_USER_RAYCAST_SESSION,revision:event.revision,eventId:event.eventId,requestId:'forged-finder',kind:'showInFinder',...${forged}})+'\\n')});
    exports.default=()=>React.createElement(List,null,React.createElement(List.Item,{title:'Root',actions:React.createElement(ActionPanel,null,React.createElement(Action,{title:'Show',onAction:()=>new Promise(()=>{})}))}));`)
  f.begin('Show'); await f.wait(() => f.errors.length > 0, /Unowned native extension request/); assert.deepEqual(f.reveals, [])
})

test('Finder Host checks existing files, folders and links without changing fixture bytes', async t => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-finder-host-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const file = join(root, 'Private Note.txt'), folder = join(root, 'Folder'), link = join(root, 'Link')
  writeFileSync(file, 'Private fixture only'); mkdirSync(folder); symlinkSync(file, link)
  const dispatched: string[] = [], options = { isCurrent: () => true, showItemInFolder: (path: string) => { dispatched.push(path) } }
  for (const path of [file, folder, link]) await requestUserRaycastFinderReveal(path, options)
  assert.deepEqual(dispatched, [file, folder, link])
  await assert.rejects(requestUserRaycastFinderReveal(join(root, 'Missing'), options), /^Error: Finder target is unavailable$/)
  assert.deepEqual(dispatched, [file, folder, link]); assert.equal(readFileSync(file, 'utf8'), 'Private fixture only')
})

test('the isolated Main Finder factory denies proof mode, closed windows, stale actions and late owner loss', async t => {
  // Evaluate only this current first-party factory expression with fake Electron boundaries, never the application entry.
  const source = ts.createSourceFile('main.ts', readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8'), ts.ScriptTarget.ES2024, true)
  const expressions: string[] = []
  const visit = (node: ts.Node): void => {
    if (ts.isNewExpression(node) && node.expression.getText(source) === 'UserRaycastManager') {
      const options = node.arguments?.[0]
      if (options && ts.isObjectLiteralExpression(options)) for (const property of options.properties) if (ts.isPropertyAssignment(property) && property.name.getText(source) === 'showInFinder') expressions.push(property.initializer.getText(source))
    }
    ts.forEachChild(node, visit)
  }
  visit(source); assert.equal(expressions.length, 1)
  const compiled = ts.transpileModule(`(command => (${expressions[0]}))`, { compilerOptions: { target: ts.ScriptTarget.ES2024, module: ts.ModuleKind.CommonJS } }).outputText
  const root = mkdtempSync(join(tmpdir(), 'tockteam-finder-main-')), path = join(root, 'Private Note.txt')
  t.after(() => rmSync(root, { recursive: true, force: true })); writeFileSync(path, 'Private fixture only')
  let windowClosed = false, contentsClosed = false, current = true, ownerId = 23
  const dispatched: string[] = [], globals = { trustedRaycastDenyEffectsProofEnabled: false, requestUserRaycastFinderReveal,
    userRaycast: { menuActive: true }, // A different menu runtime cannot authorize this foreground command.
    BrowserWindow: { getAllWindows: () => [{ isDestroyed: () => windowClosed, webContents: { id: ownerId, isDestroyed: () => contentsClosed } }] },
    revealDesktopPath: (target: string) => { dispatched.push(target) },
  }
  const adapter = runInNewContext(compiled, globals)(Object.freeze({ mode: 'view' })) as (owner: { webContentsId: number }, path: string, isCurrent: () => boolean) => Promise<void>
  const owner = { webContentsId: 23 }, lease = () => current
  globals.trustedRaycastDenyEffectsProofEnabled = true; await assert.rejects(adapter(owner, path, lease), /Finder is unavailable/); globals.trustedRaycastDenyEffectsProofEnabled = false
  windowClosed = true; await assert.rejects(adapter(owner, path, lease), /Finder is unavailable/); windowClosed = false
  contentsClosed = true; await assert.rejects(adapter(owner, path, lease), /Finder is unavailable/); contentsClosed = false
  ownerId = 99; await assert.rejects(adapter(owner, path, lease), /Finder is unavailable/); ownerId = 23
  current = false; await assert.rejects(adapter(owner, path, lease), /Finder is unavailable/); current = true
  assert.deepEqual(dispatched, [])
  const pending = adapter(owner, path, lease); windowClosed = true; await assert.rejects(pending, /Finder action is no longer current/); windowClosed = false
  await adapter(owner, path, lease); assert.deepEqual(dispatched, [path])
  windowClosed = true; const menu = runInNewContext(compiled, globals)(Object.freeze({ mode: 'menu-bar' })) as typeof adapter; await menu(owner, path, lease); assert.deepEqual(dispatched, [path, path])
  current = false; await assert.rejects(menu(owner, path, lease), /Finder is unavailable/); assert.deepEqual(dispatched, [path, path])
  assert.equal(readFileSync(path, 'utf8'), 'Private fixture only')
})

test('Finder Host validates targets and ownership before filesystem work and propagates dispatch failures', async () => {
  let checked = 0
  const dispatched: string[] = [], options = { isCurrent: () => true, checkExists: async () => { checked++ }, showItemInFolder: (path: string) => { dispatched.push(path) } }
  for (const path of ['relative', '/tmp/../a', '/tmp//a', '/tmp/a\0b', '/tmp/\ud800', `/${'字'.repeat(1366)}`]) await assert.rejects(requestUserRaycastFinderReveal(path, options), /Invalid Finder filesystem target/)
  await assert.rejects(requestUserRaycastFinderReveal('/tmp/file', { ...options, isCurrent: () => false }), /Finder is unavailable for this owner/)
  assert.equal(checked, 0); assert.deepEqual(dispatched, [])
  await assert.rejects(requestUserRaycastFinderReveal('/tmp/file', { ...options, showItemInFolder: () => { throw Error('Fixture dispatch failed') } }), /Fixture dispatch failed/)
  assert.equal(checked, 1); assert.deepEqual(dispatched, [])
})
