import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { requestUserRaycastTrash } from '../src/user-raycast-trash.ts'
import { isUserRaycastTrashPaths } from '../src/user-raycast-contract.ts'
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
import { observeSpawnedChildren, type CapturedChildRetirement } from './fixtures/user-raycast-child-retirement.ts'

type ViewNode = { type: string; props: Record<string, unknown>; children: Array<ViewNode | string> }
const nodes = (node: ViewNode): ViewNode[] => [node, ...node.children.flatMap(child => typeof child === 'string' ? [] : nodes(child))]
type TrashPaths = (paths: readonly string[], isCurrent: () => boolean) => void | Promise<void>
const fixtureEntry = Object.freeze({ dev: 1n, ino: 41n, birthtimeNs: 100n })
after(() => stop())
async function fixture(t: TestContext, source: string, trashPaths?: TrashPaths | false) {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-trash-')), runtime = join(root, 'runtime'), folder = join(root, 'command'), fixturePath = join(root, 'Private Note #1.txt'), folderPath = join(root, 'Folder')
  const owner = { webContentsId: 31 }, install = new UserRaycastInstall(join(root, 'installed'))
  const observer = observeSpawnedChildren(t), retirements = new Set<CapturedChildRetirement>()
  const messages: UserRaycastMessage[] = [], errors: string[] = [], requests: string[][] = [], otherEffects: string[] = []
  const manager = new UserRaycastManager({ install, runtime, nodePath: process.execPath, artifact: resolve('plugins/trusted-raycast/vendor/google-translate.tar'),
    presentHud: inertUserRaycastHudPresenter,
    onSession: () => { if (manager.childPid) retirements.add(observer.capture(manager.childPid)) },
    onMessage: (_owner, message) => { messages.push(message) }, onError: (_owner, error) => errors.push(error.message),
    ...(trashPaths === false ? {} : { trashPaths: async (actualOwner: { webContentsId: number }, paths: readonly string[], isCurrent: () => boolean) => { assert.deepEqual(actualOwner, owner); assert.equal(isCurrent(), true); requests.push([...paths]); await trashPaths?.(paths, isCurrent) } }),
    copyText: (_owner, text) => { otherEffects.push(text) }, openWebURL: (_owner, url) => { otherEffects.push(url) }, showInFinder: (_owner, path) => { otherEffects.push(path) }, openFile: (_owner, path) => { otherEffects.push(path) },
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
  await buildUserRaycast(runtime); mkdirSync(folder); mkdirSync(folderPath); writeFileSync(fixturePath, 'Private fixture only')
  writeFileSync(join(folder, 'package.json'), JSON.stringify({ name: 'trash-fixture', title: 'Offline Trash Requests', commands: [{ name: 'run', mode: 'view' }] }))
  const code = `const React=require('react');const api=require('@raycast/api');const {List,Detail,Action,ActionPanel,trash,showHUD,Clipboard,Form}=api;global.fetch=()=>{throw Error('Network prohibited')};const fixturePath=${JSON.stringify(fixturePath)},folderPath=${JSON.stringify(folderPath)};\n${source}`
  new Script(code, { filename: 'first-party-trash-fixture.js' }); writeFileSync(join(folder, 'run.js'), code)
  const selected = install.prepare(folder, 'run'); install.approve(selected.digest); install.enable()
  await manager.start(owner)
  const latest = () => messages.findLast(message => message.type === 'ready' || message.type === 'patch')!
  const wait = async (check: () => boolean, expectedError?: RegExp) => { const end = performance.now() + 3000; while (!check() && (!errors.length || expectedError) && performance.now() < end) await new Promise(resolve => setTimeout(resolve, 5)); if (!expectedError) assert.deepEqual(errors, []); else for (const error of errors) assert.match(error, expectedError); assert.ok(check(), `Expected Trash state; actual ${JSON.stringify(messages)}`) }
  const begin = (label: string) => { const frame = latest(), eventId = String(nodes(frame.root as ViewNode).find(node => node.type === 'raycast-action' && node.props.title === label)?.props.actionEventId), after = messages.length; assert.notEqual(eventId, 'undefined'); manager.send(owner, { sessionId: frame.sessionId, revision: frame.revision, eventId, kind: 'action' }); return { frame, eventId, after } }
  const outcome = async ({ frame, eventId, after }: ReturnType<typeof begin>, succeeded = true) => { const find = () => messages.slice(after).find(message => message.type === 'outcome' && message.eventId === eventId && message.revision === frame.revision); await wait(() => !!find()); const result = find()!; assert.equal(result.succeeded, succeeded, result.message); return result }
  return { manager, owner, messages, errors, latest, wait, begin, outcome, fixturePath, folderPath, folder, requests, invoke: async (label: string, succeeded = true) => outcome(begin(label), succeeded) }
}

test('trash API accepts a local file through a private acknowledged Host request', async t => {
  const f = await fixture(t, `exports.default=()=>React.createElement(List,null,React.createElement(List.Item,{title:'Root',actions:React.createElement(ActionPanel,null,React.createElement(Action,{title:'Trash',onAction:async()=>{await trash(fixturePath);await showHUD('Trash Accepted')}}))}));`)
  await f.invoke('Trash')
  assert.deepEqual(f.requests, [[f.fixturePath]])
  assert.ok(f.messages.some(message => message.type === 'toast' && message.title === 'Trash Accepted'))
  assert.equal(JSON.stringify(f.latest().root).includes(f.fixturePath), false)
  assert.equal(readFileSync(f.fixturePath, 'utf8'), 'Private fixture only')
})

test('current and legacy Trash actions preserve original PathLike callbacks after acknowledgement', async t => {
  const f = await fixture(t, `const input=[new URL(require('node:url').pathToFileURL(fixturePath)),Buffer.from(folderPath)];
    const make=(Component,title)=>typeof Component==='function'?React.createElement(Component,{title,paths:input,shortcut:{modifiers:['cmd'],key:'backspace'},onTrash:async paths=>{if(!Array.isArray(paths)||!(paths[0] instanceof URL)||paths[0].href!==input[0].href||!Buffer.isBuffer(paths[1])||!paths[1].equals(input[1]))throw Error('Original Trash paths changed');await showHUD('Callback Accepted')}}):React.createElement(Action,{title,onAction:()=>{throw Error('Trash action is unavailable')}});
    exports.default=()=>React.createElement(Detail,{actions:React.createElement(ActionPanel,null,make(Action.Trash,'Current'),make(api.TrashAction,'Legacy'))});`)
  await f.invoke('Current'); await f.invoke('Legacy')
  assert.deepEqual(f.requests, [[f.fixturePath, f.folderPath], [f.fixturePath, f.folderPath]])
  const projected = nodes(f.latest().root as ViewNode).find(node => node.props.title === 'Current')!
  assert.equal(projected.props.style, 'destructive')
  assert.equal(projected.props.shortcut, JSON.stringify({ modifiers: ['cmd'], key: 'backspace' }))
  assert.equal(f.messages.filter(message => message.type === 'toast' && message.title === 'Callback Accepted').length, 2)
  assert.equal(JSON.stringify(f.latest().root).includes(f.fixturePath), false)
})

test('the isolated Main Trash adapter denies proof mode, owner loss and stale leases before dispatch', async t => {
  const source = ts.createSourceFile('main.ts', readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8'), ts.ScriptTarget.ES2024, true)
  const expressions: string[] = []
  const visit = (node: ts.Node): void => {
    if (ts.isNewExpression(node) && node.expression.getText(source) === 'UserRaycastManager') {
      const options = node.arguments?.[0]
      if (options && ts.isObjectLiteralExpression(options)) for (const property of options.properties) if (ts.isPropertyAssignment(property) && property.name.getText(source) === 'trashPaths') expressions.push(property.initializer.getText(source))
    }
    ts.forEachChild(node, visit)
  }
  visit(source); assert.equal(expressions.length, 1, 'The Desktop owner must provide one finite Trash adapter')
  const { requestUserRaycastTrash } = await import('../src/user-raycast-trash.ts')
  const compiled = ts.transpileModule(`(command => (${expressions[0]}))`, { compilerOptions: { target: ts.ScriptTarget.ES2024, module: ts.ModuleKind.CommonJS } }).outputText
  const root = mkdtempSync(join(tmpdir(), 'tockteam-trash-main-')), path = join(root, 'Private Note.txt')
  t.after(() => rmSync(root, { recursive: true, force: true })); writeFileSync(path, 'Private fixture only')
  let windowClosed = false, contentsClosed = false, current = true, ownerId = 31
  const calls: string[] = [], context = { trustedRaycastDenyEffectsProofEnabled: false, requestUserRaycastTrash,
    userRaycast: { menuActive: true }, // A different menu cannot keep a foreground owner alive.
    BrowserWindow: { getAllWindows: () => [{ isDestroyed: () => windowClosed, webContents: { id: ownerId, isDestroyed: () => contentsClosed } }] },
    shell: { trashItem: async (target: string) => { calls.push(target) } },
  }
  const adapter = runInNewContext(compiled, context)(Object.freeze({ mode: 'view' })) as (owner: { webContentsId: number }, paths: readonly string[], isCurrent: () => boolean) => Promise<void>
  const owner = { webContentsId: 31 }, lease = () => current
  context.trustedRaycastDenyEffectsProofEnabled = true; await assert.rejects(adapter(owner, [path], lease), /unavailable/); context.trustedRaycastDenyEffectsProofEnabled = false
  windowClosed = true; await assert.rejects(adapter(owner, [path], lease), /unavailable/); windowClosed = false
  contentsClosed = true; await assert.rejects(adapter(owner, [path], lease), /unavailable/); contentsClosed = false
  ownerId = 99; await assert.rejects(adapter(owner, [path], lease), /unavailable/); ownerId = 31
  current = false; await assert.rejects(adapter(owner, [path], lease), /unavailable/); current = true
  assert.deepEqual(calls, [])
  const pending = adapter(owner, [path], lease); windowClosed = true; await assert.rejects(pending, /no longer current/); windowClosed = false
  await adapter(owner, [path], lease); assert.deepEqual(calls, [path])
  windowClosed = true; const menu = runInNewContext(compiled, context)(Object.freeze({ mode: 'menu-bar' })) as typeof adapter; await menu(owner, [path], lease); assert.deepEqual(calls, [path, path])
  current = false; await assert.rejects(menu(owner, [path], lease), /unavailable/)
  assert.deepEqual(calls, [path, path]); assert.equal(readFileSync(path, 'utf8'), 'Private fixture only')
})

for (const [name, expression] of [
  ['string', 'fixturePath'], ['URL', "require('node:url').pathToFileURL(fixturePath)"], ['Buffer', 'Buffer.from(fixturePath)'],
  ['relative string', "'./Relative Note.txt'"], ['folder', 'folderPath'], ['array', "[fixturePath,Buffer.from(folderPath),require('node:url').pathToFileURL(fixturePath)]"],
] as const) test(`public Trash accepts a ${name} and canonical duplicates never dispatch twice`, async t => {
  const f = await fixture(t, `exports.default=()=>React.createElement(Detail,{actions:React.createElement(ActionPanel,null,React.createElement(Action,{title:'Trash',onAction:()=>trash(${expression})}))});`)
  await f.invoke('Trash'); assert.equal(f.requests.length, 1)
  const expected = name === 'relative string' ? f.requests[0]![0]! : name === 'folder' ? f.folderPath : f.fixturePath
  assert.ok(expected.startsWith('/') && (name !== 'relative string' || expected.endsWith('/Relative Note.txt')))
  assert.deepEqual(f.requests[0], name === 'array' ? [f.fixturePath, f.folderPath] : [expected])
})

test('Trash callbacks await the complete Host acknowledgement and callback failures never replay a batch', async t => {
  let release = () => {}, holding = true
  const f = await fixture(t, `exports.default=()=>React.createElement(Detail,{actions:React.createElement(ActionPanel,null,React.createElement(Action.Trash,{paths:[fixturePath,folderPath],onTrash:async()=>{await showHUD('Callback Accepted')}}),React.createElement(api.TrashAction,{title:'Callback Error',paths:fixturePath,onTrash:async()=>{await Promise.resolve();throw Error('Trash Callback Failed')}}))});`, () => holding ? new Promise<void>(resolve => { release = resolve }) : undefined)
  const pending = f.begin('Move to Trash')
  try { await f.wait(() => f.requests.length === 1); assert.equal(f.messages.slice(pending.after).some(message => message.type === 'outcome' || message.type === 'toast'), false); assert.throws(() => f.begin('Move to Trash'), /busy/) }
  finally { holding = false; release() }
  await f.outcome(pending); assert.equal(f.messages.filter(message => message.type === 'toast').length, 1)
  assert.match((await f.invoke('Callback Error', false)).message!, /Trash Callback Failed/)
  assert.equal(f.requests.length, 2); await f.invoke('Move to Trash'); assert.equal(f.requests.length, 3)
  assert.equal(f.messages.filter(message => message.type === 'toast' && message.title === 'Callback Accepted').length, 2)
})

test('failed or unavailable Trash suppresses callbacks and permits healthy recovery', async t => {
  let failing = true
  const code = `exports.default=()=>React.createElement(Detail,{actions:React.createElement(ActionPanel,null,React.createElement(Action.Trash,{paths:fixturePath,onTrash:()=>showHUD('Callback Accepted')}))});`
  const f = await fixture(t, code, () => { if (failing) throw Error('Simulated Trash Refusal') })
  assert.match((await f.invoke('Move to Trash', false)).message!, /Simulated Trash Refusal/)
  assert.equal(f.messages.some(message => message.type === 'toast'), false)
  failing = false; await f.invoke('Move to Trash'); assert.equal(f.requests.length, 2)
  const unavailable = await fixture(t, code, false)
  assert.match((await unavailable.invoke('Move to Trash', false)).message!, /Trash is unavailable/)
  assert.deepEqual(unavailable.requests, []); assert.equal(unavailable.messages.some(message => message.type === 'toast'), false)
})

test('mutable URL, Buffer and array targets are snapshotted before awaiting Trash', async t => {
  let release = () => {}
  const f = await fixture(t, `const url=require('node:url').pathToFileURL(fixturePath),buffer=Buffer.from(folderPath),inputs=[url,buffer],write=process.stdout.write.bind(process.stdout);process.stdout.write=(bytes,...args)=>{const message=JSON.parse(String(bytes));if(message.type==='native'&&message.kind==='trash'){url.pathname='/private/changed';buffer.fill(120);inputs.push('changed')}return write(bytes,...args)};exports.default=()=>React.createElement(Detail,{actions:React.createElement(ActionPanel,null,React.createElement(Action.Trash,{paths:inputs,onTrash:paths=>{if(paths.length!==2||paths[0].href!==require('node:url').pathToFileURL(fixturePath).href||paths[1].toString()!==folderPath)throw Error('Snapshot changed');return showHUD('Snapshot Accepted')}}))});`, () => new Promise<void>(resolve => { release = resolve }))
  const pending = f.begin('Move to Trash')
  try { await f.wait(() => f.requests.length === 1) } finally { release() }
  await f.outcome(pending); assert.deepEqual(f.requests, [[f.fixturePath, f.folderPath]])
  assert.ok(f.messages.some(message => message.type === 'toast' && message.title === 'Snapshot Accepted'))
})

for (const [label, expression, check] of [
  ['String', 'fixturePath', "typeof path==='string'&&path===fixturePath"],
  ['URL', "require('node:url').pathToFileURL(fixturePath)", "path instanceof URL&&path!==input&&path.href===input.href"],
  ['Buffer', 'Buffer.from(fixturePath)', 'Buffer.isBuffer(path)&&path!==input&&path.equals(input)'],
] as const) test(`a single ${label} callback preserves its original PathLike shape`, async t => {
  const f = await fixture(t, `const input=${expression};exports.default=()=>React.createElement(Detail,{actions:React.createElement(ActionPanel,null,React.createElement(Action.Trash,{paths:input,onTrash:async path=>{if(!(${check}))throw Error('Callback PathLike changed');await showHUD('Original Accepted')}}))});`)
  await f.invoke('Move to Trash'); assert.deepEqual(f.requests,[[f.fixturePath]])
  assert.ok(f.messages.some(message=>message.type==='toast'&&message.title==='Original Accepted'))
})

test('one maximum-size Trash batch uses one Host request and settles once', async t => {
  const f = await fixture(t, `const paths=Array.from({length:64},(_,index)=>'/tmp/owned-fake-'+index);exports.default=()=>React.createElement(Detail,{actions:React.createElement(ActionPanel,null,React.createElement(Action.Trash,{paths,onTrash:actual=>{if(actual.length!==64)throw Error('Incomplete batch');return showHUD('Batch Accepted')}}))});`, (paths,isCurrent)=>requestUserRaycastTrash(paths,{isCurrent,checkExists:async()=>fixtureEntry,trashItem:async()=>{}}))
  await f.invoke('Move to Trash'); assert.equal(f.requests.length,1); assert.equal(f.requests[0]!.length,64)
  assert.equal(f.messages.filter(message=>message.type==='toast'&&message.title==='Batch Accepted').length,1)
})

test('invalid or unbounded Trash inputs fail before any request or callback', async t => {
  const f = await fixture(t, `const sparse=Array(2),extra=[fixturePath];extra.extra=true;const json=[fixturePath];json.toJSON=()=>[fixturePath];const inputs=[null,undefined,42,{},[],sparse,extra,json,[null],[''],Buffer.from([255]),Buffer.alloc(4097),'/tmp/\\0bad','/tmp/\\ud800',new URL('https://example.invalid/a'),new URL('file://remote.invalid/a'),new URL('file:///tmp/a%2Fb'),Array.from({length:65},(_,i)=>'/tmp/file-'+i),Array.from({length:32},(_,i)=>'/tmp/'+i+'字'.repeat(1000))];exports.default=()=>React.createElement(Detail,{actions:React.createElement(ActionPanel,null,...inputs.map((paths,index)=>React.createElement(Action.Trash,{title:'Invalid '+index,paths,onTrash:()=>showHUD('Must Not Run')})))});`)
  for (let index = 0; index < 19; index++) await f.invoke('Invalid '+index, false)
  assert.deepEqual(f.requests, []); assert.equal(f.messages.some(message => message.type === 'toast'), false)
})

test('a field callback and ambient work cannot borrow a Trash action', async t => {
  const field = await fixture(t, `exports.default=()=>React.createElement(Form,null,React.createElement(Form.TextField,{id:'value',title:'Value',onChange:()=>trash(fixturePath)}),React.createElement(ActionPanel,null,React.createElement(Action,{title:'Healthy',onAction:()=>showHUD('Healthy')})));`)
  const frame = field.latest(), control = nodes(frame.root as ViewNode).find(node => node.type === 'raycast-text-field')!
  await assert.rejects(Promise.resolve(field.manager.send(field.owner, { sessionId: frame.sessionId, revision: frame.revision, eventId: String(control.props.fieldEventId), requestId: 'trash-field', kind: 'fieldChanged', value: 'Reject' })), /Trash requires a current approved action/)
  assert.deepEqual(field.requests, []); await field.invoke('Healthy')
  const ambient = await fixture(t, `let release;const waiting=new Promise(resolve=>release=resolve);setTimeout(async()=>{try{await trash(fixturePath);throw Error('Ambient Trash Accepted')}catch(error){await showHUD(error.message)}finally{release()}},50);exports.default=()=>React.createElement(Detail,{actions:React.createElement(ActionPanel,null,React.createElement(Action,{title:'Hold',onAction:async()=>{await waiting;await trash(fixturePath)}}))});`)
  await ambient.invoke('Hold'); assert.equal(ambient.requests.length, 1)
  assert.ok(ambient.messages.some(message => message.type === 'toast' && message.title?.includes('Trash requires a current approved action')))
})

test('detached Trash work cannot borrow a later action\'s context', async t => {
  const f = await fixture(t, `exports.default=()=>React.createElement(Detail,{actions:React.createElement(ActionPanel,null,React.createElement(Action,{title:'Schedule',onAction:()=>{setTimeout(async()=>{try{await trash(fixturePath);throw Error('Detached Trash Accepted')}catch(error){await showHUD(error.message)}},40)}}),React.createElement(Action,{title:'Hold',onAction:async()=>{await new Promise(resolve=>setTimeout(resolve,100));await trash(fixturePath)}}))});`)
  await f.invoke('Schedule'); await f.invoke('Hold'); assert.equal(f.requests.length,1)
  assert.ok(f.messages.some(message=>message.type==='toast'&&message.title?.includes('Trash requires a current approved action')))
})

test('a pending Trash request keeps its original action lease through its own projection changes', async t => {
  let release=()=>{}
  const f=await fixture(t,`exports.default=()=>{const[changed,setChanged]=React.useState(false);return React.createElement(Detail,{markdown:changed?'Changed':'Original',actions:React.createElement(ActionPanel,null,React.createElement(Action,{title:'Trash',onAction:async()=>{setChanged(true);await trash(fixturePath);await showHUD('Original Accepted')}}))})};`,()=>new Promise<void>(resolve=>release=resolve))
  const pending=f.begin('Trash')
  try{await f.wait(()=>f.requests.length===1&&f.latest().revision>pending.frame.revision);assert.throws(()=>f.begin('Trash'),/busy/)}finally{release()}
  await f.outcome(pending);assert.deepEqual(f.requests,[[f.fixturePath]]);assert.ok(f.messages.some(message=>message.type==='toast'&&message.title==='Original Accepted'))
})

test('a Trash callback cannot acquire a second native-effect slot', async t => {
  const f = await fixture(t, `exports.default=()=>React.createElement(Detail,{actions:React.createElement(ActionPanel,null,React.createElement(Action.Trash,{paths:fixturePath,onTrash:()=>Clipboard.copy('Must Not Copy')}))});`)
  f.begin('Move to Trash'); await f.wait(() => f.errors.length > 0, /Unowned native extension request/)
  assert.deepEqual(f.requests, [[f.fixturePath]])
})

test('closing the owner during Trash preflight prevents every mutation and callback', async t => {
  let release = () => {}, completed: Promise<void> | undefined
  const dispatched: string[] = []
  const f = await fixture(t, `exports.default=()=>React.createElement(Detail,{actions:React.createElement(ActionPanel,null,React.createElement(Action.Trash,{paths:[fixturePath,folderPath],onTrash:()=>showHUD('Must Not Run')}))});`, (paths, isCurrent) => completed = requestUserRaycastTrash(paths, { isCurrent, checkExists: () => new Promise<void>(resolve => { release = resolve }).then(() => fixtureEntry), trashItem: async path => { dispatched.push(path) } }))
  f.begin('Move to Trash')
  try { await f.wait(() => completed !== undefined); await f.manager.closeOwner(f.owner) }
  finally { release() }
  await assert.rejects(completed!, /no longer current/); assert.deepEqual(dispatched, [])
  assert.equal(f.messages.some(message => message.type === 'toast' || message.type === 'outcome'), false)
})

test('timed-out Trash work cannot borrow a new action or deliver a late callback', async t => {
  let release = () => {}, completed: Promise<void> | undefined, lease: (() => boolean) | undefined
  const dispatched: string[] = []
  const f = await fixture(t, `const timeout=global.setTimeout;global.setTimeout=(callback,ms,...args)=>timeout(callback,ms===10000?25:ms,...args);exports.default=()=>React.createElement(Detail,{actions:React.createElement(ActionPanel,null,React.createElement(Action.Trash,{paths:fixturePath,onTrash:()=>showHUD('Must Not Run')}),React.createElement(Action,{title:'Healthy',onAction:()=>showHUD('Healthy')}))});`, (paths, isCurrent) => { lease=isCurrent; return completed=requestUserRaycastTrash(paths,{isCurrent,checkExists:()=>new Promise<void>(resolve=>release=resolve).then(()=>fixtureEntry),trashItem:async path=>{dispatched.push(path)}}) })
  const pending = f.begin('Move to Trash')
  try { await f.wait(() => completed !== undefined); assert.match((await f.outcome(pending, false)).message!, /Trash timed out/); assert.equal(lease!(), false); await f.invoke('Healthy'); assert.equal(lease!(), false) }
  finally { release() }
  await assert.rejects(completed!, /no longer current/); assert.deepEqual(dispatched, [])
  assert.equal(f.messages.some(message => message.type === 'toast' && message.title === 'Must Not Run'), false)
})

test('closing during an accepted first Trash dispatch prevents later items and late success', async t => {
  let release = () => {}, completed: Promise<void> | undefined
  const dispatched: string[] = []
  const f = await fixture(t, `exports.default=()=>React.createElement(Detail,{actions:React.createElement(ActionPanel,null,React.createElement(Action.Trash,{paths:[fixturePath,folderPath],onTrash:()=>showHUD('Must Not Run')}))});`, (paths, isCurrent) => completed=requestUserRaycastTrash(paths,{isCurrent,checkExists:async()=>fixtureEntry,trashItem:path=>{dispatched.push(path);return new Promise<void>(resolve=>release=resolve)}}))
  f.begin('Move to Trash')
  try { await f.wait(() => dispatched.length === 1); await f.manager.closeOwner(f.owner) } finally { release() }
  await assert.rejects(completed!, /no longer current/); assert.deepEqual(dispatched, [f.fixturePath])
  assert.equal(f.messages.some(message => message.type === 'toast' || message.type === 'outcome'), false)
})

for (const [name, forged] of [
  ['wrong keys', "{paths:[fixturePath],path:fixturePath}"], ['empty batch', '{paths:[]}'], ['duplicates', '{paths:[fixturePath,fixturePath]}'],
  ['relative path', "{paths:['relative']}"], ['noncanonical path', "{paths:['/tmp/../private']}"], ['Unicode', "{paths:['/tmp/\\ud800']}"], ['oversized batch', "{paths:Array.from({length:65},(_,i)=>'/tmp/'+i)}"],
] as const) test(`forged Trash requests reject ${name} before Host dispatch`, async t => {
  const f = await fixture(t, `process.stdin.on('data',bytes=>{const event=JSON.parse(String(bytes));if(event.type==='event'&&event.kind==='action')process.stdout.write(JSON.stringify({type:'native',extensionId:process.env.TOCKTEAM_USER_RAYCAST_ID,sessionId:process.env.TOCKTEAM_USER_RAYCAST_SESSION,revision:event.revision,eventId:event.eventId,requestId:'forged-trash',kind:'trash',...${forged}})+'\\n')});exports.default=()=>React.createElement(Detail,{actions:React.createElement(ActionPanel,null,React.createElement(Action,{title:'Forge',onAction:()=>new Promise(()=>{})}))});`)
  f.begin('Forge'); await f.wait(() => f.errors.length > 0, /Unowned native extension request/); assert.deepEqual(f.requests, [])
})

test('the Trash Host preflights every existing fixture before simulated dispatch and preserves bytes', async t => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-trash-host-')); t.after(() => rmSync(root,{recursive:true,force:true}))
  const file = join(root,'Private Note.txt'), folder = join(root,'Folder'), link = join(root,'Link'), missing = join(root,'Missing')
  writeFileSync(file,'Private fixture only'); mkdirSync(folder); symlinkSync(file,link)
  const calls: string[] = [], options = {isCurrent:()=>true,trashItem:async(path:string)=>{calls.push(path)}}
  await assert.rejects(requestUserRaycastTrash([file,missing],options), /^Error: Trash target is unavailable$/)
  assert.deepEqual(calls,[]); await requestUserRaycastTrash([file,folder,link],options); assert.deepEqual(calls,[file,folder,link])
  assert.equal(readFileSync(file,'utf8'),'Private fixture only')
})

test('the Trash Host stops a partly refused batch, hides native details and never replays accepted items', async () => {
  const calls: string[] = [], targets = ['/tmp/private-first','/tmp/private-second','/tmp/private-third']
  await assert.rejects(requestUserRaycastTrash(targets,{isCurrent:()=>true,checkExists:async()=>fixtureEntry,trashItem:async path=>{calls.push(path);if(calls.length===2)throw Error('Private failure: '+path)}}), /^Error: Trash could not be completed; some items may already be in Trash$/)
  assert.deepEqual(calls,targets.slice(0,2))
})

test('a Trash batch stops before a pending selection that now identifies a different file', async () => {
  const paths = ['/fixture/First', '/fixture/Second', '/fixture/Third']
  for (const changed of [{ ...fixtureEntry, ino: 42n }, { ...fixtureEntry, dev: 2n }, { ...fixtureEntry, birthtimeNs: 101n }]) {
    const moved: string[] = []
    const request = requestUserRaycastTrash(paths, {
      isCurrent: () => true,
      checkExists: async path => path === paths[1] && moved.length ? changed : fixtureEntry,
      trashItem: async path => { moved.push(path) },
    })
    await assert.rejects(request, /Trash target changed/u)
    assert.deepEqual(moved, [paths[0]])
  }
})

test('a Trash batch keeps later items when the current file disappears or the selection closes', async () => {
  for (const change of ['missing', 'closed'] as const) {
    const moved: string[] = []
    const paths = ['/fixture/First', '/fixture/Second', '/fixture/Third']
    let current = true
    const request = requestUserRaycastTrash(paths, {
      isCurrent: () => current,
      checkExists: async path => {
        if (path === paths[1] && moved.length) {
          if (change === 'missing') throw new Error('Missing file at ' + path)
          current = false
        }
        return fixtureEntry
      },
      trashItem: async path => { moved.push(path) },
    })
    const expected = change === 'missing'
      ? 'A Trash target changed. Some items may already be in Trash.'
      : 'Trash action is no longer current'
    await assert.rejects(request, { message: expected })
    assert.deepEqual(moved, [paths[0]])
  }
})

test('the Trash Host validates dense bounded canonical targets and snapshots an accepted batch', async () => {
  let checked = 0, current = true, release = () => {}
  const calls: string[] = [], options = {isCurrent:()=>current,checkExists:async()=>{checked++;return fixtureEntry},trashItem:async(path:string)=>{calls.push(path)}}
  for (const paths of [[],['relative'],['/tmp/../private'],['/tmp//private'],['/tmp/\0bad'],['/tmp/\ud800'],['/tmp/same','/tmp/same'],Array(2)]) await assert.rejects(requestUserRaycastTrash(paths,options), /Invalid Trash/)
  current=false; await assert.rejects(requestUserRaycastTrash(['/tmp/file'],options), /unavailable/); assert.equal(checked,0); assert.deepEqual(calls,[]); current=true
  const gate = new Promise<void>(resolve => { release = resolve })
  const targets = ['/tmp/original']
  const pending = requestUserRaycastTrash(targets, { ...options, checkExists: async () => { await gate; return fixtureEntry } })
  targets[0]='/tmp/changed'; release(); await pending; assert.deepEqual(calls,['/tmp/original'])
  assert.equal(isUserRaycastTrashPaths(Array.from({length:64},(_,i)=>'/tmp/'+i)),true)
  assert.equal(isUserRaycastTrashPaths(Array.from({length:65},(_,i)=>'/tmp/'+i)),false)
  assert.equal(isUserRaycastTrashPaths(Array.from({length:32},(_,i)=>'/tmp/'+i+'字'.repeat(1000))),false)
})
