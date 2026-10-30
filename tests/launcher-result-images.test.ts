import assert from 'node:assert/strict'
import { test } from 'node:test'
import { LauncherActionStore, type LauncherActionOwner, type LauncherInternalResultItem } from '../src/launcher-actions.ts'
import { createLauncherResultImages } from '../src/launcher-result-images.ts'
import type { LauncherResultImagePatch } from '../src/launcher-result-images-contract.ts'

const original = 'data:image/png;base64,AAAA', chosen = 'data:image/png;base64,AAAB'
const owner = (id: number): LauncherActionOwner => ({ role: 'launcher', webContentsId: id })
const row = (name: string, inherits = true): LauncherInternalResultItem => ({
  id: `user-raycast:legacy:${name}`, name, description: 'Inert', sourceExtension: 'User Extensions',
  inheritsExtensionIcon: inherits, imageKey: 'ueli-command', imageUrl: original,
  defaultAction: { handlerKey: 'user-raycast-open', argument: name, description: 'Open Command' },
})

test('image observers repaint published frames with deduplicated pixels and preserve action leases', async () => {
  let nextId = 0, invocations = 0, now = 1000
  const actions = new LauncherActionStore({ createId: () => `test-${++nextId}`, execute: async () => { invocations++ }, now: () => now, ttlMs: 100 })
  let imageUrl = original
  const sent: LauncherResultImagePatch[] = []
  const images = createLauncherResultImages({
    currentResultSet: current => actions.currentResultSet(current),
    project: items => items.map(item => ({ ...item, imageUrl })),
    send: (_owner, patch) => { sent.push(patch); return true },
  })
  const rows = [row('first'), row('second'), row('own', false)]
  const published = actions.publish({ owner: owner(1), items: rows })
  images.observe(owner(1), published.resultSetId, rows)
  imageUrl = chosen; images.refresh()
  assert.equal(sent.length, 1)
  assert.deepEqual(sent[0], { resultSetId: published.resultSetId, assets: [chosen], items: [
    { id: rows[0]!.id, imageKey: 'ueli-command', asset: 0 }, { id: rows[1]!.id, imageKey: 'ueli-command', asset: 0 },
  ] })
  assert.equal(actions.currentResultSet(owner(1)), published.resultSetId)
  const action = published.items[0]!.defaultAction.actionId
  assert.equal(actions.inspect({ owner: owner(1), resultSetId: published.resultSetId, actionId: action }).expiresAt, 1100)
  images.refresh(); assert.equal(sent.length, 1, 'unchanged pixels do not send another frame')
  imageUrl = original; images.refresh(); assert.equal(sent[1]?.assets[0], original)
  assert.equal(invocations, 0, 'pixels never execute commands')
  await actions.invoke({ owner: owner(1), actionId: action })
  assert.equal(invocations, 1)
  const second = published.items[1]!.defaultAction.actionId
  now = 1101
  assert.throws(() => actions.inspect({ owner: owner(1), resultSetId: published.resultSetId, actionId: second }), /expired/u, 'display updates do not renew the action lifetime')
  images.close()
})

test('image observers reject replaced and cleared result sets, including a replacement during projection', () => {
  let nextId = 0, sends = 0, replaceDuringProjection = false
  const actions = new LauncherActionStore({ createId: () => `test-${++nextId}`, execute: async () => undefined })
  const rows = [row('first')], first = actions.publish({ owner: owner(1), items: rows })
  const images = createLauncherResultImages({
    currentResultSet: current => actions.currentResultSet(current),
    project: items => {
      if (replaceDuringProjection) actions.publish({ owner: owner(1), items: rows })
      return items.map(item => ({ ...item, imageUrl: chosen }))
    },
    send: () => { sends++; return true },
  })
  images.observe(owner(2), first.resultSetId, rows)
  assert.equal(sends, 0, 'another owner cannot adopt this frame')
  replaceDuringProjection = true
  images.observe(owner(1), first.resultSetId, rows)
  assert.equal(sends, 0, 'a changed nonce during projection cannot be sent')
  replaceDuringProjection = false
  images.observe(owner(1), first.resultSetId, rows)
  assert.equal(sends, 0, 'the old nonce stays retired')
  const next = actions.publish({ owner: owner(1), items: rows })
  images.observe(owner(1), next.resultSetId, rows)
  assert.equal(sends, 1)
  actions.clearOwner(owner(1)); images.refresh()
  assert.equal(sends, 1)
  assert.equal(actions.currentResultSet(owner(1)), undefined)
  const last = actions.publish({ owner: owner(1), items: rows })
  images.observe(owner(1), last.resultSetId, rows)
  actions.clear(); images.refresh()
  assert.equal(actions.currentResultSet(owner(1)), undefined)
  images.close()
})

