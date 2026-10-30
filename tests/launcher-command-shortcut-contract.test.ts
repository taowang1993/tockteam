import assert from 'node:assert/strict'
import test from 'node:test'
import {
  LAUNCHER_COMMAND_SHORTCUT_IPC,
  snapshotLauncherCommandShortcutRequest,
  snapshotLauncherCommandShortcutViewEvent,
} from '../src/launcher-command-shortcut-contract.ts'

const intentId = `launcher-shortcut:${'a'.repeat(32)}`
const resultSetId = 'launcher-results:1'
const definition = { name: 'target', type: 'text', placeholder: 'Target', required: false } as const
const info = (args: readonly unknown[] = [], extra: Record<string, unknown> = {}) => ({
  installationId: 'legacy', fallback: false,
  launch: { digest: 'a'.repeat(64), command: 'translate', title: 'Translate Official', arguments: args },
  ...extra,
})
const item = (extra: Record<string, unknown> = {}) => ({
  id: 'user-raycast:legacy:translate', name: 'My Nickname', description: 'Translate', sourceExtension: 'User Extensions', commandInput: 'command',
  defaultAction: { actionId: 'launcher-action:open-1', description: 'Open Command' }, ...extra,
})
const open = (extra: Record<string, unknown> = {}) => ({ type: 'open', intentId, resultSetId, item: item(), info: info(), activation: 'automatic', ...extra })

test('exports the fixed event names and snapshots automatic open and close events', () => {
  assert.deepEqual(LAUNCHER_COMMAND_SHORTCUT_IPC, {
    view: 'launcher:command-shortcut-view', refresh: 'launcher:command-shortcut-refresh', dismiss: 'launcher:command-shortcut-dismiss',
  })
  assert.ok(Object.isFrozen(LAUNCHER_COMMAND_SHORTCUT_IPC))
  const snapshot = snapshotLauncherCommandShortcutViewEvent(open())
  assert.equal(snapshot?.type, 'open')
  if (snapshot?.type !== 'open') assert.fail('valid automatic open should parse')
  assert.equal(snapshot.item.name, 'My Nickname', 'nickname is allowed to differ from official command title')
  assert.equal(snapshot.info.launch.title, 'Translate Official')
  assert.ok(Object.isFrozen(snapshot) && Object.isFrozen(snapshot.item) && Object.isFrozen(snapshot.item.defaultAction))
  assert.ok(Object.isFrozen(snapshot.info) && Object.isFrozen(snapshot.info.launch) && Object.isFrozen(snapshot.info.launch.arguments))
  assert.deepEqual(snapshotLauncherCommandShortcutViewEvent({ type: 'close', intentId }), { type: 'close', intentId })
})

test('review frames can preserve declared arguments and save-input metadata', () => {
  const rawInfo = info([definition], { savesInputs: true })
  const snapshot = snapshotLauncherCommandShortcutViewEvent(open({ activation: 'review', info: rawInfo }))
  assert.equal(snapshot?.type, 'open')
  if (snapshot?.type !== 'open') assert.fail('valid review frame should parse')
  assert.equal(snapshot.info.launch.arguments[0]?.name, 'target')
  assert.equal(snapshot.info.savesInputs, true)
  assert.equal(snapshot.info.fallback, false)
})

test('snapshots exact dismiss requests into frozen detached copies', () => {
  const source = { intentId, resultSetId }
  const request = snapshotLauncherCommandShortcutRequest(source)
  assert.deepEqual(request, source)
  assert.ok(Object.isFrozen(request))
  assert.notEqual(request, source)
  assert.equal(snapshotLauncherCommandShortcutRequest({ ...source, extra: true }), undefined)
  assert.equal(snapshotLauncherCommandShortcutRequest({ intentId: 'wrong', resultSetId }), undefined)
  assert.equal(snapshotLauncherCommandShortcutRequest({ intentId, resultSetId: 'launcher-results:0' }), undefined)
})

