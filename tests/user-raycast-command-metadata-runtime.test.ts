import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { test, type TestContext } from 'node:test'
// @ts-expect-error First-party private runtime builder.
import { buildUserRaycast } from '../scripts/user-raycast-build.mjs'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import { UserRaycastManager, type UserRaycastMessage } from '../src/user-raycast-manager.ts'
import { observeSpawnedChildren, type CapturedChildRetirement } from './fixtures/user-raycast-child-retirement.ts'

const owner = { webContentsId: 17 }
async function fixture(t: TestContext, code: string, mode = 'no-view') {
  const childObserver = observeSpawnedChildren(t)
  const retirements: CapturedChildRetirement[] = []
  const root = mkdtempSync(join(tmpdir(), 'tockteam-metadata-runtime-')), source = join(root, 'source'), runtime = join(root, 'runtime'), install = new UserRaycastInstall(join(root, 'installed'))
  t.diagnostic(`Owned fixture root: ${root}`)
  mkdirSync(source)
  const manifest = JSON.stringify({ name: 'metadata-fixture', title: 'Metadata Fixture', commands: [{ name: 'run', mode, subtitle: 'Manifest Default' }, { name: 'other', mode: 'view', subtitle: 'Other Default' }] })
  writeFileSync(join(source, 'package.json'), manifest); writeFileSync(join(source, 'other.js'), 'exports.default=function Other(){}')
  writeFileSync(join(source, 'run.js'), `const React=require('react'),api=require('@raycast/api');global.fetch=()=>{throw Error('Network prohibited')};${code}`)
  const messages: UserRaycastMessage[] = [], errors: string[] = [], done = Promise.withResolvers<UserRaycastMessage>(); let nativeCalls = 0
  const manager = new UserRaycastManager({ install, runtime, nodePath: process.execPath, artifact: resolve('plugins/trusted-raycast/vendor/google-translate.tar'), copyText: () => { nativeCalls++ }, onMessage: (_owner, message) => { messages.push(message); if (message.type === 'outcome') done.resolve(message) }, onError: (_owner, error) => errors.push(error.message) })
  t.after(async () => {
    try {
      await manager.close()
      for (const retirement of retirements) retirement.assertRetired({ group: true })
      t.diagnostic('Stopped metadata groups: ' + retirements.map(retirement => retirement.pid).join(','))
    } finally {
      rmSync(root, { recursive: true, force: true })
    }
  })
  await buildUserRaycast(runtime)
  const selected = install.prepare(source, 'run'); install.approve(selected.digest); install.enable()
  const open = async () => {
    const opening = manager.start(owner)
    const pid = manager.childPid
    try { await opening }
    finally { retirements.push(childObserver.capture(pid)) }
  }
  return { root, source, install, manager, selected, messages, errors, open, outcome: done.promise, nativeCalls: () => nativeCalls, manifest }
}

test('an approved child publishes only its own command subtitle before ready and after acknowledged real persistence', { timeout: 20000 }, async t => {
  const f = await fixture(t, `const{updateCommandMetadata}=api;const initial=updateCommandMetadata({subtitle:'Before Ready'});initial.catch(()=>{});exports.default=async()=>{await initial;await updateCommandMetadata({subtitle:'Owned 李'});await updateCommandMetadata({});await updateCommandMetadata({subtitle:''});await updateCommandMetadata({subtitle:null});for(const value of [{subtitle:'No',command:'other'},{subtitle:'No',extensionName:'other'},{subtitle:'x'.repeat(513)}]){let rejected=false;try{await updateCommandMetadata(value)}catch{rejected=true}if(!rejected)throw Error('Invalid metadata accepted')}await updateCommandMetadata({subtitle:'Saved Value'})}`)
  await f.open(); const outcome = await f.outcome; assert.equal(outcome.succeeded, true, outcome.message); await f.manager.close(); assert.deepEqual(f.errors, [])
  const metadata = f.messages.filter(message => message.type === 'metadata')
  assert.deepEqual(metadata.map(message => message.subtitle), ['Before Ready', 'Owned 李', '', 'Manifest Default', 'Saved Value']); assert.ok(f.messages.indexOf(metadata[0]!) < f.messages.findIndex(message => message.type === 'ready'))
  assert.ok(metadata.every(message => message.extensionId === f.selected.extensionId && message.command === 'run' && message.digest === f.selected.digest))
  assert.equal(f.install.launchInfo()!.subtitle, 'Saved Value'); assert.equal(f.install.launchInfo('other')!.subtitle, 'Other Default'); assert.equal(new UserRaycastInstall(join(f.root, 'installed')).launchInfo()!.subtitle, 'Saved Value')
  assert.equal(readFileSync(join(f.source, 'package.json'), 'utf8'), f.manifest); assert.equal(f.nativeCalls(), 0)
})

