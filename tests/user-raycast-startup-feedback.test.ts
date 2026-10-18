import assert from 'node:assert/strict'
import { test } from 'node:test'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { commandOwnerFixture } from './fixtures/user-raycast-command-owner.ts'
import { isUserRaycastViewMessage } from '../src/user-raycast-contract.ts'

const toast = `api.showToast({title:'Startup 李',message:'Exact Body 文',style:'animated'})`
for (const mode of ['view', 'menu-bar', 'no-view']) for (const phase of mode === 'no-view' ? ['module'] : ['module', 'render', 'layout', 'effect']) {
  test(`${mode} ${phase} feedback preserves ready ownership and the menu silence policy`, { timeout: 15000 }, async t => {
    const root = mode === 'menu-bar' ? `React.createElement(api.MenuBarExtra,{title:'Feedback'})` : `React.createElement(api.List,null,React.createElement(api.List.Item,{title:'Feedback'}))`
    const code = phase === 'module' ? `void ${toast};exports.default=${mode === 'no-view' ? 'async()=>{}' : `()=>${root}`}`
      : `exports.default=()=>{${phase === 'render' ? `void ${toast};` : `React.${phase === 'layout' ? 'useLayoutEffect' : 'useEffect'}(()=>{void ${toast}},[]);`}return ${root}}`
    const f = await commandOwnerFixture(t, code, mode)
    await f.open()
    if (mode === 'menu-bar') {
      await f.ready(); assert.equal(f.runtimeMessages.some(message => message.type === 'toast'), false)
      assert.equal(f.owner.liveCommandCount, 1); assert.deepEqual(f.errors, []); return
    }
    const message = await f.waitRuntime(message => message.type === 'toast')
    assert.equal(message.title, 'Startup 李'); assert.equal(message.message, 'Exact Body 文'); assert.equal(message.style, 'animated')
    assert.equal(message.feedbackKind, 'toast')
    const ready = f.runtimeMessages.findIndex(message => message.type === 'ready'), feedback = f.runtimeMessages.indexOf(message)
    assert.ok(ready >= 0 && ready < feedback, 'Startup feedback follows a real ready projection')
    assert.equal(message.revision, f.runtimeMessages[ready]!.revision); assert.equal(message.sessionId, f.runtimeMessages[ready]!.sessionId)
    if (mode !== 'no-view') assert.equal(f.owner.liveCommandCount, 1)
    assert.deepEqual(f.errors, []); assert.equal(f.nativeCalls(), 0)
  })
}

test('awaited module initialization feedback does not deadlock or lose its ordered HUD and Toast messages', { timeout: 15000 }, async t => {
  const f = await commandOwnerFixture(t, { module: `await api.showHUD('First HUD');await api.showToast({title:'Second Toast',message:'Body'});export default()=>React.createElement(api.List,null,React.createElement(api.List.Item,{title:'Ready'}))` })
  await f.open(); await f.waitRuntime(message => message.type === 'toast' && message.title === 'Second Toast')
  const messages = f.runtimeMessages.filter(message => message.type === 'ready' || message.type === 'toast')
  assert.deepEqual(messages.map(message => message.type === 'ready' ? 'Ready' : message.title), ['Ready', 'First HUD', 'Second Toast'])
  assert.deepEqual(messages.slice(1).map(message => message.feedbackKind), ['hud', 'toast'])
  assert.deepEqual(f.errors, []); assert.equal(f.nativeCalls(), 0)
})

test('a user-initiated menu HUD remains distinguishable while menu Toast is suppressed', { timeout: 15000 }, async t => {
  const f = await commandOwnerFixture(t, `exports.default=()=>{React.useLayoutEffect(()=>{void api.showHUD('Menu HUD');void api.showToast({title:'Hidden Menu Toast'})},[]);return React.createElement(api.MenuBarExtra,{title:'Feedback'})}`, 'menu-bar')
  await f.open(); const hud = await f.waitRuntime(message => message.type === 'toast' && message.title === 'Menu HUD')
  assert.equal(hud.feedbackKind, 'hud'); assert.equal(f.runtimeMessages.some(message => message.title === 'Hidden Menu Toast'), false)
  assert.deepEqual(f.errors, []); assert.equal(f.nativeCalls(), 0)
})

test('an unopened scheduled menu drains startup HUD and Toast without forwarding either', { timeout: 15000 }, async t => {
  const f = await commandOwnerFixture(t, { module: `await api.showHUD('Hidden Startup HUD');await api.showToast({title:'Hidden Startup Toast'});export default()=>React.createElement(api.MenuBarExtra,{title:'Scheduled'})` }, 'menu-bar')
  f.install.activateMenu('source', {}, f.selected.digest)
  await f.owner.refreshSavedMenu({ webContentsId: -1 }, f.install, f.install.menuRecords()[0]!)
  assert.equal(f.runtimeMessages.some(message => message.type === 'toast'), false); assert.equal(f.owner.liveCommandCount, 0)
  assert.deepEqual(f.errors, []); assert.equal(f.nativeCalls(), 0)
})

test('the same startup root without feedback produces a valid screen', { timeout: 15000 }, async t => {
  const f = await commandOwnerFixture(t, `exports.default=()=>React.createElement(api.List,null,React.createElement(api.List.Item,{title:'Ready'}))`)
  await f.open(); assert.equal((await f.ready()).revision, 0); assert.deepEqual(f.errors, [])
})

