import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { commandOwnerFixture } from './fixtures/user-raycast-command-owner.ts'

test('startup feedback is bounded by message count while accepted messages keep their order', { timeout: 20000 }, async t => {
  const f = await commandOwnerFixture(t, `const first={title:'Queued 0',message:'body 0',style:'success'},pending=[api.showToast(first)];first.title='Mutated After Call';for(let i=1;i<33;i++)pending.push(api.showToast({title:'Queued '+i,message:'body '+i,style:'success'}));Promise.allSettled(pending).then(async results=>api.updateCommandMetadata({subtitle:JSON.stringify(results.map(result=>result.status))}));exports.default=()=>React.createElement(api.List)`)
  try {
    await f.open()
    await f.wait(message => message.type === 'metadata' && message.command === 'source')
    // A startup promise confirms queue admission. Delivery follows the first ready render.
    await f.wait(message => message.type === 'toast' && message.title === 'Queued 31')
    const accepted = f.messages.filter(message => message.type === 'toast')
    assert.equal(accepted.length, 32)
    assert.deepEqual(accepted.map(message => message.title), Array.from({ length: 32 }, (_, i) => `Queued ${i}`))
    assert.deepEqual(JSON.parse(f.install.launchInfo()!.subtitle!), [...Array(32).fill('fulfilled'), 'rejected'])
    assert.equal(f.nativeCalls(), 0)
  } finally { await f.owner.close() }
})

test('Unicode startup payloads hit the byte bound before the queue reaches its item limit', { timeout: 20000 }, async t => {
  const f = await commandOwnerFixture(t, `const pending=[];for(let i=0;i<16;i++)pending.push(api.showToast({title:'界'+i,message:'界'.repeat(3000),style:'success'}));Promise.allSettled(pending).then(async results=>api.updateCommandMetadata({subtitle:String(results.filter(result=>result.status==='fulfilled').length)}));exports.default=()=>React.createElement(api.List)`)
  try {
    await f.open()
    const metadata = await f.wait(message => message.type === 'metadata' && message.command === 'source')
    const count = Number(metadata.subtitle)
    assert.ok(count > 0 && count < 16, `accepted ${count} of 16 messages before exceeding the byte bound`)
    await f.wait(message => message.type === 'toast' && message.title === `界${count - 1}`)
    const accepted = f.messages.filter(message => message.type === 'toast')
    assert.equal(accepted.length, count)
    assert.ok(accepted.every(message => message.message?.startsWith('界') === true))
    assert.equal(f.nativeCalls(), 0)
  } finally { await f.owner.close() }
})

test('invalid feedback rejects locally and a later valid startup message still arrives', { timeout: 20000 }, async t => {
  const f = await commandOwnerFixture(t, `const invalid=[api.showToast({title:'bad\\ud800'}),api.showToast({title:'Long',message:'x'.repeat(4097)}),api.showToast({title:'Style',style:'unknown'})];Promise.allSettled(invalid).then(async results=>{await api.showToast({title:'Healthy After Invalid',message:'still running',style:'success'});await api.updateCommandMetadata({subtitle:String(results.filter(result=>result.status==='rejected').length)})});exports.default=()=>React.createElement(api.List)`)
  try {
    await f.open()
    const metadata = await f.wait(message => message.type === 'metadata' && message.command === 'source')
    assert.equal(metadata.subtitle, '3')
    await f.wait(message => message.type === 'toast' && message.title === 'Healthy After Invalid')
    assert.deepEqual(f.messages.filter(message => message.type === 'toast').map(message => message.title), ['Healthy After Invalid'])
    assert.equal(f.nativeCalls(), 0)
  } finally { await f.owner.close() }
})

