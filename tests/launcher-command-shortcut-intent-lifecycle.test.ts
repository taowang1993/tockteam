import assert from 'node:assert/strict'
import { test } from 'node:test'
import { LauncherActionStore, launcherActionCompletion, type LauncherActionOwner, type LauncherActionRecord } from '../src/launcher-actions.ts'
import { createLauncherCommandShortcutIntents, USER_RAYCAST_SHORTCUT_HANDLER } from '../src/launcher-command-shortcut-intents.ts'
import type { LauncherCommandShortcutOwner } from '../src/launcher-command-shortcut-intents.ts'
import type { UserRaycastShortcutTarget } from '../src/user-raycast-launcher-search.ts'
import type { LauncherCommandShortcut, } from '../src/launcher-command-shortcuts.ts'
import type { LauncherCommandShortcutOpenFrame, LauncherCommandShortcutViewEvent } from '../src/launcher-command-shortcut-contract.ts'
import type { UserRaycastArgumentDefinition } from '../src/user-raycast-contract.ts'

type IntentOptions = Parameters<typeof createLauncherCommandShortcutIntents>[0]
const owner: LauncherActionOwner = Object.freeze({ role: 'launcher', webContentsId: 611 })
const otherOwner: LauncherActionOwner = Object.freeze({ role: 'launcher', webContentsId: 612 })
const binding: LauncherCommandShortcut = Object.freeze({ installationId: 'a'.repeat(64), command: 'run', accelerator: 'Command+Alt+R' })
const digest = 'b'.repeat(64)

function target(mode: 'view' | 'no-view' | 'menu-bar' = 'view', args: readonly UserRaycastArgumentDefinition[] = []): UserRaycastShortcutTarget {
  const launch = Object.freeze({ digest, command: 'run', title: 'Shortcut Fixture', arguments: args })
  const info = Object.freeze({ installationId: binding.installationId, launch, fallback: false,
    ...(mode === 'menu-bar' ? { savesInputs: true as const } : {}) })
  return Object.freeze({ mode, info, item: Object.freeze({
    id: `user-raycast:${binding.installationId}:run`, name: 'Shortcut Fixture', description: 'Fixture command',
    sourceExtension: 'User Extensions', imageKey: 'ueli-command', commandInput: 'command' as const,
    defaultAction: Object.freeze({ handlerKey: 'user-raycast-command', argument: JSON.stringify({ installationId: binding.installationId, digest, command: 'run' }),
      description: mode === 'menu-bar' ? 'Start Menu and Save Inputs' : 'Open Command', acceptsCommandInput: true as const }),
  }) })
}

function fixture(overrides: Partial<IntentOptions> = {}) {
  let visible = false, registered = true, current = true, isAvailable = true, timestamp = 100
  let targetValue = target(), prepareEntered: (() => void) | undefined
  let prepareGate: Promise<UserRaycastShortcutTarget> | undefined
  let timerCallback: (() => void) | undefined, stoppedTimers = 0, superseded = 0
  const events: LauncherCommandShortcutViewEvent[] = []
  const controller = new AbortController()
  let id = 0
  const rawActions = new LauncherActionStore({
    createId: () => `lifecycle-${++id}`,
    execute: async () => launcherActionCompletion(true),
    now: () => timestamp,
  })
  const actionFacade = Object.freeze({
    publish: rawActions.publish.bind(rawActions), inspect: rawActions.inspect.bind(rawActions),
    currentResultSet: rawActions.currentResultSet.bind(rawActions), clearOwner: rawActions.clearOwner.bind(rawActions),
    hasActive: rawActions.hasActive.bind(rawActions),
  })
  const options: IntentOptions = {
    actions: actionFacade,
    captureBinding: value => JSON.stringify(value) === JSON.stringify(binding) ? () => registered : undefined,
    prepareTarget: async (_value, isCurrent) => {
      assert.equal(isCurrent(), true)
      prepareEntered?.()
      return prepareGate ? await prepareGate : targetValue
    },
    prepareOwner: async isCurrent => {
      assert.equal(isCurrent(), true)
      const result: LauncherCommandShortcutOwner = Object.freeze({ owner, isCurrent: () => current,
        isVisible: () => visible,
        show: async check => { assert.equal(check(), true); visible = true },
        captureOrigin: async check => { assert.equal(check(), true) },
        send: event => { events.push(event) },
      })
      return result
    },
    resolve: () => ({ installationId: binding.installationId, digest, command: 'run', launch: targetValue.info.launch,
      mode: targetValue.mode, fallback: false, install: {} }) as any,
    supersedeSearch: () => { superseded++ }, isAvailable: () => isAvailable,
    createIntentId: () => `launcher-shortcut:${String(id + 1).padStart(32, '0')}`,
    now: () => timestamp,
    schedule: callback => { timerCallback = callback; return () => { stoppedTimers++ } },
    ...overrides,
  }
  const intents = createLauncherCommandShortcutIntents(options)
  return {
    intents, actions: rawActions, events, controller, owner, otherOwner,
    setVisible: (value: boolean) => { visible = value }, setRegistered: (value: boolean) => { registered = value },
    setCurrent: (value: boolean) => { current = value }, setAvailable: (value: boolean) => { isAvailable = value },
    setTime: (value: number) => { timestamp = value }, setTarget: (value: UserRaycastShortcutTarget) => { targetValue = value },
    setPrepareGate: (value: Promise<UserRaycastShortcutTarget> | undefined) => { prepareGate = value },
    setPrepareEntered: (value: (() => void) | undefined) => { prepareEntered = value },
    fireTimer: () => timerCallback?.(), timerStops: () => stoppedTimers, supersedes: () => superseded,
    open: () => intents.open(binding, () => true, controller.signal),
    getCurrentResultSet: () => rawActions.currentResultSet(owner),
  }
}

