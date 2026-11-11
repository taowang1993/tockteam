import assert from 'node:assert/strict'
import { test } from 'node:test'
import { publishPreparedUserRaycastClipboard } from '../src/user-raycast-mac-clipboard.ts'
import { withIsolatedUserRaycastClipboardPreparation } from '../src/user-raycast-mac-clipboard.ts'

type Bridge = Parameters<typeof publishPreparedUserRaycastClipboard>[2]

test('file preparation holds the original native receipt through isolated conversion and attaches only its TIFF', async () => {
  const calls: string[] = [], receipt = {}, image = Buffer.from([73,73,42,0,8,0,0,0])
  const bridge = { prepare: async () => { calls.push('reference'); return receipt }, attachPreparedImage: (value: unknown, bytes: Buffer) => { assert.equal(value,receipt);assert.equal(bytes,image);calls.push('attach') }, write: (value: unknown) => { assert.equal(value,receipt);calls.push('write');return true }, discard: (value: unknown) => { assert.equal(value,receipt);calls.push('discard') } }
  const preparer = { runPreparation: <T>(work: (isOpen: () => boolean) => Promise<T>) => work(() => true), prepareImage: async () => { calls.push('isolated');return image }, discardAfterCleanup: (discard: () => void) => discard() }
  const wire = '{"kind":"copy","content":{"file":"/fixture/image"},"concealed":true}'
  assert.equal(await withIsolatedUserRaycastClipboardPreparation(bridge, preparer, () => true, (prepare, current) =>
    publishPreparedUserRaycastClipboard(wire, current, { ...bridge, prepare })), true)
  assert.deepEqual(calls,['reference','isolated','attach','write','discard'])
})

test('prepared clipboard writes refuse initial staleness without preparing or publishing', async () => {
  const calls: string[] = []
  const bridge: Bridge = {
    prepare: async wire => { calls.push(`prepare:${wire}`); return { token: 'prepared' } },
    write: prepared => { calls.push(`write:${JSON.stringify(prepared)}`); return true },
    discard: prepared => { calls.push(`discard:${JSON.stringify(prepared)}`) },
  }

  await assert.rejects(publishPreparedUserRaycastClipboard('{"kind":"clear"}', () => false, bridge), /no longer current/)
  assert.deepEqual(calls, [])
})

test('a prepared clipboard write publishes once, returns native acceptance, and always discards its handle', async () => {
  const calls: string[] = [], prepared = Object.freeze({ token: 'one-shot' })
  const bridge: Bridge = {
    prepare: async wire => { calls.push(`prepare:${wire}`); return prepared },
    write: value => { calls.push('write'); assert.equal(value, prepared); return true },
    discard: value => { calls.push('discard'); assert.equal(value, prepared) },
  }

  assert.equal(await publishPreparedUserRaycastClipboard('{"kind":"clear"}', () => true, bridge), true)
  assert.deepEqual(calls, ['prepare:{"kind":"clear"}', 'write', 'discard'])
})

test('staleness after deferred preparation discards without publishing and a fresh request can recover', async () => {
  let prepared!: (value: unknown) => void
  let preparationStarted!: () => void
  const started = new Promise<void>(resolve => { preparationStarted = resolve })
  const delayed = new Promise<unknown>(resolve => { prepared = resolve })
  const calls: string[] = [], handle = Object.freeze({ token: 'late' })
  let current = true
  const bridge: Bridge = {
    prepare: async wire => {
      calls.push(`prepare:${wire}`)
      if (calls.length === 1) { preparationStarted(); return delayed }
      return Object.freeze({ token: 'fresh' })
    },
    write: value => { calls.push(`write:${JSON.stringify(value)}`); return true },
    discard: value => calls.push(`discard:${JSON.stringify(value)}`),
  }

  const stale = publishPreparedUserRaycastClipboard('{"kind":"copy","content":{"text":"old"},"concealed":false}', () => current, bridge)
  await started
  assert.deepEqual(calls, ['prepare:{"kind":"copy","content":{"text":"old"},"concealed":false}'], 'Native publication waits for preparation to settle')
  current = false
  prepared(handle)
  await assert.rejects(stale, /no longer current/)
  assert.deepEqual(calls, [
    'prepare:{"kind":"copy","content":{"text":"old"},"concealed":false}',
    'discard:{"token":"late"}',
  ])

  current = true
  assert.equal(await publishPreparedUserRaycastClipboard('{"kind":"clear"}', () => current, bridge), true)
  assert.deepEqual(calls.slice(2), [
    'prepare:{"kind":"clear"}',
    'write:{"token":"fresh"}',
    'discard:{"token":"fresh"}',
  ])
})

test('native refusal or currentness errors reject while discarding the prepared handle', async t => {
  await t.test('native false', async () => {
    const calls: string[] = [], prepared = { token: 'refused' }
    const bridge: Bridge = {
      prepare: async () => prepared,
      write: () => { calls.push('write'); return false },
      discard: value => { calls.push('discard'); assert.equal(value, prepared) },
    }

    await assert.rejects(publishPreparedUserRaycastClipboard('{"kind":"clear"}', () => true, bridge), /accept|write|clipboard/i)
    assert.deepEqual(calls, ['write', 'discard'])
  })

  await t.test('currentness predicate throws after preparation', async () => {
    const calls: string[] = [], prepared = { token: 'guard' }, guardError = Error('currentness unavailable')
    let checks = 0
    const bridge: Bridge = {
      prepare: async () => prepared,
      write: () => { calls.push('write'); return true },
      discard: value => { calls.push('discard'); assert.equal(value, prepared) },
    }

    await assert.rejects(publishPreparedUserRaycastClipboard('{"kind":"clear"}', () => { if (++checks > 1) throw guardError; return true }, bridge), error => error === guardError)
    assert.deepEqual(calls, ['discard'])
  })

  await t.test('native write throws and still discards its prepared handle', async () => {
    const calls: string[] = [], prepared = { token: 'write-error' }, writeError = Error('native write failed')
    const bridge: Bridge = {
      prepare: async () => prepared,
      write: () => { calls.push('write'); throw writeError },
      discard: value => { calls.push('discard'); assert.equal(value, prepared) },
    }

    await assert.rejects(publishPreparedUserRaycastClipboard('{"kind":"clear"}', () => true, bridge), error => error === writeError)
    assert.deepEqual(calls, ['write', 'discard'])
  })

  await t.test('staleness after native acceptance rejects without replay and discards', async () => {
    const calls: string[] = [], prepared = { token: 'accepted-but-stale' }
    let current = true
    const bridge: Bridge = {
      prepare: async () => prepared,
      write: value => { calls.push('write'); assert.equal(value, prepared); current = false; return true },
      discard: value => { calls.push('discard'); assert.equal(value, prepared) },
    }

    await assert.rejects(publishPreparedUserRaycastClipboard('{"kind":"clear"}', () => current, bridge), /no longer current/)
    assert.deepEqual(calls, ['write', 'discard'])
  })

  await t.test('preparation failure has no handle to discard', async () => {
    const calls: string[] = [], preparationError = Error('bridge preparation failed')
    const bridge: Bridge = {
      prepare: async () => { calls.push('prepare'); throw preparationError },
      write: () => { calls.push('write'); return true },
      discard: () => { calls.push('discard') },
    }

    await assert.rejects(publishPreparedUserRaycastClipboard('{"kind":"clear"}', () => true, bridge), error => error === preparationError)
    assert.deepEqual(calls, ['prepare'])
  })
})
