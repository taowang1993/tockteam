import assert from 'node:assert/strict'
import test from 'node:test'
import { gunzipSync } from 'node:zlib'
import { measureElectronSavedMenus } from './saved-menu-electron-roster-measurement.mjs'

function fixture({ failUpdate, refuseResources, count = 64 } = {}) {
  const png = Buffer.alloc(33)
  Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex').copy(png)
  png.writeUInt32BE(36,16)
  png.writeUInt32BE(36,20)
  const observed = { made: 0, updated: 0, closed: 0, stages: [] }
  const createMenus = ports => {
    const admitted = []
    return {
      async restore(current) {
        assert.equal(current(), true)
        for (let index = 0; index < count; index++) {
          const image = ports.icon(png)
          const controller = ports.createNative(() => {}, () => {})
          admitted.push(controller)
          controller.update(JSON.stringify({ generation: '12345678-1234-1234-1234-123456789abc',
            title: 'Saved benchmark-' + String(index).padStart(3, '0'), image: image.toString('base64'), tooltip: 'Saved Menu Help', symbol: 'circle', artwork: null,
            loading: false, busy: false, placeholder: true,
            rows: [{ kind: 'item', title: 'Loading…', subtitle: '', tooltip: '', symbol: '', artwork: null, alternate: false, key: '', modifiers: 0, eventId: '', children: [] }],
          }))
        }
        setImmediate(() => { observed.closedAtNextTick = observed.closed })
        return true
      },
      close() { for (const controller of admitted) controller.close() },
    }
  }
  const options = { createMenus, catalog: {}, current: () => true,
    probe: { report(outcome, expected) {
      assert.equal(outcome, 'restored');assert.equal(expected,64)
      return { status: 'complete', catalogCalls: 64, timings: { controller: { count: 64 } },
        spans: Array.from({ length: 579 }, () => ({ kind: 'clock-model', start: 2, end: 3 })) }
    } },
    nativeImage: { createFromBuffer(bytes) {
      assert.equal(bytes,png)
      return { resize(dimensions) {
        assert.deepEqual(dimensions,{width:36,height:36})
        return { isEmpty: () => false, toPNG: () => png }
      } }
    } },
    createNative() {
      const index = ++observed.made
      return { update() { if (index === failUpdate) throw new Error('native update failed'); observed.updated++ },
        close() { observed.closed++ } }
    },
    resourceCheck(stage) {
      observed.stages.push(stage)
      if (stage === refuseResources) throw new Error('resource refusal')
    },
  }
  return { options, observed }
}

test('measures all 64 cold updates and closes before allowing the next event-loop tick', async () => {
  const { options, observed } = fixture()
  const result = await measureElectronSavedMenus(options)
  assert.equal(result.restored, true)
  assert.equal(result.buttons.length, 64)
  assert.ok(result.buttons.every(button => button.closeAttempts === 1))
  assert.equal(result.timing.spanCount, 579)
  assert.equal(JSON.parse(gunzipSync(Buffer.from(result.timing.spansGzipBase64,'base64'))).length,579)
  assert.deepEqual(observed,{made:64,updated:64,closed:64,closedAtNextTick:64,stages:['before-restore','before-native-create','after-teardown']})
})

test('a failed native update closes every controller already created', async () => {
  const { options, observed } = fixture({ failUpdate: 33 })
  await assert.rejects(measureElectronSavedMenus(options), /native update failed/u)
  assert.equal(observed.made,33)
  assert.equal(observed.closed,33)
})

test('a resource refusal before native allocation leaves zero native controllers', async () => {
  const { options, observed } = fixture({ refuseResources: 'before-native-create' })
  await assert.rejects(measureElectronSavedMenus(options), /resource refusal/u)
  assert.equal(observed.made,0)
  assert.equal(observed.closed,0)
})

test('refuses the sixty-fifth native controller and closes the admitted controllers', async () => {
  const { options, observed } = fixture({count:65})
  await assert.rejects(measureElectronSavedMenus(options), /64 native controllers are admitted/u)
  assert.equal(observed.made,64)
  assert.equal(observed.closed,64)
})
