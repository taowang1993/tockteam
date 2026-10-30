import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { test, type TestContext } from 'node:test'
import { createLauncherCommandInputs } from '../src/launcher-command-inputs.ts'
import type { LauncherPublicResultItem } from '../src/launcher-actions.ts'
import type { LauncherPreloadBridge } from '../src/launcher-preload-bridge.ts'
import type { UserRaycastRootCommandInfo } from '../src/user-raycast-contract.ts'

const { JSDOM } = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))('jsdom')
const flush = () => new Promise(resolve => setImmediate(resolve))
const digest = 'a'.repeat(64)
const definitions = [
  { name: 'query', type: 'text' as const, placeholder: 'Search Query', required: true },
  { name: 'secret', type: 'password' as const, placeholder: 'Password', required: false },
]
type ExtendedInfo = UserRaycastRootCommandInfo & { savesInputs?: true }
const info = (patch: Partial<ExtendedInfo> = {}): ExtendedInfo => ({
  installationId: 'legacy', fallback: false, launch: { digest, command: 'search', title: 'Search', arguments: definitions }, ...patch,
})
const item = (id: string, actionId: string, commandInput: 'command' | 'fallback' = 'command'): LauncherPublicResultItem => ({
  id, name: id, description: id, sourceExtension: 'User Extensions', commandInput,
  defaultAction: { actionId, description: 'Open Command' },
})
function fixture(t: TestContext, commandInfo: (actionId: string, resultSetId: string) => Promise<UserRaycastRootCommandInfo>, onReady?: (item: LauncherPublicResultItem, resultSetId: string, info: UserRaycastRootCommandInfo) => void) {
  const dom = new JSDOM('<!doctype html><body><input aria-label="Search Extension" value="typed query"></body>', { pretendToBeVisual: true })
  const document = dom.window.document as Document, search = document.querySelector<HTMLInputElement>('input')!
  const submitted: unknown[] = [], bridge = { commandInfo } as unknown as Pick<LauncherPreloadBridge, 'commandInfo'>
  const inputs = createLauncherCommandInputs({ document, search, bridge, submit: () => submitted.push('submit'), ...(onReady ? { onReady } : {}) })
  document.body.append(inputs.element); t.after(() => { inputs.dispose(); dom.window.close() })
  return { dom, document, search, inputs, submitted }
}

test('a validated shortcut seed builds command inputs without a metadata round trip and signals readiness asynchronously', async t => {
  let metadataCalls = 0
  const ready: Array<[LauncherPublicResultItem, string, UserRaycastRootCommandInfo]> = []
  const f = fixture(t, async () => { metadataCalls++; throw Error('seed must avoid commandInfo') }, (selected, resultSetId, value) => ready.push([selected, resultSetId, value]))
  const selected = item('user-raycast:legacy:search', 'shortcut-action')
  f.inputs.select(selected, 'launcher-results:9', info())
  assert.equal(metadataCalls, 0)
  assert.equal(ready.length, 0, 'readiness cannot run reentrantly during selection')
  await Promise.resolve()
  assert.equal(ready.length, 1)
  assert.equal(ready[0]![0], selected)
  assert.equal(ready[0]![1], 'launcher-results:9')
  assert.equal(ready[0]![2].launch.command, 'search')
  f.document.querySelector<HTMLInputElement>('[name="query"]')!.value = 'seeded input'
  assert.deepEqual(f.inputs.collect('shortcut-action'), { arguments: { query: 'seeded input', secret: '' } })
})

test('invalid or mismatched seeds are rejected without falling back to commandInfo', async t => {
  let calls = 0, ready = 0
  const f = fixture(t, async () => { calls++; return info() }, () => { ready++ })
  f.inputs.select(item('user-raycast:legacy:other', 'wrong-command'), 'launcher-results:1', info())
  await Promise.resolve()
  assert.equal(calls, 0)
  assert.equal(ready, 0)
  assert.match(f.inputs.element.textContent!, /unavailable/i)
  f.inputs.select(item('user-raycast:legacy:search', 'fallback-seed', 'fallback'), 'launcher-results:2', info({ fallback: true }))
  await Promise.resolve()
  assert.equal(calls, 0)
  assert.equal(ready, 0)
  assert.match(f.inputs.element.textContent!, /unavailable/i)
})

