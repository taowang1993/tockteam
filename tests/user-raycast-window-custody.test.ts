import assert from 'node:assert/strict'
import { chmodSync, existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join, resolve } from 'node:path'
import { test, type TestContext } from 'node:test'
import { stop } from 'esbuild'
import { observeSpawnedChildren, type CapturedChildRetirement } from './fixtures/user-raycast-child-retirement.ts'
// @ts-expect-error First-party private runtime builder.
import { buildUserRaycast } from '../scripts/user-raycast-build.mjs'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import { UserRaycastManager, type UserRaycastMessage } from '../src/user-raycast-manager.ts'
import type { UserRaycastWindowCloseProvider } from '../src/user-raycast-window-contract.ts'
import type { UserRaycastFeedbackClock } from '../src/user-raycast-toast-contract.ts'

const artifact = resolve('plugins/trusted-raycast/vendor/google-translate.tar')
const owner = Object.freeze({ webContentsId: 814 })
const options = Object.freeze({ clearRootSearch: false, popToRootType: 'immediate' as const })
type Timer = { callback: () => void; delay: number; cleared: boolean }
type PipeMode = 'early-result-ack' | 'wrong-result-revision' | 'future-result-request' | 'drop-result-ack'
async function fixture(t: TestContext, code: (root: string) => string, closeMainWindow: UserRaycastWindowCloseProvider, withClock = false, pipeMode?: PipeMode) {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-raycast-window-custody-'))
  const source = join(root, 'source'), runtime = join(root, 'runtime')
  const install = new UserRaycastInstall(join(root, 'installed')), messages: UserRaycastMessage[] = [], errors: Error[] = [], timers: Timer[] = []
  const children = observeSpawnedChildren(t), retirements = new Set<CapturedChildRetirement>()
  let manager!: UserRaycastManager
  t.after(async () => {
    try {
      await manager?.close()
      for (const receipt of retirements) receipt.assertRetired()
      rmSync(root, { recursive: true, force: true }); assert.equal(existsSync(root), false)
      for (const receipt of retirements) t.diagnostic(`Retired owned effect fixture child: ${receipt.pid}`)
      t.diagnostic(`Removed owned effect fixture root: ${basename(root)}`)
    } finally { await stop() }
  })
  await buildUserRaycast(runtime); mkdirSync(source)
  // Every child is no-view and exercises only the SDK request path; no menu/native provider is installed.
  writeFileSync(join(source, 'package.json'), JSON.stringify({ name: 'window-custody-fixture', title: 'Window Custody Fixture', commands: [{ name: 'run', mode: 'no-view' }] }))
  writeFileSync(join(source, 'run.js'), code(root))
  const droppedAck = join(root, 'dropped-window-result-ack')
  let nodePath = process.execPath
  if (pipeMode) {
    nodePath = join(root, 'owned-node-pipe-wrapper.cjs')
    writeFileSync(nodePath, `#!${process.execPath}
const {spawn}=require('node:child_process'),readline=require('node:readline'),fs=require('node:fs');
const mode=${JSON.stringify(pipeMode)}, marker=${JSON.stringify(droppedAck)}, child=spawn(process.execPath,process.argv.slice(2),{stdio:['pipe','pipe','pipe']});
const output=message=>process.stdout.write(JSON.stringify(message)+'\\n');
readline.createInterface({input:process.stdin}).on('line',line=>{const message=JSON.parse(line);
if(message.type==='window-result'&&(mode==='wrong-result-revision'||mode==='future-result-request'))output({type:'window-result-ack',extensionId:message.extensionId,sessionId:message.sessionId,revision:mode==='wrong-result-revision'?message.revision+1:message.revision,requestId:mode==='future-result-request'?'window-999':message.requestId});
child.stdin.write(line+'\\n')});
readline.createInterface({input:child.stdout}).on('line',line=>{const message=JSON.parse(line);
if(message.type==='window-close'&&mode==='early-result-ack')output({type:'window-result-ack',extensionId:message.extensionId,sessionId:message.sessionId,revision:message.revision,requestId:message.requestId});
if(message.type==='window-result-ack'&&mode==='drop-result-ack'){fs.writeFileSync(marker,line);return}
process.stdout.write(line+'\\n')});
child.stderr.pipe(process.stderr);child.on('exit',(code,signal)=>process.exit(signal?0:code??1));
`)
    chmodSync(nodePath, 0o700)
  }
  const candidate = install.prepare(source, 'run'); install.approve(candidate.digest); install.enable()
  const feedbackClock: UserRaycastFeedbackClock = {
    setTimer: (callback, delay) => { const item = { callback, delay, cleared: false }; timers.push(item); return item as unknown as ReturnType<typeof setTimeout> },
    clearTimer: timer => { const item = timer as unknown as Timer; item.cleared = true },
  }
  manager = new UserRaycastManager({ install, runtime, nodePath, artifact,
    onMessage: (_actual, message) => { messages.push(message) }, onError: (_actual, error) => errors.push(error),
    onSession: () => { if (manager.childPid) retirements.add(children.capture(manager.childPid)) },
    presentHud: async () => ({ closed: Promise.resolve(), close: () => {} }), closeMainWindow,
    ...(withClock ? { feedbackClock } : {}),
  })
  return { root, candidate, manager, messages, errors, timers, droppedAck }
}
const until = async (f: Awaited<ReturnType<typeof fixture>>, predicate: () => boolean, message: string) => {
  const deadline = Date.now() + 5000
  while (!predicate() && Date.now() < deadline) await new Promise(resolve => setTimeout(resolve, 10))
  assert.ok(predicate(), `${message}; messages: ${JSON.stringify(f.messages)}`)
}
const requestFrame = (f: Awaited<ReturnType<typeof fixture>>) => f.messages.find(message => message.type === 'window-close')!
const acknowledge = (f: Awaited<ReturnType<typeof fixture>>, frame: UserRaycastMessage, patch: Record<string, unknown> = {}) => f.manager.send(owner, {
  sessionId: frame.sessionId, revision: frame.revision, eventId: 'window-close', kind: 'windowApplied',
  windowRequestId: frame.windowRequestId!, disposition: 'applied', ...patch,
} as any)

