import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createUserRaycastSelectedTextReader, type UserRaycastSelectionTarget } from '../src/user-raycast-selected-text.ts'
import { pastePreparedUserRaycastClipboard, type UserRaycastPasteBridge } from '../src/user-raycast-paste.ts'

const target: UserRaycastSelectionTarget = Object.freeze({ pid: 41, startedAt: 1700000000123456, bundleId: 'com.example.editor', path: '/Applications/Fixture.app' })
const request = Object.freeze({ kind: 'copy', content: Object.freeze({ text: 'Paste fixture 李', html: '<p>Paste fixture 李</p>' }), concealed: false })

test('isolated Paste preparation observes the captured external target during its wait', async () => {
  const f = fixture(), targetAbort = new AbortController()
  const deps = { bridge:f.bridge,isCurrent:()=>true,hide:()=>{f.log.push('hide')},prepareClipboard:async (_wire:string,current:()=>boolean) => { targetAbort.abort();current();throw Error('Target guard did not reject') } }
  await assert.rejects(pastePreparedUserRaycastClipboard(request,async()=>({target,signal:targetAbort.signal,isCurrent:()=>true}),deps),/captured Paste target is no longer current/)
  assert.equal(f.log.some(item=>['write','activate','hide'].includes(item)),false)
  assert.equal(f.log.at(-1),'discard-target')
})

test('isolated own Paste preparation observes the original document without requiring it after focus returns', async () => {
  const f = fixture();let live = true
  const own = {isCurrent:()=>live,pasteClipboard:()=>{throw Error('Stale target must not paste')}}
  const deps = {bridge:f.bridge,isCurrent:()=>true,hide:()=>{f.log.push('hide')},prepareClipboard:async (_wire:string,current:()=>boolean) => {live=false;current();throw Error('Document guard did not reject')}}
  await assert.rejects(pastePreparedUserRaycastClipboard(request,own,deps),/captured Paste target is no longer current/)
  assert.deepEqual(f.log,[])
})

function fixture(overrides: Partial<UserRaycastPasteBridge> & { current?: () => boolean; wait?: () => Promise<void>; now?: () => number } = {}) {
  const log: string[] = [], prepared = Object.freeze({ clipboardReceipt: true }), preparedTarget = Object.freeze({ targetReceipt: true })
  let current = true, ready = true
  const bridge: UserRaycastPasteBridge = {
    pasteAbiVersion: 1,
    preparePasteTarget(wire) { log.push(`prepare-target:${wire}`); return preparedTarget },
    activatePasteTarget(receipt) { log.push('activate'); assert.equal(receipt, preparedTarget); return true },
    pasteTargetReady(receipt) { log.push('ready'); assert.equal(receipt, preparedTarget); return ready },
    commitPaste(receipt, isCurrent, write) {
      log.push('commit'); assert.equal(receipt, preparedTarget)
      if (!isCurrent()) return false
      log.push('post')
      if (!write()) return false
      log.push('input')
      return true
    },
    discardPasteTarget(receipt) { log.push('discard-target'); assert.equal(receipt, preparedTarget) },
    async prepare(wire) { log.push(`prepare:${wire}`); return prepared },
    write(receipt) { log.push('write'); assert.equal(receipt, prepared); return true },
    discard(receipt) { log.push('discard'); assert.equal(receipt, prepared) },
    ...overrides,
  }
  const readTarget = async (isCurrent: () => boolean, signal: AbortSignal) => {
    log.push('read-target')
    return { target, signal, isCurrent: () => current && isCurrent() }
  }
  const run = (value: unknown = request) => pastePreparedUserRaycastClipboard(value, readTarget, {
    bridge, isCurrent: overrides.current ?? (() => current), hide: () => { log.push('hide') },
    now: overrides.now ?? (() => 0), wait: overrides.wait ?? (async () => { log.push('wait'); ready = true }),
  })
  return { bridge, log, prepared, preparedTarget, run, setCurrent(value: boolean) { current = value }, setReady(value: boolean) { ready = value } }
}