test('a seed cannot signal ready after clear, replacement selection, or disposal', async t => {
  for (const retire of ['clear', 'replace', 'dispose'] as const) {
    const ready: string[] = []
    const f = fixture(t, async () => info(), selected => ready.push(selected.defaultAction!.actionId))
    f.inputs.select(item('user-raycast:legacy:search', `${retire}-old`), 'launcher-results:1', info())
    if (retire === 'clear') f.inputs.clear()
    else if (retire === 'replace') f.inputs.select(item('user-raycast:legacy:search', 'replacement'), 'launcher-results:2', info())
    else f.inputs.dispose()
    await Promise.resolve()
    assert.deepEqual(ready, retire === 'replace' ? ['replacement'] : [], `${retire} retires the old readiness callback`)
  }
})

test('ordinary metadata still loads and readiness observers cannot invalidate the form', async t => {
  const ready: string[] = []
  const f = fixture(t, async () => info(), selected => { ready.push(selected.defaultAction!.actionId); throw Error('observer') })
  f.inputs.select(item('user-raycast:legacy:search', 'normal'), 'launcher-results:1')
  await flush()
  assert.deepEqual(ready, ['normal'])
  assert.ok(f.document.querySelector('[name="query"]'))
  f.document.querySelector<HTMLInputElement>('[name="query"]')!.value = 'normal input'
  assert.deepEqual(f.inputs.collect('normal'), { arguments: { query: 'normal input', secret: '' } })
})

test('selected command loads exact metadata, collects only its default action inputs, and validates required values', async t => {
  const calls: unknown[] = []
  const f = fixture(t, async (actionId, resultSetId) => { calls.push([actionId, resultSetId]); return info() })
  f.inputs.select(item('search', 'default-action'), 'launcher-results:7')
  assert.equal(f.inputs.collect('default-action'), false, 'Pending command metadata never launches without inputs')
  await flush()
  assert.deepEqual(calls, [['default-action', 'launcher-results:7']])
  const query = f.document.querySelector<HTMLInputElement>('[name="query"]')!, password = f.document.querySelector<HTMLInputElement>('[name="secret"]')!
  assert.equal(f.inputs.collect('another-action'), undefined)
  assert.equal(f.inputs.collect('default-action'), false)
  assert.equal(query.getAttribute('aria-invalid'), 'true'); assert.equal(f.document.activeElement, query)
  query.value = '  Étude 李 🙂  '; password.value = 'private'
  assert.deepEqual(f.inputs.collect('default-action'), { arguments: { query: '  Étude 李 🙂  ', secret: 'private' } })
  assert.deepEqual(f.submitted, [], 'Collection never auto-submits')
})

test('metadata requests are fenced by selection changes and sanitized when invalid or unavailable', async t => {
  const first = Promise.withResolvers<UserRaycastRootCommandInfo>(), second = Promise.withResolvers<UserRaycastRootCommandInfo>()
  let getterInvoked = false
  const accessor = Object.defineProperty(info(), 'path', { enumerable: true, get() { getterInvoked = true; return '/Applications/Hidden.app' } }) as UserRaycastRootCommandInfo
  const f = fixture(t, actionId => actionId === 'first' ? first.promise : actionId === 'second' ? second.promise
    : actionId === 'malformed' ? Promise.resolve({ ...info(), path: '/Applications/Should Not Leak.app' } as UserRaycastRootCommandInfo)
      : actionId === 'accessor' ? Promise.resolve(accessor) : Promise.reject(Error('private failure detail')))
  f.inputs.select(item('first', 'first'), 'launcher-results:1')
  f.inputs.setBusy(true)
  f.inputs.select(item('second', 'second'), 'launcher-results:2')
  first.resolve(info({ launch: { ...info().launch, command: 'stale' } })); await flush()
  assert.equal(f.document.querySelector('[name="query"]'), null, 'A late response cannot expose stale command fields')
  assert.equal(f.inputs.element.querySelector('fieldset')!.hasAttribute('disabled'), true, 'A stale response cannot clear busy state')
  second.resolve(info()); await flush()
  assert.equal(f.inputs.element.querySelector('fieldset')!.hasAttribute('disabled'), true)
  f.inputs.setBusy(false)
  assert.ok(f.document.querySelector('[name="query"]'))
  f.inputs.select(item('malformed', 'malformed'), 'launcher-results:4')
  await flush()
  assert.match(f.inputs.element.textContent!, /could not be loaded|unavailable/i)
  assert.doesNotMatch(f.inputs.element.textContent!, /Should Not Leak/)
  f.inputs.select(item('accessor', 'accessor'), 'launcher-results:5')
  await flush()
  assert.equal(getterInvoked, false)
  assert.match(f.inputs.element.textContent!, /could not be loaded|unavailable/i)
  f.inputs.select(item('bad', 'bad'), 'launcher-results:3'); await flush()
  assert.match(f.inputs.element.textContent!, /could not be loaded|unavailable/i)
  assert.doesNotMatch(f.inputs.element.textContent!, /private failure detail/)
  assert.equal(f.inputs.collect('bad'), false)
})