test('a failed close provider does not retire the child before the pending renderer receipt', { timeout: 30000 }, async t => {
  const providerStarted = Promise.withResolvers<void>(), pendingApply = Promise.withResolvers<unknown>()
  const f = await fixture(t, () => `const api=require('@raycast/api');global.fetch=()=>{throw Error('Network prohibited')};exports.default=async()=>{try{await api.closeMainWindow(${JSON.stringify(options)})}catch{}await api.showHUD('Caught close refusal')}`,
    async (_owner, _origin, _request, _current, _signal, apply) => { pendingApply.resolve(apply().then(() => undefined, error => error)); providerStarted.resolve(); throw Error('Controlled Desktop provider failure') })
  await f.manager.start(owner)
  await until(f, () => f.messages.some(message => message.type === 'window-close'), 'The child emits a retained close request')
  const frame = requestFrame(f)
  await providerStarted.promise; const applyFailure = await pendingApply.promise
  assert.ok(applyFailure instanceof Error && /cancel|window transition/i.test(applyFailure.message))
  await until(f, () => f.messages.some(message => message.type === 'outcome'), 'The child catches provider refusal and returns')
  assert.equal(f.messages.find(message => message.type === 'outcome')?.feedbackPending, true)
  assert.ok(f.manager.childPid, 'The source child remains owned while the window transition is unconfirmed')
  assert.ok(f.messages.some(message => message.type === 'outcome' && message.feedbackPending))
  assert.throws(() => acknowledge(f, frame, { revision: frame.revision + 1 }), /receipt|stale|revision|invalid/i)
  assert.throws(() => acknowledge(f, frame, { sessionId: 'foreign' }), /stale|owner|receipt/i)
  assert.throws(() => acknowledge(f, frame, { windowRequestId: 'window-2' }), /receipt|unowned|stale/i)
  await acknowledge(f, frame)
  await until(f, () => f.manager.childPid === undefined, 'The exact applied receipt retires the popped source')
  assert.deepEqual(f.errors, [])
})

test('an unconfirmed window close hits its exact deadline and revokes the retained source', { timeout: 30000 }, async t => {
  const applyGate = Promise.withResolvers<void>()
  let hidden = 0
  const f = await fixture(t, () => `const api=require('@raycast/api');global.fetch=()=>{throw Error('Network prohibited')};exports.default=async()=>{try{await api.closeMainWindow(${JSON.stringify(options)})}catch{}}`,
    async (_owner, _origin, _request, _current, _signal, apply) => { await apply(); await applyGate.promise; hidden++ }, true)
  await f.manager.start(owner)
  await until(f, () => f.messages.some(message => message.type === 'window-close'), 'Window receipt deadline is installed')
  const deadline = f.timers.find(timer => !timer.cleared && timer.delay <= 10_000)
  assert.ok(deadline, 'The pending receipt owns a finite deadline no longer than ten seconds')
  const pid = f.manager.childPid; assert.ok(pid)
  deadline.callback()
  await until(f, () => f.manager.childPid === undefined, 'Deadline failure closes the source manager and child')
  assert.equal(hidden, 0)
  assert.ok(f.errors.some(error => /Window close state was not confirmed/.test(error.message)))
  applyGate.resolve()
})