test('paste preparation stays inert until the captured target is active, then commits once and discards both receipts', async () => {
  const f = fixture()
  f.setReady(false)
  await f.run()
  assert.deepEqual(f.log, [
    'read-target', `prepare-target:${JSON.stringify(target)}`, `prepare:${JSON.stringify(request)}`,
    'activate', 'ready', 'wait', 'ready', 'commit', 'post', 'write', 'input', 'hide', 'discard', 'discard-target',
  ])
})

test('invalid, clear, or concealed content is rejected before target reading or bridge work', async () => {
  for (const value of [null, { kind: 'clear' }, { ...request, concealed: true }, { kind: 'copy', content: { text: 'x', secret: 'extra' }, concealed: false }]) {
    const f = fixture()
    await assert.rejects(f.run(value), /Invalid Paste content/)
    assert.deepEqual(f.log, [])
  }
})

test('losing the action before target preparation or while waiting never writes, posts, or hides', async t => {
  await t.test('action is already stale', async () => {
    const f = fixture({ current: () => false })
    await assert.rejects(f.run(), /Paste is no longer current/)
    assert.deepEqual(f.log, [])
  })
  await t.test('action becomes stale during target activation wait', async () => {
    let live = true
    const f = fixture({ current: () => live, wait: async () => { f.log.push('wait'); live = false } })
    f.setReady(false)
    await assert.rejects(f.run(), /Paste is no longer current/)
    assert.equal(f.log.filter(item => item === 'ready').length, 1)
    assert.equal(f.log.includes('write'), false); assert.equal(f.log.includes('post'), false); assert.equal(f.log.includes('input'), false); assert.equal(f.log.includes('hide'), false)
    assert.ok(f.log.includes('discard')); assert.ok(f.log.includes('discard-target'))
  })
  await t.test('captured target is aborted during the wait', async () => {
    let targetSignal!: AbortSignal
    const f = fixture({ wait: async () => { f.log.push('wait'); targetAbort.abort() } })
    f.setReady(false)
    const targetAbort = new AbortController()
    await assert.rejects(pastePreparedUserRaycastClipboard(request, async (_isCurrent, signal) => {
      targetSignal = signal
      return { target, signal: AbortSignal.any([signal, targetAbort.signal]), isCurrent: () => true }
    }, { bridge: f.bridge, isCurrent: () => true, hide: () => { f.log.push('hide') }, now: () => 0, wait: async () => { f.log.push('wait'); targetAbort.abort() } }), /captured Paste target is no longer current/)
    assert.ok(targetSignal)
    assert.equal(f.log.filter(item => item === 'ready').length, 1)
    assert.equal(f.log.includes('write'), false); assert.equal(f.log.includes('post'), false); assert.equal(f.log.includes('input'), false); assert.equal(f.log.includes('hide'), false)
    assert.ok(f.log.includes('discard')); assert.ok(f.log.includes('discard-target'))
  })
})

