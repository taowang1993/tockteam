import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createUserRaycastMarkdownImageResources } from '../src/user-raycast-markdown-image-resources.ts'
import { userRaycastMarkdownImageTarget } from '../src/user-raycast-markdown-image.ts'
import { userRaycastImageResourceTarget } from '../src/user-raycast-image-resource-target.ts'
import type { UserRaycastImageTarget } from '../src/user-raycast-image-resource-target.ts'
import { fileIconPNG } from './fixtures/user-raycast-file-icon.ts'

const fileTarget = (path: string): UserRaycastImageTarget => userRaycastImageResourceTarget({ fileIcon: path }, '/not-read').target
const remoteTarget = (path: string): UserRaycastImageTarget => userRaycastMarkdownImageTarget(`https://image.invalid/${path}`)!
const svgTarget = (color: string): UserRaycastImageTarget => userRaycastMarkdownImageTarget(`data:image/svg+xml;base64,${Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="2" height="2"><rect width="2" height="2" fill="${color}"/></svg>`).toString('base64')}`)!
const waitFor = async (check: () => boolean): Promise<void> => {
  for (let attempt = 0; attempt < 200 && !check(); attempt++) await new Promise(resolve => setTimeout(resolve, 2))
  assert.ok(check(), 'Expected image-resource condition did not settle')
}
const fetchAdapter = (fetch: (url: string, init: RequestInit) => Promise<Response>): typeof globalThis.fetch => fetch as typeof globalThis.fetch

test('a transient FileIcon lease resolves through the document pool without retiring committed resources', async () => {
  const document = userRaycastMarkdownImageTarget(fileIconPNG)!
  const requested = userRaycastImageResourceTarget({ fileIcon: '/Applications/Example.app' }, '/not-read').target
  let calls = 0
  const resources = createUserRaycastMarkdownImageResources('/not-read', () => {}, {
    fileIcon: async path => { calls++; assert.equal(path, '/Applications/Example.app'); return fileIconPNG },
  })
  try {
    resources.read(document)
    resources.commit([document])
    assert.equal(resources.read(document).status, 'ready')

    const controller = new AbortController()
    const leased = await resources.resolve([requested], controller.signal)

    assert.deepEqual(leased, [{ status: 'ready', source: fileIconPNG }])
    assert.equal(calls, 1, 'A transient FileIcon request is resolved once')
    assert.deepEqual(resources.read(document), { status: 'ready', source: fileIconPNG }, 'The active document resource remains committed after the lease settles')
  } finally { resources.close() }
})

test('a pending lease survives a document rerender and releases without retiring the new document', async () => {
  let finish!: (value: string) => void, calls = 0, aborted = false
  const resources = createUserRaycastMarkdownImageResources('/not-read', () => {}, { fileIcon: async (_path, signal) => {
    calls++; signal.addEventListener('abort', () => { aborted = true }, { once: true })
    return await new Promise<string>(resolve => { finish = resolve })
  } })
  const firstDocument = svgTarget('#111111'), nextDocument = svgTarget('#222222')
  const transient = fileTarget('/Applications/Leased.app'), controller = new AbortController()
  try {
    resources.read(firstDocument); resources.commit([firstDocument])
    const pending = resources.resolve([transient], controller.signal)
    await waitFor(() => calls === 1)
    resources.read(nextDocument); resources.commit([nextDocument])
    assert.equal(aborted, false, 'A document replacement preserves a target still owned by a live lease')
    finish(fileIconPNG)
    assert.deepEqual(await pending, [{ status: 'ready', source: fileIconPNG }])
    assert.equal(resources.read(nextDocument).status, 'ready', 'Lease release preserves the replacement document resource')
  } finally { resources.close() }
})

test('two callers share one target lookup and canceling one lease preserves the other', async () => {
  let finish!: (value: string) => void, calls = 0, underlyingAborted = false
  const resources = createUserRaycastMarkdownImageResources('/not-read', () => {}, { fileIcon: async (_path, signal) => {
    calls++; signal.addEventListener('abort', () => { underlyingAborted = true }, { once: true })
    return await new Promise<string>(resolve => { finish = resolve })
  } })
  const target = fileTarget('/Applications/Shared.app'), first = new AbortController(), second = new AbortController()
  try {
    const abandoned = resources.resolve([target], first.signal)
    const abandonedResult = abandoned.then(value => ({ value }), error => ({ error }))
    const retained = resources.resolve([target], second.signal)
    await waitFor(() => calls === 1)
    first.abort()
    const abandonedSettled = await abandonedResult
    assert.ok('error' in abandonedSettled)
    assert.match(String(abandonedSettled.error), /current|retired/i)
    assert.equal(underlyingAborted, false, 'A remaining lease keeps the shared provider request alive')
    finish(fileIconPNG)
    assert.deepEqual(await retained, [{ status: 'ready', source: fileIconPNG }])
    assert.equal(calls, 1)
  } finally { resources.close() }
})

test('pre-abort, clear, and close settle transient readers even when an adapter ignores cancellation', async () => {
  let calls = 0, aborts = 0
  const options = { fileIcon: async (_path: string, signal: AbortSignal) => {
    calls++; signal.addEventListener('abort', () => { aborts++ }, { once: true })
    return await new Promise<string>(() => {})
  } }
  const first = createUserRaycastMarkdownImageResources('/not-read', () => {}, options)
  const preAborted = new AbortController(); preAborted.abort()
  try {
    await assert.rejects(first.resolve([fileTarget('/Applications/PreAborted.app')], preAborted.signal), /current/i)
    assert.equal(calls, 0, 'A pre-aborted lease starts no work')
  } finally { first.close() }

  for (const retire of ['clear', 'close'] as const) {
    const resources = createUserRaycastMarkdownImageResources('/not-read', () => {}, options)
    const controller = new AbortController()
    try {
      const pending = resources.resolve([fileTarget(`/Applications/${retire}.app`)], controller.signal)
      await waitFor(() => calls === (retire === 'clear' ? 1 : 2))
      const result = pending.then(value => ({ value }), error => ({ error }))
      resources[retire]()
      const settled = await result
      assert.ok('error' in settled)
      assert.match(String(settled.error), /retired|current/i, `${retire} rejects its pending lease`)
      assert.ok(controller.signal.aborted === false, 'Pool retirement does not mutate the caller-owned signal')
      assert.ok(aborts > 0, 'Pool retirement aborts its owned provider signal')
    } finally { resources.close() }
  }
})

test('remote and FileIcon work share four flights and eight pending lease slots', async () => {
  const remote: Array<{ signal: AbortSignal; finish: (value: Response) => void }> = []
  const icons: Array<{ signal: AbortSignal; finish: (value: string) => void }> = []
  const resources = createUserRaycastMarkdownImageResources('/not-read', () => {}, {
    fetch: fetchAdapter((_url, init) => new Promise(resolve => remote.push({ signal: init.signal!, finish: resolve }))),
    fileIcon: async (_path, signal) => new Promise(resolve => icons.push({ signal, finish: resolve })),
  })
  const docs = [remoteTarget('doc-a.png'), remoteTarget('doc-b.png')]
  const transient = Array.from({ length: 8 }, (_, index) => fileTarget(`/Applications/Lease-${index}.app`))
  const controllers = transient.map(() => new AbortController())
  let leases: Promise<unknown>[] = []
  try {
    docs.forEach(target => resources.read(target)); resources.commit(docs)
    leases = transient.map((target, index) => resources.resolve([target], controllers[index]!.signal))
    await waitFor(() => remote.length + icons.length === 4)
    assert.equal(remote.length + icons.length, 4, 'Markdown and FileIcon reads use the same four-flight pool')
    await assert.rejects(resources.resolve([fileTarget('/Applications/Ninth.app')], new AbortController().signal), /busy/i)
    assert.equal(remote.length + icons.length, 4, 'The ninth pending lease cannot queue extra work')
  } finally {
    for (const controller of controllers) controller.abort()
    resources.close()
    await Promise.allSettled(leases)
  }
})

test('shared target-count and target-byte saturation do not enqueue extra FileIcon work', async () => {
  const exercise = async (targets: UserRaycastImageTarget[], label: string): Promise<void> => {
    const signals: AbortSignal[] = []
    const resources = createUserRaycastMarkdownImageResources('/not-read', () => {}, { fileIcon: async (_path, signal) => {
      signals.push(signal); return await new Promise<string>(() => {})
    } })
    const controller = new AbortController()
    try {
      const pending = resources.resolve(targets, controller.signal)
      const result = pending.then(value => ({ value }), error => ({ error }))
      await waitFor(() => signals.length === 4)
      const overflowPath = label === 'target-byte' ? `/Applications/Outside-${'y'.repeat(1100)}.app` : `/Applications/Outside-${label}.app`
      const extra = await resources.resolve([fileTarget(overflowPath)], new AbortController().signal)
      assert.deepEqual(extra, [{ status: 'unavailable' }], `${label} overflow fails closed`)
      assert.equal(signals.length, 4, `${label} overflow does not create queued provider work`)
      controller.abort()
      assert.ok('error' in await result)
      assert.ok(signals.every(signal => signal.aborted))
    } finally { resources.close(); controller.abort() }
  }
  await exercise(Array.from({ length: 256 }, (_, index) => fileTarget(`/Applications/${index}.app`)), 'target-count')
  await exercise(Array.from({ length: 240 }, (_, index) => fileTarget(`/Applications/${String(index).padStart(3, '0')}-${'x'.repeat(1100)}.app`)), 'target-byte')
})

test('transient image leases share the document work budget and stop queued downloads after exhaustion', async () => {
  const body = `<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12"><text>${'x'.repeat(48_000)}</text></svg>`
  let requests = 0
  const resources = createUserRaycastMarkdownImageResources('/not-read', () => {}, {
    fetch: fetchAdapter(async () => { requests++; return new Response(body) }),
  })
  const targets = Array.from({ length: 12 }, (_, index) => remoteTarget(`large-${index}.svg`))
  const document = remoteTarget('committed-large.svg')
  try {
    resources.read(document); resources.commit([document])
    await waitFor(() => resources.read(document).status === 'ready')
    const result = await resources.resolve(targets, new AbortController().signal)
    assert.ok(requests > 0 && requests < targets.length && requests <= 6, `Shared work budget bounds transient fetches, saw ${requests}`)
    assert.ok(result.some(value => value.status === 'ready'))
    assert.ok(result.some(value => value.status === 'unavailable'), 'Work-budget excess is returned as unavailable')
    assert.equal(resources.read(document).status, 'ready')
  } finally { resources.close() }
})

