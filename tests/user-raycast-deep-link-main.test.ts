import assert from 'node:assert/strict'
import { test } from 'node:test'
import { runInNewContext } from 'node:vm'
import ts from 'typescript'
// @ts-expect-error Existing first-party JavaScript proof pattern.
import { commandLinkMainBinding } from '../scripts/user-raycast-deep-link-proof.mjs'
import { UserRaycastCommandLaunchError } from '../src/user-raycast-launch.ts'
import { parseUserRaycastDeepLink } from '../src/user-raycast-deep-link.ts'
import { LAUNCHER_COLD_COMMAND_LINK_FIXTURE, type LauncherColdCommandLinkProof } from '../src/launcher-proof-mode.ts'

function mainOpen(context: object): (...args: unknown[]) => Promise<void> {
  const code = ts.transpileModule(commandLinkMainBinding('openUserRaycastDeepLink') + '\nopenUserRaycastDeepLink', { compilerOptions: { target: ts.ScriptTarget.ES2024 } }).outputText
  return runInNewContext(code, context)
}

function harness(options: {
  mode?: 'view' | 'no-view' | 'menu-bar'
  input?: Record<string, unknown>
  resolve?: () => Promise<void>
  prepare?: () => Promise<void>
  show?: () => Promise<void>
  question?: () => Promise<{ response: number }>
  reviewErrorAt?: number
  registered?: boolean
  initialWindowPresent?: boolean
  startError?: Error
  proof?: { mode: 'coldCommandLink' | 'openUrlCommandLink'; fixture: LauncherColdCommandLinkProof }
} = {}) {
  const calls: string[] = [], launches: unknown[][] = [], dialogs: Record<string, unknown>[] = []
  const state = { generation: 3, busy: false, preferencesOpen: false, sourceBusy: false, destroyed: false, visible: true, focused: true, reviewCount: 0, windowPresent: options.initialWindowPresent ?? true }
  const install = { prepareCommandLaunch: (...args: unknown[]) => { calls.push('review'); return { ownerOrAuthorName: 'Studio', candidate: { extensionId: 'tools' }, args } } }
  const window = { webContents: { id: 71, isDestroyed: () => state.destroyed }, isDestroyed: () => state.destroyed,
    isVisible: () => state.visible, isFocused: () => state.focused }
  const target = { installationId: 'legacy', install, command: 'run', digest: 'a'.repeat(64), mode: options.mode ?? 'view', input: options.input ?? { launchType: 'userInitiated' } }
  let holds = 0
  const context = { UserRaycastCommandLaunchError, quitting: false, trustedRaycastDenyEffectsProofEnabled: options.proof !== undefined,
    launcherProofMode: options.proof ? { [options.proof.mode]: options.proof.fixture } : {},
    userRaycastSelection: { get busy() { return state.busy }, get preferencesOpen() { return state.preferencesOpen } },
    get userRaycastSourceBusy() { return state.sourceBusy },
    userRaycast: { startInstalledCommand: async (...args: unknown[]) => { calls.push('start'); launches.push(args); if (options.startError) throw options.startError } },
    userRaycastCatalog: { reviewSelection: () => { calls.push('catalog-review'); state.reviewCount++; if (state.reviewCount === options.reviewErrorAt) throw new Error('Review rejected') } },
    get launcherOwnerGeneration() { return state.generation }, launcherOwnerReady: Promise.resolve(),
    launcherController: {
      prepare: async () => { calls.push('prepare'); await options.prepare?.(); state.windowPresent = true; return window },
      show: async () => { calls.push('show'); await options.show?.(); state.visible = true; state.focused = true },
      retainForDialog: () => { calls.push('hold'); holds++; return () => { calls.push('release'); holds-- } },
    },
    resolveUserRaycastDeepLinkTarget: async () => { calls.push('resolve'); await options.resolve?.(); return target },
    BrowserWindow: { getAllWindows: () => state.windowPresent ? [window] : [] }, launcherWindowRegistry: { roleOf: () => options.registered === false ? undefined : 'launcher' },
    restoreUserRaycastMenus: () => { calls.push('menus') }, userRaycastLinkWindow: undefined,
    showDesktopMessageBox: async (_parent: unknown, dialogOptions: Record<string, unknown>) => { calls.push('question'); dialogs.push(dialogOptions); return options.question ? options.question() : { response: 1 } },
  }
  return { calls, launches, dialogs, context, state, install, window, target, get holds() { return holds }, open: mainOpen(context) }
}

