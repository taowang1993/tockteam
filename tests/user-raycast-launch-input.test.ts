import assert from 'node:assert/strict'
import { test } from 'node:test'
import { prepareUserRaycastLaunch, snapshotUserRaycastLaunchContext } from '../src/user-raycast-launch.ts'

const declarations = { mode: 'view', arguments: [
  { name: 'query', type: 'text', required: true }, { name: 'secret', type: 'password' },
  { name: 'category', type: 'dropdown', data: [{ title: 'Code', value: 'code' }, { title: 'Notes', value: 'notes' }] },
] }

test('declared arguments preserve exact strings and supply every unfilled optional value', () => {
  const supplied = { arguments: { query: '  Étude 李 🙂  ' } }
  const props = prepareUserRaycastLaunch(declarations, supplied)
  assert.deepEqual(props, { launchType: 'userInitiated', arguments: { query: supplied.arguments.query, secret: '', category: '' } })
  supplied.arguments.query = 'Changed'
  assert.equal(props.arguments.query, '  Étude 李 🙂  ')
  assert.equal(Object.isFrozen(props), true); assert.equal(Object.isFrozen(props.arguments), true)
  assert.equal(Reflect.set(props.arguments, 'query', 'Changed'), false)
  assert.deepEqual(prepareUserRaycastLaunch({ mode: 'no-view' }), { launchType: 'userInitiated', arguments: {} })
  assert.deepEqual(prepareUserRaycastLaunch({ mode: 'view', arguments: [{ name: 'seconds', type: 'text' }] }).arguments, { seconds: '' })
  assert.equal(Number(prepareUserRaycastLaunch({ mode: 'view', arguments: [{ name: 'seconds', type: 'text' }] }).arguments.seconds), 0)
})

test('only declared, bounded, correctly typed arguments can launch; errors never repeat their values', () => {
  const secret = 'Private Password Must Not Appear'
  const inputs = [undefined, {}, { query: '' }, { query: ' \t\n' }, { query: undefined }, { query: 0 }, { query: false }, { query: null },
    { query: {} }, { query: [] }, { query: new String('value') }, { query: '\ud800' }, { query: '🙂'.repeat(4097) },
    { query: 'x'.repeat(16385) }, { query: secret, extra: 'unknown' }, { query: secret, category: 'not-declared' },
    { query: secret, secret: undefined }, { query: secret, secret: 1 }]
  for (const args of inputs) assert.throws(() => prepareUserRaycastLaunch(declarations, { arguments: args }), error => error instanceof Error && /Invalid command launch inputs|Missing required command argument/.test(error.message) && !error.message.includes(secret))
  const query = '🙂'.repeat(4096)
  assert.equal(prepareUserRaycastLaunch(declarations, { arguments: { query, category: 'notes', secret: 'false' } }).arguments.query, query)
  assert.equal(prepareUserRaycastLaunch(declarations, { arguments: { query: '0' } }).arguments.query, '0')
})

test('declared names including prototype-like keys remain data without inherited values or setters', () => {
  const command = { mode: 'view', arguments: ['__proto__', 'constructor', 'prototype'].map(name => ({ name, type: 'text' })) }
  const supplied = JSON.parse('{"__proto__":"First","constructor":"Second","prototype":"Third"}')
  const props = prepareUserRaycastLaunch(command, { arguments: supplied })
  assert.deepEqual(props.arguments, supplied); assert.equal(Object.getPrototypeOf(props.arguments), Object.prototype)
  assert.equal(Object.hasOwn(props.arguments, '__proto__'), true)
  assert.deepEqual(prepareUserRaycastLaunch(command).arguments, JSON.parse('{"__proto__":"","constructor":"","prototype":""}'))
  assert.throws(() => prepareUserRaycastLaunch(command, { arguments: Object.assign(Object.create({ __proto__: 'Inherited' }), { constructor: 'Own' }) }), /Invalid command launch/)
})