test('transient ready artwork shares the retained-byte budget with the active document pool', async () => {
  const body = `<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12"><text>${'x'.repeat(20_000)}</text></svg>`
  let requests = 0
  const resources = createUserRaycastMarkdownImageResources('/not-read', () => {}, {
    fetch: fetchAdapter(async () => { requests++; return new Response(body) }),
  })
  const targets = Array.from({ length: 12 }, (_, index) => remoteTarget(`retained-${index}.svg`))
  const document = remoteTarget('committed-retained.svg')
  try {
    resources.read(document); resources.commit([document])
    await waitFor(() => resources.read(document).status === 'ready')
    const result = await resources.resolve(targets, new AbortController().signal)
    const ready = result.filter((value): value is { status: 'ready'; source: string } => value.status === 'ready')
    const documentImage = resources.read(document)
    assert.ok(documentImage.status === 'ready')
    const retained = ready.reduce((total, value) => total + Buffer.byteLength(value.source), Buffer.byteLength(documentImage.source))
    assert.ok(ready.length > 0 && ready.length < targets.length, `Retained-byte allowance admits a bounded subset, saw ${ready.length}`)
    assert.ok(retained <= 256 * 1024)
    assert.ok(result.some(value => value.status === 'unavailable'))
    assert.equal(requests, targets.length + 1, 'Retention saturation does not prevent bounded fetches already admitted to the shared pool')
  } finally { resources.close() }
})

