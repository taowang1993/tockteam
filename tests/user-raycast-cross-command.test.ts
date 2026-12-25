import assert from 'node:assert/strict'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import type { UserRaycastCommandLaunchApproval } from '../src/user-raycast-command-owner.ts'
import { actionSource, commandIntent, commandOwnerFixture, sourceAction } from './fixtures/user-raycast-command-owner.ts'

const request = `{name:'target',type:api.LaunchType.Background,ownerOrAuthorName:'Other Author 李',extensionName:'other-extension',arguments:{query:'Target 文'},context:{source:'Private',nested:[false,0,null]},fallbackText:'Fallback 李'}`
const sourceFor = (options: string) => actionSource(sourceAction('Launch Other Extension', `try{await api.launchCommand(${options});await api.updateCommandMetadata({subtitle:'Source Acknowledged'})}catch(error){await api.updateCommandMetadata({subtitle:'Launch Failed: '+error.message})}`))
const source = sourceFor(request)

function targetInstall(root: string, module?: string, mode: 'view' | 'no-view' = 'no-view') {
  const directory = join(root, 'other-source'), install = new UserRaycastInstall(join(root, 'other-installed'))
  mkdirSync(directory)
  writeFileSync(join(directory, 'package.json'), JSON.stringify({ name: 'other-extension', author: 'Other Author 李', title: 'Other Extension', commands: [{ name: 'target', title: 'External Target', mode, arguments: [{ name: 'query', type: 'text', required: true }] }] }))
  writeFileSync(join(directory, 'target.js'), module ?? `const api=require('@raycast/api');exports.default=async props=>{if(api.environment.extensionName!=='other-extension'||api.environment.ownerOrAuthorName!=='Other Author 李'||api.environment.commandName!=='target'||props.launchType!=='background'||props.arguments.query!=='Target 文'||props.fallbackText!=='Fallback 李'||JSON.stringify(props.launchContext)!==JSON.stringify({source:'Private',nested:[false,0,null]})||!Object.isFrozen(props.launchContext.nested))throw Error('Wrong target identity or inputs');await api.getApplications();await api.LocalStorage.setItem('Target Private','Owned Target');await api.updateCommandMetadata({subtitle:'Target Finished'})}`)
  const selected = install.prepare(directory, 'target'); install.approve(selected.digest); install.enable()
  return { directory, install, selected }
}

