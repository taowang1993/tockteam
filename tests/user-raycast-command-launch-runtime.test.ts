import assert from 'node:assert/strict'
import { lstatSync, mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { test, type TestContext } from 'node:test'
// @ts-expect-error First-party private runtime builder.
import { buildUserRaycast } from '../scripts/user-raycast-build.mjs'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import { UserRaycastManager, type UserRaycastMessage, type UserRaycastOwner } from '../src/user-raycast-manager.ts'
import type { UserRaycastCommandLaunch } from '../src/user-raycast-launch.ts'
import { observeSpawnedChildren, type CapturedChildRetirement } from './fixtures/user-raycast-child-retirement.ts'

type Provider = (owner: UserRaycastOwner, origin: any, request: UserRaycastCommandLaunch, current: () => boolean, signal: AbortSignal) => unknown
const owner = { webContentsId: 51 }
async function fixture(t: TestContext, code: string, provider?: Provider, mode = 'no-view') {
  const children = observeSpawnedChildren(t), retirements = new Set<CapturedChildRetirement>()
  const root = mkdtempSync(join(tmpdir(), 'tockteam-launch-runtime-')), rootIdentity = lstatSync(root)
  t.diagnostic(`Owned runtime fixture root: ${root} dev=${rootIdentity.dev} ino=${rootIdentity.ino}`)
  const source = join(root, 'source'), runtime = join(root, 'runtime'), install = new UserRaycastInstall(join(root, 'installed'))
  mkdirSync(source)
  if (mode === 'menu-bar') writeFileSync(join(source, 'icon.png'), Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==', 'base64'))
  writeFileSync(join(source, 'package.json'), JSON.stringify({ name: 'launch-fixture', title: 'Offline Launches', author: 'Fixture Author', commands: [{ name: 'source', mode, subtitle: 'Source Default' }, { name: 'target', mode: 'no-view', subtitle: 'Target Default', arguments: [{ name: 'query', type: 'text', required: true }] }] }))
  writeFileSync(join(source, 'source.js'), `const React=require('react'),api=require('@raycast/api');global.fetch=()=>{throw Error('Network prohibited')};${code}`)
  writeFileSync(join(source, 'target.js'), `const api=require('@raycast/api');global.fetch=()=>{throw Error('Network prohibited')};exports.default=async props=>{if(api.environment.commandName!=='target'||api.environment.commandMode!=='no-view'||props.launchType!=='background'||api.environment.launchType!=='background'||props.arguments.query!=='  Owned 李  '||props.fallbackText!=='Fallback 文'||JSON.stringify(props.launchContext)!==JSON.stringify({when:'2026-10-17T14:25:00.000Z',bytes:{type:'Buffer',data:[0,255]}})||!Object.isFrozen(props.launchContext.bytes.data))throw Error('Target launch inputs changed');await api.getApplications();await api.updateCommandMetadata({subtitle:'Target Finished'})}`)
  const selected = install.prepare(source, 'source'); install.approve(selected.digest); install.enable()
  const messages: UserRaycastMessage[] = [], targets: UserRaycastMessage[] = [], errors: string[] = [], done = Promise.withResolvers<UserRaycastMessage>(), targetDone = Promise.withResolvers<UserRaycastMessage>(), lookup = Promise.withResolvers<void>(), applications = Promise.withResolvers<unknown>()
  let nativeCalls = 0
  const options = { install, runtime, nodePath: process.execPath, artifact: resolve('plugins/trusted-raycast/vendor/google-translate.tar'), copyText: () => { nativeCalls++ }, onError: (_owner: UserRaycastOwner, error: Error) => errors.push(error.message) }
  const target = new UserRaycastManager({ ...options, applicationLookup: () => { lookup.resolve(); return applications.promise }, onMessage: (_owner, message) => { targets.push(message); if (message.type === 'outcome') targetDone.resolve(message) } })
  const configuration = { ...options, ...(provider ? { launchCommand: provider } : {}), onMessage: (_owner: UserRaycastOwner, message: UserRaycastMessage) => { messages.push(message); if (message.type === 'outcome') done.resolve(message) } }
  const manager = new UserRaycastManager(configuration as any)
  t.after(async () => {
    try { await manager.close() } finally { await target.close() }
    for (const retirement of retirements) retirement.assertRetired({ group: true })
    t.diagnostic(`Retired owned runtime children: ${[...retirements].map(retirement => retirement.pid).join(',')}`)
    const currentRoot = lstatSync(root)
    assert.ok(currentRoot.isDirectory() && currentRoot.dev === rootIdentity.dev && currentRoot.ino === rootIdentity.ino && currentRoot.uid === rootIdentity.uid, 'Only the original runtime fixture root can be removed')
    rmSync(root, { recursive: true, force: false })
    t.diagnostic(`Removed owned runtime fixture root: ${root} dev=${rootIdentity.dev} ino=${rootIdentity.ino}`)
  })
  await buildUserRaycast(runtime)
  const open = async () => { const opening = manager.start(owner); if (manager.childPid) retirements.add(children.capture(manager.childPid)); await opening }
  const openTarget = async (request: UserRaycastCommandLaunch) => {
    const opening = target.start(owner, { launchType: request.type, ...(request.arguments ? { arguments: request.arguments } : {}), ...(request.context ? { launchContext: request.context } : {}), ...(request.fallbackText === undefined ? {} : { fallbackText: request.fallbackText }) }, selected.digest, request.name)
    if (target.childPid) retirements.add(children.capture(target.childPid))
    await opening
  }
  return { root, install, selected, manager, target, configuration, messages, targets, errors, open, openTarget, outcome: done.promise, targetOutcome: targetDone.promise, lookup: lookup.promise, applications, nativeCalls: () => nativeCalls }
}

const request = `{name:'target',type:api.LaunchType.Background,arguments:{query:'  Owned 李  '},context:{when:new Date('2026-10-17T14:25:00.000Z'),bytes:Buffer.from([0,255])},fallbackText:'Fallback 文'}`

test('a real source SDK launch is bound to its captured namespace and acknowledges an actual sibling start before completion', { timeout: 20000 }, async t => {
  let f!: Awaited<ReturnType<typeof fixture>>; const origins: any[] = [], requests: UserRaycastCommandLaunch[] = []
  f = await fixture(t, `const initial=api.launchCommand(${request});initial.catch(()=>{});exports.default=async()=>{await initial;await api.updateCommandMetadata({subtitle:'Source Acknowledged'})}`, async (caller, origin, intent, current, signal) => {
    assert.deepEqual(caller, owner); assert.equal(Object.isFrozen(origin), true); assert.equal(Object.isFrozen(intent.context), true); assert.equal(current(), true); assert.equal(signal.aborted, false); origins.push(origin); requests.push(intent); await f.openTarget(intent)
  })
  await f.open(); const outcome = await f.outcome
  assert.equal(outcome.succeeded, true, outcome.message); await f.lookup; assert.equal(f.targets.some(message => message.type === 'outcome'), false, 'launchCommand must not await target completion')
  const source = f.messages.find(message => message.type === 'ready')!
  assert.deepEqual(origins, [{ extensionId: 'launch-fixture', command: 'source', digest: f.selected.digest, sessionId: source.sessionId, mode: 'no-view', launchType: 'userInitiated' }]); assert.equal(requests[0]!.name, 'target')
  assert.equal(f.install.launchInfo()!.command, 'source'); assert.equal(f.install.launchInfo()!.subtitle, 'Source Acknowledged'); assert.equal(f.install.launchInfo('target')!.subtitle, 'Target Default')
  f.applications.resolve([]); const targetOutcome = await f.targetOutcome; assert.equal(targetOutcome.succeeded, true, targetOutcome.message)
  assert.equal(f.install.launchInfo('target')!.subtitle, 'Target Finished'); assert.deepEqual(f.errors, []); assert.equal(f.nativeCalls(), 0)
})

test('unavailable, refusing and non-void Host providers reject without private error leakage or fabricated starts', { timeout: 20000 }, async t => {
  for (const [label, provider] of [['unavailable', undefined], ['refusing', () => { throw Error('/private/owned-host-secret') }], ['invalid-receipt', () => ({ started: true })]] as const) await t.test(label, async t => {
    const f = await fixture(t, `exports.default=async()=>{let refused=false;try{await api.launchCommand(${request})}catch(error){refused=error.message==='Command launch failed or is no longer current.'}if(!refused)throw Error('False launch success')}`, provider)
    await f.open(); const outcome = await f.outcome; assert.equal(outcome.succeeded, true, outcome.message); assert.deepEqual(f.targets, []); assert.deepEqual(f.errors, []); assert.equal(JSON.stringify(f.messages).includes('owned-host-secret'), false); assert.equal(f.nativeCalls(), 0)
  })
})

test('field launches use the captured provider and immutable source namespace without borrowing native action authority', { timeout: 20000 }, async t => {
  const origins: any[] = [], intents: UserRaycastCommandLaunch[] = []
  const f = await fixture(t, `exports.default=function Source(){return React.createElement(api.Form,null,React.createElement(api.Form.TextField,{id:'input',title:'Input',onChange:async()=>{await api.launchCommand({name:'target',type:api.LaunchType.Background,ownerOrAuthorName:'Different Owner',extensionName:'another-extension'});let denied=false;try{await api.Clipboard.copy('No borrowed authority')}catch{denied=true}if(!denied)throw Error('Borrowed native authority')}}))}`, (_owner, origin, intent) => { origins.push(origin); intents.push(intent) }, 'view')
  await f.open(); f.configuration.launchCommand = () => { throw Error('Replacement provider must not affect this session') }
  const current = f.messages.filter(message => message.root).at(-1)!, fields: any[] = []
  const walk = (node: any): void => { if (!node || typeof node === 'string') return; if (node.type === 'raycast-text-field') fields.push(node); for (const child of node.children) walk(child) }; walk(current.root)
  assert.equal(fields.length, 1); await f.manager.send(owner, { sessionId: current.sessionId, revision: current.revision, eventId: fields[0].props.fieldEventId, requestId: 'edit-1', kind: 'fieldChanged', value: 'Edited' })
  assert.equal(origins.length, 1); assert.equal(origins[0].extensionId, 'launch-fixture'); assert.equal(origins[0].command, 'source'); assert.equal(origins[0].mode, 'view'); assert.equal(origins[0].sessionId, current.sessionId)
  assert.deepEqual(intents, [{ name: 'target', type: 'background', ownerOrAuthorName: 'Different Owner', extensionName: 'another-extension' }]); assert.equal(f.nativeCalls(), 0); assert.deepEqual(f.errors, []); assert.deepEqual(f.targets, [])
})

test('disablement before or during a launch revokes its source authority and cannot return success', { timeout: 20000 }, async t => {
  const code = `exports.default=async()=>{let refused=false;try{await api.launchCommand(${request})}catch(error){refused=error.message==='Command launch failed or is no longer current.'}if(!refused)throw Error('Revoked source reported success')}`
  for (const changed of [false, true]) await t.test(changed ? 'changed approval before delegation' : 'disabled before delegation', async t => {
    let calls = 0; const f = await fixture(t, code, () => { calls++ }), forward = f.configuration.onMessage
    f.configuration.onMessage = (owner, message) => { if (message.type === 'ready') { if (changed) writeFileSync(join(f.root, 'installed', 'current', 'source.js'), 'Changed approved bytes'); else f.install.disable() } forward(owner, message) }
    await f.open(); assert.equal((await f.outcome).succeeded, true); assert.equal(calls, 0); assert.deepEqual(f.targets, []); assert.deepEqual(f.errors, [])
  })
  await t.test('during delegation', async t => {
    const entered = Promise.withResolvers<{ current: () => boolean; signal: AbortSignal }>(), reply = Promise.withResolvers<void>()
    const f = await fixture(t, code, (_owner, _origin, _intent, current, signal) => { entered.resolve({ current, signal }); return reply.promise })
    await f.open(); const lease = await entered.promise; assert.equal(lease.current(), true); f.install.disable(); assert.equal(lease.current(), false); reply.resolve()
    assert.equal((await f.outcome).succeeded, true); assert.equal(lease.signal.aborted, true); assert.deepEqual(f.targets, []); assert.deepEqual(f.errors, [])
  })
})

test('closing a source aborts its launch and late success cannot settle the replacement session', { timeout: 20000 }, async t => {
  const entered = [Promise.withResolvers<any>(), Promise.withResolvers<any>()], replies = [Promise.withResolvers<void>(), Promise.withResolvers<void>()]; let calls = 0
  const f = await fixture(t, `exports.default=async()=>{await api.launchCommand(${request});await api.updateCommandMetadata({subtitle:'Only Current Source'})}`, (_owner, origin, _intent, current, signal) => { const index = calls++; entered[index]!.resolve({ origin, current, signal }); return replies[index]!.promise })
  await f.open(); const old = await entered[0]!.promise; await f.manager.close(); assert.equal(old.current(), false); assert.equal(old.signal.aborted, true)
  await f.open(); const replacement = await entered[1]!.promise; assert.notEqual(replacement.origin.sessionId, old.origin.sessionId); assert.equal(replacement.current(), true)
  replies[0]!.resolve(); await new Promise(resolve => setImmediate(resolve)); assert.equal(f.messages.some(message => message.type === 'outcome'), false); assert.equal(f.install.launchInfo()!.subtitle, 'Source Default')
  replies[1]!.resolve(); assert.equal((await f.outcome).succeeded, true); assert.equal(f.install.launchInfo()!.subtitle, 'Only Current Source'); assert.deepEqual(f.errors, []); assert.equal(calls, 2)
})

test('a menu source retains its own captured command namespace without a native menu or palette context', { timeout: 20000 }, async t => {
  const origins: any[] = [], updated = Promise.withResolvers<void>()
  const f = await fixture(t, `const initial=api.launchCommand({name:'target',type:api.LaunchType.Background});initial.then(()=>api.updateCommandMetadata({subtitle:'Menu Source'})).catch(()=>{});exports.default=function Menu(){return React.createElement(api.MenuBarExtra,{title:'Offline Source'},React.createElement(api.MenuBarExtra.Item,{title:'Inert'}))}`, (_owner, origin) => { origins.push(origin) }, 'menu-bar')
  const forward = f.configuration.onMessage; f.configuration.onMessage = (owner, message) => { forward(owner, message); if (message.type === 'metadata') updated.resolve() }
  await f.open(); await updated.promise; assert.equal(f.manager.menuActive, true); assert.equal(origins.length, 1); assert.equal(origins[0].mode, 'menu-bar'); assert.equal(origins[0].extensionId, 'launch-fixture'); assert.equal(origins[0].command, 'source'); assert.equal(origins[0].sessionId, f.messages.find(message => message.type === 'ready')!.sessionId)
  assert.equal(f.install.launchInfo()!.subtitle, 'Menu Source'); assert.equal(f.nativeCalls(), 0); assert.deepEqual(f.errors, []); assert.deepEqual(f.targets, [])
})

test('a launch respects the shared Host read bound and remains usable after held reads drain', { timeout: 20000 }, async t => {
  let calls = 0; const held = Promise.withResolvers<unknown>(), saturated = Promise.withResolvers<void>()
  const f = await fixture(t, `exports.default=async()=>{const reads=Array.from({length:8},()=>api.getApplications());reads.forEach(p=>p.catch(()=>{}));let busy=false;try{await api.launchCommand({name:'target',type:api.LaunchType.Background})}catch(error){busy=error.message==='Command launch is busy'}if(!busy)throw Error('Unbounded Host launches');await api.updateCommandMetadata({subtitle:'Backpressure Verified'});await Promise.all(reads);await api.launchCommand({name:'target',type:api.LaunchType.Background})}`, () => { calls++ })
  ;(f.configuration as any).applicationLookup = () => held.promise
  const forward = f.configuration.onMessage; f.configuration.onMessage = (owner, message) => { forward(owner, message); if (message.type === 'metadata') saturated.resolve() }
  await f.open(); await saturated.promise; assert.equal(calls, 0); held.resolve([]); const outcome = await f.outcome; assert.equal(outcome.succeeded, true, outcome.message); assert.equal(calls, 1); assert.deepEqual(f.errors, []); assert.deepEqual(f.targets, [])
})

test('a child launch timeout cancels the exact Host lease and does not start a late target', { timeout: 20000 }, async t => {
  const entered = Promise.withResolvers<any>(), reply = Promise.withResolvers<void>()
  const f = await fixture(t, `const timer=global.setTimeout;global.setTimeout=(fn,delay,...args)=>timer(fn,delay===10000?50:delay,...args);exports.default=async()=>{let expired=false;try{await api.launchCommand({name:'target',type:api.LaunchType.Background})}catch(error){expired=error.message==='Command launch timed out'}if(!expired)throw Error('False launch timeout')}`, (_owner, _origin, _intent, current, signal) => { entered.resolve({ current, signal }); return reply.promise })
  await f.open(); const lease = await entered.promise; const outcome = await f.outcome; assert.equal(outcome.succeeded, true, outcome.message); assert.equal(lease.signal.reason?.message, 'Command launch cancelled'); await f.manager.close(); assert.equal(lease.current(), false); assert.equal(lease.signal.aborted, true)
  reply.resolve(); await new Promise(resolve => setImmediate(resolve)); assert.deepEqual(f.targets, []); assert.deepEqual(f.errors, []); assert.equal(f.nativeCalls(), 0)
})

test('the Host ten-second deadline independently aborts a launch while its child is still waiting', { timeout: 20000 }, async t => {
  const entered = Promise.withResolvers<any>(), reply = Promise.withResolvers<void>()
  const f = await fixture(t, `exports.default=async()=>{let expired=false;try{await api.launchCommand({name:'target',type:api.LaunchType.Background})}catch(error){expired=error.message==='Command launch timed out'}if(!expired)throw Error('False Host timeout')}`, (_owner, _origin, _intent, current, signal) => { entered.resolve({ current, signal }); return reply.promise })
  t.mock.timers.enable({ apis: ['setTimeout'] })
  try {
    await f.open(); const lease = await entered.promise; assert.equal(lease.signal.aborted, false); t.mock.timers.tick(10000)
    assert.equal(lease.signal.reason?.message, 'Command launch timed out'); assert.equal(lease.current(), false)
  } finally { t.mock.timers.reset() }
  const outcome = await f.outcome; assert.equal(outcome.succeeded, true, outcome.message); reply.resolve(); await f.manager.close(); assert.deepEqual(f.targets, []); assert.deepEqual(f.errors, []); assert.equal(f.nativeCalls(), 0)
})

test('foreign, stale, gapped, expanded and un-normalized launch frames cannot reach the Host provider', { timeout: 60_000 }, async t => {
  for (const [index, patch] of [{ extensionId: 'other' }, { sessionId: 'other-session' }, { revision: 1 }, { requestId: 'launch-2' }, { requestId: 'launch-01' }, { requestId: 'metadata-1' }, { source: 'other' }, { request: { name: 'target', type: 'background', context: null } }, { request: { name: '../target', type: 'background' } }, { type: 'launch-cancel' }].entries()) await t.test('frame ' + (index + 1), async t => {
    let calls = 0
    const frame = { type: 'command-launch', extensionId: 'launch-fixture', sessionId: null, revision: 0, requestId: 'launch-1', request: { name: 'target', type: 'background' }, ...patch }
    const f = await fixture(t, `const frame=${JSON.stringify(frame)};if(frame.sessionId===null)frame.sessionId=process.env.TOCKTEAM_USER_RAYCAST_SESSION;process.stdout.write(JSON.stringify(frame)+'\\n');exports.default=async()=>{}`, () => { calls++ })
    await assert.rejects(f.open(), /Invalid extension message identity|Unowned command launch/); await f.manager.close(); assert.equal(calls, 0); assert.deepEqual(f.targets, []); assert.equal(f.nativeCalls(), 0)
  })
})