test('switching targets preserves only bounded non-password drafts and success clears live passwords', async t => {
  const f = fixture(t, async (_actionId, resultSetId) => info({ installationId: resultSetId.endsWith('2') ? 'c'.repeat(64) : 'legacy' }))
  f.inputs.select(item('one', 'one'), 'launcher-results:1'); await flush()
  const query = f.document.querySelector<HTMLInputElement>('[name="query"]')!, password = f.document.querySelector<HTMLInputElement>('[name="secret"]')!
  query.value = 'draft'; password.value = 'do not cache'
  f.inputs.select(item('two', 'two'), 'launcher-results:2')
  assert.equal(password.value, '', 'A different installation row clears the live password before metadata resolves')
  await flush()
  assert.equal(f.document.querySelector<HTMLInputElement>('[name="secret"]')!.value, '')
  f.inputs.select(item('one', 'one'), 'launcher-results:3'); await flush()
  assert.equal(f.document.querySelector<HTMLInputElement>('[name="query"]')!.value, 'draft')
  assert.equal(f.document.querySelector<HTMLInputElement>('[name="secret"]')!.value, '')
  f.document.querySelector<HTMLInputElement>('[name="secret"]')!.value = 'clear after success'
  f.inputs.succeeded()
  assert.equal(f.document.querySelector<HTMLInputElement>('[name="secret"]')!.value, '')
  assert.equal(f.document.querySelector<HTMLInputElement>('[name="query"]')!.value, 'draft')
})

test('repeated selection is idempotent and same-target lease refresh keeps live passwords and busy state', async t => {
  const refresh = Promise.withResolvers<UserRaycastRootCommandInfo>()
  let calls = 0
  const f = fixture(t, async (_actionId, resultSetId) => ++calls === 1 ? info() : resultSetId.endsWith('2') ? refresh.promise : info())
  const first = item('same-target', 'lease-one')
  f.inputs.select(first, 'launcher-results:1'); await flush()
  const password = f.document.querySelector<HTMLInputElement>('[name="secret"]')!
  password.value = 'same target live password'
  f.inputs.setBusy(true)
  f.inputs.select(first, 'launcher-results:1')
  assert.equal(calls, 1, 'Repeated render callbacks for the same selected action do not refetch or reset busy')
  assert.equal(f.inputs.element.querySelector('fieldset')!.hasAttribute('disabled'), true)
  f.inputs.select(item('same-target', 'lease-two'), 'launcher-results:2')
  assert.equal(password.value, 'same target live password', 'The live form stays intact while exact row refresh is checked')
  assert.equal(f.inputs.collect('lease-two'), false)
  refresh.resolve(info({ launch: { ...info().launch, title: 'Search Updated' } })); await flush()
  assert.equal(password.value, 'same target live password', 'Equal target digest and schema retain the password in live fields')
  assert.equal(f.inputs.element.querySelector('fieldset')!.hasAttribute('disabled'), true, 'Late metadata cannot release an in-progress invocation')
  f.inputs.setBusy(false)
  assert.equal(f.inputs.collect('lease-two'), false, 'The required query still needs a value before launch')
})