for (const mode of ['coldCommandLink', 'openUrlCommandLink'] as const) test(`private ${mode} dispatch admits only the pinned fixture intent and installed view`, async () => {
  const fixture = LAUNCHER_COLD_COMMAND_LINK_FIXTURE, intent = parseUserRaycastDeepLink(fixture.url)!
  const prepare = () => {
    const f = harness({ proof: { mode, fixture: { ...fixture, intent } } })
    Object.assign(f.target, { installationId: fixture.installationId, digest: fixture.digest, command: intent.name })
    return f
  }
  const signal = new AbortController().signal
  const accepted = prepare()
  await accepted.open(intent, signal)
  assert.equal(accepted.launches.length, 1)
  assert.equal(accepted.dialogs.length, 0)
  assert.ok(accepted.calls.includes('show'))

  const changedIntent = prepare()
  await assert.rejects(changedIntent.open({ ...intent, fallbackText: 'different' }, signal), /cancel/i)
  assert.deepEqual(changedIntent.calls, [])
  for (const change of [{ installationId: 'other' }, { digest: 'a'.repeat(64) }, { command: 'other' }, { mode: 'menu-bar' }, { input: { launchType: 'background' } }]) {
    const refused = prepare()
    Object.assign(refused.target, change)
    await assert.rejects(refused.open(intent, signal), /unavailable/i)
    assert.deepEqual(refused.calls, ['resolve'])
    assert.deepEqual(refused.launches, [])
    assert.deepEqual(refused.dialogs, [])
  }
})

test('a foreground command link prepares and shows its real launcher owner before entering the existing command owner', async () => {
  const calls: string[] = [], launches: unknown[][] = []
  const install = { prepareCommandLaunch: () => { calls.push('review'); return { ownerOrAuthorName: 'Studio', candidate: { extensionId: 'tools' } } } }
  const window = { webContents: { id: 71, isDestroyed: () => false }, isDestroyed: () => false, isVisible: () => true }
  const target = { installationId: 'legacy', install, command: 'run', digest: 'a'.repeat(64), mode: 'view', input: { launchType: 'userInitiated', fallbackText: '  雪  ' } }
  const context = { UserRaycastCommandLaunchError, quitting: false, trustedRaycastDenyEffectsProofEnabled: false,
    userRaycastSelection: { busy: false, preferencesOpen: false }, userRaycastSourceBusy: false,
    userRaycast: { startInstalledCommand: async (...args: unknown[]) => { calls.push('start'); launches.push(args) } },
    userRaycastCatalog: { reviewSelection: () => ({ install }) }, launcherOwnerGeneration: 3, launcherOwnerReady: Promise.resolve(),
    launcherController: { prepare: async () => { calls.push('prepare'); return window }, show: async () => { calls.push('show') } },
    resolveUserRaycastDeepLinkTarget: async () => { calls.push('resolve'); return target },
    BrowserWindow: { getAllWindows: () => [window] }, launcherWindowRegistry: { roleOf: () => 'launcher' },
    restoreUserRaycastMenus: () => { calls.push('menus') }, userRaycastLinkWindow: undefined,
  }
  const open = mainOpen(context)
  await open(parseUserRaycastDeepLink('tockteam://extensions/Studio/tools/run?fallbackText=%20%20%E9%9B%AA%20%20')!, new AbortController().signal)
  assert.equal(launches.length, 1)
  assert.equal(calls.indexOf('resolve') < calls.indexOf('prepare'), true)
  assert.equal(calls.indexOf('prepare') < calls.indexOf('show'), true)
  assert.equal(calls.indexOf('review') < calls.indexOf('show'), true)
  assert.equal(calls.indexOf('show') < calls.indexOf('start'), true)
  assert.equal((launches[0]?.[0] as { webContentsId: number }).webContentsId, 71)
  assert.equal(launches[0]?.[1], install)
  assert.deepEqual(launches[0]?.slice(2), ['run', target.input, target.digest])
})

