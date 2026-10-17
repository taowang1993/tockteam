import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { createRequire, registerHooks } from 'node:module'
import { pathToFileURL } from 'node:url'
import { prepareUserRaycastLaunch } from '../src/user-raycast-launch.ts'
const require = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url)), react = pathToFileURL(require.resolve('react')).href
const hooks = registerHooks({ resolve(specifier, context, next) { return specifier === 'react' ? { url: react, shortCircuit: true } : next(specifier, context) } })
const api = await import('../src/trusted-raycast-compat-api.ts').finally(() => hooks.deregister())
const base = { native: async () => { throw Error('Native effects prohibited') }, selection: async () => '', toast: () => {} }
const launch = (options: unknown): Promise<void> => {
  const method = (api as unknown as { launchCommand?: (options: unknown) => Promise<void> }).launchCommand
  assert.equal(typeof method, 'function', 'Public launchCommand is missing')
  return method!(options)
}
afterEach(() => api.configureCompatibility(base))

test('public command launches copy exact options and await actual Host acknowledgement, not command completion', async () => {
  const seen: any[] = [], accepted = Promise.withResolvers<void>()
  api.configureCompatibility({ ...base, launchCommand: async (value: unknown) => { seen.push(value); await accepted.promise } } as any)
  const input = { name: 'sibling', type: api.LaunchType.Background, arguments: { query: '  Owned 李  ' }, context: { nested: [false, 0, null, ''] }, fallbackText: 'Fallback 文' }
  const expected = structuredClone(input), pending = launch(input); input.arguments.query = 'Changed'; input.context.nested[0] = 'Changed'; let finished = false; void pending.then(() => { finished = true })
  await Promise.resolve(); assert.equal(finished, false); assert.deepEqual(seen, [expected])
  const frozen = (value: unknown): boolean => !value || typeof value !== 'object' || Object.isFrozen(value) && Object.values(value).every(frozen)
  assert.equal(frozen(seen[0]), true); accepted.resolve(); assert.equal(await pending, undefined)
})

test('documented Date and Buffer context values become copied JSON without changing the private JSON-only contract', async () => {
  const seen: any[] = [], date = new Date('2026-10-17T14:25:00.000Z'), bytes = Buffer.from([0, 255, 32])
  api.configureCompatibility({ ...base, launchCommand: (value: unknown) => { seen.push(value) } } as any)
  await launch({ name: 'SiblingCase', type: api.LaunchType.UserInitiated, context: { when: date, nested: [bytes, false], other: date } })
  date.setTime(0); bytes.fill(1)
  assert.deepEqual(seen[0], { name: 'SiblingCase', type: 'userInitiated', context: { when: '2026-10-17T14:25:00.000Z', nested: [{ type: 'Buffer', data: [0, 255, 32] }, false], other: '2026-10-17T14:25:00.000Z' } })
  const copied = seen[0]?.context.nested[0]; assert.ok(copied && typeof copied === 'object'); assert.equal(Object.isFrozen(copied.data), true)
  for (const value of [new Date(), Buffer.from('Private')]) assert.throws(() => prepareUserRaycastLaunch({ mode: 'no-view' }, { launchContext: { value } }), /Invalid command launch inputs/)
})

test('nullable optional values mean absent while explicit namespaces, empty strings and prototype-like data stay exact', async () => {
  const seen: unknown[] = []
  api.configureCompatibility({ ...base, launchCommand: (value: unknown) => { seen.push(value) } } as any)
  await launch({ name: 'sibling', type: 'background', arguments: null, context: null, fallbackText: null })
  await launch({ name: 'sibling', type: 'background', arguments: undefined, context: undefined, fallbackText: undefined, ownerOrAuthorName: undefined, extensionName: undefined })
  const value = { name: 'sibling', type: 'userInitiated', ownerOrAuthorName: '  Owner 李  ', extensionName: 'other-extension', arguments: JSON.parse('{"__proto__":"","constructor":"Value"}'), context: JSON.parse('{"__proto__":{"safe":false}}'), fallbackText: '' }
  await launch(value)
  assert.deepEqual(seen, [{ name: 'sibling', type: 'background' }, { name: 'sibling', type: 'background' }, value])
  assert.equal(Object.hasOwn((seen[2] as any).context, '__proto__'), true); assert.equal(Object.getPrototypeOf((seen[2] as any).context), Object.prototype)
})

