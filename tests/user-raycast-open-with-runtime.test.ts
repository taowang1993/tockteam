import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { after, test, type TestContext } from 'node:test'
import { stop } from 'esbuild'
// @ts-expect-error First-party private runtime builder.
import { buildUserRaycast } from '../scripts/user-raycast-build.mjs'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import { UserRaycastManager, type UserRaycastMessage } from '../src/user-raycast-manager.ts'
import type { UserRaycastApplicationLookup } from '../src/user-raycast-contract.ts'

type Node = { type: string; props: Record<string, unknown>; children: Array<Node | string> }
const nodes = (node: Node): Node[] => [node, ...node.children.flatMap(child => typeof child === 'string' ? [] : nodes(child))]
const cobalt = { name: 'Cobalt', path: '/Applications/Fake Cobalt.app', bundleId: 'com.example.Cobalt' }
const saffron = { name: 'Saffron', path: '/Applications/Fake Saffron.app', bundleId: 'com.example.Saffron' }
const path = '/private/Fixture Note.txt', original = 'file:///private/Fixture%20Note.txt'
// Selection only; this marker is not ownership or permission to launch anything.
const ownedRoot = process.env.TOCKTEAM_OWNED_CHECK_ROOT
const enabled = process.platform === 'darwin' && ownedRoot?.includes('.noindex-')
const controlled = { skip: enabled ? false : 'Requires a separately authorized owned verification run', timeout: 30000 }
after(() => stop())
async function fixture(t: TestContext, lookup: (request: UserRaycastApplicationLookup, signal: AbortSignal) => unknown = () => [cobalt, saffron], opening: () => unknown = () => {}, sourceTarget = original) {
  const root = mkdtempSync(join(ownedRoot!, 'open-with-')), runtime = join(root, 'runtime'), source = join(root, 'source'), owner = { webContentsId: 37 }
  const install = new UserRaycastInstall(join(root, 'installed')), messages: UserRaycastMessage[] = [], errors: string[] = [], reads: UserRaycastApplicationLookup[] = [], effects: Array<{ target: string; application: unknown }> = []
  const manager = new UserRaycastManager({ install, runtime, nodePath: process.execPath, artifact: resolve('plugins/trusted-raycast/vendor/google-translate.tar'),
    onMessage: (_owner, message) => messages.push(message), onError: (_owner, error) => errors.push(error.message),
    applicationLookup: async (actual, request, current, signal) => {
      assert.deepEqual(actual, owner); assert.equal(current(), true); reads.push({ ...request })
      if (reads.length === 1) await new Promise(resolve => setTimeout(resolve, 1500))
      return lookup(request, signal)
    },
    openApplication: async (actual, target, application, current) => { assert.deepEqual(actual, owner); assert.equal(current(), true); effects.push({ target, application: { ...application } }); await opening() },
    copyText: () => { throw Error('Clipboard prohibited') }, openWebURL: async () => { throw Error('Browser prohibited') }, openFile: async () => { throw Error('File opening prohibited') },
  })
  t.after(async () => { await manager.close(); t.diagnostic(`Fixture data retained at ${root}; native process cleanup is checked by its supported owner.`) })
  await buildUserRaycast(runtime); mkdirSync(source)
  writeFileSync(join(source, 'package.json'), JSON.stringify({ name: 'open-with-fixture', title: 'Offline Open With', commands: [{ name: 'show', mode: 'view' }] }))
  writeFileSync(join(source, 'show.js'), `const React=require('react');const{Detail,Action,ActionPanel,OpenWithAction}=require('@raycast/api');global.fetch=()=>{throw Error('Network prohibited')};const target=${JSON.stringify(sourceTarget)};exports.default=()=>{const[count,setCount]=React.useState(0);const opened=value=>{if(value!==target)throw Error('Original callback path changed');setCount(value=>value+1)};return React.createElement(Detail,{markdown:'Callbacks '+count,actions:React.createElement(ActionPanel,null,React.createElement(Action.OpenWith,{path:target,onOpen:opened,shortcut:{modifiers:['cmd','shift'],key:'o'}}),React.createElement(OpenWithAction,{path:target,title:'Legacy Open With',onOpen:opened}),React.createElement(Action.OpenWith,{path:target,title:'Callback Error',onOpen:async()=>{throw Error('Open With Callback Failed')}}))})};`)
  const chosen = install.prepare(source, 'show'); install.approve(chosen.digest); install.enable(); await manager.start(owner)
  const latest = () => messages.findLast(message => message.type === 'ready' || message.type === 'patch')!
  const tree = () => nodes(latest().root as Node)
  const wait = async (check: () => boolean) => { const end = performance.now() + 5000; while (!check() && !errors.length && performance.now() < end) await new Promise(resolve => setTimeout(resolve, 5)); assert.deepEqual(errors, []); assert.ok(check(), 'Open With state not reached: '+JSON.stringify(messages.slice(-3))) }
  const begin = (title: string) => {
    const frame = latest(), found = tree().find(node => node.type === 'raycast-action' && node.props.title === title); assert.ok(found, 'Missing action '+title)
    const eventId = String(found.props.actionEventId), after = messages.length
    manager.send(owner, { sessionId: frame.sessionId, revision: frame.revision, eventId, kind: 'action' }); return { frame, eventId, after }
  }
  const outcome = async (run: ReturnType<typeof begin>, succeeded = true) => { const find = () => messages.slice(run.after).find(message => message.type === 'outcome' && message.eventId === run.eventId && message.revision === run.frame.revision); await wait(() => !!find()); assert.equal(find()!.succeeded, succeeded, find()!.message); return find()! }
  const invoke = async (title: string, succeeded = true) => outcome(begin(title), succeeded)
  const back = async () => { const frame = latest(), eventId = String((frame.root as Node).props.navigationEventId), after = messages.length; assert.notEqual(eventId, 'undefined'); manager.send(owner, { sessionId: frame.sessionId, revision: frame.revision, eventId, kind: 'action' }); await outcome({ frame, eventId, after }) }
  const has = (type: string, title: string) => tree().some(node => node.type === type && node.props.title === title)
  const privatePaths = () => { for (const message of messages) { const visible = JSON.stringify(message.root ?? {}); assert.equal(visible.includes('/private/'), false); assert.equal(visible.includes('/Applications/'), false); assert.equal(visible.includes('com.example.'), false) } }
  return { manager, owner, messages, errors, reads, effects, latest, tree, wait, begin, outcome, invoke, back, has, privatePaths }
}