test('a menu link asks before saving any inputs and starts only after a current affirmative answer', async () => {
  const decision = Promise.withResolvers<{ response: number }>(), dialogs: Array<{ parent: unknown; options: Record<string, unknown> }> = []
  const launches: unknown[][] = [], calls: string[] = []
  const install = { prepareCommandLaunch: () => { calls.push('review'); return { ownerOrAuthorName: 'Studio', candidate: { extensionId: 'tools' } } } }
  const window = { webContents: { id: 71, isDestroyed: () => false }, isDestroyed: () => false, isVisible: () => true }
  const target = { installationId: 'legacy', install, command: 'menu', digest: 'a'.repeat(64), mode: 'menu-bar', input: { launchType: 'userInitiated', arguments: { secret: 'Do Not Display or Save Before Yes' }, fallbackText: 'Private Menu Fallback' } }
  let holds = 0
  const context = { UserRaycastCommandLaunchError, quitting: false, trustedRaycastDenyEffectsProofEnabled: false,
    userRaycastSelection: { busy: false, preferencesOpen: false }, userRaycastSourceBusy: false,
    userRaycast: { startInstalledCommand: async (...args: unknown[]) => { launches.push(args) } },
    userRaycastCatalog: { reviewSelection: () => ({ install }) }, launcherOwnerGeneration: 3, launcherOwnerReady: Promise.resolve(),
    launcherController: { prepare: async () => window, show: async () => {}, retainForDialog: () => { holds++; return () => { holds-- } } },
    resolveUserRaycastDeepLinkTarget: async () => target,
    BrowserWindow: { getAllWindows: () => [window] }, launcherWindowRegistry: { roleOf: () => 'launcher' },
    restoreUserRaycastMenus: () => { calls.push('menus') }, userRaycastLinkWindow: undefined,
    showDesktopMessageBox: async (parent: unknown, options: Record<string, unknown>) => { dialogs.push({ parent, options }); return decision.promise },
  }
  const pending = mainOpen(context)(parseUserRaycastDeepLink('tockteam://extensions/Studio/tools/menu')!, new AbortController().signal)
  void pending.catch(() => {})
  try {
    await new Promise<void>(resolve => setImmediate(resolve))
    assert.equal(dialogs.length, 1); assert.equal(dialogs[0]?.parent, window); assert.equal(holds, 1)
    const options = dialogs[0]!.options
    assert.equal(options.defaultId, 1); assert.equal(options.cancelId, 1)
    assert.equal(JSON.stringify(options.buttons), JSON.stringify(['Start Menu and Save Inputs', 'Cancel']))
    assert.match(String(options.detail), /passwords|password/i)
    assert.equal(JSON.stringify(options).includes(target.input.arguments.secret), false)
    assert.equal(JSON.stringify(options).includes(target.input.fallbackText), false)
    assert.equal(launches.length, 0)
    decision.resolve({ response: 0 }); await pending
    assert.equal(launches.length, 1); assert.equal(holds, 0); assert.ok(calls.includes('menus'))
  } finally { decision.resolve({ response: 1 }); await pending.catch(() => {}) }
})

test('headless background links prepare invisibly while foreground requests still show', async () => {
  const background = harness({ mode: 'no-view', input: { launchType: 'background', arguments: { query: 'keep' } } })
  await background.open(parseUserRaycastDeepLink('tockteam://extensions/Studio/tools/run')!, new AbortController().signal)
  assert.deepEqual(background.calls.filter(call => ['prepare', 'show', 'start'].includes(call)), ['prepare', 'start'])
  assert.equal(background.state.visible, true); assert.equal(background.state.focused, true)
  assert.deepEqual(background.launches[0]?.slice(2), ['run', background.target.input, background.target.digest])

  const headlessForeground = harness({ mode: 'no-view', input: { launchType: 'userInitiated' } })
  await headlessForeground.open(parseUserRaycastDeepLink('tockteam://extensions/Studio/tools/run')!, new AbortController().signal)
  assert.ok(headlessForeground.calls.indexOf('show') < headlessForeground.calls.indexOf('start'))

  const normalizedView = harness({ mode: 'view', input: { launchType: 'userInitiated' } })
  await normalizedView.open(parseUserRaycastDeepLink('tockteam://extensions/Studio/tools/run?launchType=background')!, new AbortController().signal)
  assert.ok(normalizedView.calls.indexOf('show') < normalizedView.calls.indexOf('start'))
  assert.equal((normalizedView.launches[0]?.[3] as { launchType: string }).launchType, 'userInitiated')
})

