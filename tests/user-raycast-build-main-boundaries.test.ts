import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createUserRaycastBuildMainFixture as fixture, deferred, tick } from './fixtures/user-raycast-build-main.ts'

const settled = <T>(promise: Promise<T>) => promise.then(value => ({ value }), error => ({ error }))

test('quit or a retired caller before the operation starts performs no approval, build or workspace creation', { timeout: 5_000 }, async t => {
  const f = fixture(t), dialogs: unknown[] = []
  f.context.dialog.showMessageBox = async (...args: unknown[]) => { dialogs.push(args); return { response: 0 } }
  const pending = f.build(f.owner, f.digest, () => true), outcome = settled(pending)
  f.context.quitting = true
  try {
    const result = await outcome
    assert.ok('error' in result)
    assert.deepEqual(f.counts(), { imports: 0, builds: 0, stores: 0 })
    assert.deepEqual(dialogs, [])
    assert.equal(f.context.userRaycastSourceBusy, false)
    assert.equal(f.context.userRaycastBuildDone, undefined)
  } finally { f.imported.resolve(); await outcome }
})

test('pending approval keeps the done fence until cancellation is observed and no build starts', { timeout: 5_000 }, async t => {
  const f = fixture(t), gate = deferred<{ response: number }>(), entered = deferred<void>(), signals: AbortSignal[] = []
  f.context.dialog.showMessageBox = async (_window: unknown, options: { signal: AbortSignal }) => {
    signals.push(options.signal); entered.resolve(); return gate.promise
  }
  const outcome = settled(f.build(f.owner, f.digest, () => true))
  let done = false
  void f.context.userRaycastBuildDone.then(() => { done = true })
  try {
    await Promise.race([entered.promise, tick().then(() => { if (!signals.length) throw Error('Approval dialog was never entered') })])
    assert.equal(f.context.userRaycastSourceBusy, true)
    assert.equal(done, false)
    f.context.userRaycastBuildAbort.abort()
    assert.equal(signals[0]?.aborted, true)
    await tick(); assert.equal(done, false, 'The operation remains registered while the approval promise is pending')
    gate.resolve({ response: 0 })
    const result = await outcome
    assert.ok('error' in result)
    assert.deepEqual(f.counts(), { imports: 0, builds: 0, stores: 0 })
    assert.equal(f.context.userRaycastSourceBusy, false)
    assert.equal(f.context.userRaycastBuildDone, undefined)
  } finally { gate.resolve({ response: 1 }); f.imported.resolve(); await outcome }
})

test('navigation during approval rejects the retired document before workspace creation', { timeout: 5_000 }, async t => {
  const f = fixture(t), gate = deferred<{ response: number }>(), entered = deferred<void>()
  f.context.dialog.showMessageBox = async () => { entered.resolve(); return gate.promise }
  const outcome = settled(f.build(f.owner, f.digest, () => true))
  try {
    await Promise.race([entered.promise, tick().then(() => { throw Error('Approval dialog was never entered') })])
    f.contents.emit('did-start-navigation', { isMainFrame: true })
    gate.resolve({ response: 0 })
    const result = await outcome
    assert.ok('error' in result)
    assert.deepEqual(f.counts(), { imports: 0, builds: 0, stores: 0 })
    assert.equal(f.context.userRaycastSourceBusy, false)
  } finally { gate.resolve({ response: 1 }); f.imported.resolve(); await outcome }
})

test('cancellation while the fake build is pending waits for it and never imports the built output', { timeout: 5_000 }, async t => {
  const f = fixture(t), gate = deferred<string>(), buildEntered = deferred<void>(), signals: AbortSignal[] = []
  f.context.buildUserRaycastSource = async (options: { signal: AbortSignal }) => { signals.push(options.signal); buildEntered.resolve(); return gate.promise }
  const outcome = settled(f.build(f.owner, f.digest, () => true))
  try {
    await Promise.race([buildEntered.promise, tick().then(() => { if (!signals.length) throw Error('Build was never entered') })])
    assert.equal(f.context.userRaycastSourceBusy, true)
    assert.ok(f.context.userRaycastBuildDone)
    f.contents.emit('did-start-navigation', { isMainFrame: true })
    assert.equal(signals[0]?.aborted, true)
    gate.resolve(joined(f.root))
    const result = await outcome
    assert.ok('error' in result)
    assert.equal(f.counts().imports, 0)
    assert.equal(f.context.userRaycastSourceBusy, false)
  } finally { gate.resolve(joined(f.root)); f.imported.resolve(); await outcome }
})

test('busy and done remain published while owned tools close, then the workspace releases', { timeout: 5_000 }, async t => {
  const f = fixture(t), closeGate = deferred<void>(), closeEntered = deferred<void>(), owner = { assertCurrent() {}, close: async () => { closeEntered.resolve(); await closeGate.promise } }
  f.context.createUserRaycastBuildToolOwner = () => owner
  f.context.buildUserRaycastSource = async () => `${f.root}/built`
  f.imported.resolve()
  const outcome = settled(f.build(f.owner, f.digest, () => true))
  try {
    await Promise.race([closeEntered.promise, tick().then(() => { throw Error('Tool owner close was never entered') })])
    assert.equal(f.context.userRaycastSourceBusy, true)
    assert.ok(f.context.userRaycastBuildDone)
    assert.equal(f.context.userRaycastBuildOwners.has(owner), true)
    let done = false; void f.context.userRaycastBuildDone.then(() => { done = true })
    await tick(); assert.equal(done, false)
    closeGate.resolve()
    const result = await outcome
    assert.ok('value' in result, 'Build failed while waiting for tool-owner cleanup: ' + ('error' in result ? String(result.error) : 'unknown outcome'))
    assert.equal(f.context.userRaycastSourceBusy, false)
    assert.equal(f.context.userRaycastBuildDone, undefined)
    assert.equal(f.context.userRaycastBuildOwners.has(owner), false)
  } finally { closeGate.resolve(); f.imported.resolve(); await outcome }
})

test('failed owner close remains retained and blocks a second build before approval', { timeout: 5_000 }, async t => {
  const f = fixture(t), owner = { assertCurrent() {}, close: async () => { throw Error('close failed') } }
  let ownerCreations = 0, dialogs = 0
  f.context.createUserRaycastBuildToolOwner = () => { ownerCreations++; return owner }
  f.context.buildUserRaycastSource = async () => `${f.root}/built`
  f.context.dialog.showMessageBox = async () => { dialogs++; return { response: 0 } }
  f.imported.resolve()
  try {
    await assert.rejects(f.build(f.owner, f.digest, () => true), /close failed/u)
    assert.equal(f.context.userRaycastBuildOwners.has(owner), true)
    assert.equal(f.context.userRaycastSourceBusy, false)
    const afterFirst = { ...f.counts() }
    await assert.rejects(f.build(f.owner, f.digest, () => true), /unavailable or busy/u)
    assert.equal(dialogs, 1)
    assert.equal(ownerCreations, 1)
    assert.deepEqual(f.counts(), afterFirst)
  } finally { f.imported.resolve() }
})

function joined(path: string) { return `${path}/built` }
