import assert from 'node:assert/strict'
import { test } from 'node:test'
import { resolveUserRaycastPreferenceApplications } from '../src/user-raycast-preference-applications.ts'
import type { UserRaycastPreferenceDefinition, UserRaycastPreferenceValue } from '../src/user-raycast-preferences.ts'

const definition = (name: string, kind: UserRaycastPreferenceDefinition['kind'] = 'appPicker'): UserRaycastPreferenceDefinition =>
  ({ name, kind, required: false, options: [] })
const resolve = (definitions: readonly UserRaycastPreferenceDefinition[], values: Readonly<Record<string, UserRaycastPreferenceValue>>,
  application: (path: string, current: () => boolean, signal: AbortSignal) => Promise<unknown>, current = () => true, signal = new AbortController().signal) =>
  resolveUserRaycastPreferenceApplications(definitions, values, { application, isCurrent: current, signal })
const path = '/Applications/Fixture.app'
const app = { name: 'Fixture', path, bundleId: 'com.example.fixture' }

test('preserves scalar preferences and omits unset app pickers', async () => {
  const json = await resolve([definition('text', 'textfield'), definition('enabled', 'checkbox'), definition('count', 'textfield'), definition('target')],
    { text: 'hello', enabled: false, count: 3 }, async () => { throw Error('unset picker must not resolve') })
  assert.deepEqual(JSON.parse(json), { text: 'hello', enabled: false, count: 3 })
})

test('resolves a duplicate application path once and returns validated metadata for each preference', async () => {
  let calls = 0, supplied: Record<string, unknown> = { ...app }
  const json = await resolve([definition('first'), definition('second')], { first: path, second: path }, async requested => {
    calls++; assert.equal(requested, path); return supplied
  })
  supplied.name = 'Mutated Later'
  assert.equal(calls, 1)
  assert.deepEqual(JSON.parse(json), { first: app, second: app })
})

test('rejects invalid, noncanonical and control paths before calling the provider', async () => {
  let calls = 0
  for (const invalid of ['/Applications/../Fixture.app', '/Applications/Fixture.app/', '/Applications/Bad\nName.app', '/Applications/NoApp.txt']) {
    await assert.rejects(resolve([definition('target')], { target: invalid }, async () => { calls++; return app }), /valid application/)
  }
  assert.equal(calls, 0)
})

test('sanitizes provider failures, rejects mismatched metadata and never invokes accessors', async () => {
  let getterCalls = 0
  const accessor = { name: 'Fixture', path }
  Object.defineProperty(accessor, 'bundleId', { enumerable: true, get() { getterCalls++; throw Error('Private provider detail') } })
  await assert.rejects(resolve([definition('target')], { target: path }, async () => { throw Error('Private /Users/person/Fixture.app') }),
    /^Error: Application preference could not be read$/)
  await assert.rejects(resolve([definition('target')], { target: path }, async () => ({ name: 'Other', path: '/Applications/Other.app' })),
    /^Error: Application preference returned invalid metadata$/)
  await assert.rejects(resolve([definition('target')], { target: path }, async () => accessor),
    /^Error: Application preference returned invalid metadata$/)
  assert.equal(getterCalls, 0)
})

test('checks currentness before lookup and again after a pending provider result', async () => {
  let calls = 0
  await assert.rejects(resolve([definition('target')], { target: path }, async () => { calls++; return app }, () => false), /no longer current/)
  let current = true, release!: (value: unknown) => void
  const pending = resolve([definition('target')], { target: path }, async () => new Promise(resolve => { release = resolve }), () => current)
  await Promise.resolve(); current = false; release(app)
  await assert.rejects(pending, /no longer current/)
  assert.equal(calls, 0)
})

test('enforces the serialized 16 KiB boundary after application metadata expands values', async () => {
  const target = JSON.stringify({ value: 'x'.repeat(16384 - 12) })
  assert.equal(new TextEncoder().encode(target).length, 16384)
  assert.equal(await resolve([], { value: 'x'.repeat(16384 - 12) }, async () => app), target)
  await assert.rejects(resolve([], { value: 'x'.repeat(16385 - 12) }, async () => app), /exceed their bound/)
  await assert.rejects(resolve([definition('target')], { target: path, padding: 'x'.repeat(16384 - 40) }, async () => app), /exceed their bound/)
})

test('abort before lookup and during a pending lookup suppresses its result', async () => {
  const controller = new AbortController(); controller.abort()
  let calls = 0
  await assert.rejects(resolve([definition('target')], { target: path }, async () => { calls++; return app }, () => true, controller.signal), /no longer current/)
  const live = new AbortController()
  let release!: (value: unknown) => void
  const pending = resolve([definition('target')], { target: path }, async () => new Promise(resolve => { release = resolve }), () => true, live.signal)
  await Promise.resolve(); live.abort(); release(app)
  await assert.rejects(pending, /no longer current/)
  assert.equal(calls, 0)
})