test('malformed declarations cannot bypass required/choice/name admission', () => {
  const cases = [null, {}, { mode: 'tool' }, { mode: 'view', arguments: null }, { mode: 'view', arguments: {} },
    ...[{}, { name: 'query' }, { name: 'query', type: 'text', required: 'true' }, { name: 'query', type: 'number' }, { name: '', type: 'text' },
      { name: 'bad key', type: 'text' }, { name: 'x'.repeat(256), type: 'text' }, { name: 'query', type: 'dropdown' },
      { name: 'query', type: 'dropdown', data: [] }, { name: 'query', type: 'dropdown', data: [{ value: false }] },
      { name: 'query', type: 'dropdown', data: Array.from({ length: 257 }, (_, index) => ({ value: String(index) })) },
    ].map(argument => ({ mode: 'view', arguments: [argument] })),
    { mode: 'view', arguments: [{ name: 'same', type: 'text' }, { name: 'same', type: 'text' }] },
    { mode: 'view', arguments: Array.from({ length: 4 }, (_, index) => ({ name: `arg${index}`, type: 'text' })) },
  ]
  for (const command of cases) assert.throws(() => prepareUserRaycastLaunch(command), /Invalid command launch/)
})

test('dropdown arguments accept distinct declared labels that intentionally share one value', () => {
  const command = { mode: 'view', arguments: [{ name: 'category', type: 'dropdown', data: [{ title: 'Code', value: 'code' }, { title: 'Programming', value: 'code' }] }] }
  assert.deepEqual(prepareUserRaycastLaunch(command, { arguments: { category: 'code' } }).arguments, { category: 'code' })
})

test('launch context is an immutable JSON snapshot, preserving false/zero/null/empty and prototype-like keys', () => {
  const context = JSON.parse('{"nested":[false,0,null,"",{"__proto__":{"value":"Kept"},"constructor":"Kept"}]}')
  const expected = JSON.parse(JSON.stringify(context)), snapshot = snapshotUserRaycastLaunchContext(context)
  assert.deepEqual(snapshot, expected); assert.notEqual(snapshot, context)
  const frozen = (value: unknown): boolean => !value || typeof value !== 'object' || Object.isFrozen(value) && Object.values(value).every(frozen)
  assert.equal(frozen(snapshot), true)
  context.nested[4].__proto__.value = 'Changed'; context.nested.push('Changed')
  assert.deepEqual(snapshot, expected)
  const shared = { value: 'Shared' }, copied = snapshotUserRaycastLaunchContext({ first: shared, second: shared })
  assert.notEqual(copied.first, copied.second, 'JSON does not preserve provider aliases')
  const nulled = Object.assign(Object.create(null), { value: '' })
  assert.deepEqual(snapshotUserRaycastLaunchContext(nulled), { value: '' })
})

test('non-JSON and excessive launch context is refused without coercion or invoking accessors', () => {
  let calls = 0
  const getter = Object.defineProperty({}, 'value', { enumerable: true, get() { calls++; return 'Never' } })
  const hidden = Object.defineProperty({}, 'value', { value: 'Hidden' })
  const toJSON = { toJSON() { calls++; return {} } }
  const inherited = Object.create({ value: 'Inherited' }), cycle: Record<string, unknown> = {}; cycle.self = cycle
  const sparse = Array(1), accessorArray = [0]; Object.defineProperty(accessorArray, 0, { get() { calls++; return 1 } })
  const extraArray = Object.assign([0], { extra: 'Never' }), customArray = Object.setPrototypeOf([0], {})
  const cases = [undefined, null, false, 0, '', [], new Date(), new String('value'), new Map(), new Set(), new Uint8Array(1), inherited, getter, hidden, toJSON, cycle,
    { value: undefined }, { value: () => 1 }, { value: Symbol() }, { value: 1n }, { value: NaN }, { value: Infinity }, { value: -Infinity },
    { value: '\ud800' }, { value: sparse }, { value: accessorArray }, { value: extraArray }, { value: customArray }, { value: Array.from({ length: 513 }, () => null) },
    Object.fromEntries(Array.from({ length: 513 }, (_, index) => [`key${index}`, false])),
    { [Symbol('extra')]: 'Never' }, { ['x'.repeat(4097)]: 1 }, { value: 'x'.repeat(32769) }, { '\udfff': 1 },
  ]
  for (const context of cases) assert.throws(() => snapshotUserRaycastLaunchContext(context), /Invalid command launch/)
  assert.equal(calls, 0)
})

