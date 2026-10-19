import assert from 'node:assert/strict'
import { test } from 'node:test'
import { UserRaycastDeepLinkQueue, USER_RAYCAST_DEEP_LINK_PENDING_LIMIT } from '../src/user-raycast-deep-link-queue.ts'

const link = (name: string, query = '') => `tockteam://extensions/Studio/tools/${name}${query}`

test('own links wait for Desktop readiness and open in arrival order without retaining foreign URLs', async () => {
  let ready = false
  const opened: string[] = [], failures: boolean[] = []
  const queue = new UserRaycastDeepLinkQueue({ ready: () => ready,
    open: async intent => { opened.push(intent.name); assert.equal(Object.isFrozen(intent), true) },
    fail: async signal => { failures.push(signal.aborted) },
  })
  try {
    assert.equal(queue.offer('https://example.invalid'), false)
    assert.equal(queue.offer('raycast://extensions/creator/extension/foreign'), false)
    assert.equal(queue.offer('tockteam://extensions/creator/extension/first'), true)
    assert.equal(queue.offer('tockteam://extensions/creator/extension/second'), true)
    await queue.flush(); assert.deepEqual(opened, [])
    ready = true; await queue.flush()
    assert.deepEqual(opened, ['first', 'second']); assert.deepEqual(failures, [])
    await queue.flush(); assert.deepEqual(opened, ['first', 'second'])
  } finally { queue.cancel() }
})

test('a not-ready flood is capped at sixteen opens and coalesces overflow into one generic failure', async () => {
  let ready = false
  const opened: string[] = [], failures: AbortSignal[] = []
  const queue = new UserRaycastDeepLinkQueue({ ready: () => ready,
    open: async intent => { opened.push(intent.name) },
    fail: async signal => { failures.push(signal) },
  })
  try {
    for (let index = 0; index < USER_RAYCAST_DEEP_LINK_PENDING_LIMIT + 7; index++) assert.equal(queue.offer(link(`item${index}`)), true)
    await queue.flush()
    assert.deepEqual(opened, [])
    ready = true; await queue.flush()
    assert.equal(opened.length, USER_RAYCAST_DEEP_LINK_PENDING_LIMIT)
    assert.deepEqual(opened, Array.from({ length: USER_RAYCAST_DEEP_LINK_PENDING_LIMIT }, (_, index) => `item${index}`))
    assert.equal(failures.length, 1)
    assert.equal(failures[0]?.aborted, false)
  } finally { queue.cancel() }
})

test('invalid owned links coalesce into one failure while foreign schemes remain unconsumed', async () => {
  const failures: AbortSignal[] = []
  const queue = new UserRaycastDeepLinkQueue({ ready: () => true,
    open: async () => assert.fail('Invalid or foreign links must not open'),
    fail: async signal => { failures.push(signal) },
  })
  try {
    assert.equal(queue.offer('raycast://extensions/Studio/tools/foreign'), false)
    assert.equal(queue.offer('https://example.invalid/path'), false)
    for (const value of ['tockteam:', 'tockteam://unknown/path', 'tockteam://extensions/Studio/tools/%ZZ']) assert.equal(queue.offer(value), true)
    await queue.flush()
    assert.equal(failures.length, 1)
    assert.equal(failures[0]?.aborted, false)
  } finally { queue.cancel() }
})

test('a flood during an active open counts that open toward the same sixteen-item bound', async () => {
  const entered = Promise.withResolvers<void>(), gate = Promise.withResolvers<void>()
  const opened: string[] = [], failures: AbortSignal[] = []
  let active = 0, maximumActive = 0
  const queue = new UserRaycastDeepLinkQueue({ ready: () => true,
    open: async intent => {
      active++; maximumActive = Math.max(maximumActive, active); opened.push(intent.name)
      if (intent.name === 'active') { entered.resolve(); await gate.promise }
      active--
    },
    fail: async signal => { failures.push(signal) },
  })
  try {
    queue.offer(link('active')); await entered.promise
    for (let index = 0; index < USER_RAYCAST_DEEP_LINK_PENDING_LIMIT + 4; index++) queue.offer(link(`queued${index}`))
    gate.resolve(); await queue.flush()
    assert.equal(opened.length, USER_RAYCAST_DEEP_LINK_PENDING_LIMIT)
    assert.equal(opened[0], 'active')
    assert.equal(opened.at(-1), 'queued14')
    assert.equal(failures.length, 1)
    assert.equal(maximumActive, 1)
  } finally { gate.resolve(); queue.cancel() }
})