test('rejects mismatched command activation, target, source, fallback, nonce and exact shape', () => {
  const bad = [
    open({ activation: 'automatic', info: info([definition]) }),
    open({ activation: 'manual' }),
    open({ item: item({ commandInput: 'fallback' }) }),
    open({ item: item({ sourceExtension: 'Workflow' }) }),
    open({ item: item({ id: 'user-raycast-fallback:legacy:translate' }) }),
    open({ item: item({ id: 'user-raycast:legacy:other' }) }),
    open({ info: info([], { fallback: true }) }),
    open({ intentId: 'launcher-shortcut:ABCDEF0123456789abcdef0123456789' }),
    open({ resultSetId: 'launcher-results:01' }),
    { ...open(), extra: true },
    { type: 'close', intentId, resultSetId },
  ]
  for (const value of bad) assert.equal(snapshotLauncherCommandShortcutViewEvent(value), undefined)
})

test('rejects sparse arrays, custom prototypes, symbols and accessors without invoking getters', () => {
  let calls = 0
  const getterItem = Object.defineProperty(item(), 'name', { enumerable: true, get() { calls++; return 'unsafe' } })
  const getterTop = Object.defineProperty(open(), 'intentId', { enumerable: true, get() { calls++; return intentId } })
  const customProto = Object.assign(Object.create({ inherited: true }), open())
  const symbolExtra = Object.assign(open(), { [Symbol('extra')]: true })
  const sparseArguments = new Array(1)
  const hostileArray = new Proxy([definition], { ownKeys() { throw Error('proxy trap') } })
  const malformed = [
    getterItem,
    getterTop,
    { ...open(), item: customProto },
    { ...open(), item: symbolExtra },
    { ...open(), info: { ...info(), launch: { ...info().launch, arguments: sparseArguments } } },
    { ...open(), info: { ...info(), launch: { ...info().launch, arguments: hostileArray } } },
  ]
  for (const value of malformed) assert.equal(snapshotLauncherCommandShortcutViewEvent(value), undefined)
  assert.equal(calls, 0)
  assert.ok(snapshotLauncherCommandShortcutViewEvent(Object.assign(Object.create(null), open())))
})

test('enforces bounded safe JSON data before calling public-item and command-info validators', () => {
  const oversized = 'x'.repeat(262_145)
  const invalidValues = [
    { ...open(), item: item({ details: oversized }) },
    { ...open(), info: { ...info(), launch: { ...info().launch, arguments: Array.from({ length: 513 }, () => definition) } } },
    { ...open(), info: { ...info(), launch: { ...info().launch, arguments: [{ ...definition, placeholder: '\ud800' }] } } },
    { ...open(), info: { ...info(), launch: { ...info().launch, arguments: [{ ...definition, placeholder: undefined }] } } },
    { ...open(), info: { ...info(), launch: { ...info().launch, arguments: [{ ...definition, placeholder: () => 'bad' }] } } },
    { ...open(), info: { ...info(), launch: { ...info().launch, arguments: [{ ...definition, placeholder: Number.NaN }] } } },
    { ...open(), info: { ...info(), launch: { ...info().launch, arguments: [{ ...definition, placeholder: 9_007_199_254_740_992 }] } } },
  ]
  for (const value of invalidValues) assert.equal(snapshotLauncherCommandShortcutViewEvent(value), undefined)
  const tooDeep: Record<string, unknown> = {}
  let cursor = tooDeep
  for (let index = 0; index < 12; index++) { const next: Record<string, unknown> = {}; cursor.child = next; cursor = next }
  assert.equal(snapshotLauncherCommandShortcutViewEvent({ ...open(), item: { ...item(), nested: tooDeep } }), undefined)
})

test('rejects oversized strings and keys before asking TextEncoder to encode them', () => {
  const originalEncode = TextEncoder.prototype.encode
  const encodedLengths: number[] = []
  TextEncoder.prototype.encode = function (value?: string) {
    if (typeof value === 'string') encodedLengths.push(value.length)
    return originalEncode.call(this, value)
  }
  try {
    assert.equal(snapshotLauncherCommandShortcutViewEvent({ ...open(), item: item({ details: 'x'.repeat(262_145) }) }), undefined)
    const itemWithLongKey = item() as Record<string, unknown>
    itemWithLongKey['k'.repeat(262_145)] = true
    assert.equal(snapshotLauncherCommandShortcutViewEvent({ ...open(), item: itemWithLongKey }), undefined)
    assert.ok(encodedLengths.every(length => length <= 262_144), `oversized input was encoded: ${Math.max(...encodedLengths)}`)
  } finally {
    TextEncoder.prototype.encode = originalEncode
  }
})