test('a field callback can save its subtitle without borrowing clipboard action authority', { timeout: 20000 }, async t => {
  const f = await fixture(t, `const{Form,Clipboard,updateCommandMetadata}=api;exports.default=function Field(){return React.createElement(Form,null,React.createElement(Form.TextField,{id:'draft',title:'Draft',onChange:async value=>{await updateCommandMetadata({subtitle:'Saved '+value});let denied=false;try{await Clipboard.copy('No borrowed authority')}catch{denied=true}if(!denied)throw Error('Borrowed native authority')}}))}`, 'view')
  await f.open(); const current = f.messages.filter(message => message.root).at(-1)!, fields: any[] = []
  const walk = (node: any): void => { if (!node || typeof node === 'string') return; if (node.type === 'raycast-text-field') fields.push(node); for (const child of node.children) walk(child) }; walk(current.root)
  assert.equal(fields.length, 1); await f.manager.send(owner, { sessionId: current.sessionId, revision: current.revision, eventId: fields[0].props.fieldEventId, requestId: 'edit-1', kind: 'fieldChanged', value: 'Field 李' })
  assert.equal(f.install.launchInfo()!.subtitle, 'Saved Field 李'); assert.equal(f.nativeCalls(), 0); assert.deepEqual(f.errors, [])
})

test('a refused metadata commit rejects truthfully without publishing success or leaking a private path', { timeout: 20000 }, async t => {
  const f = await fixture(t, `exports.default=async()=>{let refused=false;try{await api.updateCommandMetadata({subtitle:'Never Saved'})}catch(error){refused=error.message==='Command metadata update failed or is no longer current.'}if(!refused)throw Error('False metadata success')}`)
  const victim = join(f.root, 'private-victim'); writeFileSync(victim, 'Preserve'); symlinkSync(victim, f.install.statePath(f.selected.extensionId) + '.command-metadata.v1.json')
  await f.open(); const outcome = await f.outcome; assert.equal(outcome.succeeded, true, outcome.message); await f.manager.close()
  assert.equal(readFileSync(victim, 'utf8'), 'Preserve'); assert.equal(f.messages.some(message => message.type === 'metadata'), false); assert.equal(JSON.stringify(f.messages).includes(victim), false); assert.deepEqual(f.errors, []); assert.equal(f.nativeCalls(), 0)
})

test('foreign, stale, replay-shaped and expanded metadata requests never reach command storage', { timeout: 60_000 }, async t => {
  const invalid = [
    { extensionId: 'other-extension' }, { sessionId: 'other-owner' }, { revision: 1 }, { requestId: 'metadata-2' }, { requestId: 'metadata-01' },
    { path: '/not-a-service-target' }, { request: { subtitle: 'No', command: 'other' } }, { request: { subtitle: 'x'.repeat(513) } }, { type: 'metadata-cancel', request: undefined },
  ]
  for (const [index, patch] of invalid.entries()) await t.test(`rejects unowned request ${index + 1}`, async t => {
    const f = await fixture(t, `process.stdout.write(JSON.stringify({type:'command-metadata',extensionId:process.env.TOCKTEAM_USER_RAYCAST_ID,sessionId:process.env.TOCKTEAM_USER_RAYCAST_SESSION,revision:0,requestId:'metadata-1',request:{subtitle:'Never Saved'},...${JSON.stringify(patch)}})+'\\n');exports.default=async()=>{}`)
    await assert.rejects(f.open(), /Invalid extension message identity|Unowned command metadata/); await f.manager.close()
    assert.equal(f.install.launchInfo()!.subtitle, 'Manifest Default'); assert.equal(f.messages.some(message => message.type === 'metadata'), false); assert.equal(f.nativeCalls(), 0)
  })
})