test('activation refusal, readiness deadline and false commit report failure and discard receipts', async t => {
  await t.test('activation refused', async () => {
    const f = fixture({ activatePasteTarget: () => { f.log.push('activate'); return false } })
    await assert.rejects(f.run(), /could not be activated/)
    assert.equal(f.log.includes('write'), false); assert.equal(f.log.includes('hide'), false)
    assert.ok(f.log.includes('discard')); assert.ok(f.log.includes('discard-target'))
  })
  await t.test('target never becomes ready', async () => {
    let time = 0
    const f = fixture({ pasteTargetReady: () => { f.log.push('ready'); return false }, now: () => time, wait: async () => { f.log.push('wait'); time += 500 } })
    await assert.rejects(f.run(), /did not become active/)
    assert.equal(f.log.includes('write'), false); assert.equal(f.log.includes('hide'), false)
    assert.ok(f.log.includes('discard')); assert.ok(f.log.includes('discard-target'))
  })
  for (const delay of [999, 1000, 1001]) await t.test(`first sees focus after ${delay} ms`, async () => {
    let time = 0
    const f = fixture({ now: () => time, wait: async () => { time = delay; f.setReady(true) } })
    f.setReady(false)
    if (delay < 1000) await f.run()
    else await assert.rejects(f.run(), /did not become active/)
    assert.equal(f.log.filter(item => item === 'ready').length, delay < 1000 ? 2 : 1)
    const effects = f.log.filter(item => ['commit', 'write', 'input', 'hide'].includes(item))
    assert.deepEqual(effects, delay < 1000 ? ['commit', 'write', 'input', 'hide'] : [])
    assert.deepEqual(f.log.slice(-2), ['discard', 'discard-target'])
  })
  await t.test('focus reported by a query that finishes at the deadline is too late', async () => {
    let time = 0
    const f = fixture({ now: () => time, pasteTargetReady: () => { time = 1000; return true } })
    await assert.rejects(f.run(), /did not become active/)
    assert.equal(f.log.includes('commit'), false)
    assert.deepEqual(f.log.slice(-2), ['discard', 'discard-target'])
  })
  await t.test('commit refused', async () => {
    const f = fixture({ commitPaste: () => { f.log.push('commit'); return false } })
    await assert.rejects(f.run(), /Paste was not accepted/)
    assert.equal(f.log.includes('write'), false); assert.equal(f.log.includes('input'), false); assert.equal(f.log.includes('hide'), false)
    assert.ok(f.log.includes('discard')); assert.ok(f.log.includes('discard-target'))
  })
})

test('preparation rejection and cleanup failure still discard every acquired receipt', async t => {
  await t.test('clipboard preparation rejects after target receipt allocation', async () => {
    const f = fixture({ prepare: async () => { f.log.push('prepare-rejected'); throw Error('Fixture prepare refused') } })
    await assert.rejects(f.run(), /Fixture prepare refused/)
    assert.equal(f.log.includes('discard'), false)
    assert.ok(f.log.includes('discard-target'))
  })
  await t.test('clipboard cleanup throws but target cleanup still runs', async () => {
    const f = fixture({ discard: () => { f.log.push('discard'); throw Error('Fixture cleanup failure') } })
    await assert.rejects(f.run(), /Fixture cleanup failure/)
    assert.ok(f.log.includes('discard-target'))
  })
})

test('the real selection reader captures one inert target and clear invalidates that target lease', async () => {
  const queries: unknown[] = []
  const reader = createUserRaycastSelectedTextReader({
    helperPath: '/fixture/applications-helper', platform: 'darwin', ownProcessId: 99,
    query: async request => { queries.push(request); return target },
  })
  try {
    await reader.capture()
    const owned = reader.targetForSession('view')
    const selected = await owned(() => true, new AbortController().signal)
    assert.deepEqual(selected.target, target)
    assert.equal(selected.isCurrent(), true)
    assert.deepEqual(queries, [{ kind: 'selection-target', excludeProcessId: 99 }])
    reader.clear()
    assert.equal(selected.isCurrent(), false)
    await assert.rejects(owned(() => true, new AbortController().signal), /Selection is no longer current/)
    assert.deepEqual(queries, [{ kind: 'selection-target', excludeProcessId: 99 }])
  } finally { await reader.close() }
})

function preparedDispatch(
  kind: 'external' | 'workbench',
  dispatch: (write: () => boolean, current: () => boolean) => boolean,
  overrides: Partial<UserRaycastPasteBridge> = {},
) {
  const f = fixture({ commitPaste: (_receipt, current, write) => dispatch(write, current), ...overrides })
  let ownsDocument = true
  const own = {
    isCurrent: () => ownsDocument,
    pasteClipboard(write: () => boolean, current: () => boolean) { dispatch(write, current) },
  }
  const run = () => kind === 'external' ? f.run() : pastePreparedUserRaycastClipboard(request, own, {
    bridge: f.bridge, isCurrent: () => true, hide: () => { f.log.push('hide') },
  })
  return { ...f, run, retireDocument: () => { ownsDocument = false } }
}

