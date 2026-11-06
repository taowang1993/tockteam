import assert from 'node:assert/strict'
import test from 'node:test'
// @ts-expect-error First-party serialized packaged-proof interaction helper.
const { enableAndBackBeforeAcknowledgement } = await import('../scripts/raycast-icon-editor-proof-scene.mjs')

function fixture(replacePending = false) {
  const events: string[] = []
  let acknowledged = false
  const document = { querySelector: (_selector: string): any => current }
  const enable: any = { disabled: false, isConnected: true, click() {
    events.push('enable')
    if (replacePending) { enable.isConnected = false; current = { disabled: true, isConnected: true } }
    else enable.disabled = true
    queueMicrotask(() => { acknowledged = true; events.push('acknowledged') })
  } }
  let current: any = enable
  const back = { ownerDocument: document, disabled: false, isConnected: true, click() { events.push(acknowledged ? 'back-after-acknowledgement' : 'back-before-acknowledgement') } }
  return { enable, back, events, removeEnable: () => { current = null } }
}

for (const replace of [false, true]) {
  test('Enable and Back dispatch before the acknowledgement microtask' + (replace ? ' after the pending control is replaced' : ''), async () => {
    const f = fixture(replace)
    const result = enableAndBackBeforeAcknowledgement(f.back)
    assert.deepEqual(f.events, ['enable', 'back-before-acknowledgement'])
    assert.equal(result instanceof Promise, false)
    assert.deepEqual(result, { enablePendingBeforeBack: true, actionsInOneTask: ['enable', 'back'] })
    await Promise.resolve()
    assert.deepEqual(f.events, ['enable', 'back-before-acknowledgement', 'acknowledged'])
  })
}
test('unready controls are refused before either action dispatches', async () => {
  for (const mode of ['disabled-enable', 'disabled-back', 'disconnected-back', 'missing-enable']) {
    const f = fixture()
    if (mode === 'disabled-enable') f.enable.disabled = true
    if (mode === 'disabled-back') f.back.disabled = true
    if (mode === 'disconnected-back') f.back.isConnected = false
    if (mode === 'missing-enable') f.removeEnable()
    await assert.rejects(async () => enableAndBackBeforeAcknowledgement(f.back), /controls.*ready/iu)
    assert.deepEqual(f.events, [])
  }
})
