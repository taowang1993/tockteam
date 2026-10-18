import assert from 'node:assert/strict'
import { test } from 'node:test'
import { commandOwnerFixture } from './fixtures/user-raycast-command-owner.ts'

const afterReady = (body: string) => `exports.default=()=>{React.useEffect(()=>{void(async()=>{await api.getApplications();${body}})()},[]);return React.createElement(api.List)}`
async function startAfterRead(f: Awaited<ReturnType<typeof commandOwnerFixture>>) {
  const requested = Promise.withResolvers<void>()
  f.holdApplications(() => { requested.resolve(); return Promise.resolve([]) })
  await f.open()
  await f.waitRuntime(message => message.type === 'ready')
  await requested.promise
}
async function summary(f: Awaited<ReturnType<typeof commandOwnerFixture>>, expected: string) {
  return f.waitRuntime(message => message.type === 'metadata' && message.subtitle === expected)
}

test('32 live Toasts are admitted, the 33rd rejects locally, and the command remains healthy', { timeout: 20000 }, async t => {
  const f = await commandOwnerFixture(t, afterReady(`let accepted=0,rejected=false;const live=[];for(let i=0;i<33;i++){try{const toast=new api.Toast({title:'Live '+i,message:'Body '+i,style:api.Toast.Style.Success});await toast.show();live.push(toast);accepted++}catch{rejected=true;break}}await api.updateCommandMetadata({subtitle:JSON.stringify({accepted,rejected,stillOpen:live.length})})`))
  try {
    await startAfterRead(f)
    await summary(f, JSON.stringify({ accepted: 32, rejected: true, stillOpen: 32 }))
    const frames = f.runtimeMessages.filter(message => message.type === 'toast' && message.toastOperation === 'show')
    assert.equal(frames.length, 32)
    assert.deepEqual(frames.map(message => message.title), Array.from({ length: 32 }, (_, i) => `Live ${i}`))
    assert.equal(f.owner.liveCommandCount, 1); assert.equal(f.nativeCalls(), 0)
  } finally { await f.owner.close() }
})

test('hiding a live Toast frees a slot for another Toast', { timeout: 20000 }, async t => {
  const f = await commandOwnerFixture(t, afterReady(`const live=[];for(let i=0;i<32;i++){const toast=new api.Toast({title:'Before '+i,message:'Body',style:api.Toast.Style.Success});await toast.show();live.push(toast)}await live[0].hide();const replacement=new api.Toast({title:'Replacement',message:'Body',style:api.Toast.Style.Success});await replacement.show();await api.updateCommandMetadata({subtitle:'replaced'})`))
  try {
    await startAfterRead(f); await summary(f, 'replaced')
    const frames = f.runtimeMessages.filter(message => message.type === 'toast')
    assert.equal(frames.filter(message => message.toastOperation === 'show').length, 33)
    assert.equal(frames.filter(message => message.toastOperation === 'hide').length, 1)
    assert.equal(frames.at(-1)!.title, 'Replacement')
    assert.equal(f.owner.liveCommandCount, 1); assert.equal(f.nativeCalls(), 0)
  } finally { await f.owner.close() }
})

test('acknowledged Toast history remains bounded across repeated show, hide, and owned reads', { timeout: 20000 }, async t => {
  const f = await commandOwnerFixture(t, afterReady(`for(let i=0;i<48;i++){const toast=new api.Toast({title:'Cycle '+i,message:'Body',style:api.Toast.Style.Success});await toast.show();await toast.hide();await api.getApplications()}await api.updateCommandMetadata({subtitle:'cycles:48'})`))
  try {
    await startAfterRead(f)
    await summary(f, 'cycles:48')
    const frames = f.runtimeMessages.filter(message => message.type === 'toast')
    assert.equal(frames.filter(message => message.toastOperation === 'show').length, 48)
    assert.equal(frames.filter(message => message.toastOperation === 'hide').length, 48)
    assert.equal(f.owner.liveCommandCount, 1); assert.equal(f.nativeCalls(), 0)
  } finally { await f.owner.close() }
})

test('cumulative Unicode Toast bytes reject before the live-count limit and preserve accepted payloads', { timeout: 20000 }, async t => {
  const f = await commandOwnerFixture(t, afterReady(`let accepted=0,rejected=false;const body='界'.repeat(3000);for(let i=0;i<16;i++){try{await new api.Toast({title:'Unicode '+i,message:body,style:api.Toast.Style.Success}).show();accepted++}catch{rejected=true;break}}await api.updateCommandMetadata({subtitle:JSON.stringify({accepted,rejected})})`))
  try {
    await startAfterRead(f)
    const metadata = await f.waitRuntime(message => message.type === 'metadata' && typeof message.subtitle === 'string' && message.subtitle.includes('"accepted"'))
    const { accepted, rejected } = JSON.parse(metadata.subtitle!) as { accepted: number; rejected: boolean }
    assert.ok(accepted > 0 && accepted < 16, `accepted ${accepted} of 16 Unicode Toasts before the byte cap`)
    assert.equal(rejected, true)
    const frames = f.runtimeMessages.filter(message => message.type === 'toast' && message.toastOperation === 'show')
    assert.equal(frames.length, accepted)
    assert.deepEqual(frames.map(message => [message.title, message.message]), Array.from({ length: accepted }, (_, i) => [`Unicode ${i}`, '界'.repeat(3000)]))
    assert.equal(f.owner.liveCommandCount, 1); assert.equal(f.nativeCalls(), 0)
  } finally { await f.owner.close() }
})

test('an invalid update is rejected locally and retains the previous Toast value and wire frame', { timeout: 20000 }, async t => {
  const f = await commandOwnerFixture(t, afterReady(`const toast=new api.Toast({title:'Stable',message:'Original Body',style:api.Toast.Style.Success});await toast.show();let rejected=false;try{toast.message='x'.repeat(4097)}catch{rejected=true}await api.getApplications();await api.updateCommandMetadata({subtitle:JSON.stringify({rejected,title:toast.title,message:toast.message})})`))
  try {
    await startAfterRead(f)
    await summary(f, JSON.stringify({ rejected: true, title: 'Stable', message: 'Original Body' }))
    const frames = f.runtimeMessages.filter(message => message.type === 'toast')
    assert.equal(frames.length, 1)
    assert.equal(frames[0]!.toastOperation, 'show')
    assert.equal(frames[0]!.title, 'Stable'); assert.equal(frames[0]!.message, 'Original Body')
    assert.equal(f.owner.liveCommandCount, 1); assert.equal(f.nativeCalls(), 0)
  } finally { await f.owner.close() }
})