test('modern and legacy choosers wait for selection and native acceptance before invoking onOpen', controlled, async t => {
  let release!: () => void, holding = true
  const f = await fixture(t, undefined, () => holding ? new Promise<void>(resolve => { release = resolve }) : undefined)
  for (const title of ['Open With', 'Legacy Open With']) {
    await f.invoke(title); await f.wait(() => f.has('raycast-list-item', 'Cobalt'))
    assert.deepEqual(f.effects, title === 'Open With' ? [] : [{ target: path, application: { kind: 'path', value: cobalt.path } }])
    const run = f.begin('Open With Cobalt'); await f.wait(() => f.effects.length === (title === 'Open With' ? 1 : 2))
    if (holding) { assert.equal(f.messages.slice(run.after).some(message => message.type === 'outcome'), false); holding = false; release() }
    await f.outcome(run); await f.back()
    assert.ok(f.tree().some(node => node.props.markdown === 'Callbacks '+(title === 'Open With' ? 1 : 2)))
  }
  assert.deepEqual(f.reads, [{ kind: 'suitable', path }, { kind: 'suitable', path }]); f.privatePaths()
})

test('Open With looks up web applications privately and opens only after an application is chosen', controlled, async t => {
  const sourceTarget = 'HTTPS://EXAMPLE.INVALID:443/entry?fixture=1#section'
  const url = 'https://example.invalid/entry?fixture=1#section'
  const f = await fixture(t, () => [cobalt], undefined, sourceTarget)
  await f.invoke('Open With'); await f.wait(() => f.has('raycast-list-item', 'Cobalt'))
  assert.deepEqual(f.reads, [{ kind: 'suitable', url }])
  assert.deepEqual(f.effects, [])
  await f.invoke('Open With Cobalt')
  assert.deepEqual(f.effects, [{ target: url, application: { kind: 'path', value: cobalt.path } }])
  await f.back()
  assert.ok(f.tree().some(node => node.props.markdown === 'Callbacks 1'))
  assert.ok(f.messages.every(message => !JSON.stringify(message.root ?? {}).includes('example.invalid')))
  f.privatePaths()
})