test('each image event is a complete current image snapshot so the latest event supersedes earlier events', () => {
  const rows = [row('first'), row('second')], sent: LauncherResultImagePatch[] = []
  let secondChanged = false
  const images = createLauncherResultImages({
    currentResultSet: () => 'launcher-results:1',
    project: items => items.map((item, index) => ({ ...item, imageUrl: index === 0 || secondChanged ? chosen : original })),
    send: (_owner, patch) => { sent.push(patch); return true },
  })
  images.observe(owner(1), 'launcher-results:1', rows)
  assert.deepEqual(sent[0]?.assets, [chosen, original])
  assert.deepEqual(sent[0]?.items.map(item => item.asset), [0, 1])
  secondChanged = true; images.refresh()
  assert.deepEqual(sent[1]?.assets, [chosen])
  assert.deepEqual(sent[1]?.items.map(item => item.id), rows.map(item => item.id))
  assert.deepEqual(sent[1]?.items.map(item => item.asset), [0, 0])
  images.close()
})

test('image observers bound owners and rows and release cleared, closed, or failed deliveries', () => {
  let nextId = 0, imageUrl = original
  const actions = new LauncherActionStore({ createId: () => `test-${++nextId}`, execute: async () => undefined })
  const sent: number[] = []
  const images = createLauncherResultImages({
    currentResultSet: current => actions.currentResultSet(current),
    project: items => items.map(item => ({ ...item, imageUrl })),
    send: (current) => { sent.push(current.webContentsId); return current.webContentsId !== 9 },
  })
  const rows = [row('first')]
  for (let id = 1; id <= 9; id++) {
    const published = actions.publish({ owner: owner(id), items: rows })
    images.observe(owner(id), published.resultSetId, rows)
  }
  images.clearOwner(owner(2))
  imageUrl = chosen; images.refresh()
  assert.deepEqual(sent, [3, 4, 5, 6, 7, 8, 9])
  imageUrl = original; images.refresh()
  assert.deepEqual(sent.slice(7), [3, 4, 5, 6, 7, 8], 'failed delivery releases the observer')
  for (let id = 3; id <= 8; id++) images.clearOwner(owner(id))
  imageUrl = chosen
  const published = actions.publish({ owner: owner(10), items: rows })
  images.observe(owner(10), published.resultSetId, Array.from({ length: 201 }, (_, i) => row(`row${i}`)))
  images.refresh()
  assert.equal(sent.length, 13, 'oversized frames cannot deliver')
  images.close(); images.refresh()
  images.observe(owner(10), published.resultSetId, rows)
  assert.equal(sent.length, 13, 'oversized and closed frames cannot deliver')
})

test('invalid pixel projections and projection failures do not affect action publication', () => {
  let nextId = 0, attempts = 0
  const actions = new LauncherActionStore({ createId: () => `test-${++nextId}`, execute: async () => undefined })
  const rows = [row('first')], published = actions.publish({ owner: owner(1), items: rows })
  for (const project of [() => { throw Error('unavailable') }, (items: readonly LauncherInternalResultItem[]) => items.map(item => ({ ...item, imageUrl: 'file:///private/invalid.png' }))]) {
    const images = createLauncherResultImages({ currentResultSet: current => actions.currentResultSet(current), project,
      send: () => { attempts++; return true } })
    images.observe(owner(1), published.resultSetId, rows); images.refresh(); images.close()
  }
  assert.equal(attempts, 0)
  assert.ok(actions.inspect({ owner: owner(1), resultSetId: published.resultSetId, actionId: published.items[0]!.defaultAction.actionId }))
})
