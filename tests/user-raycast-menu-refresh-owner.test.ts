import assert from 'node:assert/strict'
import { setTimeout as delay } from 'node:timers/promises'
import { test } from 'node:test'
import { commandOwnerFixture, commandIntent } from './fixtures/user-raycast-command-owner.ts'

test('a scheduled menu keeps its saved activation while an opening adopts its background session through full cleanup', { timeout: 20000 }, async t => {
  const f = await commandOwnerFixture(t, `exports.default=props=>{const[loading,setLoading]=React.useState(true);React.useEffect(()=>{void(async()=>{await api.updateCommandMetadata({subtitle:JSON.stringify({type:props.launchType,environment:api.environment.launchType,context:props.launchContext,fallback:props.fallbackText})});await api.getApplications();setLoading(false)})()},[]);return React.createElement(api.MenuBarExtra,{title:'Refresh',isLoading:loading},React.createElement(api.MenuBarExtra.Item,{title:'Inspect',onAction:()=>api.updateCommandMetadata({subtitle:'Action '+props.launchType})}))}`, 'menu-bar')
  const input = { launchContext: { source: 'Saved', nested: [false, 0, null] }, fallbackText: 'Fallback 文' }
  f.install.activateMenu('source', input, f.selected.digest)
  const saved = f.install.menuRecords()[0]!, gate = Promise.withResolvers<unknown>()
  f.holdApplications(() => gate.promise)
  let starts = 0, finished = false
  // This public Host operation must resolve only after its complete runtime is released.
  const pending = f.owner.refreshSavedMenu({ webContentsId: -1 }, f.install, saved, undefined, () => { starts++ }).then(() => { finished = true })
  void pending.catch(() => {})
  try {
    const ready = await f.waitRuntime(message => message.type === 'ready'), child = f.captureChild(f.managers[0]!)
    await f.waitRuntime(message => message.type === 'metadata' && message.subtitle === JSON.stringify({ type: 'background', environment: 'background', context: input.launchContext, fallback: input.fallbackText }))
    await f.owner.startSavedMenu({ webContentsId: 61 }, f.install, saved)
    assert.equal(f.managers.length, 1); assert.equal(starts, 1); assert.equal(finished, false)
    f.menuTracking(true); const frame = f.menuSnapshots.at(-1)!
    f.menuClick(frame.generation, frame.rows[0]!.eventId, 'left-click')
    await f.waitRuntime(message => message.type === 'metadata' && message.subtitle === 'Action background')
    gate.resolve([]); await f.waitRuntime(message => message.type === 'patch' && (message.root as any).children[0]?.props.isLoading === false)
    await delay(180); assert.equal(finished, false, 'An open adopted menu keeps the scheduled runtime alive')
    f.menuTracking(false); await pending
    assert.equal(f.owner.liveCommandCount, 0); child.assertRetired()
    assert.deepEqual(f.install.menuRecords()[0]!.launch, saved.launch)
    assert.equal(f.install.menuRecords()[0]!.button!.title, 'Refresh')
    assert.equal(f.menusClosed(), 0); assert.ok(ready.sessionId); assert.deepEqual(f.errors, []); assert.equal(f.nativeCalls(), 0)
  } finally { gate.resolve([]); await f.owner.close(); await pending.catch(() => {}) }
})

test('a null scheduled menu completes without removing its explicit activation', { timeout: 20000 }, async t => {
  const f = await commandOwnerFixture(t, `exports.default=props=>{if(props.launchType!=='background')throw Error('Wrong refresh type');return null}`, 'menu-bar')
  f.install.activateMenu('source', {}, f.selected.digest)
  const saved = f.install.menuRecords()[0]!
  await f.owner.refreshSavedMenu({ webContentsId: -1 }, f.install, saved)
  assert.equal(f.owner.liveCommandCount, 0); assert.deepEqual(f.install.menuRecords(), [saved]); assert.deepEqual(f.errors, [])
})