test('an unawaited no-view request holds through renderer receipt and provider completion before source retirement', { timeout: 30000 }, async t => {
  const providerStarted = Promise.withResolvers<void>(), applied = Promise.withResolvers<void>(), providerDone = Promise.withResolvers<void>()
  let providerFinished = false
  const marker = 'unawaited-close-complete'
  const f = await fixture(t, root => `
    const fs = require('node:fs'), api = require('@raycast/api');
    global.fetch=()=>{throw Error('Network prohibited')};
    const result = ${JSON.stringify(join(root, marker))};
    function publish(value) {
      fs.writeFileSync(result + '.tmp', value);
      fs.renameSync(result + '.tmp', result);
    }
    exports.default = () => {
      void api.closeMainWindow(${JSON.stringify(options)}).then(() => publish('done'), () => publish('failed'));
    };
  `,
    async (_owner, _origin, _request, _current, _signal, apply) => { providerStarted.resolve(); await apply(); applied.resolve(); await providerDone.promise; providerFinished = true })
  await f.manager.start(owner)
  await until(f, () => f.messages.some(message => message.type === 'window-close' || message.type === 'outcome'), 'The unawaited request or terminal outcome arrives')
  const frame = requestFrame(f)
  assert.ok(frame, 'The window request precedes no-view completion')
  await providerStarted.promise
  await acknowledge(f, frame)
  await applied.promise
  await new Promise<void>(resolve => setImmediate(resolve))
  assert.equal(providerFinished, false)
  assert.ok(f.manager.childPid, 'The accepted renderer receipt alone cannot retire the source while Desktop hiding is pending')
  assert.equal(f.messages.some(message => message.type === 'retired'), false, 'The source remains owned until the Desktop provider returns')
  assert.equal(existsSync(join(f.root, marker)), false)
  providerDone.resolve()
  await until(f, () => existsSync(join(f.root, marker)), 'Child close promise resolves after provider completion')
  assert.equal(await (await import('node:fs/promises')).readFile(join(f.root, marker), 'utf8'), 'done')
  await until(f, () => f.manager.childPid === undefined, 'Source retires only after provider completion and child outcome')
  assert.equal(providerFinished, true)
})

test('repeated applyCloseOptions calls reuse the exact transition after its renderer acknowledgement', { timeout: 30000 }, async t => {
  const providerStarted = Promise.withResolvers<void>(), providerDone = Promise.withResolvers<void>()
  let applyCloseOptions!: () => Promise<void>
  const f = await fixture(t, root => `const fs=require('node:fs'),api=require('@raycast/api');global.fetch=()=>{throw Error('Network prohibited')};exports.default=async()=>{try{await api.closeMainWindow(${JSON.stringify(options)});fs.writeFileSync(${JSON.stringify(join(root, 'repeat-close-done'))},'done')}catch(error){fs.writeFileSync(${JSON.stringify(join(root, 'repeat-close-done'))},'error:'+error.message)}}`,
    async (_owner, _origin, _request, _current, _signal, apply) => { applyCloseOptions = apply; providerStarted.resolve(); await providerDone.promise })
  t.after(() => providerDone.resolve())
  await f.manager.start(owner)
  await providerStarted.promise
  const first = applyCloseOptions()
  await until(f, () => f.messages.some(message => message.type === 'window-close'), 'The child starts its close transition')
  const frame = requestFrame(f)
  await acknowledge(f, frame); await first
  const repeated = applyCloseOptions()
  try {
    await new Promise<void>(resolve => setImmediate(resolve))
    assert.equal(f.messages.filter(message => message.type === 'window-close').length, 1, 'One private read can produce only one renderer transition')
  } finally {
    const frames = f.messages.filter(message => message.type === 'window-close')
    if (frames.length > 1) acknowledge(f, frames.at(-1)!)
    providerDone.resolve()
    await repeated.catch(() => {})
  }
  await until(f, () => f.manager.childPid === undefined, 'The source retires after the one acknowledged transition and result delivery')
})