test('invalid launch options cannot execute accessors/toJSON, coerce fields or choose source authority', async () => {
  let calls = 0, reads = 0
  api.configureCompatibility({ ...base, launchCommand: () => { calls++ } } as any)
  const valid = { name: 'sibling', type: 'background' }, getter = Object.defineProperty({}, 'name', { enumerable: true, get() { reads++; return 'sibling' } })
  const date = Object.defineProperty(new Date(), 'toJSON', { get() { reads++; return () => 'Never' } }), buffer = Object.defineProperty(Buffer.from('Data'), 'extra', { get() { reads++; return 'Never' } })
  const cycle: Record<string, unknown> = {}; cycle.self = cycle
  const values = [undefined, null, false, [], {}, 'sibling', getter, Object.create(valid), Object.defineProperty({ type: 'background' }, 'name', { value: 'sibling' }), { ...valid, [Symbol()]: true },
    ...['', '../sibling', 'sibling.js', 'a/b', '/bin/sh', 'x'.repeat(65), '\ud800', 1, false].map(name => ({ ...valid, name })),
    ...[undefined, null, 'manual', false].map(type => ({ ...valid, type })),
    ...[{ path: '/Never' }, { extensionId: 'Never' }, { source: 'Other' }, { launchType: 'background' }, { launchContext: {} }, { ownerOrAuthorName: 'Owner' }, { extensionName: 'other' }, { extensionName: 'other', ownerOrAuthorName: ' ' }, { extensionName: 'other', ownerOrAuthorName: 'Owner\0' }, { extensionName: '../other', ownerOrAuthorName: 'Owner' }, { fallbackText: 1 }, { fallbackText: '\ud800' }, { arguments: [] }, { arguments: { query: 1 } }, { arguments: { query: undefined } }, { arguments: Object.create({ query: 'Inherited' }) }, { arguments: Object.fromEntries(['a', 'b', 'c', 'd'].map(key => [key, ''])) }, { context: [] }, { context: false }, { context: { when: new Date(NaN) } }, { context: { date } }, { context: { buffer } }, { context: { toJSON() { reads++; return {} } } }, { context: cycle }].map(fields => ({ ...valid, ...fields })),
  ]
  for (const value of values) await assert.rejects(async () => launch(value), /Invalid command launch options/)
  assert.equal(reads, 0); assert.equal(calls, 0)
})

test('SDK launches preserve the full existing declared argument-name capacity without truncating target input', async () => {
  const key = 'argument'.padEnd(255, 'x'), value = '  Full Declared Name 李  '; let received: unknown
  api.configureCompatibility({ ...base, launchCommand: (intent: any) => { received = prepareUserRaycastLaunch({ mode: 'no-view', arguments: [{ name: key, type: 'text', required: true }] }, { launchType: intent.type, arguments: intent.arguments }) } })
  await launch({ name: 'sibling', type: 'background', arguments: { [key]: value } })
  assert.deepEqual(received, { launchType: 'background', arguments: { [key]: value } })
  await assert.rejects(async () => launch({ name: 'sibling', type: 'background', arguments: { [key + 'x']: value } }), /Invalid command launch options/)
})

test('per-value, context node/depth and cumulative encoded launch limits reject rather than truncate', async () => {
  const seen: any[] = []; api.configureCompatibility({ ...base, launchCommand: (value: unknown) => { seen.push(value) } } as any)
  const valid = { name: 'sibling', type: 'background' }, nested = (depth: number): object => ({ value: depth ? nested(depth - 1) : true })
  await launch({ ...valid, arguments: { query: '🙂'.repeat(4096) }, fallbackText: '' }); assert.equal(seen[0].arguments.query, '🙂'.repeat(4096))
  for (const fields of [{ arguments: { query: '🙂'.repeat(4097) } }, { fallbackText: 'x'.repeat(16385) }, { context: { value: 'x'.repeat(32768) } }, { context: { value: '\0'.repeat(6000) } }, { context: nested(16) }, { context: { values: Array(513).fill(false) } }, { context: { buffer: Buffer.alloc(513) } }, { arguments: { a: 'x'.repeat(16384), b: 'x'.repeat(16384), c: 'x'.repeat(16384) }, fallbackText: 'x'.repeat(16384) }]) await assert.rejects(async () => launch({ ...valid, ...fields }), /Invalid command launch options/)
  assert.equal(seen.length, 1)
})

test('missing/refused providers and retired owners never report a successful launch', async () => {
  const request = { name: 'sibling', type: 'background' }
  api.configureCompatibility(base); await assert.rejects(async () => launch(request), /not admitted|unavailable|unsupported/)
  api.configureCompatibility({ ...base, launchCommand: async () => { throw Error('Target refused') } } as any); await assert.rejects(async () => launch(request), /Target refused/)
  for (const refused of [false, true]) {
    const reply = Promise.withResolvers<void>(); api.configureCompatibility({ ...base, launchCommand: () => reply.promise } as any)
    const pending = launch(request); api.configureCompatibility(base)
    if (refused) reply.reject(Error('Old failure')); else reply.resolve()
    await assert.rejects(pending, /no longer current/)
  }
})

test('provider setup is own-data/captured and retirement during input snapshot cannot change its delegate', async () => {
  let reads = 0, calls = 0
  const configuration = { ...base, launchCommand: () => { calls++ } }; api.configureCompatibility(configuration)
  configuration.launchCommand = () => { throw Error('Replaced') }
  await launch({ name: 'sibling', type: 'background' }); assert.equal(calls, 1)
  for (const value of [Object.defineProperty({ ...base }, 'launchCommand', { get() { reads++; return () => {} } }), Object.assign(Object.create({ launchCommand: () => {} }), base), { ...base, launchCommand: 1 }]) assert.throws(() => api.configureCompatibility(value as any), /Invalid command launch provider/)
  const request = new Proxy({ name: 'sibling', type: 'background' }, { ownKeys(target) { api.configureCompatibility(base); return Reflect.ownKeys(target) } })
  await assert.rejects(async () => launch(request), /no longer current/); assert.equal(calls, 1); assert.equal(reads, 0)
})