test('an actual separately approved target starts only after exact Host permission and uses its own environment and private state', { timeout: 45_000 }, async t => {
  let target: ReturnType<typeof targetInstall> | undefined
  const permissions: UserRaycastCommandLaunchApproval[] = [], namespaces: unknown[] = []
  const f = await commandOwnerFixture(t, source, 'view', {
    resolveInstall: namespace => { namespaces.push(namespace); return target?.install },
    approveLaunch: async (_owner, approval, isCurrent, signal) => { assert.equal(isCurrent(), true); assert.equal(signal.aborted, false); permissions.push(approval); return true },
  })
  target = targetInstall(f.root)
  const sourceState = f.install.statePath(f.selected.extensionId); writeFileSync(sourceState, '{"Source Private":"Keep Source Bytes"}')
  const primarySelection = readFileSync(join(f.root, 'installed/current/selection.json')), primaryTrust = readFileSync(join(f.root, 'installed/trust.json')), lookup = Promise.withResolvers<void>(), release = Promise.withResolvers<unknown>()
  f.holdApplications(() => { lookup.resolve(); return release.promise }); t.after(() => release.resolve([]))
  await f.open(); const initial = await f.ready(), sourcePid = f.managers[0]!.childPid
  await f.invoke('Launch Other Extension')
  const acknowledged = await f.wait(message => message.type === 'metadata' && message.command === 'source', false, 15_000)
  assert.equal(acknowledged.subtitle, 'Source Acknowledged', acknowledged.subtitle ?? undefined)
  await lookup.promise
  assert.equal(f.owner.liveCommandCount, 2); assert.equal(f.managers[0]!.childPid, sourcePid)
  assert.deepEqual(namespaces, [{ extensionName: 'other-extension', ownerOrAuthorName: 'Other Author 李' }])
  assert.equal(permissions.length, 1)
  assert.equal(permissions[0]!.source.extensionId, f.selected.extensionId); assert.equal(permissions[0]!.source.digest, f.selected.digest); assert.equal(permissions[0]!.source.sessionId, initial.sessionId)
  assert.equal(permissions[0]!.target.extensionId, target.selected.extensionId); assert.equal(permissions[0]!.target.digest, target.selected.digest); assert.equal(permissions[0]!.target.title, 'External Target')
  assert.ok(!JSON.stringify(permissions).includes(f.root)); assert.ok(!JSON.stringify(permissions).includes('Target 文')); assert.ok(Object.isFrozen(permissions[0]!) && Object.isFrozen(permissions[0]!.source) && Object.isFrozen(permissions[0]!.target))
  release.resolve([]); await f.wait(message => message.type === 'metadata' && message.extensionId === 'other-extension' && message.subtitle === 'Target Finished', false, 15_000)
  assert.equal((await f.waitRuntime(message => message.type === 'outcome' && message.extensionId === 'other-extension' && message.eventId === 'run')).succeeded, true)
  const typed = JSON.parse(readFileSync(target.install.statePath(target.selected.extensionId) + '.local-storage.v1.json', 'utf8')); assert.equal(typed.values['Target Private'], 'Owned Target')
  assert.equal(readFileSync(sourceState, 'utf8'), '{"Source Private":"Keep Source Bytes"}')
  assert.deepEqual(readFileSync(join(f.root, 'installed/current/selection.json')), primarySelection); assert.deepEqual(readFileSync(join(f.root, 'installed/trust.json')), primaryTrust)
  assert.equal(f.install.launchInfo()!.command, 'source'); assert.equal(f.nativeCalls(), 0); assert.deepEqual(f.errors, [])
  await f.owner.close(); assert.equal(f.owner.liveCommandCount, 0)
})

test('held cross-extension approval reserves its transition without retiring the caller or admitting another manual launch', { timeout: 20000 }, async t => {
  let target: ReturnType<typeof targetInstall> | undefined
  const entered = Promise.withResolvers<void>(), decision = Promise.withResolvers<boolean>()
  const f = await commandOwnerFixture(t, source, 'view', { resolveInstall: () => target?.install, approveLaunch: async () => { entered.resolve(); return decision.promise } })
  target = targetInstall(f.root); t.after(() => decision.resolve(false))
  await f.open(); const sourcePid = f.managers[0]!.childPid
  await f.invoke('Launch Other Extension'); await entered.promise
  assert.equal(f.managers.length, 1); assert.equal(f.owner.liveCommandCount, 1); assert.equal(f.managers[0]!.childPid, sourcePid)
  await assert.rejects(f.open(), /busy/)
  decision.resolve(false)
  const refusal = await f.wait(message => message.type === 'metadata' && message.command === 'source')
  assert.equal(refusal.subtitle, 'Launch Failed: Launching this command from another extension was not approved.')
  assert.equal(f.managers.length, 1); assert.equal(f.managers[0]!.childPid, sourcePid); assert.equal(f.messages.filter(message => message.type === 'error').length, 0)
  assert.equal(f.nativeCalls(), 0)
})

test('a source window lost before the approval microtask cannot open a stale Host permission prompt', { timeout: 20000 }, async t => {
  let target: ReturnType<typeof targetInstall> | undefined, loseWindow = () => {}, prompts = 0
  const f = await commandOwnerFixture(t, source, 'view', {
    resolveInstall: () => { queueMicrotask(() => loseWindow()); return target?.install },
    approveLaunch: async () => { prompts++; return true },
  })
  target = targetInstall(f.root); loseWindow = f.loseWindow
  await f.open(); await f.invoke('Launch Other Extension')
  const refusal = await f.waitRuntime(message => message.type === 'metadata' && message.command === 'source')
  assert.equal(refusal.subtitle, 'Launch Failed: Command launch was cancelled.')
  assert.equal(prompts, 0); assert.equal(f.managers.length, 1); assert.equal(f.nativeCalls(), 0)
})

