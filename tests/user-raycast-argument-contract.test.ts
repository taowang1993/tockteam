import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isUserRaycastLaunchInfo, isUserRaycastStatus, snapshotUserRaycastArgumentDefinitions, snapshotUserRaycastOpenRequest } from '../src/user-raycast-contract.ts'

const digest = 'a'.repeat(64)
const definitions = [{ name: 'query', type: 'text' }, { name: 'secret', type: 'password' }, { name: 'category', type: 'dropdown', data: [{ title: 'Code', value: 'code' }, { title: 'Programming', value: 'code' }] }]

test('inert command definitions are bounded immutable data, including aliased choice values', () => {
  const snapshot = snapshotUserRaycastArgumentDefinitions(definitions)!
  assert.equal(snapshot.length, 3); assert.equal(snapshot[0]!.placeholder, 'query'); assert.equal(snapshot[0]!.required, false)
  assert.equal(Object.isFrozen(snapshot), true); assert.equal(Object.isFrozen(snapshot[2]!.data![0]), true)
  assert.deepEqual(snapshotUserRaycastArgumentDefinitions(undefined), [])
  let accesses = 0
  const getter = Object.defineProperty({}, 'name', { enumerable: true, get() { accesses++; return 'query' } })
  const sparse = Array(1), inherited = Object.create({ name: 'query', type: 'text' })
  for (const value of [null, {}, sparse, Object.assign([], { custom: true }), [getter], [inherited], [Object.defineProperty({ name: 'query', type: 'text' }, 'hidden', { value: false })], [{ name: 'query', type: 'text', [Symbol()]: true }], definitions.concat(definitions[0]!), [{ name: 'short', type: 'dropdown', data: [] }], [{ name: 'wide', type: 'dropdown', data: Array.from({ length: 257 }, () => ({ value: 'x' })) }], [{ name: 'huge', type: 'dropdown', data: [{ value: 'x'.repeat(16385) }] }], [{ name: 'bytes', type: 'dropdown', data: Array.from({ length: 8 }, () => ({ value: 'x'.repeat(16384) })) }], [{ name: 'query', type: 'text', placeholder: '\ud800' }]]) assert.equal(snapshotUserRaycastArgumentDefinitions(value), undefined)
  assert.equal(accesses, 0)
})

test('fallback dropdown titles round-trip within the same display bound as explicit titles', () => {
  const definition = (value: string, title?: string) => [{ name: 'category', type: 'dropdown', data: [{ value, ...(title === undefined ? {} : { title }) }] }]
  for (const value of ['x'.repeat(512), '李'.repeat(170)]) {
    const snapshot = snapshotUserRaycastArgumentDefinitions(definition(value))!
    assert.equal(snapshot[0]!.data![0]!.title, value)
    assert.deepEqual(snapshotUserRaycastArgumentDefinitions(snapshot), snapshot)
    assert.equal(isUserRaycastLaunchInfo({ digest, command: 'show', title: 'Search Fixture', arguments: snapshot }), true)
  }
  for (const value of ['x'.repeat(513), '李'.repeat(171)]) assert.equal(snapshotUserRaycastArgumentDefinitions(definition(value)), undefined)
  assert.ok(snapshotUserRaycastArgumentDefinitions(definition('x'.repeat(16384), 'Short Title')), 'A bounded explicit label may describe a longer private option value')
})

test('only a matching installed digest can expose canonical argument metadata or a finite unavailable note', () => {
  const launch = { digest, command: 'show', title: 'Search Fixture', arguments: snapshotUserRaycastArgumentDefinitions(definitions)! }
  const status = { digest, installed: true, enabled: true, hasPrevious: false, launch }
  assert.equal(isUserRaycastLaunchInfo(launch), true); assert.equal(isUserRaycastStatus(status), true)
  for (const value of [{ ...status, installed: false }, { ...status, digest: 'b'.repeat(64) }, { ...status, launchError: 'Unavailable' }, { ...status, launch: { ...launch, authority: true } }, { ...status, launch: { ...launch, arguments: definitions } }]) assert.equal(isUserRaycastStatus(value), false)
  assert.equal(isUserRaycastStatus({ digest, installed: true, enabled: false, hasPrevious: false, launchError: 'This command declares unsupported argument metadata.' }), true)
})

test('renderer launch requests contain exact copied strings and no context, mode, paths, callbacks or malformed data', () => {
  const values = JSON.parse('{"__proto__":"Own Data","query":"  Étude 李 🙂  "}'), input = { digest, arguments: values }
  const snapshot = snapshotUserRaycastOpenRequest(input)!
  assert.deepEqual(snapshot, input); values.query = 'Changed'; assert.equal(snapshot.arguments.query, '  Étude 李 🙂  ')
  assert.equal(Object.hasOwn(snapshot.arguments, '__proto__'), true); assert.equal(Object.isFrozen(snapshot.arguments), true)
  let accesses = 0
  const getter = Object.defineProperty({}, 'query', { enumerable: true, get() { accesses++; return 'Never' } })
  for (const value of [undefined, null, [], { digest, arguments: getter }, { digest, arguments: Object.create({ query: 'Inherited' }) }, { digest, arguments: { query: '\ud800' } }, { digest, arguments: { query: '🙂'.repeat(4097) } }, { digest, arguments: { query: '\0'.repeat(16384) } }, { digest, arguments: { query: 1 } }, { digest, arguments: {}, launchContext: {} }, { digest, arguments: {}, launchType: 'background' }, { digest, arguments: {}, path: '/Never' }, { digest, arguments: {}, command: 'sibling' }, { digest, arguments: {}, selectedCommand: 'sibling' }, { digest, arguments: Object.fromEntries(['first', 'second', 'third', 'fourth'].map(key => [key, ''])) }]) assert.equal(snapshotUserRaycastOpenRequest(value), undefined)
  assert.equal(accesses, 0)
})