function recordFor(actions: LauncherActionStore, frame: LauncherCommandShortcutOpenFrame, actionOwner = owner): LauncherActionRecord {
  return actions.inspect({ owner: actionOwner, resultSetId: frame.resultSetId, actionId: frame.item.defaultAction.actionId })
}

test('each shortcut publication observes its exact current frame without letting artwork failures change admission', async () => {
  const seen: string[] = []
  const f = fixture({ onPublished: (actualOwner, nonce, items) => {
    assert.equal(actualOwner, owner); assert.equal(f.getCurrentResultSet(), nonce)
    assert.equal(items.length, 1); assert.equal(items[0]!.id, `user-raycast:${binding.installationId}:run`)
    seen.push(nonce); throw Error('optional artwork observation failed')
  } })
  try {
    const first = await f.open(), next = await f.intents.refresh(owner, { intentId: first.intentId, resultSetId: first.resultSetId })
    assert.deepEqual(seen, [first.resultSetId, next.resultSetId]); assert.notEqual(first.resultSetId, next.resultSetId)
    assert.ok(f.intents.info(recordFor(f.actions, next)))
  } finally { await f.intents.close() }
})

test('only a captured registered binding opens; command mode controls visibility and origin capture', async () => {
  const cases: readonly Readonly<{ mode: 'view' | 'no-view' | 'menu-bar'; args: readonly UserRaycastArgumentDefinition[]; shows: number; origins: number; activation: 'automatic' | 'review' }>[] = [
    { mode: 'view', args: [], shows: 1, origins: 0, activation: 'automatic' },
    { mode: 'view', args: [{ name: 'text', type: 'text', placeholder: 'text', required: false }], shows: 1, origins: 0, activation: 'review' },
    { mode: 'no-view', args: [], shows: 0, origins: 1, activation: 'automatic' },
    { mode: 'menu-bar', args: [], shows: 0, origins: 0, activation: 'automatic' },
  ]
  for (const value of cases) {
    let visible = false, shows = 0, origins = 0
    const f = fixture({ prepareTarget: async () => target(value.mode, value.args), prepareOwner: async () => ({
      owner, isCurrent: () => true, isVisible: () => visible,
      show: async () => { shows++; visible = true }, captureOrigin: async () => { origins++ }, send: event => { f.events.push(event) },
    }) })
    let frame: LauncherCommandShortcutOpenFrame
    try { frame = await f.open() } catch (error) { throw new Error(`mode ${value.mode} args=${value.args.length}: ${String(error)}`) }
    assert.equal(frame.activation, value.activation)
    assert.equal(shows, value.shows)
    assert.equal(origins, value.origins)
    if (value.mode === 'menu-bar') assert.equal(frame.info.savesInputs, true)
    const record = recordFor(f.actions, frame)
    assert.equal(record.handlerKey, USER_RAYCAST_SHORTCUT_HANDLER)
    assert.equal(f.intents.info(record).launch.command, 'run')
    const claimed = f.intents.claim(record)
    assert.equal(claimed.command, 'run')
    assert.equal(f.intents.ownsFrame(owner), false)
    await f.intents.close()
  }

  const unavailable = fixture({ captureBinding: () => undefined })
  await assert.rejects(unavailable.open(), /unavailable/i)
  assert.equal(unavailable.supersedes(), 0)
  await unavailable.intents.close()
})