for (const kind of ['missing', 'denied', 'non-boolean', 'rejected'] as const) {
  // Each refusal opens a second real command to prove the first released its transition.
  test(`cross-extension permission ${kind} is not an installation or command-start approval`, { timeout: 45_000 }, async t => {
    let target: ReturnType<typeof targetInstall> | undefined, prompts = 0
    const approveLaunch = kind === 'missing' ? undefined : async () => { prompts++; if (kind === 'rejected') throw Error('Private permission failure at /private/permission'); return (kind === 'non-boolean' ? 'yes' : false) as unknown as boolean }
    const f = await commandOwnerFixture(t, source, 'view', { resolveInstall: () => target?.install, ...(approveLaunch ? { approveLaunch } : {}) })
    target = targetInstall(f.root)
    await f.open(); const sourcePid = f.managers[0]!.childPid; await f.invoke('Launch Other Extension')
    const refused = await f.wait(message => message.type === 'metadata' && message.command === 'source')
    assert.equal(refused.subtitle, kind === 'rejected' ? 'Launch Failed: Command launch failed or is no longer current.' : 'Launch Failed: Launching this command from another extension was not approved.')
    assert.equal(prompts, kind === 'missing' ? 0 : 1); assert.equal(f.managers.length, 1); assert.equal(f.managers[0]!.childPid, sourcePid)
    assert.equal(existsSync(join(f.root, 'other-installed/state')), false); assert.equal(f.messages.some(message => message.type === 'error'), false)
    await f.open(); assert.equal(f.managers.length, 2, 'Refusal must release the pending transition, not leave the owner permanently busy')
    assert.equal(f.runtimeMessages.some(message => message.extensionId === 'other-extension'), false); assert.equal(f.nativeCalls(), 0)
  })
}

test('a declined foreground request does not retire its caller or fabricate a target error frame', { timeout: 20000 }, async t => {
  let target: ReturnType<typeof targetInstall> | undefined
  const entered = Promise.withResolvers<void>(), decision = Promise.withResolvers<boolean>()
  const f = await commandOwnerFixture(t, sourceFor(request.replace('api.LaunchType.Background', 'api.LaunchType.UserInitiated')), 'view', { resolveInstall: () => target?.install, approveLaunch: async () => { entered.resolve(); return decision.promise } })
  target = targetInstall(f.root); t.after(() => decision.resolve(false))
  await f.open(); const sourcePid = f.managers[0]!.childPid; await f.invoke('Launch Other Extension'); await entered.promise
  assert.equal(f.managers.length, 1); assert.equal(f.managers[0]!.childPid, sourcePid)
  decision.resolve(false); const refused = await f.wait(message => message.type === 'metadata' && message.command === 'source')
  assert.match(refused.subtitle!, /was not approved/); assert.equal(f.managers.length, 1); assert.equal(f.managers[0]!.childPid, sourcePid)
  assert.equal(f.messages.some(message => message.type === 'error' || message.type === 'launching' && message.extensionId === 'other-extension'), false)
  assert.equal(f.nativeCalls(), 0)
})

for (const change of ['disabled', 'unapproved', 'updated'] as const) {
  test(`a target ${change} while approval is pending is rechecked before source retirement`, { timeout: 20000 }, async t => {
    let target: ReturnType<typeof targetInstall> | undefined
    const entered = Promise.withResolvers<void>(), decision = Promise.withResolvers<boolean>()
    const f = await commandOwnerFixture(t, sourceFor(request.replace('api.LaunchType.Background', 'api.LaunchType.UserInitiated')), 'view', { resolveInstall: () => target?.install, approveLaunch: async () => { entered.resolve(); return decision.promise } })
    target = targetInstall(f.root); t.after(() => decision.resolve(false))
    await f.open(); const sourcePid = f.managers[0]!.childPid; await f.invoke('Launch Other Extension'); await entered.promise
    if (change === 'disabled') target.install.disable()
    else if (change === 'unapproved') writeFileSync(join(f.root, 'other-installed/trust.json'), JSON.stringify({ digest: '0'.repeat(64), enabled: true }))
    else { writeFileSync(join(target.directory, 'target.js'), 'exports.default=async()=>{}'); const next = target.install.prepare(target.directory, 'target'); target.install.approve(next.digest); target.install.enable() }
    decision.resolve(true)
    const refused = await f.wait(message => message.type === 'metadata' && message.command === 'source')
    const message = change === 'disabled' ? 'The target extension is disabled.' : change === 'unapproved' ? 'The target extension is not approved.' : 'The installed command changed. Review its inputs again.'
    assert.equal(refused.subtitle, 'Launch Failed: ' + message); assert.equal(f.managers.length, 1); assert.equal(f.managers[0]!.childPid, sourcePid)
    assert.equal(f.messages.some(message => message.type === 'error'), false); assert.equal(f.nativeCalls(), 0)
  })
}

