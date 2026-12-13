import assert from 'node:assert/strict'
import { after, afterEach, test } from 'node:test'
import { createRequire, registerHooks } from 'node:module'
import { pathToFileURL } from 'node:url'
const require = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url)), react = pathToFileURL(require.resolve('react')).href
const hooks = registerHooks({ resolve(specifier, context, next) { return specifier === 'react' ? { url: react, shortCircuit: true } : next(specifier, context) } })
const api = await import('../src/trusted-raycast-compat-api.ts').finally(() => hooks.deregister())
const previous = process.env.TOCKTEAM_USER_RAYCAST_ID
process.env.TOCKTEAM_USER_RAYCAST_ID = 'internal-open-fixture'
after(() => { if (previous === undefined) delete process.env.TOCKTEAM_USER_RAYCAST_ID; else process.env.TOCKTEAM_USER_RAYCAST_ID = previous })
const base = { native: async () => { throw Error('Native effects prohibited') }, selection: async () => '', toast: () => {} }
afterEach(() => api.configureCompatibility(base))

test('public internal open waits for its exact provider and never selects an external application', async () => {
  const seen: string[] = [], gate = Promise.withResolvers<void>()
  api.configureCompatibility({ ...base, openInternalLink: async url => { seen.push(url); await gate.promise } })
  let finished = false
  const pending = api.open('raycast://'); void pending.then(() => { finished = true })
  await Promise.resolve(); assert.equal(finished, false); assert.deepEqual(seen, ['raycast://'])
  await assert.rejects(api.open('raycast://', '/Applications/Fixture.app'), /cannot choose an application/)
  gate.resolve(); await pending; assert.equal(finished, true); assert.deepEqual(seen, ['raycast://'])
})

test('public internal open rejects malformed or other owned schemes before an internal request', async () => {
  let calls = 0
  api.configureCompatibility({ ...base, openInternalLink: () => { calls++ } })
  for (const value of ['raycast:', 'raycast://bad\n', 'raycast://bad\\path', 'raycast://' + '字'.repeat(1500), ' raycast://', 'com.raycast://', 'tockteam://extensions/a/b/c']) await assert.rejects(api.open(value))
  assert.equal(calls, 0)
})

test('internal links reject an application before reading its name or resolving a host path', async () => {
  let reads = 0, calls = 0
  api.configureCompatibility({ ...base, openInternalLink: () => { calls++ } })
  const application = { get name() { reads++; return 'Fixture' }, get path() { reads++; return '/Applications/Fixture.app' } }
  await assert.rejects(api.open('raycast://', application), /cannot choose an application/)
  assert.equal(reads, 0)
  assert.equal(calls, 0)
})

test('invalid internal providers do not execute accessors or replace the current provider', async () => {
  let calls = 0, reads = 0
  api.configureCompatibility({ ...base, openInternalLink: () => { calls++ } })
  const getter = Object.defineProperty({ ...base }, 'openInternalLink', { enumerable: true, get() { reads++; return () => {} } })
  for (const value of [getter, { ...base, openInternalLink: true }, Object.assign(Object.create({ openInternalLink: () => {} }), base)]) assert.throws(() => api.configureCompatibility(value as any), /Invalid internal link provider/)
  assert.equal(reads, 0); await api.open('raycast://'); assert.equal(calls, 1)
})

test('retired internal providers cannot acknowledge success or borrow a replacement provider', async () => {
  const gate = Promise.withResolvers<void>(); let calls = 0
  api.configureCompatibility({ ...base, openInternalLink: () => gate.promise })
  const pending = api.open('raycast://'); api.configureCompatibility({ ...base, openInternalLink: () => { calls++ } })
  gate.resolve(); await assert.rejects(pending, /no longer current/); assert.equal(calls, 0)
  await api.open('raycast://'); assert.equal(calls, 1)
  api.configureCompatibility(base); await assert.rejects(api.open('raycast://'), /not admitted/)
})