test('a canceled menu question and a rejected native question release the dialog hold without starting', async () => {
  const declined = harness({ mode: 'menu-bar', question: async () => ({ response: 1 }) })
  await declined.open(parseUserRaycastDeepLink('tockteam://extensions/Studio/tools/run')!, new AbortController().signal)
  assert.equal(declined.launches.length, 0); assert.equal(declined.holds, 0)
  assert.ok(declined.calls.includes('release')); assert.equal(declined.calls.includes('menus'), false)

  const rejected = harness({ mode: 'menu-bar', question: async () => { throw new Error('Native question rejected') } })
  await assert.rejects(rejected.open(parseUserRaycastDeepLink('tockteam://extensions/Studio/tools/run')!, new AbortController().signal), /Native question rejected/)
  assert.equal(rejected.launches.length, 0); assert.equal(rejected.holds, 0)
  assert.ok(rejected.calls.includes('release'))
})

test('a pre-aborted request and an unregistered window cannot reach target resolution or command start', async () => {
  const aborted = harness(), signal = new AbortController()
  signal.abort()
  await assert.rejects(aborted.open(parseUserRaycastDeepLink('tockteam://extensions/Studio/tools/run')!, signal.signal), /cancel/i)
  assert.equal(aborted.calls.includes('resolve'), false); assert.equal(aborted.launches.length, 0)

  const unregistered = harness({ registered: false })
  await assert.rejects(unregistered.open(parseUserRaycastDeepLink('tockteam://extensions/Studio/tools/run')!, new AbortController().signal), /cancel/i)
  assert.equal(unregistered.launches.length, 0)
})

test('review failures reject before showing and a changed reviewed digest rejects after confirmation', async () => {
  const beforeShow = harness({ reviewErrorAt: 1 })
  await assert.rejects(beforeShow.open(parseUserRaycastDeepLink('tockteam://extensions/Studio/tools/run')!, new AbortController().signal), /Review rejected/)
  assert.equal(beforeShow.calls.includes('show'), false); assert.equal(beforeShow.launches.length, 0)

  const afterQuestion = harness({ mode: 'menu-bar', reviewErrorAt: 2, question: async () => ({ response: 0 }) })
  await assert.rejects(afterQuestion.open(parseUserRaycastDeepLink('tockteam://extensions/Studio/tools/run')!, new AbortController().signal), /Review rejected/)
  assert.ok(afterQuestion.calls.includes('question')); assert.equal(afterQuestion.launches.length, 0); assert.equal(afterQuestion.holds, 0)
})

test('owner generation may advance during the initial hidden prepare before the owner is bound', async () => {
  const fixture = harness({ mode: 'no-view', input: { launchType: 'background' }, initialWindowPresent: false, prepare: async () => { fixture.state.generation++ } })
  await fixture.open(parseUserRaycastDeepLink('tockteam://extensions/Studio/tools/run')!, new AbortController().signal)
  assert.equal(fixture.launches.length, 1)
  assert.equal(fixture.launches[0]?.[0] && (fixture.launches[0][0] as { webContentsId: number }).webContentsId, 71)
})

test('navigation of an existing registered launcher during prepare cancels instead of adopting its new generation', async () => {
  const gate = Promise.withResolvers<void>(), entered = Promise.withResolvers<void>()
  const fixture = harness({ mode: 'no-view', input: { launchType: 'background' }, prepare: async () => { entered.resolve(); await gate.promise } })
  const pending = fixture.open(parseUserRaycastDeepLink('tockteam://extensions/Studio/tools/run')!, new AbortController().signal)
  void pending.catch(() => {})
  try {
    await entered.promise
    assert.deepEqual(fixture.context.BrowserWindow.getAllWindows(), [fixture.window], 'the already-owned launcher remains the same BrowserWindow during navigation')
    fixture.state.generation++
    gate.resolve()
    await assert.rejects(pending, error => error instanceof UserRaycastCommandLaunchError && error.code === 'cancelled')
    assert.equal(fixture.launches.length, 0)
  } finally { gate.resolve(); await pending.catch(() => {}) }
})

test('a new hidden owner cannot adopt a second document transition during its initial preparation', async () => {
  const fixture = harness({ initialWindowPresent: false, prepare: async () => { fixture.state.generation += 2 } })
  await assert.rejects(fixture.open(parseUserRaycastDeepLink('tockteam://extensions/Studio/tools/run')!, new AbortController().signal), /cancel/i)
  assert.equal(fixture.launches.length, 0)
})