for (const failure of ['module', 'render'] as const) test(`${failure} failure discards feedback queued before the first ready render`, { timeout: 20000 }, async t => {
  const temp = mkdtempSync(join(tmpdir(), 'tockteam-startup-feedback-failure-')), framesPath = join(temp, 'frames.jsonl')
  // Delay Host observation of render errors so child-side ordering cannot rely on a fast parent kill.
  const capture = `const fs=require('node:fs'),write=process.stdout.write.bind(process.stdout);process.stdout.write=(chunk,...args)=>{try{const frame=JSON.parse(String(chunk));if(['ready','toast','error'].includes(frame.type))fs.appendFileSync(${JSON.stringify(framesPath)},JSON.stringify({type:frame.type,title:frame.title,revision:frame.revision})+'\\n');if(${JSON.stringify(failure)}==='render'&&frame.type==='error'){setTimeout(()=>write(chunk,...args),100);return true}}catch{}return write(chunk,...args)};`
  const source = failure === 'module'
    ? `${capture}void api.showToast({title:'Must Be Discarded',message:'queued',style:'success'});throw Error('Controlled Module Failure');exports.default=()=>React.createElement(api.List)`
    : `${capture}exports.default=()=>{void api.showToast({title:'Must Be Discarded',message:'queued',style:'success'});throw Error('Controlled Render Failure')}`
  let f: Awaited<ReturnType<typeof commandOwnerFixture>> | undefined
  let pending: Promise<void> | undefined
  try {
    f = await commandOwnerFixture(t, source)
    pending = f.open(); void pending.catch(() => {})
    await f.waitRuntime(message => message.type === 'error')
    await pending.catch(() => {})
    const raw = existsSync(framesPath) ? readFileSync(framesPath, 'utf8').trim().split('\n').filter(Boolean).map(line => JSON.parse(line) as { type: string; title?: string }) : []
    assert.equal(f.messages.some(message => message.type === 'toast'), false, `raw child frames: ${JSON.stringify(raw)}`)
    assert.equal(f.runtimeMessages.some(message => message.type === 'toast'), false)
    assert.equal(raw.some(frame => frame.type === 'ready'), false, `failed startup must not become ready: ${JSON.stringify(raw)}`)
    assert.equal(raw.some(frame => frame.type === 'toast'), false, `raw child frames: ${JSON.stringify(raw)}`)
    assert.equal(f.nativeCalls(), 0)
  } finally { await f?.owner.close(); await pending?.catch(() => {}); rmSync(temp, { recursive: true, force: true }) }
})

test('menu Toast stays hidden while its user-initiated HUD remains distinguishable', { timeout: 20000 }, async t => {
  const f = await commandOwnerFixture(t, `void api.showToast({title:'Menu Toast',message:'hidden',style:'success'});void api.showHUD('Menu HUD');exports.default=()=>React.createElement(api.MenuBarExtra,{title:'Feedback'})`, 'menu-bar')
  try {
    await f.open()
    await f.waitRuntime(message => message.type === 'ready')
    await f.waitRuntime(message => message.type === 'toast' && message.feedbackKind === 'hud')
    assert.deepEqual(f.messages.filter(message => message.type === 'toast').map(message => [message.title, message.feedbackKind]), [['Menu HUD', 'hud']])
    assert.equal(f.nativeCalls(), 0)
  } finally { await f.owner.close() }
})

test('background no-view commands suppress Toast and HUD feedback', { timeout: 20000 }, async t => {
  const f = await commandOwnerFixture(t, `exports.default=async()=>{await api.showToast({title:'Background Toast',message:'hidden',style:'success'});await api.showHUD('Background HUD');await api.updateCommandMetadata({subtitle:'Feedback calls completed'})}`, 'no-view')
  try {
    const pending = f.owner.start({ webContentsId: 61 }, { launchType: 'background', arguments: {} }, f.selected.digest)
    void pending.catch(() => {})
    await pending
    await f.wait(message => message.type === 'metadata' && message.subtitle === 'Feedback calls completed')
    assert.equal(f.messages.some(message => message.type === 'toast'), false)
    assert.equal(f.runtimeMessages.some(message => message.type === 'toast'), false)
    await f.owner.close()
    assert.equal(f.owner.liveCommandCount, 0)
    assert.equal(f.nativeCalls(), 0)
  } finally { await f.owner.close() }
})