test('draft cache is capped at sixteen targets and 64 KiB and never crosses a schema change', async t => {
  const infos = new Map<string, UserRaycastRootCommandInfo>()
  const f = fixture(t, async actionId => infos.get(actionId)!)
  for (let index = 0; index < 18; index++) {
    const actionId = `target-${index}`, token = index.toString(16).padStart(2, '0').repeat(32)
    infos.set(actionId, info({ launch: { digest: token, command: 'search', title: 'Search', arguments: definitions } }))
    f.inputs.select(item(actionId, actionId), `launcher-results:${index + 1}`); await flush()
    const query = f.document.querySelector<HTMLInputElement>('[name="query"]')
    assert.ok(query, `Metadata for ${actionId} loads: ${f.inputs.element.textContent}`)
    query.value = `draft-${index}`
  }
  infos.set('target-0', info({ launch: { digest: '00'.repeat(32), command: 'search', title: 'Search', arguments: definitions } }))
  f.inputs.select(item('target-0', 'target-0'), 'launcher-results:19'); await flush()
  assert.equal(f.document.querySelector<HTMLInputElement>('[name="query"]')!.value, '', 'The oldest of 17 cached targets is evicted')

  const long = 'v'.repeat(15000)
  for (let index = 0; index < 6; index++) {
    const actionId = `large-${index}`, token = `f${index.toString(16).repeat(63)}`
    infos.set(actionId, info({ launch: { digest: token, command: 'search', title: 'Search', arguments: definitions } }))
    f.inputs.select(item(actionId, actionId), `launcher-results:${30 + index}`); await flush()
    f.document.querySelector<HTMLInputElement>('[name="query"]')!.value = `${index}${long}`
  }
  infos.set('large-0', info({ launch: { digest: `f${'0'.repeat(63)}`, command: 'search', title: 'Search', arguments: definitions } }))
  f.inputs.select(item('large-0', 'large-0'), 'launcher-results:40'); await flush()
  assert.equal(f.document.querySelector<HTMLInputElement>('[name="query"]')!.value, '', 'Aggregate cached draft bytes stay within 64 KiB')

  const changed = [{ name: 'different', type: 'text' as const, placeholder: 'Different', required: false }]
  infos.set('schema', info({ launch: { digest, command: 'search', title: 'Search', arguments: definitions } }))
  f.inputs.select(item('schema', 'schema'), 'launcher-results:50'); await flush()
  f.document.querySelector<HTMLInputElement>('[name="query"]')!.value = 'old schema'
  infos.set('schema', info({ launch: { digest, command: 'search', title: 'Search', arguments: changed } }))
  f.inputs.select(item('schema', 'schema'), 'launcher-results:51'); await flush()
  assert.equal(f.document.querySelector<HTMLInputElement>('[name="different"]')!.value, '')
})

test('a __proto__ argument name survives an in-memory draft switch without becoming a prototype key', async t => {
  const prototypeInfo = info({ launch: { digest, command: 'search', title: 'Search', arguments: [
    { name: '__proto__', type: 'text', placeholder: 'Prototype Name', required: false },
  ] } })
  const f = fixture(t, async () => prototypeInfo)
  f.inputs.select(item('prototype', 'prototype'), 'launcher-results:61'); await flush()
  f.document.querySelector<HTMLInputElement>('[name="__proto__"]')!.value = 'safe value'
  f.inputs.select(item('elsewhere', 'elsewhere'), 'launcher-results:62'); await flush()
  f.inputs.select(item('prototype', 'prototype'), 'launcher-results:63'); await flush()
  const values = f.inputs.collect('prototype')
  assert.deepEqual(values, { arguments: Object.fromEntries([['__proto__', 'safe value']]) })
  assert.equal(Object.getPrototypeOf(values!.arguments), Object.prototype)
})

test('busy state blocks collection, failed launches retain drafts, and clear discards them', async t => {
  const f = fixture(t, async () => info())
  f.inputs.select(item('search', 'action'), 'launcher-results:8'); await flush()
  const query = f.document.querySelector<HTMLInputElement>('[name="query"]')!, password = f.document.querySelector<HTMLInputElement>('[name="secret"]')!
  query.value = 'keep'; password.value = 'keep on failure'
  f.inputs.setBusy(true); assert.equal(f.inputs.collect('action'), false); assert.equal(f.inputs.element.querySelector('fieldset')!.hasAttribute('disabled'), true)
  f.inputs.setBusy(false); f.inputs.failed()
  assert.match(f.inputs.element.textContent!, /still here/i)
  assert.equal(password.value, 'keep on failure')
  f.inputs.clear(); assert.equal(query.value, ''); assert.equal(password.value, '')
  assert.equal(f.inputs.collect('action'), undefined)
})

