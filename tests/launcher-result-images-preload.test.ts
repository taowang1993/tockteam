import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createLauncherPreloadBridge } from '../src/launcher-preload-bridge.ts'
import { LAUNCHER_RESULT_IMAGES_IPC, type LauncherResultImagePatch } from '../src/launcher-result-images-contract.ts'

test('preload accepts only bounded image packets and isolates removable subscribers without new authority', () => {
  const listeners = new Map<string, (...args: any[]) => void>()
  let invokes = 0
  const bridge = createLauncherPreloadBridge({ invoke: async () => { invokes++; return { ok: true } }, on: (channel, listener) => listeners.set(channel, listener) })
  const received: LauncherResultImagePatch[] = []
  const removeThrowing = bridge.onResultImages(() => { throw Error('view failed') })
  const remove = bridge.onResultImages(patch => received.push(patch))
  const send = listeners.get(LAUNCHER_RESULT_IMAGES_IPC)!
  assert.equal(typeof send, 'function')
  const patch = { resultSetId: 'launcher-results:1', assets: ['data:image/png;base64,AAAA'], items: [{ id: 'user-raycast:legacy:run', asset: 0 }] }
  send({}, patch)
  assert.equal(received.length, 1)
  assert.ok(Object.isFrozen(received[0]) && Object.isFrozen(received[0]?.items[0]))
  for (const invalid of [{ ...patch, actionId: 'private' }, { ...patch, items: [{ id: 'user-raycast:legacy:run', asset: 1 }] }, { ...patch, assets: ['https://private.invalid/icon.png'] }]) send({}, invalid)
  send({}, patch, 'extra')
  assert.equal(received.length, 1)
  assert.throws(() => bridge.onResultImages(undefined as never), /listener/u)
  remove(); removeThrowing(); send({}, patch)
  assert.equal(received.length, 1)
  const late: LauncherResultImagePatch[] = []
  bridge.onResultImages(value => late.push(value))
  assert.deepEqual(late, [], 'stale result frames are not replayed to a later view')
  assert.equal(invokes, 0)
})
