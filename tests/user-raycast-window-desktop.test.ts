import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createUserRaycastDesktopWindowCloser } from '../src/user-raycast-desktop-window.ts'
import type { UserRaycastLaunchType } from '../src/user-raycast-launch.ts'
import type { UserRaycastHudOptions } from '../src/user-raycast-hud-contract.ts'
import type { UserRaycastCommandLaunchOrigin, UserRaycastOwner } from '../src/user-raycast-manager.ts'

const owner: UserRaycastOwner = Object.freeze({ webContentsId: 42 })
function origin(mode: UserRaycastCommandLaunchOrigin['mode'] = 'view', launchType: UserRaycastLaunchType = 'userInitiated'): UserRaycastCommandLaunchOrigin {
  return Object.freeze({ extensionId: 'extension', command: 'close', digest: 'a'.repeat(64), sessionId: 'session', mode, launchType })
}
const request: UserRaycastHudOptions = Object.freeze({ clearRootSearch: false, popToRootType: 'default' })
type Close = (owner: UserRaycastOwner, origin: UserRaycastCommandLaunchOrigin, request: UserRaycastHudOptions, current: () => boolean, signal: AbortSignal, apply: () => Promise<void>) => Promise<void>
function closer(state: { current?: () => boolean; canHide?: () => boolean; hide?: () => void; watch?: (invalidate: () => void) => () => void }) {
  const captures: UserRaycastOwner[] = []
  const provider = createUserRaycastDesktopWindowCloser({
    captureOwner: target => {
      captures.push(target)
      return { current: state.current ?? (() => true), canHide: state.canHide ?? (() => true), hide: state.hide ?? (() => {}), watch: state.watch ?? (() => () => {}) }
    },
  }) as Close
  return { provider, captures }
}

test('the desktop closer awaits exact UI application before hiding its captured owner', async () => {
  const order: string[] = [], applied = Promise.withResolvers<void>(), current = () => true
  let checks = 0, watches = 0, unwatches = 0
  const { provider, captures } = closer({
    current, canHide: () => { checks++; return true }, hide: () => { order.push('hide') },
    watch: invalidate => { watches++; assert.equal(typeof invalidate, 'function'); return () => { unwatches++ } },
  })
  const result = provider(owner, origin(), request, current, new AbortController().signal, async () => { order.push('apply'); await applied.promise })
  try {
    await new Promise<void>(resolve => setImmediate(resolve))
    assert.deepEqual(captures, [owner]); assert.deepEqual(order, ['apply']); assert.ok(checks >= 1)
    const beforeHideChecks = checks
    applied.resolve(); await result
    assert.deepEqual(order, ['apply', 'hide']); assert.ok(checks > beforeHideChecks, 'Admission is checked again after the UI wait')
    assert.equal(watches, 1); assert.equal(unwatches, 1)
  } finally { applied.resolve(); await result.catch(() => {}) }
})

test('menu, background and invalid owners are rejected before capturing desktop authority', async () => {
  const { provider, captures } = closer({})
  const invalidOwners = [{ webContentsId: 0 }, { webContentsId: -1 }, { webContentsId: 1.5 }, { webContentsId: Number.MAX_SAFE_INTEGER + 1 }]
  for (const badOwner of invalidOwners) await assert.rejects(provider(badOwner, origin(), request, () => true, new AbortController().signal, async () => {}), /owner|unavailable|invalid/i)
  await assert.rejects(provider(owner, origin('menu-bar'), request, () => true, new AbortController().signal, async () => {}), /mode|menu|unsupported|invalid/i)
  await assert.rejects(provider(owner, origin('view', 'background'), request, () => true, new AbortController().signal, async () => {}), /launch|background|unsupported|invalid/i)
  assert.deepEqual(captures, [])
})

test('a held or refused window never applies close options or hides', async () => {
  let applies = 0, hides = 0, canHide = false
  const { provider } = closer({ canHide: () => canHide, hide: () => { hides++ } })
  await assert.rejects(provider(owner, origin(), request, () => true, new AbortController().signal, async () => { applies++ }), /visible|held|owner|current|unavailable/i)
  canHide = true
  const pending = Promise.withResolvers<void>()
  const work = provider(owner, origin(), request, () => true, new AbortController().signal, async () => { applies++; await pending.promise })
  await new Promise<void>(resolve => setImmediate(resolve))
  canHide = false; pending.resolve()
  await assert.rejects(work, /visible|held|owner|current|unavailable/i)
  assert.equal(applies, 1); assert.equal(hides, 0)
})

test('cancellation or watcher invalidation during UI work cannot hide late', async () => {
  for (const cause of ['abort', 'watch', 'owner'] as const) {
    const gate = Promise.withResolvers<void>(), controller = new AbortController()
    let live = true, invalidate = () => {}, hides = 0, unwatches = 0
    const { provider } = closer({
      current: () => live, hide: () => { hides++ },
      watch: callback => { invalidate = callback; return () => { unwatches++ } },
    })
    const work = provider(owner, origin('no-view'), request, () => live, controller.signal, async () => { await gate.promise })
    try {
      await new Promise<void>(resolve => setImmediate(resolve))
      if (cause === 'abort') controller.abort()
      else { live = false; if (cause === 'watch') invalidate() }
      gate.resolve()
      await assert.rejects(work, /abort|cancel|current|owner|changed/i)
      assert.equal(hides, 0); assert.equal(unwatches, 1)
    } finally { gate.resolve(); await work.catch(() => {}) }
  }
})