for (const refusal of ['missing-target', 'wrong-namespace', 'wrong-extension', 'disabled-target', 'unapproved-target', 'invalid-input'] as const) {
  test(`${refusal} is rejected without requesting cross-extension consent`, { timeout: 20000 }, async t => {
    let target: ReturnType<typeof targetInstall> | undefined, prompts = 0
    const options = refusal === 'invalid-input' ? request.replace("arguments:{query:'Target 文'}", 'arguments:{}') : request
    const f = await commandOwnerFixture(t, sourceFor(options), 'view', { resolveInstall: () => refusal === 'missing-target' ? undefined : target?.install, approveLaunch: async () => { prompts++; return true } })
    target = targetInstall(f.root)
    if (refusal === 'wrong-namespace' || refusal === 'wrong-extension') {
      const manifest = JSON.parse(readFileSync(join(target.directory, 'package.json'), 'utf8'))
      if (refusal === 'wrong-namespace') manifest.author = 'Unrelated Author'
      else manifest.name = 'unrelated-extension'
      writeFileSync(join(target.directory, 'package.json'), JSON.stringify(manifest)); const selected = target.install.prepare(target.directory, 'target'); target.install.approve(selected.digest); target.install.enable()
    }
    if (refusal === 'disabled-target') target.install.disable()
    if (refusal === 'unapproved-target') writeFileSync(join(f.root, 'other-installed/trust.json'), JSON.stringify({ digest: '0'.repeat(64), enabled: true }))
    await f.open(); const sourcePid = f.managers[0]!.childPid; await f.invoke('Launch Other Extension')
    const refused = await f.wait(message => message.type === 'metadata' && message.command === 'source')
    assert.match(refused.subtitle!, /Launch Failed:/); assert.equal(prompts, 0); assert.equal(f.managers.length, 1); assert.equal(f.managers[0]!.childPid, sourcePid)
    assert.equal(f.nativeCalls(), 0)
  })
}

test('closing the owner aborts a held approval, releases its transition and ignores a late affirmative reply', { timeout: 20000 }, async t => {
  let target: ReturnType<typeof targetInstall> | undefined, approvalSignal: AbortSignal | undefined, approvalCurrent: (() => boolean) | undefined
  const entered = Promise.withResolvers<void>(), decision = Promise.withResolvers<boolean>()
  const f = await commandOwnerFixture(t, source, 'view', { resolveInstall: () => target?.install, approveLaunch: async (_owner, _approval, current, signal) => { approvalSignal = signal; approvalCurrent = current; entered.resolve(); return decision.promise } })
  target = targetInstall(f.root); t.after(() => decision.resolve(false))
  await f.open(); await f.invoke('Launch Other Extension'); await entered.promise
  await f.owner.close(); assert.equal(approvalSignal!.aborted, true); assert.equal(approvalCurrent!(), false); assert.equal(f.owner.liveCommandCount, 0); assert.equal(f.owner.busy, false)
  decision.resolve(true); await new Promise(resolve => setImmediate(resolve))
  assert.equal(f.managers.length, 1); assert.equal(f.runtimeMessages.some(message => message.extensionId === 'other-extension'), false); assert.equal(f.nativeCalls(), 0)
})

