import assert from 'node:assert/strict'
import { readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { actionSource, commandIntent, commandOwnerFixture, sourceAction } from './fixtures/user-raycast-command-owner.ts'

const backgroundAction = sourceAction('Start Background', `await api.launchCommand(${commandIntent('background', 'api.LaunchType.Background')});await api.updateCommandMetadata({subtitle:'Source Acknowledged'})`)

test('actual Desktop ownership acknowledges an approved background start before completion without replacing the source', { timeout: 20000 }, async t => {
  const f = await commandOwnerFixture(t, actionSource(backgroundAction)), lookup = Promise.withResolvers<void>(), release = Promise.withResolvers<unknown>()
  f.holdApplications(() => { lookup.resolve(); return release.promise })
  await f.open(); const source = await f.ready(), sourcePid = f.managers[0]!.childPid
  await f.invoke('Start Background'); await lookup.promise
  await f.wait(message => message.type === 'metadata' && message.command === 'source' && message.subtitle === 'Source Acknowledged')
  assert.equal(f.owner.liveCommandCount, 2); assert.equal(f.managers[0]!.childPid, sourcePid)
  assert.equal(f.messages.filter(message => message.type === 'ready').length, 1, 'background must not replace the visible source')
  assert.equal(f.install.launchInfo()!.command, 'source'); assert.equal(f.install.launchInfo('background')!.subtitle, undefined)
  release.resolve([]); await f.wait(message => message.type === 'metadata' && message.command === 'background' && message.subtitle === 'Background Finished')
  assert.equal(f.messages.find(message => message.type === 'ready')!.sessionId, source.sessionId)
  await f.owner.close(); assert.equal(f.owner.liveCommandCount, 0); assert.equal(f.nativeCalls(), 0); assert.deepEqual(f.errors, [])
})

async function waitForReplacementView(f: Awaited<ReturnType<typeof commandOwnerFixture>>, sourceSession: string) {
  // Retiring the caller and importing the target are separate stages. The manager
  // allows 15 seconds for import, longer than the fixture's usual event wait.
  const handoff = await f.wait(message => message.type === 'launching' && message.launch?.command === 'view', false, 15_000)
  assert.notEqual(handoff.sessionId, sourceSession)
  const target = await f.wait(message => message.sessionId !== sourceSession &&
    (message.type === 'ready' || message.type === 'error'), false, 15_000)
  assert.equal(target.type, 'ready', target.message)
  assert.equal(handoff.sessionId, target.sessionId, 'The first replacement must match the announced session')
  return { handoff, target }
}

test('actual Desktop foreground handoff retires the caller and announces the target without altering saved primary or private state', { timeout: 45_000 }, async t => {
  const f = await commandOwnerFixture(t, actionSource(sourceAction('Open View', `await api.launchCommand(${commandIntent('view', 'api.LaunchType.Background')});throw Error('Retired caller must not resume')`)))
  await f.open(); const source = await f.ready(), sourceChild = f.captureChild(f.managers[0]!), sourcePid = f.managers[0]!.childPid!
  const selection = readFileSync(join(f.root, 'installed', 'current', 'selection.json')), trust = readFileSync(join(f.root, 'installed', 'trust.json'))
  const state = f.install.statePath(f.selected.extensionId); writeFileSync(state, '{"preserved":"source"}')
  await f.invoke('Open View')
  const { handoff, target } = await waitForReplacementView(f, source.sessionId)
  assert.equal(handoff.mode, 'view'); assert.equal(handoff.launch!.title, 'view'); assert.equal(handoff.launch!.arguments[0]!.name, 'query')
  assert.match(JSON.stringify(target.root), /Target View/); assert.equal(f.owner.liveCommandCount, 1)
  sourceChild.assertRetired()
  assert.equal(f.install.launchInfo()!.command, 'source'); assert.deepEqual(readFileSync(join(f.root, 'installed', 'current', 'selection.json')), selection); assert.deepEqual(readFileSync(join(f.root, 'installed', 'trust.json')), trust); assert.equal(readFileSync(state, 'utf8'), '{"preserved":"source"}')
  assert.throws(() => f.owner.send({ webContentsId: 61 }, { sessionId: source.sessionId, revision: source.revision, eventId: 'action-0', kind: 'action' }), /stale/)
  assert.equal(f.nativeCalls(), 0); assert.deepEqual(f.errors, [])
})

test('a user-initiated no-view sibling replaces its caller and reports its own visible completion', { timeout: 20000 }, async t => {
  const f = await commandOwnerFixture(t, actionSource(sourceAction('Run Sibling', `await api.launchCommand(${commandIntent('foreground')});throw Error('Retired caller resumed')`)))
  await f.open(); const source = await f.ready(); await f.invoke('Run Sibling')
  const handoff = await f.wait(message => message.type === 'launching' && message.launch?.command === 'foreground'), outcome = await f.wait(message => message.type === 'outcome' && message.eventId === 'run')
  assert.equal(handoff.mode, 'no-view'); assert.notEqual(handoff.sessionId, source.sessionId); assert.equal(outcome.sessionId, handoff.sessionId); assert.equal(outcome.succeeded, true, outcome.message)
  assert.equal(f.install.launchInfo()!.command, 'source'); assert.equal(f.install.launchInfo('foreground')!.subtitle, 'Foreground Finished'); await f.owner.close(); assert.equal(f.owner.liveCommandCount, 0); assert.equal(f.nativeCalls(), 0); assert.deepEqual(f.errors, [])
})

test('unknown commands, undeclared/missing arguments and foreign namespaces fail before unwanted source retirement', { timeout: 20000 }, async t => {
  const cases = [
    ['Unknown', `{name:'absent',type:api.LaunchType.UserInitiated}`, 'The target command is not installed.'],
    ['Missing', `{name:'view',type:api.LaunchType.UserInitiated}`, 'The target command inputs are invalid.'],
    ['Undeclared', `{name:'view',type:api.LaunchType.UserInitiated,arguments:{other:'value'}}`, 'The target command inputs are invalid.'],
    ['Foreign', `{name:'view',type:api.LaunchType.UserInitiated,ownerOrAuthorName:'Another Author',extensionName:'another-extension'}`, 'The target command is not installed.'],
  ]
  const f = await commandOwnerFixture(t, actionSource(cases.map(([title, request, expected]) => sourceAction(title!, `let refused=false;try{await api.launchCommand(${request})}catch(error){refused=error.message===${JSON.stringify(expected)}}if(!refused)throw Error('Expected finite target refusal')`)).join(',')))
  await f.open(); const source = await f.ready(), pid = f.managers[0]!.childPid
  for (const [index, [title]] of cases.entries()) { await f.invoke(title!); const outcome = await f.wait(message => message.type === 'outcome' && message.eventId === 'action-' + index); assert.equal(outcome.succeeded, true, outcome.message); assert.equal(f.managers[0]!.childPid, pid); assert.equal(f.owner.liveCommandCount, 1) }
  assert.equal(f.managers.length, 1); assert.equal(f.messages.filter(message => message.type === 'ready').length, 1); assert.equal(f.messages.find(message => message.type === 'ready')!.sessionId, source.sessionId); assert.equal(f.nativeCalls(), 0); assert.deepEqual(f.errors, [])
})

test('the shared two-command ceiling rejects a second background and still permits a retiring foreground replacement', { timeout: 45_000 }, async t => {
  const second = sourceAction('Try Second Background', `let busy=false;try{await api.launchCommand(${commandIntent('background', 'api.LaunchType.Background')})}catch(error){busy=error.message==='Command launching is busy. Try again.'}if(!busy)throw Error('Third command admitted')`)
  const foreground = sourceAction('Replace Foreground', `await api.launchCommand(${commandIntent('view')})`)
  const f = await commandOwnerFixture(t, actionSource([backgroundAction, second, foreground].join(','))), lookup = Promise.withResolvers<void>(), release = Promise.withResolvers<unknown>()
  f.holdApplications(() => { lookup.resolve(); return release.promise }); await f.open(); const source = await f.ready(), sourceChild = f.captureChild(f.managers[0]!), sourcePid = f.managers[0]!.childPid!
  await f.invoke('Start Background'); await lookup.promise; await f.wait(message => message.type === 'outcome' && message.eventId === 'action-0')
  await f.invoke('Try Second Background'); assert.equal((await f.wait(message => message.type === 'outcome' && message.eventId === 'action-1')).succeeded, true)
  assert.equal(f.owner.liveCommandCount, 2); assert.equal(f.managers.length, 2)
  await f.invoke('Replace Foreground')
  await waitForReplacementView(f, source.sessionId)
  assert.equal(f.owner.liveCommandCount, 2); assert.equal(f.managers.length, 3); sourceChild.assertRetired()
  release.resolve([]); await f.wait(message => message.type === 'metadata' && message.command === 'background')
  await f.owner.close(); assert.equal(f.owner.liveCommandCount, 0); assert.equal(f.nativeCalls(), 0); assert.deepEqual(f.errors, [])
})

test('foreground target startup failure is visible and leaves no source or target command owned', { timeout: 20000 }, async t => {
  const f = await commandOwnerFixture(t, actionSource(sourceAction('Open Failure', `await api.launchCommand(${commandIntent('failure')})`)))
  await f.open(); const source = await f.ready(); await f.invoke('Open Failure')
  const failure = await f.wait(message => message.type === 'error' && message.sessionId !== source.sessionId)
  assert.match(failure.message!, /Extension exited|Controlled target import failure/); await f.owner.close(); assert.equal(f.owner.liveCommandCount, 0); assert.equal(f.nativeCalls(), 0)
})

test('a target refusal before child creation still reports a finite failure after the caller is retired', { timeout: 20000 }, async t => {
  const f = await commandOwnerFixture(t, actionSource(sourceAction('Open View', `await api.launchCommand(${commandIntent('view')})`)))
  await f.open(); const source = await f.ready(); rmSync(join(f.root, 'user-raycast', 'child.mjs'))
  await f.invoke('Open View'); const failure = await f.wait(message => message.type === 'error')
  assert.equal(failure.sessionId, source.sessionId); assert.equal(failure.message, 'The target command could not be started.'); assert.ok(!JSON.stringify(failure).includes(f.root))
  await f.owner.close(); assert.equal(f.owner.liveCommandCount, 0); assert.equal(f.managers.length, 2); assert.equal(f.nativeCalls(), 0)
})

test('window close drains both foreground and background commands and rejects subsequent ownerless launches', { timeout: 20000 }, async t => {
  const f = await commandOwnerFixture(t, actionSource(backgroundAction)), lookup = Promise.withResolvers<void>(), release = Promise.withResolvers<unknown>()
  f.holdApplications(() => { lookup.resolve(); return release.promise }); await f.open(); await f.invoke('Start Background'); await lookup.promise
  f.loseWindow(); await f.owner.closeOwner({ webContentsId: 61 }); release.resolve([])
  assert.equal(f.owner.liveCommandCount, 0); await assert.rejects(f.open(), /cancelled/); assert.equal(f.managers.length, 2); assert.equal(f.nativeCalls(), 0); assert.deepEqual(f.errors, [])
})

test('a startup SDK handoff from a no-view caller opens a view and settles the original Desktop request honestly', { timeout: 20000 }, async t => {
  const f = await commandOwnerFixture(t, `const initial=api.launchCommand(${commandIntent('view')});initial.catch(()=>{});exports.default=async()=>{await initial;throw Error('Retired source resumed')}`, 'no-view')
  await f.open(); const target = await f.wait(message => message.type === 'ready' && JSON.stringify(message.root).includes('Target View'))
  assert.equal(f.messages.find(message => message.type === 'launching' && message.launch?.command === 'view')!.sessionId, target.sessionId)
  assert.equal(f.owner.liveCommandCount, 1); assert.equal(f.managers.length, 2); assert.equal(f.install.launchInfo()!.command, 'source'); assert.equal(f.nativeCalls(), 0); assert.deepEqual(f.errors, [])
})

test('actual Desktop disable, removal and recovery entrypoints drain both command lanes before changing saved state', { timeout: 20000 }, async t => {
  for (const action of ['disable', 'remove', 'recover']) await t.test(action, async t => {
    const f = await commandOwnerFixture(t, actionSource(backgroundAction)), lookup = Promise.withResolvers<void>(), release = Promise.withResolvers<unknown>()
    if (action === 'recover') { f.install.prepare(join(f.root, 'source'), 'source'); f.install.approve(f.selected.digest); f.install.enable() }
    f.holdApplications(() => { lookup.resolve(); return release.promise }); await f.open(); await f.invoke('Start Background'); await lookup.promise
    await f.mutate(action); release.resolve([])
    assert.equal(f.owner.liveCommandCount, 0); assert.equal(f.owner.busy, false); assert.equal(f.install.status().enabled, false)
    if (action === 'remove') assert.equal(f.install.status().installed, false)
    else assert.equal(f.install.launchInfo()!.command, 'source')
    assert.equal(f.nativeCalls(), 0); assert.deepEqual(f.errors, [])
  })
})

test('owner loss, disable and application shutdown cancel committed handoffs while retirement still occupies its slot', async t => {
  for (const teardown of ['owner-loss', 'disable', 'application-close']) await t.test(teardown, { timeout: 20_000 }, async t => {
    const f = await commandOwnerFixture(t, actionSource([backgroundAction, sourceAction('Open View', `await api.launchCommand(${commandIntent('view')})`)].join(','))), lookup = Promise.withResolvers<void>(), applications = Promise.withResolvers<unknown>(), retiring = Promise.withResolvers<void>(), release = Promise.withResolvers<void>()
    f.holdApplications(() => { lookup.resolve(); return applications.promise }); await f.open(); await f.invoke('Start Background'); await lookup.promise; await f.wait(message => message.type === 'outcome' && message.eventId === 'action-0')
    f.delayNextClose(() => { retiring.resolve(); return release.promise })
    try {
      await f.invoke('Open View'); await retiring.promise; assert.equal(f.owner.liveCommandCount, 2); assert.equal(f.managers.length, 2, 'No replacement may spawn while its old group is still retiring')
      if (teardown === 'owner-loss') f.loseWindow()
      const closing = teardown === 'disable' ? f.mutate('disable') : teardown === 'application-close' ? f.owner.close() : f.owner.closeOwner({ webContentsId: 61 })
      release.resolve(); applications.resolve([]); await closing
      assert.equal(f.owner.liveCommandCount, 0); assert.equal(f.managers.length, 2); assert.equal(f.messages.some(message => message.type === 'launching' && message.launch?.command === 'view'), false)
      if (teardown === 'disable') assert.equal(f.install.status().enabled, false)
      assert.equal(f.nativeCalls(), 0); assert.deepEqual(f.errors, [])
    } finally { release.resolve(); applications.resolve([]) }
  })
})

test('completed user-driven command switches do not accumulate a permanent startup-chain limit', { timeout: 60_000 }, async t => {
  const f = await commandOwnerFixture(t, actionSource(sourceAction('Switch Again', `await api.launchCommand({name:'source',type:api.LaunchType.UserInitiated})`)))
  await f.open(); let current = await f.ready(); const seen = new Set([current.sessionId])
  for (let index = 0; index < 10; index++) {
    await f.owner.send({ webContentsId: 61 }, { sessionId: current.sessionId, revision: current.revision, eventId: 'action-0', kind: 'action' })
    current = await f.wait(message => message.type === 'ready' && !seen.has(message.sessionId), false, 15_000); seen.add(current.sessionId)
    assert.equal(f.owner.liveCommandCount, 1)
  }
  assert.equal(seen.size, 11); assert.equal(f.managers.length, 11); assert.equal(f.nativeCalls(), 0); assert.deepEqual(f.errors, [])
})

test('unresolved real ESM startup handoffs retain a finite pending-transaction bound', { timeout: 60_000 }, async t => {
  const f = await commandOwnerFixture(t, { module: `let limited=false;try{await api.launchCommand({name:'source',type:api.LaunchType.UserInitiated})}catch(error){if(error.message!=='Command launching is busy. Try again.')throw error;limited=true}export default async function(){if(!limited)throw Error('Retired caller resumed');await api.updateCommandMetadata({subtitle:'Startup Chain Limited'})}` }, 'no-view')
  await f.open(); await f.wait(message => message.type === 'metadata' && message.subtitle === 'Startup Chain Limited', false, 30_000)
  assert.equal(f.managers.length, 8); assert.ok(f.owner.liveCommandCount <= 2); await f.owner.close(); assert.equal(f.owner.liveCommandCount, 0); assert.equal(f.nativeCalls(), 0); assert.deepEqual(f.errors, [])
})

test('failed teardown retains ownership and blocks new commands until the owned group can be stopped', { timeout: 20000 }, async t => {
  const f = await commandOwnerFixture(t, actionSource(backgroundAction)); await f.open(); f.failNextClose()
  await assert.rejects(f.owner.close(), /teardown/); assert.equal(f.owner.liveCommandCount, 1); await assert.rejects(f.open(), /busy/)
  await f.owner.close(); assert.equal(f.owner.liveCommandCount, 0); await f.open(); assert.equal(f.owner.liveCommandCount, 1); assert.equal(f.nativeCalls(), 0)
})

test('failed Desktop resource cleanup still stops the real child and retains command custody until both cleanups succeed', { timeout: 20000 }, async t => {
  let refused = true; const retired: unknown[][] = []
  const overrides = { onRetire: (...args: unknown[]) => { retired.push(args); if (refused) throw Error('Owned menu cleanup refused') } }
  const f = await commandOwnerFixture(t, actionSource(backgroundAction), 'view', overrides)
  await f.open(); const ready = await f.ready(), child = f.captureChild(f.managers[0]!)
  try {
    await assert.rejects(f.owner.close(), /teardown/)
    assert.equal(f.owner.liveCommandCount, 1); assert.doesNotThrow(() => child.assertRetired(), 'Native refusal must not skip owned child cleanup')
    await assert.rejects(f.open(), /busy/)
    assert.equal(retired.length, 1); assert.equal(retired[0]![1], ready.sessionId); assert.deepEqual(retired[0]![0], { webContentsId: 61 })
  } finally { refused = false; await f.owner.close() }
  assert.equal(retired.length, 2); assert.equal(f.owner.liveCommandCount, 0); assert.equal(f.nativeCalls(), 0)
})