test('context depth, node and encoded-byte ceilings are exact, including escaped and Unicode text', () => {
  const nested = (depth: number): object => ({ value: depth ? nested(depth - 1) : true })
  assert.doesNotThrow(() => snapshotUserRaycastLaunchContext(nested(15)))
  assert.throws(() => snapshotUserRaycastLaunchContext(nested(16)), /Invalid command launch/)
  assert.doesNotThrow(() => snapshotUserRaycastLaunchContext(Object.fromEntries(Array.from({ length: 511 }, (_, index) => [`key${index}`, false]))))
  assert.throws(() => snapshotUserRaycastLaunchContext(Object.fromEntries(Array.from({ length: 512 }, (_, index) => [`key${index}`, false]))), /Invalid command launch/)
  const allowance = 32768 - Buffer.byteLength(JSON.stringify({ payload: '' }))
  const context = { payload: 'x'.repeat(allowance) }
  assert.equal(Buffer.byteLength(JSON.stringify(snapshotUserRaycastLaunchContext(context))), 32768)
  assert.throws(() => snapshotUserRaycastLaunchContext({ payload: `${context.payload}x` }), /Invalid command launch/)
  assert.doesNotThrow(() => snapshotUserRaycastLaunchContext({ value: '🙂'.repeat(8188) }))
  assert.throws(() => snapshotUserRaycastLaunchContext({ value: '🙂'.repeat(8192) }), /Invalid command launch/)
  assert.throws(() => snapshotUserRaycastLaunchContext({ value: '\0'.repeat(6000) }), /Invalid command launch/)
})

test('view launches are user initiated while no-view/menu retain an explicit type; absent metadata stays absent', () => {
  for (const mode of ['view', 'no-view', 'menu-bar']) {
    const props = prepareUserRaycastLaunch({ mode }, { launchType: 'background', fallbackText: '', launchContext: {} })
    assert.deepEqual(props, { launchType: mode === 'view' ? 'userInitiated' : 'background', arguments: {}, launchContext: {}, fallbackText: '' })
  }
  const props = prepareUserRaycastLaunch({ mode: 'view' })
  assert.equal(Object.hasOwn(props, 'launchContext'), false); assert.equal(Object.hasOwn(props, 'fallbackText'), false); assert.equal(Object.hasOwn(props, 'draftValues'), false)
  for (const input of [null, [], false, { launchType: 'manual' }, { launchType: null }, { fallbackText: false }, { fallbackText: '\udfff' }, { fallbackText: 'x'.repeat(16385) }, { arguments: null }, { arguments: [] }, { launchContext: null }, { extra: true }, { draftValues: {} }]) assert.throws(() => prepareUserRaycastLaunch({ mode: 'view' }, input), /Invalid command launch/)
})

test('accessor/symbol/hidden/inherited launch inputs and argument declarations never execute user properties', () => {
  let calls = 0
  const getter = (key: string) => Object.defineProperty({}, key, { enumerable: true, get() { calls++; return '' } })
  for (const input of [getter('arguments'), { arguments: getter('query') }, Object.defineProperty({}, 'launchType', { value: 'background' }), Object.create({ launchType: 'background' }), { [Symbol()]: false }]) assert.throws(() => prepareUserRaycastLaunch(declarations, input), /Invalid command launch|Missing required/)
  const declaration = { mode: 'view', arguments: [Object.assign(getter('name'), { type: 'text' })] }
  assert.throws(() => prepareUserRaycastLaunch(declaration), /Invalid command launch/)
  assert.equal(calls, 0)
})

test('the entire encoded launch is bounded independently of per-argument/context/fallback limits', () => {
  const command = { mode: 'view', arguments: ['first', 'second', 'third'].map(name => ({ name, type: 'text' })) }
  const argumentsIn = Object.fromEntries(command.arguments.map(({ name }) => [name, 'x'.repeat(16384)]))
  assert.doesNotThrow(() => prepareUserRaycastLaunch(command, { arguments: argumentsIn }))
  assert.throws(() => prepareUserRaycastLaunch(command, { arguments: argumentsIn, fallbackText: 'x'.repeat(16384) }), /Invalid command launch/)
  assert.throws(() => prepareUserRaycastLaunch(command, { arguments: { first: '\0'.repeat(16384) } }), /Invalid command launch/)
})