// Allow for both child launches and cleanup around the SDK's real 10-second deadline.
test('the existing SDK deadline aborts an unanswered approval without retaining a permanent busy transition', { timeout: 45_000 }, async t => {
  let target: ReturnType<typeof targetInstall> | undefined, approvalSignal: AbortSignal | undefined
  const entered = Promise.withResolvers<void>(), decision = Promise.withResolvers<boolean>()
  const f = await commandOwnerFixture(t, source, 'view', { resolveInstall: () => target?.install, approveLaunch: async (_owner, _approval, _current, signal) => { approvalSignal = signal; entered.resolve(); return decision.promise } })
  target = targetInstall(f.root); t.after(() => decision.resolve(false))
  await f.open(); await f.invoke('Launch Other Extension'); await entered.promise
  const timedOut = await f.waitRuntime(message => message.type === 'metadata' && message.command === 'source', 12000)
  assert.equal(timedOut.subtitle, 'Launch Failed: Command launch timed out'); assert.equal(approvalSignal!.aborted, true); assert.equal(f.managers.length, 1)
  // The abort is synchronous; its approval race releases the transition in an async finally.
  await new Promise(resolve => setImmediate(resolve))
  await f.open(); assert.equal(f.managers.length, 2); decision.resolve(true); await new Promise(resolve => setImmediate(resolve))
  assert.equal(f.runtimeMessages.some(message => message.extensionId === 'other-extension'), false); assert.equal(f.nativeCalls(), 0)
})

test('an external foreground target launches its own sibling from the captured target install, never the selected primary', { timeout: 20000 }, async t => {
  let target: ReturnType<typeof targetInstall> | undefined, prompts = 0, lookups = 0
  const f = await commandOwnerFixture(t, sourceFor(request.replace('api.LaunchType.Background', 'api.LaunchType.UserInitiated')), 'view', { resolveInstall: () => { lookups++; return target?.install }, approveLaunch: async () => { prompts++; return true } })
  target = targetInstall(f.root, `const React=require('react'),api=require('@raycast/api');exports.default=()=>React.createElement(api.List,null,React.createElement(api.List.Item,{id:'target',title:'External Foreground',actions:React.createElement(api.ActionPanel,null,React.createElement(api.Action,{title:'Run Own Sibling',onAction:async()=>{await api.launchCommand({name:'sibling',type:api.LaunchType.Background});await api.updateCommandMetadata({subtitle:'Target Sibling Acknowledged'})}}))}))`, 'view')
  const manifest = JSON.parse(readFileSync(join(target.directory, 'package.json'), 'utf8')); manifest.commands.push({ name: 'sibling', mode: 'no-view' })
  writeFileSync(join(target.directory, 'package.json'), JSON.stringify(manifest)); writeFileSync(join(target.directory, 'sibling.js'), `const api=require('@raycast/api');exports.default=async()=>{if(api.environment.extensionName!=='other-extension'||api.environment.commandName!=='sibling')throw Error('Wrong sibling namespace');await api.LocalStorage.setItem('Sibling Private','Target Namespace');await api.updateCommandMetadata({subtitle:'Own Sibling Finished'})}`)
  const selected = target.install.prepare(target.directory, 'target'); target.install.approve(selected.digest); target.install.enable()
  const sourceState = f.install.statePath(f.selected.extensionId); writeFileSync(sourceState, '{"Source Private":"Unchanged"}')
  await f.open(); const initial = await f.ready(), sourceChild = f.captureChild(f.managers[0]!); await f.invoke('Launch Other Extension')
  const foreground = await f.wait(message => message.type === 'ready' && message.extensionId === 'other-extension')
  assert.notEqual(foreground.sessionId, initial.sessionId); sourceChild.assertRetired()
  const eventId = f.actions(foreground).get('Run Own Sibling'); assert.ok(eventId)
  await f.owner.send({ webContentsId: 61 }, { sessionId: foreground.sessionId, revision: foreground.revision, eventId, kind: 'action' })
  await f.wait(message => message.type === 'metadata' && message.command === 'target' && message.subtitle === 'Target Sibling Acknowledged')
  const completed = await f.waitRuntime(message => message.type === 'outcome' && message.extensionId === 'other-extension' && message.eventId === 'run')
  assert.equal(completed.succeeded, true, completed.message); assert.equal(target.install.launchInfo('sibling')!.subtitle, 'Own Sibling Finished')
  const values = JSON.parse(readFileSync(target.install.statePath(selected.extensionId) + '.local-storage.v1.json', 'utf8')).values; assert.equal(values['Sibling Private'], 'Target Namespace')
  assert.equal(readFileSync(sourceState, 'utf8'), '{"Source Private":"Unchanged"}'); assert.equal(f.install.launchInfo()!.subtitle, 'Primary Preserved')
  assert.equal(prompts, 1); assert.equal(lookups, 1); assert.equal(f.nativeCalls(), 0); assert.deepEqual(f.errors, [])
})