test('binding retirement, re-add, owner close, abort, and deadline invalidate the exact claim frame', async () => {
  const retired = fixture()
  const oldFrame = await retired.open(), oldRecord = recordFor(retired.actions, oldFrame)
  retired.setRegistered(false); retired.intents.revalidate()
  assert.equal(retired.intents.ownsFrame(owner), false)
  assert.equal(retired.getCurrentResultSet(), undefined)
  retired.setRegistered(true)
  const newFrame = await retired.open()
  assert.notEqual(newFrame.intentId, oldFrame.intentId)
  assert.throws(() => retired.intents.claim(oldRecord), /unavailable/i)
  await retired.intents.close()

  for (const retire of [
    (f: ReturnType<typeof fixture>) => f.intents.closeOwner(owner),
    (f: ReturnType<typeof fixture>) => f.controller.abort(),
    (f: ReturnType<typeof fixture>) => { f.setTime(400_101); f.intents.revalidate() },
    (f: ReturnType<typeof fixture>) => f.intents.ownerHidden(owner),
  ]) {
    const f = fixture(), frame = await f.open(), record = recordFor(f.actions, frame)
    retire(f)
    f.intents.revalidate()
    assert.throws(() => f.intents.claim(record), /unavailable/i)
    assert.equal(f.intents.ownsFrame(owner), false)
    await f.intents.close()
  }
})

test('wrong owner or stale intent nonce cannot refresh or dismiss the current frame', async () => {
  const f = fixture(), frame = await f.open(), wrongOwner = otherOwner
  await assert.rejects(f.intents.refresh(wrongOwner, { intentId: frame.intentId, resultSetId: frame.resultSetId }), /unavailable/i)
  await assert.rejects(f.intents.refresh(owner, { intentId: `launcher-shortcut:${'c'.repeat(32)}`, resultSetId: frame.resultSetId }), /unavailable/i)
  f.intents.dismiss(wrongOwner, { intentId: frame.intentId, resultSetId: frame.resultSetId })
  f.intents.dismiss(owner, { intentId: `launcher-shortcut:${'c'.repeat(32)}`, resultSetId: frame.resultSetId })
  assert.equal(f.intents.ownsFrame(owner), true)
  assert.equal(f.getCurrentResultSet(), frame.resultSetId)
  await f.intents.close()
})

test('close waits for preparation and prevents late publication', async () => {
  const gate = Promise.withResolvers<UserRaycastShortcutTarget>(), entered = Promise.withResolvers<void>()
  const f = fixture({ prepareTarget: async () => { entered.resolve(); return gate.promise } })
  const opening = f.open()
  await entered.promise
  let closed = false
  const closing = f.intents.close().then(() => { closed = true })
  await Promise.resolve()
  assert.equal(closed, false)
  gate.resolve(target())
  await assert.rejects(opening, /unavailable/i)
  await closing
  assert.equal(closed, true)
  assert.equal(f.events.length, 0)
  assert.equal(f.getCurrentResultSet(), undefined)
})

