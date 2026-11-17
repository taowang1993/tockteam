import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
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
import { requestUserRaycastApplicationOpen } from '../src/user-raycast-application-open.ts'
import { isUserRaycastApplication, isUserRaycastApplicationOpenTarget } from '../src/user-raycast-contract.ts'
import { observeSpawnedChildren, type CapturedChildRetirement } from './fixtures/user-raycast-child-retirement.ts'

type Application = Readonly<{ kind: 'name' | 'bundleId' | 'path'; value: string }>
type ApplicationOpen = (target: string, application: Application, isCurrent: () => boolean) => void | Promise<void>
type ApplicationOpenFactory = NonNullable<ConstructorParameters<typeof UserRaycastManager>[0]['openApplicationForSession']>
type ViewNode = { type: string; props: Record<string, unknown>; children: Array<ViewNode | string> }
const nodes = (node: ViewNode): ViewNode[] => [node, ...node.children.flatMap(child => typeof child === 'string' ? [] : nodes(child))]
after(() => stop())
async function fixture(t: TestContext, source: string, opening?: ApplicationOpen | false, mode: 'view' | 'no-view' = 'view', openingForSession?: ApplicationOpenFactory) {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-application-open-')), runtime = join(root, 'runtime'), folder = join(root, 'command'), fixturePath = join(root, 'Private Note #1.txt'), appPath = join(root, 'Fake Application.app')
  const owner = { webContentsId: 29 }, install = new UserRaycastInstall(join(root, 'installed'))
  const children = observeSpawnedChildren(t), retirements = new Set<CapturedChildRetirement>()
  const messages: UserRaycastMessage[] = [], errors: string[] = [], requests: Array<{ target: string; application: Application }> = [], otherEffects: string[] = []
  const manager = new UserRaycastManager({ install, runtime, nodePath: process.execPath, artifact: resolve('plugins/trusted-raycast/vendor/google-translate.tar'),
    presentHud: inertUserRaycastHudPresenter,
    onMessage: (_owner, message) => { messages.push(message) }, onError: (_owner, error) => errors.push(error.message),
    onSession: () => { if (manager.childPid) retirements.add(children.capture(manager.childPid)) },
    ...(openingForSession ? { openApplicationForSession: openingForSession } : {}),
    ...(opening === false ? {} : { openApplication: async (actualOwner: { webContentsId: number }, target: string, application: Application, isCurrent: () => boolean) => { assert.deepEqual(actualOwner, owner); assert.equal(isCurrent(), true); requests.push({ target, application: { ...application } }); await opening?.(target, application, isCurrent) } }),
    copyText: (_owner, text) => { otherEffects.push(text) }, openWebURL: (_owner, url) => { otherEffects.push(url) }, showInFinder: (_owner, path) => { otherEffects.push(path) }, openFile: (_owner, path) => { otherEffects.push(path) }, trashPaths: (_owner, paths) => { otherEffects.push(...paths) },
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
  await buildUserRaycast(runtime); mkdirSync(folder); mkdirSync(appPath); writeFileSync(fixturePath, 'Private fixture only')
  writeFileSync(join(folder, 'package.json'), JSON.stringify({ name: 'application-open-fixture', title: 'Offline Application Open Requests', commands: [{ name: 'run', mode }] }))
  const code = `const React=require('react');const api=require('@raycast/api');const {List,Detail,Action,ActionPanel,open,showHUD,Clipboard,Form}=api;global.fetch=()=>{throw Error('Network prohibited')};const fixturePath=${JSON.stringify(fixturePath)},appPath=${JSON.stringify(appPath)};\n${source}`
  new Script(code, { filename: 'first-party-application-open-fixture.js' }); writeFileSync(join(folder, 'run.js'), code)
  const selected = install.prepare(folder, 'run'); install.approve(selected.digest); install.enable()
  await manager.start(owner)
  const latest = () => messages.findLast(message => message.type === 'ready' || message.type === 'patch')!
  const wait = async (check: () => boolean, expectedError?: RegExp) => { const end = performance.now() + 3000; while (!check() && (!errors.length || expectedError) && performance.now() < end) await new Promise(resolve => setTimeout(resolve, 5)); if (!expectedError) assert.deepEqual(errors, []); else for (const error of errors) assert.match(error, expectedError); assert.ok(check(), `Expected application-open state; actual ${JSON.stringify(messages)}`) }
  const begin = (label: string) => { const frame = latest(), eventId = String(nodes(frame.root as ViewNode).find(node => node.type === 'raycast-action' && node.props.title === label)?.props.actionEventId), after = messages.length; assert.notEqual(eventId, 'undefined'); manager.send(owner, { sessionId: frame.sessionId, revision: frame.revision, eventId, kind: 'action' }); return { frame, eventId, after } }
  const outcome = async ({ frame, eventId, after }: ReturnType<typeof begin>, succeeded = true) => { const find = () => messages.slice(after).find(message => message.type === 'outcome' && message.eventId === eventId && message.revision === frame.revision); await wait(() => !!find()); const result = find()!; assert.equal(result.succeeded, succeeded, result.message); return result }
  return { manager, owner, messages, errors, latest, wait, begin, outcome, fixturePath, appPath, requests, invoke: async (label: string, succeeded = true) => outcome(begin(label), succeeded) }
}

test('open API accepts an explicit application through a private acknowledged Host request', async t => {
  const f = await fixture(t, `exports.default=()=>React.createElement(Detail,{actions:React.createElement(ActionPanel,null,React.createElement(Action,{title:'Open',onAction:async()=>{await open(fixturePath,'com.example.FakeApp');await showHUD('Application Accepted')}}))});`)
  await f.invoke('Open')
  assert.deepEqual(f.requests, [{ target: f.fixturePath, application: { kind: 'bundleId', value: 'com.example.FakeApp' } }])
  assert.ok(f.messages.some(message => message.type === 'toast' && message.title === 'Application Accepted'))
  assert.equal(JSON.stringify(f.latest().root).includes(f.fixturePath), false)
  assert.equal(readFileSync(f.fixturePath, 'utf8'), 'Private fixture only')
})

test('application opening binds the admitted owner, command and copied assets to each original session', async t => {
  const contexts: Parameters<ApplicationOpenFactory>[] = [], calls: Array<{ target: string; current: () => boolean }> = []
  const f = await fixture(t, `exports.default=()=>React.createElement(Detail,{actions:React.createElement(ActionPanel,null,React.createElement(Action.Open,{title:'Open Asset',target:api.environment.assetsPath+'/fixture.txt',application:appPath}))});`, undefined, 'view',
    (...context) => {
      contexts.push(context)
      return (owner, target, application, current) => {
        assert.deepEqual(owner, context[0]); assert.equal(current(), true)
        assert.equal(target, join(context[3], 'fixture.txt')); assert.equal(application.kind, 'path')
        calls.push({ target, current })
      }
    })
  assert.equal(contexts.length, 1)
  assert.deepEqual(contexts[0]![0], f.owner); assert.equal(contexts[0]![1], 'view')
  assert.equal(contexts[0]![2].extensionId, 'application-open-fixture'); assert.equal(contexts[0]![2].command, 'run')
  assert.match(contexts[0]![2].digest, /^[a-f0-9]{64}$/u)
  assert.match(contexts[0]![3], /\/tockteam-user-raycast-[^/]+\/source\/assets$/u)
  await f.invoke('Open Asset')
  assert.equal(calls.length, 1); assert.equal(calls[0]!.current(), false)
  assert.deepEqual(f.requests, [], 'The session provider must replace the generic opening adapter')
  const originalSession = f.latest().sessionId
  await f.manager.close(); await f.manager.start(f.owner)
  await f.wait(() => f.latest().sessionId !== originalSession)
  await f.invoke('Open Asset')
  assert.equal(contexts.length, 2); assert.equal(calls.length, 2)
  assert.notEqual(contexts[0]![3], contexts[1]![3], 'A restarted command must have its own copied assets')
  assert.equal(calls[0]!.current(), false); assert.deepEqual(f.requests, [])
})

test('an unavailable session opening provider cannot fall back to a broader generic adapter', async t => {
  const f = await fixture(t, `exports.default=()=>React.createElement(Detail,{actions:React.createElement(ActionPanel,null,React.createElement(Action.Open,{title:'Open',target:fixturePath,application:appPath,onOpen:()=>showHUD('Must Not Run')}))});`, undefined, 'view', () => undefined)
  const result = await f.invoke('Open', false)
  assert.match(result.message!, /unavailable/u); assert.deepEqual(f.requests, [])
  assert.equal(f.messages.some(message => message.title === 'Must Not Run'), false)
})

for (const [name, expression, kind] of [
  ['application name', '"Fake Application"', 'name'], ['bundle filename', '"Fake.app"', 'name'], ['bundle identifier', '"com.example.FakeApp"', 'bundleId'],
  ['application path', 'appPath', 'path'], ['Application object', '{name:"Fake Application",path:appPath,bundleId:"com.example.FakeApp",localizedName:"Fake",windowsAppId:"unused"}', 'path'],
] as const) test(`current and legacy Open support an explicit ${name} without exposing it`, async t => {
  const f = await fixture(t, `const application=${expression};const make=(Component,title)=>React.createElement(Component,{title,target:fixturePath,application,shortcut:{modifiers:['cmd'],key:'o'},onOpen:async target=>{if(target!==fixturePath)throw Error('Public target changed');await showHUD('Callback Accepted')}});exports.default=()=>React.createElement(Detail,{actions:React.createElement(ActionPanel,null,make(Action.Open,'Current'),make(api.OpenAction,'Legacy'))});`)
  assert.equal(JSON.stringify(f.latest().root).includes(f.appPath), false)
  assert.equal(JSON.stringify(f.latest().root).includes('com.example'), false)
  await f.invoke('Current'); await f.invoke('Legacy')
  assert.deepEqual(f.requests, Array.from({ length: 2 }, () => ({ target: f.fixturePath, application: { kind, value: kind === 'path' ? f.appPath : kind === 'name' ? name === 'bundle filename' ? 'Fake.app' : 'Fake Application' : 'com.example.FakeApp' } })))
  assert.equal(f.messages.filter(message => message.type === 'toast' && message.title === 'Callback Accepted').length, 2)
})

for (const [name, expression] of [
  ['file URL', 'require("node:url").pathToFileURL(fixturePath).href'], ['relative file', '"./Relative #1.txt"'],
  ['folder', 'require("node:path").dirname(fixturePath)'], ['HTTP URL', '"HTTPS://EXAMPLE.INVALID:443/private#fragment"'],
] as const) test(`explicit applications receive a canonical ${name} while onOpen retains the original target`, async t => {
  const f = await fixture(t, `const target=${expression};exports.default=()=>React.createElement(Detail,{actions:React.createElement(ActionPanel,null,React.createElement(Action.Open,{title:'Open',target,application:'Fake Application',onOpen:value=>{if(value!==target)throw Error('Original target lost');return showHUD('Original Accepted')}}))});`)
  await f.invoke('Open')
  const target = f.requests[0]!.target
  if (name === 'HTTP URL') assert.equal(target, 'https://example.invalid/private#fragment')
  else if (name === 'relative file') assert.ok(target.startsWith('/') && target.endsWith('/Relative #1.txt'))
  else assert.equal(target, name === 'folder' ? resolve(f.fixturePath, '..') : f.fixturePath)
  assert.deepEqual(f.requests[0]!.application, { kind: 'name', value: 'Fake Application' })
  assert.ok(f.messages.some(message => message.type === 'toast' && message.title === 'Original Accepted'))
})

test('the isolated Main application adapter denies proof mode, owner loss and stale leases and fixes executable/options', async t => {
  const source = ts.createSourceFile('main.ts', readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8'), ts.ScriptTarget.ES2024, true)
  const expressions: string[] = []
  const visit = (node: ts.Node): void => {
    if (ts.isNewExpression(node) && node.expression.getText(source) === 'UserRaycastManager') {
      const options = node.arguments?.[0]
      if (options && ts.isObjectLiteralExpression(options)) for (const property of options.properties) if (ts.isPropertyAssignment(property) && property.name.getText(source) === 'openApplication') expressions.push(property.initializer.getText(source))
    }
    ts.forEachChild(node, visit)
  }
  visit(source); assert.equal(expressions.length, 1, 'The Desktop owner must provide one finite application-open adapter')
  const compiled = ts.transpileModule(`(command => (${expressions[0]}))`, { compilerOptions: { target: ts.ScriptTarget.ES2024, module: ts.ModuleKind.CommonJS } }).outputText
  const root = mkdtempSync(join(tmpdir(), 'tockteam-application-main-')), path = join(root, 'Private Note.txt')
  t.after(() => rmSync(root, { recursive: true, force: true })); writeFileSync(path, 'Private fixture only')
  let windowClosed = false, contentsClosed = false, current = true, ownerId = 29
  const calls: Array<{ file: string; args: string[]; options: { shell: boolean; timeout: number; maxBuffer: number; signal: AbortSignal } }> = []
  const context = { trustedRaycastDenyEffectsProofEnabled: false, requestUserRaycastApplicationOpen,
    userRaycast: { menuActive: true }, // Another runtime's menu must not authorize this foreground command.
    BrowserWindow: { getAllWindows: () => [{ isDestroyed: () => windowClosed, webContents: { id: ownerId, isDestroyed: () => contentsClosed } }] },
    execFileAsync: async (file: string, args: string[], options: typeof calls[number]['options']) => { calls.push({ file, args, options }) },
  }
  const adapter = runInNewContext(compiled, context)(Object.freeze({ mode: 'view' })) as (owner: { webContentsId: number }, target: string, application: Application, isCurrent: () => boolean) => Promise<void>
  const owner = { webContentsId: 29 }, lease = () => current, app: Application = { kind: 'bundleId', value: 'com.example.FakeApp' }
  context.trustedRaycastDenyEffectsProofEnabled = true; await assert.rejects(adapter(owner, path, app, lease), /unavailable/); context.trustedRaycastDenyEffectsProofEnabled = false
  windowClosed = true; await assert.rejects(adapter(owner, path, app, lease), /unavailable/); windowClosed = false
  contentsClosed = true; await assert.rejects(adapter(owner, path, app, lease), /unavailable/); contentsClosed = false
  ownerId = 99; await assert.rejects(adapter(owner, path, app, lease), /unavailable/); ownerId = 29
  current = false; await assert.rejects(adapter(owner, path, app, lease), /unavailable/); current = true
  assert.equal(calls.length, 0)
  const pending = adapter(owner, path, app, lease); windowClosed = true; await assert.rejects(pending, /no longer current/); windowClosed = false
  await adapter(owner, path, app, lease); assert.equal(calls.length, 1)
  assert.equal(calls[0]!.file, '/usr/bin/open'); assert.deepEqual([...calls[0]!.args], ['-b', 'com.example.FakeApp', '--', path])
  assert.equal(calls[0]!.options.shell, false); assert.equal(calls[0]!.options.timeout, 5000); assert.equal(calls[0]!.options.maxBuffer, 4096); assert.ok(calls[0]!.options.signal instanceof AbortSignal)
  windowClosed = true; const menu = runInNewContext(compiled, context)(Object.freeze({ mode: 'menu-bar' })) as typeof adapter; await menu(owner, path, app, lease); assert.equal(calls.length, 2)
  current = false; await assert.rejects(menu(owner, path, app, lease), /unavailable/); assert.equal(calls.length, 2)
  assert.equal(readFileSync(path, 'utf8'), 'Private fixture only')
})

test('oversized explicit application input cannot shrink into an admitted application path', async t => {
  const f = await fixture(t, `exports.default=()=>React.createElement(Detail,{actions:React.createElement(ActionPanel,null,React.createElement(Action.Open,{title:'Oversized',target:fixturePath,application:'/tmp/'+ './'.repeat(2100)+'Fake.app',onOpen:()=>showHUD('Must Not Run')}))});`)
  assert.match((await f.invoke('Oversized', false)).message!, /Invalid explicit application/)
  assert.deepEqual(f.requests, []); assert.equal(f.messages.some(message => message.type === 'toast'), false)
})

test('invalid application values and targets fail before dispatch or success callbacks', async t => {
  const f = await fixture(t, String.raw`const apps=['',null,{},[],new URL('file:///tmp/Fake.app'),Buffer.from(appPath),' Fake','Fake ','-a','Fake\u0000App','Fake\nApp','./Fake.app','relative/Fake.app','file:///tmp/Fake.app','javascript:bad', '字'.repeat(86), {name:'Fake'}, {path:appPath}, {name:'Fake',path:'relative.app'}, '/tmp/not-an-app', '/tmp/\ud800.app', '/'+ '字'.repeat(1366)+'.app'];const targets=['',null,{},new URL('file:///tmp/file'), 'javascript:bad', 'raycast://extension', 'file://remote.invalid/file', 'https:example.invalid','https://user:password@example.invalid','https://example.invalid/\npath','/tmp/\ud800','/'+ '字'.repeat(1366),' https://example.invalid/'];exports.default=()=>React.createElement(Detail,{actions:React.createElement(ActionPanel,null,...apps.map((application,index)=>React.createElement(Action.Open,{key:'app'+index,title:'App '+index,target:fixturePath,application,onOpen:()=>showHUD('Must Not Run')})),...targets.map((target,index)=>React.createElement(Action.Open,{key:'target'+index,title:'Target '+index,target,application:'Fake',onOpen:()=>showHUD('Must Not Run')})))});`)
  for (let index = 0; index < 22; index++) await f.invoke('App '+index, false)
  for (let index = 0; index < 13; index++) await f.invoke('Target '+index, false)
  assert.deepEqual(f.requests, []); assert.equal(f.messages.some(message => message.type === 'toast'), false)
})

test('application Open snapshots selection and waits for acknowledgement; callback errors do not replay', async t => {
  let release = () => {}, holding = true
  const f = await fixture(t, `const app={name:'Fake',path:appPath},write=process.stdout.write.bind(process.stdout);process.stdout.write=(bytes,...args)=>{const message=JSON.parse(String(bytes));if(message.type==='native'&&message.kind==='openApplication')app.path='/private/Changed.app';return write(bytes,...args)};exports.default=()=>React.createElement(Detail,{actions:React.createElement(ActionPanel,null,React.createElement(Action.Open,{title:'Open',target:fixturePath,application:app,onOpen:()=>showHUD('Callback Accepted')}),React.createElement(api.OpenAction,{title:'Callback Error',target:fixturePath,application:'Fake',onOpen:async()=>{await Promise.resolve();throw Error('Application callback failed')}}))});`, () => holding ? new Promise<void>(resolve => { release = resolve }) : undefined)
  const pending = f.begin('Open')
  try { await f.wait(() => f.requests.length === 1); assert.equal(f.messages.slice(pending.after).some(message => message.type === 'outcome' || message.type === 'toast'), false); assert.throws(() => f.begin('Open'), /busy/); assert.equal(f.requests[0]!.application.value, f.appPath) }
  finally { holding = false; release() }
  await f.outcome(pending); assert.equal(f.messages.filter(message => message.type === 'toast' && message.title === 'Callback Accepted').length, 1)
  assert.match((await f.invoke('Callback Error', false)).message!, /Application callback failed/); assert.equal(f.requests.length, 2)
  await f.invoke('Callback Error', false); assert.equal(f.requests.length, 3)
})

test('failed or unavailable application opening suppresses callbacks and permits healthy recovery', async t => {
  let failing = true
  const source = `exports.default=()=>React.createElement(Detail,{actions:React.createElement(ActionPanel,null,React.createElement(Action.Open,{title:'Open',target:fixturePath,application:'Fake',onOpen:()=>showHUD('Callback Accepted')}))});`
  const f = await fixture(t, source, () => { if (failing) throw Error('Fake application refused') })
  assert.match((await f.invoke('Open', false)).message!, /Fake application refused/); assert.equal(f.messages.some(message => message.type === 'toast'), false)
  failing = false; await f.invoke('Open'); assert.equal(f.requests.length, 2)
  const unavailable = await fixture(t, source, false)
  assert.match((await unavailable.invoke('Open', false)).message!, /application is unavailable/); assert.deepEqual(unavailable.requests, []); assert.equal(unavailable.messages.some(message => message.type === 'toast'), false)
})

test('field and ambient callbacks cannot borrow explicit application authority', async t => {
  const field = await fixture(t, `exports.default=()=>React.createElement(Form,null,React.createElement(Form.TextField,{id:'value',title:'Value',onChange:()=>open(fixturePath,'Fake')}),React.createElement(ActionPanel,null,React.createElement(Action,{title:'Healthy',onAction:()=>showHUD('Healthy')})));`)
  const frame = field.latest(), control = nodes(frame.root as ViewNode).find(node => node.type === 'raycast-text-field')!
  await assert.rejects(Promise.resolve(field.manager.send(field.owner, { sessionId: frame.sessionId, revision: frame.revision, eventId: String(control.props.fieldEventId), requestId: 'app-field', kind: 'fieldChanged', value: 'Reject' })), /Application opening requires a current approved action/)
  assert.deepEqual(field.requests, []); await field.invoke('Healthy')
  const ambient = await fixture(t, `let release;const waiting=new Promise(resolve=>release=resolve);setTimeout(async()=>{try{await open(fixturePath,'Fake');throw Error('Ambient Accepted')}catch(error){await showHUD(error.message)}finally{release()}},50);exports.default=()=>React.createElement(Detail,{actions:React.createElement(ActionPanel,null,React.createElement(Action,{title:'Hold',onAction:async()=>{await waiting;await open(fixturePath,'Fake')}}))});`)
  await ambient.invoke('Hold'); assert.equal(ambient.requests.length, 1); assert.ok(ambient.messages.some(message => message.type === 'toast' && message.title?.startsWith('Application opening requires')))
})

test('detached application work cannot borrow a later action effect slot', async t => {
  const f = await fixture(t, `exports.default=()=>React.createElement(Detail,{actions:React.createElement(ActionPanel,null,React.createElement(Action,{title:'Schedule',onAction:()=>{setTimeout(async()=>{try{await open(fixturePath,'Fake');throw Error('Detached Accepted')}catch(error){await showHUD(error.message)}},40)}}),React.createElement(Action,{title:'Hold',onAction:async()=>{await new Promise(resolve=>setTimeout(resolve,100));await open(fixturePath,'Fake')}}))});`)
  await f.invoke('Schedule'); await f.invoke('Hold'); assert.equal(f.requests.length, 1)
  assert.ok(f.messages.some(message => message.type === 'toast' && message.title?.startsWith('Application opening requires')))
})

test('an accepted application Open survives its own update while stale owners and events remain denied', async t => {
  const f = await fixture(t, `exports.default=()=>{const[changed,setChanged]=React.useState(false);return React.createElement(Detail,{markdown:changed?'Changed':'Original',actions:changed?undefined:React.createElement(ActionPanel,null,React.createElement(Action,{title:'Open',onAction:async()=>{setChanged(true);await showHUD('Changed');await open(fixturePath,'Fake')}}))})};`)
  const frame = f.latest(), eventId = String(nodes(frame.root as ViewNode).find(node => node.type === 'raycast-action')!.props.actionEventId)
  assert.throws(() => f.manager.send({ webContentsId: 99 }, { sessionId: frame.sessionId, revision: frame.revision, eventId, kind: 'action' }), /owner is stale/)
  assert.throws(() => f.manager.send(f.owner, { sessionId: 'another-session', revision: frame.revision, eventId, kind: 'action' }), /owner is stale/)
  assert.deepEqual(f.requests, []); await f.invoke('Open'); assert.equal(f.requests.length, 1); assert.ok(f.latest().revision > frame.revision)
  assert.throws(() => f.manager.send(f.owner, { sessionId: frame.sessionId, revision: frame.revision, eventId, kind: 'action' }), /stale/)
})

test('application Open callbacks cannot acquire another native-effect slot', async t => {
  const f = await fixture(t, `exports.default=()=>React.createElement(Detail,{actions:React.createElement(ActionPanel,null,React.createElement(Action.Open,{title:'Open',target:fixturePath,application:'Fake',onOpen:()=>Clipboard.copy('Must Not Copy')}))});`)
  f.begin('Open'); await f.wait(() => f.errors.length > 0, /Unowned native extension request/); assert.equal(f.requests.length, 1)
})

test('closing the owner during application preflight prevents dispatch and callbacks', async t => {
  let release = () => {}, completed: Promise<void> | undefined, lease: (() => boolean) | undefined
  const dispatched: string[][] = []
  const f = await fixture(t, `exports.default=()=>React.createElement(Detail,{actions:React.createElement(ActionPanel,null,React.createElement(Action.Open,{title:'Open',target:fixturePath,application:appPath,onOpen:()=>showHUD('Must Not Run')}))});`, (target, app, isCurrent) => {
    lease = isCurrent; return completed = requestUserRaycastApplicationOpen(target, app, { isCurrent, checkExists: () => new Promise<void>(resolve => { release = resolve }), open: async args => { dispatched.push([...args]) } })
  })
  const pending = f.begin('Open')
  try { await f.wait(() => completed !== undefined); await f.manager.closeOwner(f.owner); assert.equal(lease!(), false) } finally { release() }
  await assert.rejects(completed!, /no longer current/); assert.deepEqual(dispatched, [])
  assert.equal(f.messages.some(message => message.type === 'toast' || message.type === 'outcome' && message.eventId === pending.eventId), false)
})

test('timed-out application work cannot borrow a later action or invoke onOpen', async t => {
  let release = () => {}, completed: Promise<void> | undefined, lease: (() => boolean) | undefined
  const dispatched: string[][] = []
  const f = await fixture(t, `const timeout=global.setTimeout;global.setTimeout=(callback,ms,...args)=>timeout(callback,ms===10000?25:ms,...args);exports.default=()=>React.createElement(Detail,{actions:React.createElement(ActionPanel,null,React.createElement(Action.Open,{title:'Open',target:fixturePath,application:'Fake',onOpen:()=>showHUD('Must Not Run')}),React.createElement(Action,{title:'Healthy',onAction:()=>showHUD('Healthy')}))});`, (target, app, isCurrent) => {
    lease = isCurrent; return completed = requestUserRaycastApplicationOpen(target, app, { isCurrent, checkExists: () => new Promise<void>(resolve => { release = resolve }), open: async args => { dispatched.push([...args]) } })
  })
  const pending = f.begin('Open')
  try { await f.wait(() => completed !== undefined); assert.match((await f.outcome(pending, false)).message!, /Application opening timed out/); assert.equal(lease!(), false); await f.invoke('Healthy'); assert.equal(lease!(), false) } finally { release() }
  await assert.rejects(completed!, /no longer current/); assert.deepEqual(dispatched, [])
  assert.equal(f.messages.some(message => message.type === 'toast' && message.title === 'Must Not Run'), false)
})

test('retiring the owner revokes a dispatched finite application process signal without late success', async t => {
  let completed: Promise<void> | undefined, signal: AbortSignal | undefined
  const dispatched: string[][] = []
  const f = await fixture(t, `exports.default=()=>React.createElement(Detail,{actions:React.createElement(ActionPanel,null,React.createElement(Action.Open,{title:'Open',target:fixturePath,application:'Fake',onOpen:()=>showHUD('Must Not Run')}))});`, (target, app, isCurrent) => completed = requestUserRaycastApplicationOpen(target, app, {
    isCurrent, checkExists: async () => {}, open: (args, actualSignal) => { dispatched.push([...args]); signal = actualSignal; return new Promise<void>((_resolve, reject) => actualSignal.addEventListener('abort', () => reject(Error('Private process canceled')), { once: true })) },
  }))
  f.begin('Open'); await f.wait(() => dispatched.length === 1); await f.manager.closeOwner(f.owner)
  await assert.rejects(completed!, /no longer current/); assert.equal(signal!.aborted, true); assert.equal(dispatched.length, 1)
  assert.equal(f.messages.some(message => message.type === 'outcome' || message.type === 'toast'), false)
})

test('native acknowledgement after owner retirement cannot call onOpen even if an executor ignores cancellation', async t => {
  let release = () => {}, completed: Promise<void> | undefined
  const dispatched: string[][] = []
  const f = await fixture(t, `exports.default=()=>React.createElement(Detail,{actions:React.createElement(ActionPanel,null,React.createElement(Action.Open,{title:'Open',target:fixturePath,application:'Fake',onOpen:()=>showHUD('Must Not Run')}))});`, (target, app, isCurrent) => completed = requestUserRaycastApplicationOpen(target, app, {
    isCurrent, checkExists: async () => {}, open: args => { dispatched.push([...args]); return new Promise<void>(resolve => { release = resolve }) },
  }))
  f.begin('Open'); try { await f.wait(() => dispatched.length === 1); await f.manager.closeOwner(f.owner) } finally { release() }
  await assert.rejects(completed!, /no longer current/); assert.equal(dispatched.length, 1)
  assert.equal(f.messages.some(message => message.type === 'outcome' || message.type === 'toast'), false)
})

test('Back cannot admit explicit application opening from a navigation return callback', async t => {
  const f = await fixture(t, `function Target(){return React.createElement(Detail,{markdown:'Target'})}exports.default=()=>React.createElement(Detail,{actions:React.createElement(ActionPanel,null,React.createElement(Action.Push,{title:'Push',target:React.createElement(Target),onPop:()=>open(fixturePath,'Fake')}))});`)
  await f.invoke('Push'); const frame = f.latest(), eventId = String((frame.root as ViewNode).props.navigationEventId)
  f.manager.send(f.owner, { sessionId: frame.sessionId, revision: frame.revision, eventId, kind: 'action' })
  await f.wait(() => f.errors.length > 0, /Unowned native extension request/); assert.deepEqual(f.requests, [])
})

for (const [label, forged] of [
  ['relative target', `{target:'relative.txt'}`], ['noncanonical file target', `{target:'/tmp/../file'}`],
  ['noncanonical URL', `{target:'HTTPS://EXAMPLE.INVALID:443/'}`], ['credentials', `{target:'https://user:secret@example.invalid/'}`],
  ['unsupported URI', `{target:'raycast://extension'}`], ['extra path', `{path:fixturePath}`], ['wrong event', `{eventId:'action-999999'}`],
  ['wrong revision', `{revision:event.revision+1}`], ['oversized request ID', `{requestId:'x'.repeat(129)}`],
  ['unbounded application', `{application:{kind:'name',value:'字'.repeat(86)}}`], ['noncanonical application path', `{application:{kind:'path',value:'/tmp/../Fake.app'}}`],
  ['arbitrary executable', `{application:{kind:'executable',value:'/bin/sh'}}`], ['extra arguments', `{application:{kind:'name',value:'Fake',args:['-c','bad']}}`],
] as const) test(`forged application transport with ${label} is rejected before dispatch`, async t => {
  const f = await fixture(t, `process.stdin.on('data',bytes=>{const event=JSON.parse(String(bytes));if(event.type==='event'&&event.kind==='action')process.stdout.write(JSON.stringify({type:'native',extensionId:process.env.TOCKTEAM_USER_RAYCAST_ID,sessionId:process.env.TOCKTEAM_USER_RAYCAST_SESSION,revision:event.revision,eventId:event.eventId,requestId:'forged-application',kind:'openApplication',target:fixturePath,application:{kind:'name',value:'Fake'},...${forged}})+'\\n')});exports.default=()=>React.createElement(Detail,{actions:React.createElement(ActionPanel,null,React.createElement(Action,{title:'Forge',onAction:()=>new Promise(()=>{})}))});`)
  f.begin('Forge'); await f.wait(() => f.errors.length > 0, /Unowned native extension request/); assert.deepEqual(f.requests, [])
})

test('queued application work is revoked when the originating action completes before dispatch', async t => {
  const f = await fixture(t, `process.stdin.on('data',bytes=>{const event=JSON.parse(String(bytes));if(event.type==='event'&&event.kind==='action'){const base={extensionId:process.env.TOCKTEAM_USER_RAYCAST_ID,sessionId:process.env.TOCKTEAM_USER_RAYCAST_SESSION,revision:event.revision,eventId:event.eventId};process.stdout.write(JSON.stringify({...base,type:'native',requestId:'retired-application',kind:'openApplication',target:fixturePath,application:{kind:'name',value:'Fake'}})+'\\n'+JSON.stringify({...base,type:'outcome',succeeded:true,message:''})+'\\n')}});exports.default=()=>React.createElement(Detail,{actions:React.createElement(ActionPanel,null,React.createElement(Action,{title:'Open',onAction:()=>new Promise(()=>{})}))});`)
  await f.invoke('Open'); await new Promise(resolve => setImmediate(resolve)); assert.deepEqual(f.requests, [])
})

test('the application Host validates canonical bounds, platforms and owner leases before metadata or dispatch', async () => {
  let checked = 0
  const calls: string[][] = [], options = { isCurrent: () => true, checkExists: async () => { checked++ }, open: async (args: readonly string[]) => { calls.push([...args]) } }
  const app: Application = { kind: 'name', value: 'Fake' }
  for (const target of ['relative', '/tmp/../file', '/tmp//file', '/tmp/file/', '/tmp/a\u0000b', '/tmp/\ud800', 'raycast://extension', 'https://user:secret@example.invalid', 'https://EXAMPLE.INVALID/']) await assert.rejects(requestUserRaycastApplicationOpen(target, app, options), /Invalid application-opening request/)
  for (const application of [{ kind: 'name', value: '-b' }, { kind: 'bundleId', value: 'not an identifier' }, { kind: 'path', value: '/tmp/../Fake.app' }, { kind: 'path', value: '/tmp/Fake' }, { kind: 'name', value: 'Fake', args: ['bad'] }]) await assert.rejects(requestUserRaycastApplicationOpen('/tmp/file', application as Application, options), /Invalid application-opening request/)
  await assert.rejects(requestUserRaycastApplicationOpen('/tmp/file', app, { ...options, isCurrent: () => false }), /unavailable/)
  for (const platform of ['win32', 'linux'] as const) await assert.rejects(requestUserRaycastApplicationOpen('/tmp/file', app, { ...options, platform }), /unsupported on this platform/)
  assert.equal(checked, 0); assert.deepEqual(calls, [])
  await requestUserRaycastApplicationOpen('https://example.invalid/', app, options); assert.equal(checked, 0); assert.deepEqual(calls, [['-a', 'Fake', '--', 'https://example.invalid/']])
  assert.equal(isUserRaycastApplication({ kind: 'name', value: '字'.repeat(85) }), true); assert.equal(isUserRaycastApplication({ kind: 'name', value: '字'.repeat(86) }), false)
  assert.equal(isUserRaycastApplicationOpenTarget('/tmp/'+'字'.repeat(1363)), true); assert.equal(isUserRaycastApplicationOpenTarget('/tmp/'+'字'.repeat(1364)), false)
})

test('the application Host preflights paths, snapshots selectors, builds finite argv and hides native diagnostics', async t => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-application-host-')); t.after(() => rmSync(root, { recursive: true, force: true }))
  const target = join(root, 'Private Note.txt'), appPath = join(root, 'Fake.app'); writeFileSync(target, 'Private fixture only'); mkdirSync(appPath)
  const calls: string[][] = [], options = { isCurrent: () => true, open: async (args: readonly string[]) => { calls.push([...args]) } }
  const app = { kind: 'path' as const, value: appPath }
  await requestUserRaycastApplicationOpen(target, app, options); assert.deepEqual(calls, [['-a', appPath, '--', target]])
  await assert.rejects(requestUserRaycastApplicationOpen(join(root, 'Missing'), app, options), /^Error: Application-opening target is unavailable$/)
  await assert.rejects(requestUserRaycastApplicationOpen(target, { kind: 'path', value: join(root, 'Missing.app') }, options), /^Error: Application-opening target is unavailable$/); assert.equal(calls.length, 1)
  let checked = 0
  await requestUserRaycastApplicationOpen(target, app, { ...options, checkExists: async () => { checked++; app.value = '/private/Changed.app' } }); assert.equal(checked, 2); assert.equal(calls[1]![1], appPath)
  await assert.rejects(requestUserRaycastApplicationOpen(target, { kind: 'name', value: 'Fake' }, { ...options, open: async () => { throw Error('Private failure: '+target) } }), /^Error: Application opening was not accepted$/)
  assert.equal(readFileSync(target, 'utf8'), 'Private fixture only')
})

test('an explicitly activated no-view command retains its owned application acknowledgement', async t => {
  const f = await fixture(t, `exports.default=async()=>{await new Promise(resolve=>setImmediate(resolve));await open(fixturePath,'Fake');await showHUD('No-View Accepted')};`, undefined, 'no-view')
  await f.wait(() => f.messages.some(message => message.type === 'outcome' && message.eventId === 'run'))
  assert.deepEqual(f.requests, [{ target: f.fixturePath, application: { kind: 'name', value: 'Fake' } }])
  assert.ok(f.messages.some(message => message.type === 'outcome' && message.eventId === 'run' && message.succeeded === true))
  assert.ok(f.messages.some(message => message.type === 'toast' && message.title === 'No-View Accepted'))
  assert.equal(nodes(f.latest().root as ViewNode).some(node => ['raycast-list', 'raycast-grid', 'raycast-detail', 'raycast-form'].includes(node.type)), false)
})

test('the application Host revokes dispatch when the owner changes during the application-path check', async () => {
  let current = true, checked = 0
  const calls: string[][] = []
  await assert.rejects(requestUserRaycastApplicationOpen('/tmp/file', { kind: 'path', value: '/tmp/Fake.app' }, {
    isCurrent: () => current, checkExists: async () => { if (++checked === 2) current = false }, open: async args => { calls.push([...args]) },
  }), /no longer current/)
  assert.equal(checked, 2); assert.deepEqual(calls, [])
})
