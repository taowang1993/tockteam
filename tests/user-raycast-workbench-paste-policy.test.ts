import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { PreparedClipboardBridge } from '../src/user-raycast-mac-clipboard.ts'
import { pastePreparedUserRaycastClipboard, type UserRaycastPasteTarget } from '../src/user-raycast-paste.ts'

const textRequest = Object.freeze({ kind: 'copy', content: Object.freeze({ text: 'Paste 李\n' }), concealed: false })
const receipt = Object.freeze({ prepared: true })

function fixture(options: {
  current?: () => boolean
  prepare?: PreparedClipboardBridge['prepare']
  write?: PreparedClipboardBridge['write']
  discard?: PreparedClipboardBridge['discard']
  paste?: (write: () => boolean, isCurrent: () => boolean) => void
  hide?: () => void
  signal?: AbortSignal
} = {}) {
  const calls: string[] = [], writes: unknown[] = []
  let live = true
  const bridge: PreparedClipboardBridge = {
    async prepare(wire) { calls.push(`prepare:${wire}`); return options.prepare ? options.prepare(wire) : receipt },
    write(prepared) { calls.push('write'); writes.push(prepared); return options.write ? options.write(prepared) : true },
    discard(prepared) { calls.push('discard'); if (options.discard) options.discard(prepared) },
  }
  const target: UserRaycastPasteTarget = {
    pasteClipboard(write, isCurrent) {
      calls.push('target')
      if (options.paste) return options.paste(write, isCurrent)
      assert.equal(isCurrent(), true)
      assert.equal(write(), true)
    },
  }
  const run = (value: unknown = textRequest) => pastePreparedUserRaycastClipboard(value, target, {
    bridge, isCurrent: options.current ?? (() => live), hide: () => { calls.push('hide'); options.hide?.() },
    ...(options.signal ? { signal: options.signal } : {}),
  })
  return { bridge, calls, live: (value: boolean) => { live = value }, run, writes }
}

test('workbench Paste prepares inert text, HTML and file data before dispatching the captured target', async () => {
  for (const request of [
    textRequest,
    Object.freeze({ kind: 'copy', content: Object.freeze({ text: 'rich text', html: '<p>rich</p>' }), concealed: false }),
    Object.freeze({ kind: 'copy', content: Object.freeze({ file: '/tmp/paste-fixture.txt' }), concealed: false }),
  ]) {
    const f = fixture()
    await f.run(request)
    assert.deepEqual(f.calls, [`prepare:${JSON.stringify(request)}`, 'target', 'write', 'hide', 'discard'])
    assert.deepEqual(f.writes, [receipt])
  }
})

test('clear and concealed paste requests are rejected before preparation', async () => {
  for (const request of [{ kind: 'clear' }, { ...textRequest, concealed: true }]) {
    const f = fixture()
    await assert.rejects(f.run(request), /Invalid Paste content/)
    assert.deepEqual(f.calls, [])
  }
})

test('staleness or abort during inert preparation prevents target dispatch and discards the prepared receipt', async t => {
  await t.test('currentness revoked while preparation is pending', async () => {
    let release!: (value: unknown) => void, started!: () => void
    const ready = new Promise<void>(resolve => { started = resolve })
    const f = fixture({ prepare: wire => { void wire; started(); return new Promise(resolve => { release = resolve }) } })
    const pending = f.run()
    await ready; f.live(false); release(receipt)
    await assert.rejects(pending, /Paste is no longer current/)
    assert.deepEqual(f.calls.slice(1), ['discard'])
    assert.deepEqual(f.writes, [])
  })
  await t.test('signal aborted while preparation is pending', async () => {
    const abort = new AbortController()
    let release!: (value: unknown) => void, started!: () => void
    const ready = new Promise<void>(resolve => { started = resolve })
    const f = fixture({ signal: abort.signal, prepare: wire => { void wire; started(); return new Promise(resolve => { release = resolve }) } })
    const pending = f.run()
    await ready; abort.abort(); release(receipt)
    await assert.rejects(pending, /Paste is no longer current/)
    assert.deepEqual(f.calls.slice(1), ['discard'])
    assert.deepEqual(f.writes, [])
  })
})

test('a rejected prepare has no receipt to discard', async () => {
  const f = fixture({ prepare: async () => { throw Error('Clipboard preparation failed') } })
  await assert.rejects(f.run(), /Clipboard preparation failed/)
  assert.equal(f.calls.at(-1), `prepare:${JSON.stringify(textRequest)}`)
  assert.deepEqual(f.writes, [])
  assert.equal(f.calls.includes('discard'), false)
})

test('the captured target handles a refused write without hiding the workbench', async () => {
  const f = fixture({ write: () => false, paste: write => { if (!write()) throw Error('Captured target refused clipboard publication') } })
  await assert.rejects(f.run(), /refused clipboard publication/)
  assert.equal(f.calls.includes('hide'), false)
  assert.equal(f.calls.at(-1), 'discard')
})

test('target, hide and discard failures preserve cleanup behavior', async t => {
  await t.test('target throws', async () => {
    const f = fixture({ paste: () => { throw Error('Captured target failed') } })
    await assert.rejects(f.run(), /Captured target failed/)
    assert.equal(f.calls.includes('hide'), false)
    assert.equal(f.calls.at(-1), 'discard')
  })
  await t.test('hide throws after accepted target dispatch', async () => {
    const f = fixture({ hide: () => { throw Error('Workbench hide failed') } })
    await assert.rejects(f.run(), /Workbench hide failed/)
    assert.deepEqual(f.calls.slice(-2), ['hide', 'discard'])
  })
  await t.test('discard throws during cleanup', async () => {
    const f = fixture({ discard: () => { throw Error('Clipboard discard failed') } })
    await assert.rejects(f.run(), /Clipboard discard failed/)
    assert.deepEqual(f.calls.slice(-2), ['hide', 'discard'])
  })
})

test('revoking currentness after target return prevents hiding the workbench', async () => {
  const f = fixture({ paste: write => { assert.equal(write(), true); f.live(false) } })
  await assert.rejects(f.run(), /Paste is no longer current/)
  assert.deepEqual(f.writes, [receipt])
  assert.equal(f.calls.includes('hide'), false)
  assert.equal(f.calls.at(-1), 'discard')
})

test('the target cannot use a previously captured write callback after its authority changes', async () => {
  const f = fixture({ paste: (write, current) => { assert.equal(current(), true); f.live(false); assert.equal(current(), false); write() } })
  await assert.rejects(f.run(), /Paste is no longer current/)
  assert.deepEqual(f.writes, [])
  assert.equal(f.calls.includes('hide'), false)
  assert.equal(f.calls.at(-1), 'discard')
})
