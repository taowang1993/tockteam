import assert from 'node:assert/strict'
import { lstatSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { test, type TestContext } from 'node:test'
// @ts-expect-error First-party private runtime builder.
import { buildUserRaycast } from '../scripts/user-raycast-build.mjs'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import { UserRaycastManager, type UserRaycastMessage } from '../src/user-raycast-manager.ts'
import type { UserRaycastLaunchInput } from '../src/user-raycast-launch.ts'
import { createUserRaycastStorage } from '../src/user-raycast-storage.ts'
import { observeSpawnedChildren, type CapturedChildRetirement } from './fixtures/user-raycast-child-retirement.ts'

const owner = { webContentsId: 31 }, text = '  Target 李  '
const inputs = () => ({ launchType: 'background' as const, arguments: { query: text }, launchContext: { source: 'first-party', nested: [false, '文'] }, fallbackText: 'Fallback 文' })
async function fixture(t: TestContext) {
  const children = observeSpawnedChildren(t), retirements = new Set<CapturedChildRetirement>()
  const root = mkdtempSync(join(tmpdir(), 'tockteam-target-runtime-')), rootIdentity = lstatSync(root)
  t.diagnostic(`Owned runtime fixture root: ${root} dev=${rootIdentity.dev} ino=${rootIdentity.ino}`)
  const source = join(root, 'source'), runtime = join(root, 'runtime'), installed = join(root, 'installed'), install = new UserRaycastInstall(installed)
  mkdirSync(source)
  const query = [{ name: 'query', type: 'text', required: true }]
  writeFileSync(join(source, 'package.json'), JSON.stringify({ name: 'target-runtime-fixture', title: 'Offline Command Targets', preferences: [{ name: 'shared', default: false }, { name: 'scope', default: 'Extension' }], commands: [{ name: 'primary', mode: 'view', arguments: query }, { name: 'sibling', mode: 'no-view', arguments: query, preferences: [{ name: 'scope', default: 'Sibling' }] }, { name: 'view-target', mode: 'view', arguments: query, preferences: [{ name: 'scope', default: 'View' }] }] }))
  writeFileSync(join(source, 'primary.js'), "throw Error('Wrong command imported: primary')")
  const check = `global.fetch=()=>{throw Error('Network prohibited')};const expectedContext={source:'first-party',nested:[false,'文']};const check=(props,name,mode,type,scope)=>{if(api.environment.commandName!==name||api.environment.entryPointName!==name||api.environment.commandMode!==mode||api.environment.launchType!==type||props.launchType!==type||props.arguments.query!==${JSON.stringify(text)}||props.fallbackText!=='Fallback 文'||props.draftValues!==undefined||JSON.stringify(props.launchContext)!==JSON.stringify(expectedContext)||JSON.stringify(api.environment.launchContext)!==JSON.stringify(expectedContext)||!Object.isFrozen(props.arguments)||!Object.isFrozen(props.launchContext)||!Object.isFrozen(props.launchContext.nested))throw Error('Target launch metadata changed');const preferences=api.getPreferenceValues();if(preferences.shared!==false||preferences.scope!==scope)throw Error('Wrong command preferences')};`
  writeFileSync(join(source, 'sibling.js'), `const api=require('@raycast/api');${check}exports.default=async props=>{check(props,'sibling','no-view','background','Sibling');if(await api.LocalStorage.getItem('Keep')!=='Private Value')throw Error('Wrong storage namespace');await api.updateCommandMetadata({subtitle:'Sibling Finished'});await api.showHUD('Sibling Complete')}`)
  writeFileSync(join(source, 'view-target.js'), `const React=require('react'),api=require('@raycast/api');${check}exports.default=function Target(props){check(props,'view-target','view','userInitiated','View');return React.createElement(api.List,null,React.createElement(api.List.Item,{id:'target',title:'View Target',subtitle:props.arguments.query}))}`)
  const selected = install.prepare(source, 'primary'); install.approve(selected.digest); install.enable(); install.updateCommandMetadata(selected.extensionId, 'primary', selected.digest, { subtitle: 'Primary Saved' })
  const storage = createUserRaycastStorage(install.statePath(selected.extensionId)); await storage.setItem('Keep', 'Private Value')
  const messages: UserRaycastMessage[] = [], errors: string[] = [], done = Promise.withResolvers<UserRaycastMessage>(); let nativeCalls = 0
  const manager = new UserRaycastManager({ install, runtime, nodePath: process.execPath, artifact: resolve('plugins/trusted-raycast/vendor/google-translate.tar'), copyText: () => { nativeCalls++ }, onMessage: (_owner, message) => { messages.push(message); if (message.type === 'outcome') done.resolve(message) }, onError: (_owner, error) => errors.push(error.message) })
  t.after(async () => {
    await manager.close()
    for (const retirement of retirements) retirement.assertRetired({ group: true })
    t.diagnostic(`Retired owned runtime children: ${[...retirements].map(retirement => retirement.pid).join(',')}`)
    const currentRoot = lstatSync(root)
    assert.ok(currentRoot.isDirectory() && currentRoot.dev === rootIdentity.dev && currentRoot.ino === rootIdentity.ino && currentRoot.uid === rootIdentity.uid, 'Only the original runtime fixture root can be removed')
    rmSync(root, { recursive: true, force: false })
    t.diagnostic(`Removed owned runtime fixture root: ${root} dev=${rootIdentity.dev} ino=${rootIdentity.ino}`)
  })
  await buildUserRaycast(runtime)
  const start = (command: string, input: UserRaycastLaunchInput = inputs(), digest = selected.digest) => {
    const pending = manager.start(owner, input, digest, command)
    if (manager.childPid) retirements.add(children.capture(manager.childPid))
    return pending
  }
  return { root, installed, install, manager, selected, messages, errors, start, done: done.promise, nativeCalls: () => nativeCalls }
}

test('the real sibling no-view child receives target-owned inputs, mode, preferences, storage and metadata', { timeout: 20000 }, async t => {
  const f = await fixture(t), selection = readFileSync(join(f.installed, 'current', 'selection.json')), trust = readFileSync(join(f.installed, 'trust.json'))
  const input = inputs(), opening = f.start('sibling', input); input.arguments.query = 'Changed after start'; input.launchContext.nested[0] = true; await opening
  const outcome = await f.done; assert.equal(outcome.succeeded, true, outcome.message); await f.manager.close(); assert.deepEqual(f.errors, []); assert.equal(f.nativeCalls(), 0)
  assert.equal(f.install.launchInfo()!.command, 'primary'); assert.equal(f.install.launchInfo()!.subtitle, 'Primary Saved'); assert.equal(f.install.launchInfo('sibling')!.subtitle, 'Sibling Finished')
  const metadata = f.messages.find(message => message.type === 'metadata')!; assert.equal(metadata.command, 'sibling'); assert.equal(metadata.digest, f.selected.digest)
  assert.deepEqual(readFileSync(join(f.installed, 'current', 'selection.json')), selection); assert.deepEqual(readFileSync(join(f.installed, 'trust.json')), trust)
})

test('an explicitly selected view target gets its own entry point and user-initiated normalization', { timeout: 20000 }, async t => {
  const f = await fixture(t); await f.start('view-target'); const ready = f.messages.find(message => message.type === 'ready')!
  assert.ok(JSON.stringify(ready.root).includes('View Target')); assert.ok(JSON.stringify(ready.root).includes(text)); assert.deepEqual(f.errors, []); assert.equal(f.nativeCalls(), 0); assert.equal(f.install.launchInfo()!.command, 'primary')
  await assert.rejects(f.start('sibling'), /busy/); await f.manager.closeOwner({ webContentsId: 99 }); await assert.rejects(f.start('sibling'), /busy/)
  await f.manager.close(); await f.start('view-target'); const replacement = f.messages.filter(message => message.type === 'ready').at(-1)!
  assert.notEqual(replacement.sessionId, ready.sessionId)
  assert.throws(() => f.manager.send(owner, { sessionId: ready.sessionId, revision: ready.revision, eventId: 'search', kind: 'searchChanged', value: 'Stale' }), /stale/)
  assert.deepEqual(f.errors, []); assert.equal(f.install.launchInfo()!.command, 'primary')
})

test('target argument, identity and availability failures start no child and preserve the approved primary', { timeout: 20000 }, async t => {
  const f = await fixture(t)
  await assert.rejects(f.start('sibling', { arguments: { query: '' } }), /Missing required/); assert.equal(f.manager.childPid, undefined)
  await assert.rejects(f.start('sibling', inputs(), '0'.repeat(64)), /changed/); assert.equal(f.manager.childPid, undefined)
  await assert.rejects(f.start('missing'), /command.*unavailable/i); assert.equal(f.manager.childPid, undefined)
  assert.equal(f.install.launchInfo()!.command, 'primary'); assert.deepEqual(f.messages, []); assert.deepEqual(f.errors, []); assert.equal(f.nativeCalls(), 0)
})