test('actual startup feedback wire frames never contain a negative render revision', { timeout: 15000 }, async t => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-startup-feedback-wire-')), path = join(root, 'frames.jsonl')
  let f: Awaited<ReturnType<typeof commandOwnerFixture>> | undefined
  try {
    f = await commandOwnerFixture(t, `const fs=require('node:fs'),write=process.stdout.write.bind(process.stdout);process.stdout.write=(chunk,...args)=>{const frame=JSON.parse(String(chunk));if(frame.type==='toast'||frame.type==='ready')fs.appendFileSync(${JSON.stringify(path)},JSON.stringify({type:frame.type,revision:frame.revision})+'\\n');return write(chunk,...args)};void ${toast};exports.default=()=>React.createElement(api.List,null,React.createElement(api.List.Item,{title:'Ready'}))`)
    await f.open()
    await f.waitRuntime(message => message.type === 'toast' && message.title === 'Startup 李')
    const frames = readFileSync(path, 'utf8').trim().split('\n').map(line => JSON.parse(line) as { type: string; revision: number })
    assert.ok(frames.length > 0); assert.ok(frames.every(frame => frame.revision >= 0), JSON.stringify(frames))
    assert.equal(frames[0]!.type, 'ready'); assert.equal(frames[1]!.type, 'toast')
  } finally { await f?.owner.close(); rmSync(root, { recursive: true, force: true }) }
})

test('post-ready menu actions keep HUD separate and suppress ordinary Toast messages', { timeout: 15000 }, async t => {
  const f = await commandOwnerFixture(t, `exports.default=()=>React.createElement(api.MenuBarExtra,{title:'Feedback'},React.createElement(api.MenuBarExtra.Item,{title:'Report',onAction:async()=>{await api.showToast({title:'Hidden Action Toast'});await api.showHUD('Action HUD')}}))`, 'menu-bar')
  await f.open(); await f.ready(); f.menuTracking(true)
  const frame = f.menuSnapshots.at(-1)!
  f.menuClick(frame.generation, frame.rows[0]!.eventId, 'left-click')
  const hud = await f.waitRuntime(message => message.type === 'toast' && message.title === 'Action HUD')
  assert.equal(hud.feedbackKind, 'hud'); assert.equal(f.runtimeMessages.some(message => message.title === 'Hidden Action Toast'), false)
  await f.waitRuntime(message => message.type === 'outcome'); assert.deepEqual(f.errors, []); assert.equal(f.nativeCalls(), 0)
})

test('background no-view startup and run feedback stay silent without preventing completion', { timeout: 15000 }, async t => {
  const f = await commandOwnerFixture(t, { module: `await api.showHUD('Hidden Background Startup');await api.showToast({title:'Hidden Background Toast'});export default async()=>{await api.showHUD('Hidden Background Run');await api.showToast({title:'Hidden Run Toast'})}` }, 'no-view')
  await f.owner.start({ webContentsId: 61 }, { launchType: 'background' })
  await f.waitRuntime(message => message.type === 'outcome' && message.eventId === 'run')
  assert.equal(f.runtimeMessages.some(message => message.type === 'toast'), false); assert.deepEqual(f.errors, []); assert.equal(f.nativeCalls(), 0)
})

test('feedback kind accepts only the two inert variants and preserves the legacy Toast shape', () => {
  const message = { type: 'toast', extensionId: 'fixture', sessionId: 'owned', revision: 0, title: 'Title', message: 'Body', style: 'success' }
  assert.equal(isUserRaycastViewMessage(message), true)
  for (const feedbackKind of ['toast', 'hud']) assert.equal(isUserRaycastViewMessage({ ...message, feedbackKind }), true)
  for (const feedbackKind of [null, 'dialog', {}, [], 1, true]) assert.equal(isUserRaycastViewMessage({ ...message, feedbackKind }), false)
  assert.equal(isUserRaycastViewMessage({ ...message, revision: -1, feedbackKind: 'hud' }), false)
  assert.equal(isUserRaycastViewMessage({ ...message, feedbackKind: 'hud', title: 'x'.repeat(513) }), false)
})

for (const kind of ['Toast', 'HUD']) test(`suppressed recurring ${kind} does not keep a settled scheduled menu runtime alive`, { timeout: 15000 }, async t => {
  const call = kind === 'Toast' ? `api.showToast({title:'Hidden Heartbeat'})` : `api.showHUD('Hidden Heartbeat')`
  const f = await commandOwnerFixture(t, `setInterval(()=>{void ${call}},25);exports.default=()=>React.createElement(api.MenuBarExtra,{title:'Settled'})`, 'menu-bar')
  f.install.activateMenu('source', {}, f.selected.digest)
  const pending = f.owner.refreshSavedMenu({ webContentsId: -1 }, f.install, f.install.menuRecords()[0]!)
  void pending.catch(() => {})
  try {
    await f.waitRuntime(message => message.type === 'ready'); const pid = f.managers[0]!.childPid!
    assert.equal(await Promise.race([pending.then(() => true), delay(2000).then(() => false)]), true, 'Hidden feedback is not useful runtime work')
    assert.equal(f.owner.liveCommandCount, 0); assert.throws(() => process.kill(-pid, 0), /ESRCH/)
    assert.equal(f.runtimeMessages.some(message => message.type === 'toast'), false); assert.deepEqual(f.errors, [])
  } finally { await f.owner.close(); await pending.catch(() => {}) }
})