test('a transient reader settles when its original queued-resource deadline expires', async t => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: 1000 })
  const signals: AbortSignal[] = []
  const resources = createUserRaycastMarkdownImageResources('/not-read', () => {}, { timeoutMs: 15, fileIcon: async (_path, signal) => {
    signals.push(signal); return new Promise<string>(() => {})
  } })
  try {
    const pending = resources.resolve(Array.from({ length: 5 }, (_, index) => fileTarget(`/fixture/${index}.app`)), new AbortController().signal)
    for (let index = 0; index < 5 && signals.length < 4; index++) await new Promise(resolve => setImmediate(resolve))
    assert.equal(signals.length, 4)
    t.mock.timers.tick(15)
    assert.deepEqual(await pending, Array.from({ length: 5 }, () => ({ status: 'unavailable' })))
    assert.equal(signals.length, 4); assert.ok(signals.every(signal => signal.aborted))
  } finally { resources.close() }
})

test('a transient read cannot start prepared document work before the document commits', async () => {
  const calls: string[] = [], signals: AbortSignal[] = []
  const resources = createUserRaycastMarkdownImageResources('/not-read', () => {}, { fileIcon: async (path, signal) => {
    calls.push(path); signals.push(signal); return new Promise<string>(() => {})
  } })
  const document = fileTarget('/fixture/Uncommitted.app'), controller = new AbortController()
  const waiting = fileTarget('/fixture/Question.app')
  let pending: Promise<unknown> | undefined
  try {
    resources.read(document); resources.prepare([document])
    pending = resources.resolve([waiting], controller.signal)
    void pending.catch(() => {})
    await new Promise(resolve => setImmediate(resolve))
    assert.deepEqual(calls, ['/fixture/Question.app'], 'A question cannot lend admission to optional document artwork')
    resources.commit([document])
    await new Promise(resolve => setImmediate(resolve))
    assert.deepEqual(calls, ['/fixture/Question.app', '/fixture/Uncommitted.app'])
  } finally {
    controller.abort(); resources.close(); await Promise.allSettled(pending ? [pending] : [])
    assert.ok(signals.every(signal => signal.aborted))
  }
})