for (const kind of ['external', 'workbench'] as const) {
  test('prepared Paste expires ' + kind + ' callbacks before discarding', async () => {
    let publish!: () => boolean, current!: () => boolean
    const f = preparedDispatch(kind, (write, live) => {
      publish = write; current = live
      assert.equal(live(), true)
      return write()
    }, { discard: () => { f.log.push('discard'); assert.equal(current(), false); assert.equal(publish(), false) } })
    await f.run()
    assert.equal(current(), false)
    assert.equal(publish(), false)
    assert.equal(f.log.filter(item => item === 'write').length, 1)
    assert.deepEqual(f.log.filter(item => ['write', 'hide', 'discard'].includes(item)), ['write', 'hide', 'discard'])
  })

  test('prepared Paste revokes an unused ' + kind + ' callback after a throwing dispatch', async () => {
    let publish!: () => boolean, current!: () => boolean
    const f = preparedDispatch(kind, (write, live) => {
      publish = write; current = live
      throw Error('Fixture dispatch failed')
    })
    await assert.rejects(f.run(), /Fixture dispatch failed/)
    assert.equal(publish(), false)
    assert.equal(current(), false)
    assert.equal(f.log.includes('write') || f.log.includes('hide'), false)
    assert.equal(f.log.filter(item => item === 'discard').length, 1)
    assert.equal(f.log.includes('discard-target'), kind === 'external')
  })

  test('prepared Paste rejects ' + kind + ' dispatch that skips publication', async () => {
    const f = preparedDispatch(kind, () => true)
    await assert.rejects(f.run(), /Paste was not accepted/)
    assert.equal(f.log.includes('write') || f.log.includes('hide'), false)
    assert.equal(f.log.filter(item => item === 'discard').length, 1)
  })

  test('prepared Paste limits ' + kind + ' publication to a single attempt even on reentry', async () => {
    let publish!: () => boolean, attempts = 0
    const f = preparedDispatch(kind, write => {
      publish = write
      assert.equal(write(), true)
      assert.equal(write(), false)
      return true
    }, { write: () => {
      if (++attempts === 1) assert.equal(publish(), false)
      return true
    } })
    await f.run()
    assert.equal(attempts, 1)
    assert.equal(f.log.includes('hide'), true)
  })

  test('prepared Paste refuses ' + kind + ' success after a rejected write', async () => {
    let attempts = 0
    const f = preparedDispatch(kind, write => {
      assert.equal(write(), false)
      return true
    }, { write: () => { attempts++; return false } })
    await assert.rejects(f.run(), /Paste was not accepted/)
    assert.equal(attempts, 1)
    assert.equal(f.log.includes('hide'), false)
    assert.equal(f.log.filter(item => item === 'discard').length, 1)
  })
}

test('prepared Paste rechecks the original workbench document immediately before writing', async () => {
  let reportedCurrent: boolean | undefined
  const f = preparedDispatch('workbench', (write, current) => {
    f.retireDocument()
    reportedCurrent = current()
    return write()
  })
  await assert.rejects(f.run(), /captured Paste target is no longer current/)
  assert.equal(reportedCurrent, false)
  assert.deepEqual(f.log.slice(1), ['discard'])
})

test('prepared Paste allows the workbench to release focus after publishing', async () => {
  const f = preparedDispatch('workbench', write => {
    const accepted = write()
    f.retireDocument()
    return accepted
  })
  await f.run()
  assert.deepEqual(f.log.slice(1), ['write', 'hide', 'discard'])
})