test('a refresh failure after readiness rejects only after its child group stops', { timeout: 20000 }, async t => {
  const f = await commandOwnerFixture(t, `exports.default=()=>{const[broken,setBroken]=React.useState(false);React.useEffect(()=>{void api.getApplications().then(()=>setBroken(true))},[]);if(broken)throw Error('Controlled Refresh Failure');return React.createElement(api.MenuBarExtra,{title:'Before Failure',isLoading:true})}`, 'menu-bar')
  f.install.activateMenu('source', {}, f.selected.digest)
  const gate = Promise.withResolvers<unknown>(); f.holdApplications(() => gate.promise)
  const pending = f.owner.refreshSavedMenu({ webContentsId: -1 }, f.install, f.install.menuRecords()[0]!)
  void pending.catch(() => {})
  try {
    await f.waitRuntime(message => message.type === 'ready'); const child = f.captureChild(f.managers[0]!)
    gate.resolve([]); await assert.rejects(pending, /Controlled Refresh Failure/)
    assert.equal(f.owner.liveCommandCount, 0); child.assertRetired()
  } finally { gate.resolve([]); await f.owner.close(); await pending.catch(() => {}) }
})

test('revoking an active scheduled refresh cancels its full runtime without changing saved inputs', { timeout: 20000 }, async t => {
  const f = await commandOwnerFixture(t, `exports.default=()=>React.createElement(api.MenuBarExtra,{title:'Held',isLoading:true})`, 'menu-bar')
  f.install.activateMenu('source', {}, f.selected.digest)
  const saved = f.install.menuRecords()[0]!, controller = new AbortController()
  const pending = f.owner.refreshSavedMenu({ webContentsId: -1 }, f.install, saved, controller.signal)
  void pending.catch(() => {})
  try {
    await f.waitRuntime(message => message.type === 'ready'); const child = f.captureChild(f.managers[0]!)
    controller.abort(); await assert.rejects(pending, error => (error as { code?: string }).code === 'cancelled')
    assert.equal(f.owner.liveCommandCount, 0); child.assertRetired()
    assert.deepEqual(f.install.menuRecords()[0]!.launch, saved.launch)
  } finally { controller.abort(); await f.owner.close(); await pending.catch(() => {}) }
})

test('unopened automatic menu work cannot surface a toast or launch a foreground command', { timeout: 20000 }, async t => {
  // Keep the menu loading until the effect reports its result. Otherwise the
  // idle timer can retire it between the lookup and the handoff on a slow host.
  const f = await commandOwnerFixture(t, `
    exports.default = () => {
      const [isLoading, setLoading] = React.useState(true)
      React.useEffect(() => {
        void (async () => {
          await api.getApplications()
          await api.showToast({ title: 'Unattended Toast' })
          let refused = false
          try { await api.launchCommand(${commandIntent('view')}) } catch { refused = true }
          await api.updateCommandMetadata({ subtitle: 'Handoff: ' + refused })
          setLoading(false)
        })()
      }, [])
      return React.createElement(api.MenuBarExtra, { title: 'Automatic', isLoading })
    }
  `, 'menu-bar')
  f.install.activateMenu('source', {}, f.selected.digest)
  try {
    await f.owner.refreshSavedMenu({ webContentsId: -1 }, f.install, f.install.menuRecords()[0]!)
    const handoffs = f.runtimeMessages.filter(message => message.type === 'metadata').map(message => message.subtitle)
    assert.deepEqual(handoffs, ['Handoff: true'])
    assert.equal(f.managers.length, 1)
    assert.equal(f.owner.liveCommandCount, 0)
    assert.equal(f.runtimeMessages.some(message => message.type === 'toast'), false)
    assert.equal(f.nativeCalls(), 0)
    assert.deepEqual(f.errors, [])
  } finally { await f.owner.close() }
})