test('an already active action prevents shortcut publication from superseding its frame', async () => {
  let finish!: () => void
  const activeGate = new Promise<void>(resolve => { finish = resolve })
  const actions = new LauncherActionStore({ execute: async () => { await activeGate; return launcherActionCompletion(true) } })
  const activeItem = target().item
  const published = actions.publish({ owner, items: [activeItem] })
  const activeInvocation = actions.invoke({ owner, actionId: published.items[0]!.defaultAction.actionId })
  assert.equal(actions.hasActive(owner), true)
  try {
    for (const prepared of [target('no-view'), target('view'), target('menu-bar', [{ name: 'text', type: 'text', placeholder: 'Text', required: false }])]) {
      let supersedes = 0, shows = 0, origins = 0, visible = false
      const f = fixture({ actions, supersedeSearch: () => { supersedes++ }, prepareTarget: async () => prepared,
        prepareOwner: async () => ({ owner, isCurrent: () => true, isVisible: () => visible,
          show: async () => { shows++; visible = true }, captureOrigin: async () => { origins++ }, send: () => {} }) })
      try {
        await assert.rejects(f.open(), /another command|active action|unavailable/i)
        assert.equal(origins, 0, 'a busy shortcut must not capture the previous app')
        assert.equal(shows, 0, 'a busy shortcut must not show or focus the palette')
        assert.equal(supersedes, 0)
        assert.equal(actions.currentResultSet(owner), published.resultSetId)
      } finally { await f.intents.close() }
    }
  } finally { finish(); await activeInvocation }
})

test('retirement revokes claims before cleanup and retries independent timer, action, and notice cleanup', async () => {
  const rawActions = new LauncherActionStore({ execute: async () => launcherActionCompletion(true) })
  let clearCalls = 0, stopCalls = 0, closeNoticeCalls = 0
  const actions = Object.freeze({
    publish: rawActions.publish.bind(rawActions), inspect: rawActions.inspect.bind(rawActions),
    currentResultSet: rawActions.currentResultSet.bind(rawActions), hasActive: rawActions.hasActive.bind(rawActions),
    clearOwner: (actual: LauncherActionOwner) => { if (++clearCalls <= 2) throw Error('clear failed'); rawActions.clearOwner(actual) },
  })
  let timerCallback: (() => void) | undefined, events: LauncherCommandShortcutViewEvent[] = []
  const f = fixture({ actions, schedule: callback => { timerCallback = callback; return () => { if (++stopCalls <= 2) throw Error('timer cleanup failed') } },
    prepareOwner: async () => ({ owner, isCurrent: () => true, isVisible: () => true, show: async () => {}, captureOrigin: async () => {},
      send: event => { if (event.type === 'close' && ++closeNoticeCalls <= 2) throw Error('notice failed'); events.push(event) } }) })
  const frame = await f.open(), record = recordFor(rawActions, frame)
  assert.throws(() => f.intents.claim(record), /timer cleanup failed|cleanup could not be confirmed/i)
  assert.equal(f.intents.ownsFrame(owner), false, 'the action is revoked before cleanup is retried')
  await assert.rejects(f.intents.close(), /cleanup could not be confirmed/i)
  await f.intents.close()
  assert.ok(stopCalls >= 3)
  assert.ok(clearCalls >= 3)
  assert.ok(closeNoticeCalls >= 3)
  assert.equal(rawActions.currentResultSet(owner), undefined)
  assert.ok(events.some(event => event.type === 'close' && event.intentId === frame.intentId))
  assert.ok(timerCallback)
})

test('late dismiss and retirement cleanup cannot clear a newer unrelated result frame', async () => {
  const f = fixture(), frame = await f.open()
  f.intents.dismiss(owner, { intentId: frame.intentId, resultSetId: frame.resultSetId })
  const unrelated = f.actions.publish({ owner, items: [target().item] })
  f.intents.dismiss(owner, { intentId: frame.intentId, resultSetId: frame.resultSetId })
  f.intents.revalidate()
  assert.equal(f.actions.currentResultSet(owner), unrelated.resultSetId)
  await f.intents.close()
})

test('a refreshed no-view frame requires visible review and retires when the palette is hidden', async () => {
  const f = fixture()
  try {
    f.setTarget(target('no-view'))
    f.setVisible(true)
    const initial = await f.open()
    const review = await f.intents.refresh(owner, { intentId: initial.intentId, resultSetId: initial.resultSetId })
    assert.equal(review.activation, 'review')
    const record = recordFor(f.actions, review)
    f.setVisible(false)
    assert.throws(() => f.intents.claim(record), /unavailable/i)
    f.intents.ownerHidden(owner)
    assert.equal(f.intents.ownsFrame(owner), false)
    assert.equal(f.getCurrentResultSet(), undefined)
  } finally { await f.intents.close() }
})