test('fallback text is sent only for a row whose explicit marker and metadata both allow fallback', async t => {
  const f = fixture(t, async actionId => actionId === 'fallback' ? info({ fallback: true }) : info())
  f.inputs.select(item('normal', 'normal'), 'launcher-results:1'); await flush()
  f.document.querySelector<HTMLInputElement>('[name="query"]')!.value = 'required ordinary input'
  assert.deepEqual(f.inputs.collect('normal', 'ordinary search text'), { arguments: { query: 'required ordinary input', secret: '' } })
  f.inputs.select(item('fallback', 'fallback', 'fallback'), 'launcher-results:2'); await flush()
  f.document.querySelector<HTMLInputElement>('[name="query"]')!.value = ''
  assert.equal(f.inputs.collect('fallback', 'ordinary search text'), false, 'Required fields are checked on fallback rows too')
  f.document.querySelector<HTMLInputElement>('[name="query"]')!.value = 'required fallback input'
  assert.deepEqual(f.inputs.collect('fallback', 'ordinary search text'), { arguments: { query: 'required fallback input', secret: '' }, fallbackText: 'ordinary search text' })
  assert.equal(f.inputs.collect('fallback', '   '), false, 'Fallback query text must be nonblank')
  f.inputs.select(item('mismatch', 'normal', 'fallback'), 'launcher-results:3'); await flush()
  assert.equal(f.inputs.collect('normal', 'must not leak'), false)
})

test('menu metadata explains that input values, including passwords, are saved on this Mac', async t => {
  const f = fixture(t, async () => info({ savesInputs: true }))
  f.inputs.select(item('menu', 'menu-action'), 'launcher-results:11'); await flush()
  assert.match(f.inputs.element.textContent!, /This menu saves these inputs, including passwords, on this Mac\./)
})

test('field keyboard navigation returns to search at the boundary and Enter respects native editing rules', async t => {
  const f = fixture(t, async () => info())
  f.inputs.select(item('search', 'action'), 'launcher-results:9'); await flush()
  const query = f.document.querySelector<HTMLInputElement>('[name="query"]')!, password = f.document.querySelector<HTMLInputElement>('[name="secret"]')!
  query.focus(); query.setSelectionRange(0, 0)
  const left = new f.dom.window.KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true, cancelable: true })
  query.dispatchEvent(left); assert.equal(left.defaultPrevented, true); assert.equal(f.document.activeElement, f.search); assert.equal(f.search.selectionStart, 0); assert.equal(f.search.selectionEnd, f.search.value.length)
  password.focus()
  password.dispatchEvent(new f.dom.window.KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true }))
  assert.equal(f.document.activeElement, f.search)
  query.focus()
  query.dispatchEvent(new f.dom.window.KeyboardEvent('keydown', { key: 'Tab', shiftKey: true, bubbles: true, cancelable: true }))
  assert.equal(f.document.activeElement, f.search)
  query.value = 'required input'
  const composing = new f.dom.window.KeyboardEvent('keydown', { key: 'Enter', isComposing: true, bubbles: true, cancelable: true })
  query.dispatchEvent(composing); assert.equal(composing.defaultPrevented, false); assert.deepEqual(f.submitted, [])
  const enter = new f.dom.window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })
  query.dispatchEvent(enter); assert.equal(enter.defaultPrevented, true); assert.deepEqual(f.submitted, ['submit'])
})

test('command input keyboard navigation stays inside an open dialog', async t => {
  const f = fixture(t, async () => info())
  const dialog = f.document.createElement('dialog')
  dialog.setAttribute('open', '')
  f.document.body.append(dialog)
  dialog.append(f.inputs.element)
  f.inputs.select(item('user-raycast:legacy:search', 'dialog-action'), 'launcher-results:1')
  await flush()
  const query = f.document.querySelector<HTMLInputElement>('[name="query"]')!
  query.focus(); query.setSelectionRange(0, 0)
  const left = new f.dom.window.KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true, cancelable: true })
  query.dispatchEvent(left)
  assert.equal(left.defaultPrevented, false)
  assert.equal(f.document.activeElement, query)
  const tab = new f.dom.window.KeyboardEvent('keydown', { key: 'Tab', shiftKey: true, bubbles: true, cancelable: true })
  query.dispatchEvent(tab)
  assert.equal(tab.defaultPrevented, false)
  assert.equal(f.document.activeElement, query)
})