test('lookup refusal, opening refusal and callback errors stay retryable without effect replay', controlled, async t => {
  let failingRead = true, failingOpen = true
  const f = await fixture(t, () => { if (failingRead) throw Error('Private /Applications/diagnostic'); return [cobalt] }, () => { if (failingOpen) throw Error('Fake Application Refused') })
  await f.invoke('Open With'); await f.wait(() => f.has('raycast-empty', 'Applications Unavailable')); assert.deepEqual(f.effects, [])
  assert.equal(JSON.stringify(f.latest().root).includes('diagnostic'), false)
  failingRead = false; await f.invoke('Try Again'); await f.wait(() => f.has('raycast-list-item', 'Cobalt'))
  assert.match((await f.invoke('Open With Cobalt', false)).message!, /Fake Application Refused/)
  failingOpen = false; await f.invoke('Open With Cobalt'); assert.equal(f.effects.length, 2); await f.back()
  assert.ok(f.tree().some(node => node.props.markdown === 'Callbacks 1'))
  await f.invoke('Callback Error'); await f.wait(() => f.has('raycast-list-item', 'Cobalt'))
  assert.match((await f.invoke('Open With Cobalt', false)).message!, /Open With Callback Failed/); assert.equal(f.effects.length, 3); f.privatePaths()
})

test('empty and malformed app lists remain honest empty/error states without any native request', controlled, async t => {
  let malformed = false
  const f = await fixture(t, () => malformed ? [{ ...cobalt, path: 'relative.app' }] : [])
  await f.invoke('Open With'); await f.wait(() => f.has('raycast-empty', 'No Applications Found') && f.tree().some(node => node.type === 'raycast-list' && node.props.isLoading === false)); assert.deepEqual(f.effects, [])
  await f.back(); malformed = true
  await f.invoke('Legacy Open With'); await f.wait(() => f.has('raycast-empty', 'Applications Unavailable')); assert.deepEqual(f.effects, []); f.privatePaths()
})

test('large app lists page within the action limit and search the entire admitted collection', controlled, async t => {
  const apps = Array.from({ length: 131 }, (_, index) => ({ name: 'Application '+index, path: '/Applications/Fake '+index+'.app' }))
  const f = await fixture(t, () => apps)
  await f.invoke('Open With'); await f.wait(() => f.has('raycast-list-item', 'Application 0'))
  assert.equal(f.tree().filter(node => node.type === 'raycast-list-item').length, 64)
  await f.invoke('Next Applications'); await f.wait(() => f.has('raycast-list-item', 'Application 64'))
  const frame = f.latest()
  await f.manager.send(f.owner, { sessionId: frame.sessionId, revision: frame.revision, eventId: 'search', kind: 'searchChanged', requestId: 'open-with-search', value: 'Application 130' })
  await f.wait(() => f.has('raycast-list-item', 'Application 130'))
  assert.equal(f.tree().filter(node => node.type === 'raycast-list-item').length, 1); assert.deepEqual(f.effects, []); f.privatePaths()
})

test('Back discards a late lookup instead of reopening the chooser over the original screen', controlled, async t => {
  let release!: (value: unknown) => void
  const f = await fixture(t, () => new Promise(resolve => { release = resolve }))
  await f.invoke('Open With'); await f.wait(() => release !== undefined)
  await f.back(); release([cobalt]); await new Promise(resolve => setTimeout(resolve, 30))
  assert.ok(f.tree().some(node => node.props.markdown === 'Callbacks 0')); assert.equal(f.tree().some(node => node.type === 'raycast-list'), false); assert.deepEqual(f.effects, [])
})

test('owner close aborts pending chooser reads and refuses late application data', controlled, async t => {
  let release!: (value: unknown) => void, signal!: AbortSignal
  const f = await fixture(t, (_request, value) => { signal = value; return new Promise(resolve => { release = resolve }) })
  await f.invoke('Open With'); await f.wait(() => signal !== undefined)
  await f.manager.closeOwner(f.owner); assert.equal(signal.aborted, true); release([cobalt])
  await new Promise(resolve => setImmediate(resolve)); assert.deepEqual(f.effects, []); f.privatePaths()
})