test('an exact explicit source namespace remains an intra-extension launch without another-install lookup or permission', { timeout: 20000 }, async t => {
  let prompts = 0, lookups = 0
  const options = `{...${commandIntent('background', 'api.LaunchType.Background')},ownerOrAuthorName:'Fixture Author',extensionName:'owner-fixture'}`
  const f = await commandOwnerFixture(t, sourceFor(options), 'view', { resolveInstall: () => { lookups++; throw Error('A self launch must not use another-install lookup') }, approveLaunch: async () => { prompts++; return false } })
  await f.open(); await f.invoke('Launch Other Extension')
  const acknowledged = await f.wait(message => message.type === 'metadata' && message.command === 'source')
  assert.equal(acknowledged.subtitle, 'Source Acknowledged'); assert.equal((await f.waitRuntime(message => message.type === 'outcome' && message.eventId === 'run')).succeeded, true)
  assert.equal(f.install.launchInfo('background')!.subtitle, 'Background Finished'); assert.equal(prompts, 0); assert.equal(lookups, 0); assert.equal(f.nativeCalls(), 0)
})

test('source disablement during pending consent cannot lend its old approval to a target', { timeout: 20000 }, async t => {
  let target: ReturnType<typeof targetInstall> | undefined, current: (() => boolean) | undefined
  const entered = Promise.withResolvers<void>(), decision = Promise.withResolvers<boolean>()
  const f = await commandOwnerFixture(t, source, 'view', { resolveInstall: () => target?.install, approveLaunch: async (_owner, _approval, isCurrent) => { current = isCurrent; entered.resolve(); return decision.promise } })
  target = targetInstall(f.root); t.after(() => decision.resolve(false))
  await f.open(); await f.invoke('Launch Other Extension'); await entered.promise
  f.install.disable(); assert.equal(current!(), false); decision.resolve(true)
  assert.equal((await f.waitRuntime(message => message.type === 'outcome' && message.eventId === 'action-0')).succeeded, false)
  assert.equal(f.managers.length, 1); assert.equal(f.runtimeMessages.some(message => message.extensionId === 'other-extension'), false); assert.equal(f.nativeCalls(), 0)
})

test('each separate external launch asks for fresh consent rather than reusing installation approval or a previous grant', { timeout: 20000 }, async t => {
  let target: ReturnType<typeof targetInstall> | undefined, prompts = 0
  const f = await commandOwnerFixture(t, source, 'view', { resolveInstall: () => target?.install, approveLaunch: async () => { prompts++; return true } })
  target = targetInstall(f.root)
  await f.open()
  for (const count of [1, 2]) {
    await f.invoke('Launch Other Extension')
    const completed = await f.waitRuntime(message => message.type === 'outcome' && message.extensionId === 'other-extension' && message.eventId === 'run' && f.runtimeMessages.filter(item => item.type === 'outcome' && item.extensionId === 'other-extension' && item.eventId === 'run').length === count)
    assert.equal(completed.succeeded, true); await f.managers[count]!.close()
    await f.waitRuntime(message => message.type === 'outcome' && message.extensionId === f.selected.extensionId && message.eventId === 'action-0' && f.runtimeMessages.filter(item => item.type === 'outcome' && item.extensionId === f.selected.extensionId && item.eventId === 'action-0').length === count)
    assert.equal(prompts, count)
  }
  assert.equal(f.managers.length, 3); assert.equal(f.nativeCalls(), 0); assert.deepEqual(f.errors, [])
})