test('a window result acknowledgement cannot arrive before the private read completes', { timeout: 30000 }, async t => {
  const f = await fixture(t, () => `const api=require('@raycast/api');global.fetch=()=>{throw Error('Network prohibited')};exports.default=()=>{void api.closeMainWindow(${JSON.stringify(options)}).catch(()=>{})}`,
    async (_owner, _origin, _request, _current, signal) => new Promise<void>((_resolve, reject) => {
      const abort = () => reject(signal.reason ?? Error('Aborted'))
      if (signal.aborted) abort(); else signal.addEventListener('abort', abort, { once: true })
    }), false, 'early-result-ack')
  await f.manager.start(owner)
  await until(f, () => f.errors.some(error => /Unowned window result acknowledgement/i.test(error.message)), 'The early private acknowledgement is rejected')
  await until(f, () => f.manager.childPid === undefined, 'Malformed early acknowledgement revokes its child')
  assert.equal(f.errors.some(error => /Unowned window result acknowledgement/i.test(error.message)), true)
})

for (const mode of ['wrong-result-revision', 'future-result-request'] as const) test(`${mode} cannot settle a completed window result`, { timeout: 30000 }, async t => {
  const f = await fixture(t, () => `const api=require('@raycast/api');global.fetch=()=>{throw Error('Network prohibited')};exports.default=()=>{void api.closeMainWindow(${JSON.stringify(options)}).catch(()=>{})}`,
    async (_owner, _origin, _request, _current, _signal, apply) => { await apply() }, false, mode)
  await f.manager.start(owner)
  await until(f, () => f.messages.some(message => message.type === 'window-close'), 'The child publishes a window close request')
  const frame = requestFrame(f)
  await acknowledge(f, frame)
  await until(f, () => f.errors.some(error => /Unowned window result acknowledgement/i.test(error.message)), 'The malformed result acknowledgement is rejected')
  await until(f, () => f.manager.childPid === undefined, 'Malformed result acknowledgement revokes its child')
})

test('a missing result acknowledgement retains the source until its finite deadline then fails closed', { timeout: 30000 }, async t => {
  const f = await fixture(t, () => `const api=require('@raycast/api');global.fetch=()=>{throw Error('Network prohibited')};exports.default=()=>{void api.closeMainWindow(${JSON.stringify(options)}).catch(()=>{})}`,
    async (_owner, _origin, _request, _current, _signal, apply) => { await apply() }, false, 'drop-result-ack')
  const originalSetTimeout = globalThis.setTimeout, originalClearTimeout = globalThis.clearTimeout
  const fake: Array<{ callback: () => void; delay: number; handle: object; cleared: boolean }> = []
  const realSet = originalSetTimeout.bind(globalThis), realClear = originalClearTimeout.bind(globalThis)
  globalThis.setTimeout = ((callback: TimerHandler, delay?: number, ...args: unknown[]) => {
    if (typeof callback === 'function' && delay === 10_000) {
      const entry = { callback: callback as () => void, delay, handle: {}, cleared: false }; fake.push(entry)
      return entry.handle as unknown as ReturnType<typeof setTimeout>
    }
    return realSet(callback, delay, ...args)
  }) as typeof setTimeout
  globalThis.clearTimeout = ((handle?: ReturnType<typeof setTimeout>) => {
    const entry = fake.find(item => item.handle === handle)
    if (entry) entry.cleared = true; else realClear(handle)
  }) as typeof clearTimeout
  try {
    await f.manager.start(owner)
    await until(f, () => f.messages.some(message => message.type === 'window-close'), 'The exact window request is pending')
    const frame = requestFrame(f)
    await acknowledge(f, frame)
    await until(f, () => existsSync(f.droppedAck), 'The child emits its result acknowledgement and the owned wrapper drops it')
    assert.equal(f.manager.childPid !== undefined, true, 'The child remains retained while the result acknowledgement is missing')
    const pending = fake.filter(entry => !entry.cleared && entry.delay <= 10_000)
    assert.equal(pending.length, 1, 'The completed result has one finite acknowledgement deadline')
    pending[0]!.callback()
    await until(f, () => f.manager.childPid === undefined, 'The result deadline revokes the source and stops the child')
    assert.ok(f.errors.some(error => /Window close result was not confirmed/i.test(error.message)))
  } finally {
    globalThis.setTimeout = originalSetTimeout; globalThis.clearTimeout = originalClearTimeout
    await f.manager.close()
  }
})