test('readiness stopping during a pump preserves the rest until an explicit later flush', async () => {
  let ready = true
  const entered = Promise.withResolvers<void>(), gate = Promise.withResolvers<void>()
  const opened: string[] = []
  const queue = new UserRaycastDeepLinkQueue({ ready: () => ready,
    open: async intent => { opened.push(intent.name); if (intent.name === 'first') { entered.resolve(); await gate.promise; ready = false } },
    fail: async () => assert.fail('No link should fail'),
  })
  try {
    queue.offer(link('first')); queue.offer(link('second')); await entered.promise
    gate.resolve(); await queue.flush()
    assert.deepEqual(opened, ['first'])
    ready = true; await queue.flush()
    assert.deepEqual(opened, ['first', 'second'])
  } finally { gate.resolve(); queue.cancel() }
})

test('open and failure display errors do not strand later requests or expose the original error', async () => {
  const opened: string[] = [], failures: unknown[][] = []
  const queue = new UserRaycastDeepLinkQueue({ ready: () => true,
    open: async intent => { opened.push(intent.name); if (intent.name === 'broken') throw new Error('private command details') },
    fail: async (...args: unknown[]) => { failures.push(args); throw new Error('display unavailable') },
  })
  try {
    queue.offer(link('broken')); queue.offer(link('continues'))
    await queue.flush()
    assert.deepEqual(opened, ['broken', 'continues'])
    assert.equal(failures.length, 1)
    assert.equal(failures[0]?.length, 1)
    assert.ok(failures[0]?.[0] instanceof AbortSignal)
  } finally { queue.cancel() }
})

test('cancel aborts active work and drops old queued links while allowing a later offer', async () => {
  const entered = Promise.withResolvers<AbortSignal>(), opened: string[] = [], failures: boolean[] = []
  const queue = new UserRaycastDeepLinkQueue({ ready: () => true,
    open: async (intent, signal) => {
      opened.push(intent.name)
      if (intent.name === 'active') {
        entered.resolve(signal)
        await new Promise<void>((_resolve, reject) => signal.addEventListener('abort', () => reject(new Error('cooperatively stopped')), { once: true }))
      }
    },
    fail: async signal => { failures.push(signal.aborted) },
  })
  try {
    queue.offer(link('active')); queue.offer(link('old-queued'))
    const signal = await entered.promise
    queue.cancel()
    assert.equal(signal.aborted, true)
    queue.offer(link('later'))
    await queue.flush()
    assert.deepEqual(opened, ['active', 'later'])
    assert.deepEqual(failures, [])
  } finally { queue.cancel() }
})

test('queued arguments and fallback text are copied and frozen before open, with failures receiving no raw error', async () => {
  const delivered: unknown[] = [], failures: unknown[][] = []
  const query = `?arguments=${encodeURIComponent(JSON.stringify({ query: '  雪 + tea  ' }))}&fallbackText=${encodeURIComponent('  原样保留  ')}`
  const queue = new UserRaycastDeepLinkQueue({ ready: () => true,
    open: async (intent, signal) => {
      delivered.push(intent)
      assert.equal(Object.isFrozen(intent), true)
      assert.equal(Object.isFrozen(intent.arguments), true)
      assert.equal(intent.arguments?.query, '  雪 + tea  ')
      assert.equal(intent.fallbackText, '  原样保留  ')
      assert.equal(signal.aborted, false)
      throw new Error('must be consumed')
    },
    fail: async (...args: unknown[]) => { failures.push(args) },
  })
  try {
    queue.offer(link('run', query)); await queue.flush()
    assert.equal(delivered.length, 1)
    assert.equal(failures.length, 1)
    assert.equal(failures[0]?.length, 1)
  } finally { queue.cancel() }
})

test('background request failures carry only a non-focusing disposition and no private error', async () => {
  const failures: unknown[][] = []
  const queue = new UserRaycastDeepLinkQueue({ ready: () => true, open: async () => { throw Error('private background error') },
    fail: async (...args: unknown[]) => { failures.push(args) },
  })
  try {
    queue.offer(link('background', '?launchType=background')); await queue.flush()
    assert.equal(failures.length, 1); assert.equal(failures[0]?.length, 2)
    assert.ok(failures[0]?.[0] instanceof AbortSignal); assert.equal(failures[0]?.[1], true)
  } finally { queue.cancel() }
})