test('a prepared replacement cannot take an intent that already captured another registered window', async () => {
  const fixture = harness(), replacement = { ...fixture.window, webContents: { ...fixture.window.webContents, id: 72 } }
  let prepared = false
  fixture.context.launcherController.prepare = async () => { prepared = true; return replacement }
  fixture.context.BrowserWindow.getAllWindows = () => [prepared ? replacement : fixture.window]
  await assert.rejects(fixture.open(parseUserRaycastDeepLink('tockteam://extensions/Studio/tools/run')!, new AbortController().signal), /cancel/i)
  assert.equal(fixture.launches.length, 0)
})

test('the active launcher window binding is released after completed, canceled, and throwing opens', async t => {
  await t.test('completed', async () => {
    const completed = harness({ mode: 'no-view', input: { launchType: 'background' } })
    await completed.open(parseUserRaycastDeepLink('tockteam://extensions/Studio/tools/run')!, new AbortController().signal)
    assert.equal(completed.context.userRaycastLinkWindow, undefined)
  })
  await t.test('canceled', async () => {
    const canceled = harness({ mode: 'view', show: async () => { canceled.state.destroyed = true } })
    await assert.rejects(canceled.open(parseUserRaycastDeepLink('tockteam://extensions/Studio/tools/run')!, new AbortController().signal), /cancel/i)
    assert.equal(canceled.context.userRaycastLinkWindow, undefined)
  })
  await t.test('throwing', async () => {
    const throwing = harness({ mode: 'no-view', input: { launchType: 'background' }, startError: new Error('Command owner failed') })
    await assert.rejects(throwing.open(parseUserRaycastDeepLink('tockteam://extensions/Studio/tools/run')!, new AbortController().signal), /Command owner failed/)
    assert.equal(throwing.context.userRaycastLinkWindow, undefined)
  })
})

test('request cancellation or owner loss during resolution, prepare, show, and confirmation prevents start', async t => {
  const scenarios = [
    { phase: 'resolution', mode: 'view' as const, invalidate: (fixture: ReturnType<typeof harness>, controller: AbortController) => { controller.abort() } },
    { phase: 'prepare', mode: 'view' as const, invalidate: (fixture: ReturnType<typeof harness>) => { fixture.state.busy = true } },
    { phase: 'prepare-window-destroyed', mode: 'view' as const, invalidate: (fixture: ReturnType<typeof harness>) => { fixture.state.destroyed = true } },
    { phase: 'show', mode: 'view' as const, invalidate: (fixture: ReturnType<typeof harness>) => { fixture.state.generation++ } },
    { phase: 'show-source-change', mode: 'view' as const, invalidate: (fixture: ReturnType<typeof harness>) => { fixture.state.sourceBusy = true } },
    { phase: 'confirmation', mode: 'menu-bar' as const, invalidate: (fixture: ReturnType<typeof harness>) => { fixture.state.preferencesOpen = true } },
  ]
  for (const scenario of scenarios) await t.test(scenario.phase, async () => {
    const gate = Promise.withResolvers<unknown>(), entered = Promise.withResolvers<void>()
    const pause = async (): Promise<void> => { entered.resolve(); await gate.promise }
    const options = scenario.phase === 'resolution' ? { resolve: pause }
      : scenario.phase.startsWith('prepare') ? { prepare: pause }
        : scenario.phase.startsWith('show') ? { show: pause }
          : { question: async () => { entered.resolve(); return await gate.promise as { response: number } } }
    const fixture = harness({ mode: scenario.mode, ...options })
    const controller = new AbortController()
    const pending = fixture.open(parseUserRaycastDeepLink('tockteam://extensions/Studio/tools/run')!, controller.signal)
    void pending.catch(() => {})
    try {
      await entered.promise
      scenario.invalidate(fixture, controller)
      gate.resolve({ response: 0 })
      await assert.rejects(pending, /cancel/i)
      assert.equal(fixture.launches.length, 0)
      if (scenario.phase === 'confirmation') assert.equal(fixture.holds, 0)
    } finally { gate.resolve({ response: 1 }); await pending.catch(() => {}) }
  })
})
