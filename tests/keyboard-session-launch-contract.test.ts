import assert from 'node:assert/strict'
import childProcess, { type ChildProcess } from 'node:child_process'
import { EventEmitter } from 'node:events'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { syncBuiltinESMExports } from 'node:module'
import { join } from 'node:path'
import { test, type TestContext } from 'node:test'
import { runInNewContext } from 'node:vm'
import { hasOwnedChildRetired } from '../src/user-raycast-process.ts'
import { UserRaycastInstallCatalog } from '../src/user-raycast-catalog.ts'
import { createUserRaycastLauncherSearch } from '../src/user-raycast-launcher-search.ts'
import {
  LAUNCHER_INSTALLED_FIRST_USE_FLAG,
  LAUNCHER_OWNED_FILE_PICKER_FOREGROUND_APPROVED_ENV,
  LAUNCHER_OWNED_FILE_PICKER_PROOF_FLAG,
  LAUNCHER_OWNED_KEYBOARD_SESSION_FOREGROUND_APPROVED_ENV,
  LAUNCHER_OWNED_KEYBOARD_SESSION_PROOF_FLAG,
  LAUNCHER_OWNED_PREFERENCE_PICKERS_FOREGROUND_APPROVED_ENV,
  LAUNCHER_OWNED_PREFERENCE_PICKERS_PROOF_FLAG,
} from '../src/launcher-proof-mode.ts'
import { resolveLauncherDisplayWorkArea } from '../src/launcher-window-controller.ts'
const host = await import('../scripts/launcher-packaged-smoke.mjs')
// @ts-expect-error The signed proof scene selector and closed CLI gate are first-party ESM helpers.
const proof = await import('../scripts/raycast-packaged-desktop-proof.mjs')
// @ts-expect-error First-party signed-app scene.
const keyboardScene = await import('../scripts/raycast-owned-keyboard-session-proof-scene.mjs')

const userData = '/private/tmp/raycast-packaged-desktop.noindex-A1b2C3/user-data'
const port = 43210
const options = {
  authorization: 'user-approved-main-display',
  foregroundManualKeyboardSession: true,
  inactiveVisualProof: false,
  workbenchOnly: true,
  preserveHome: true,
  flag: '--tockteam-launcher-installed-smoke',
  env: { TOCKTEAM_INSTALLED_SMOKE: '1' },
}

const partialKeyboardCounts = Object.freeze({
  searchChoices: 0,
  toastRequests: 0,
  toastCallsReturned: 0,
  toastPrimary: 0,
  toastSecondary: 0,
  confirmationRequests: 0,
  confirmationResponses: 0,
  confirmationConfirmed: 0,
  confirmationDismissed: 0,
  formDateChanges: 1,
  formDateSubmissions: 0,
  actionDateChanges: 0,
  dropdownSearches: 0,
  dropdownChanges: 0,
  tagChanges: 0,
})
const partialKeyboardFlags = Object.freeze({
  formDateKindKnown: true,
  formDateFullDay: true,
  actionDateKindKnown: false,
  actionDateFullDay: false,
  dropdownGreenSearchSeen: false,
  dropdownSelectionKnown: false,
  dropdownGreenSelected: false,
  tagSelectionKnown: false,
  tagHasRed: false,
  tagHasBlue: false,
})

async function writeKeyboardProgressFixture(
  supportPath: string,
  sessionId: string,
  countOverrides: Partial<Record<keyof typeof partialKeyboardCounts, number>> = {},
  flagOverrides: Partial<Record<keyof typeof partialKeyboardFlags, boolean>> = {},
) {
  const directory = join(supportPath, 'keyboard-voiceover-sessions')
  await mkdir(directory, { mode: 0o700 })
  const progressPath = join(directory, `session-${sessionId}.json`)
  const counts = { ...partialKeyboardCounts, ...countOverrides }
  const flags = { ...partialKeyboardFlags, ...flagOverrides }
  await writeFile(progressPath, JSON.stringify({ schema: keyboardScene.KEYBOARD_SESSION_PROGRESS_SCHEMA, sessionId, counts, flags }), { mode: 0o600 })
  return { progressPath, counts, flags }
}

function evaluateSessionStatusPredicate(
  predicate: (argument: { text: string; sessionId: string }) => boolean,
  argument: { text: string; sessionId: string },
  displayedSessionId: string,
) {
  const form = {
    querySelectorAll(selector: string) {
      assert.equal(selector, '*')
      return [
        { childElementCount: 0, textContent: 'Progress Session' },
        { childElementCount: 0, textContent: displayedSessionId },
        { childElementCount: 0, textContent: argument.text },
      ]
    },
  }
  const document = {
    querySelectorAll(selector: string) {
      assert.equal(selector, 'form')
      return [form]
    },
  }
  return runInNewContext(`(${predicate.toString()})(argument)`, { argument, document }) as boolean
}

test('keyboard session gets a dedicated foreground, preserved-HOME launch contract', () => {
  const input = { platform: 'darwin' as const, userData, port, extraArgs: [LAUNCHER_OWNED_KEYBOARD_SESSION_PROOF_FLAG], launchOptions: options }
  assert.equal(host.assertForegroundManualKeyboardSessionLaunch(input), true)
  assert.equal(host.assertForegroundManualFilePickerLaunch(input), false)
  assert.equal(host.assertForegroundManualPreferencePickersLaunch(input), false)
  const resolved = host.resolvePackagedLaunchEnvironment(options, {})
  assert.equal(resolved.HOME, process.env.HOME)
  assert.equal(resolved.TMPDIR, undefined)
  assert.equal(resolved.TOCKTEAM_LAUNCHER_SMOKE_EXTENDED_DISPLAY, '0')
  assert.equal(resolved.TOCKTEAM_LAUNCHER_SMOKE_REQUIRE_EXTENDED_DISPLAY, '0')
  const stale = host.smokeEnvironment({ [LAUNCHER_OWNED_KEYBOARD_SESSION_FOREGROUND_APPROVED_ENV]: 'stale' }, userData)
  assert.equal(stale[LAUNCHER_OWNED_KEYBOARD_SESSION_FOREGROUND_APPROVED_ENV], undefined)
})

test('the keyboard check opens only on the requested extended display', () => {
  const launchOptions = { ...options, keyboardSessionExtendedDisplay: true }
  const input = { platform: 'darwin' as const, userData, port, extraArgs: [LAUNCHER_OWNED_KEYBOARD_SESSION_PROOF_FLAG], launchOptions }
  assert.equal(host.assertForegroundManualKeyboardSessionLaunch(input), true)
  const env = host.resolvePackagedLaunchEnvironment(launchOptions, {})
  const prefer = env.TOCKTEAM_LAUNCHER_SMOKE_EXTENDED_DISPLAY === '1'
  const requireExtended = env.TOCKTEAM_LAUNCHER_SMOKE_REQUIRE_EXTENDED_DISPLAY === '1'
  assert.ok(prefer && requireExtended)
  const builtIn = { id: 1, workArea: { x: 0, y: 0, width: 1512, height: 982 } }
  const iPad = { id: 2, workArea: { x: 1512, y: 0, width: 1366, height: 1024 } }
  assert.deepEqual(resolveLauncherDisplayWorkArea([builtIn, iPad], builtIn.id, builtIn.workArea, prefer, requireExtended), iPad.workArea)
  assert.throws(() => resolveLauncherDisplayWorkArea([builtIn], builtIn.id, builtIn.workArea, prefer, requireExtended), /connected extended display/u)
  assert.equal(proof.assertKeyboardSessionExtendedDisplayMode({ scene: 'keyboard-session', requested: true }), true)
  assert.throws(() => proof.assertKeyboardSessionExtendedDisplayMode({ scene: 'detail', requested: true }), /requires --keyboard-session-only/u)
})

test('keyboard session refuses mode mixing, global inspection, and widened launch inputs', () => {
  const base = { platform: 'darwin' as const, userData, port, extraArgs: [LAUNCHER_OWNED_KEYBOARD_SESSION_PROOF_FLAG], launchOptions: options }
  const rejected = [
    { launchOptions: { ...options, foregroundManualFilePicker: true } },
    { launchOptions: { ...options, foregroundManualPreferencePickers: true } },
    { launchOptions: { ...options, nativeFilePickerObservation: true } },
    { launchOptions: { ...options, inactiveVisualProof: true } },
    { launchOptions: { ...options, preserveHome: false } },
    { launchOptions: { ...options, focusProofTimeoutMs: 10000 } },
    { launchOptions: { ...options, flag: '--tockteam-launcher-packaged-smoke', env: { TOCKTEAM_PACKAGED_SMOKE: '1' } } },
    { launchOptions: { ...options, env: { TOCKTEAM_INSTALLED_SMOKE: '1', [LAUNCHER_OWNED_KEYBOARD_SESSION_FOREGROUND_APPROVED_ENV]: '1' } } },
    { userData: '/tmp/user-data' },
    { extraArgs: [LAUNCHER_OWNED_KEYBOARD_SESSION_PROOF_FLAG, '--inspect=127.0.0.1:0'] },
    { extraArgs: [LAUNCHER_OWNED_KEYBOARD_SESSION_PROOF_FLAG, '--toggle'] },
    { extraArgs: [LAUNCHER_OWNED_FILE_PICKER_PROOF_FLAG] },
    { extraArgs: [LAUNCHER_OWNED_PREFERENCE_PICKERS_PROOF_FLAG] },
    { platform: 'linux' as const },
  ]
  for (const patch of rejected) {
    assert.throws(() => host.assertForegroundManualKeyboardSessionLaunch({ ...base, ...patch }),
      /foreground|keyboard-session|private profile|macOS-only|dedicated proof argument/iu)
  }
})

test('keyboard scene approval is exclusive and requires the disposable single-install host', () => {
  assert.equal(proof.packagedProofScene({ keyboardSessionOnly: true }), 'keyboard-session')
  assert.equal(proof.assertOwnedKeyboardSessionMode({ scene: 'keyboard-session', approved: true,
    disposableInstalled: true, singleInstall: true }), true)
  assert.equal(proof.assertOwnedKeyboardSessionMode({ scene: 'keyboard-session', stageAndWait: true,
    disposableInstalled: true, singleInstall: true }), true)
  assert.throws(() => proof.packagedProofScene({ keyboardSessionOnly: true, ownedClipboardOnly: true }), /one exclusive/iu)
  assert.throws(() => proof.assertOwnedKeyboardSessionMode({ scene: 'commands', approved: true }), /exclusive/iu)
  assert.throws(() => proof.assertOwnedKeyboardSessionMode({ scene: 'commands', stageAndWait: true }), /exclusive/iu)
  assert.throws(() => proof.assertOwnedKeyboardSessionMode({ scene: 'keyboard-session', approved: false,
    disposableInstalled: true, singleInstall: true }), /foreground approval/iu)
  assert.throws(() => proof.assertOwnedKeyboardSessionMode({ scene: 'keyboard-session', approved: true, stageAndWait: true,
    disposableInstalled: true, singleInstall: true }), /exactly one/iu)
  assert.throws(() => proof.assertOwnedKeyboardSessionMode({ scene: 'keyboard-session', approved: true,
    disposableInstalled: false, singleInstall: true }), /disposable-installed/iu)
})

test('the keyboard session opens the actual search result from the disposable profile', { skip: process.platform !== 'darwin' }, async t => {
  const root = await mkdtemp('/private/tmp/raycast-packaged-desktop.noindex-')
  t.after(() => rm(root, { recursive: true, force: true }))
  const profile = join(root, 'user-data'), fixture = join(root, 'first-party-command')
  await mkdir(profile, { mode: 0o700 })
  await mkdir(fixture, { mode: 0o700 })
  const fixtures = await keyboardScene.prepareKeyboardSessionProof(fixture, profile)
  assert.equal(keyboardScene.verifyPreparedKeyboardSessionProof(fixtures).digest, keyboardScene.KEYBOARD_SESSION_DIGEST)
  const catalog = new UserRaycastInstallCatalog({ root: join(profile, 'launcher/user-raycast-catalog'), legacyRoot: join(profile, 'launcher/user-raycast-install') })
  const rows = await createUserRaycastLauncherSearch(() => catalog).loadIndexedItems()
  assert.equal(rows.length, 1)
  assert.equal(rows[0]!.name, keyboardScene.KEYBOARD_SESSION_TITLE)
  let opened = false, selected = false
  const search = {
    waitFor: async () => {}, fill: async (text: string) => assert.equal(text, rows[0]!.name),
    press: async (key: string) => { assert.ok(selected); assert.equal(key, 'Enter'); opened = true },
  }
  const page = {
    locator: (selector: string) => {
      if (selector === '#launcher-search') return search
      assert.equal(selector, '[data-result-id="' + rows[0]!.id + '"][aria-selected="true"]')
      selected = true
      return { waitFor: async () => {}, count: async () => 1 }
    },
    getByText: (text: string) => {
      assert.ok(opened); assert.equal(text, 'Form Date')
      return { waitFor: async () => {} }
    },
  }
  const outcome = await keyboardScene.openKeyboardSessionCommand({ page, fixtures, phase: () => {},
    activeChildren: () => opened ? ['keyboard-session'] : [], signal: new AbortController().signal })
  assert.ok(outcome.commandOpenByAppScopedAutomation)
  assert.equal(outcome.runnerSentGlobalKeyboardInput, false)
})

test('the saved picker choices cannot qualify missing search, Toast, confirmation, or date callbacks', { skip: process.platform !== 'darwin' }, async t => {
  const supportPath = await mkdtemp('/private/tmp/keyboard-session-progress.noindex-')
  t.after(() => rm(supportPath, { recursive: true, force: true }))
  const directory = join(supportPath, 'keyboard-voiceover-sessions')
  await mkdir(directory, { mode: 0o700 })
  const sessionId = 'cf5eac37-9ed4-4adc-9771-a832dd2614be', progressPath = join(directory, 'session-' + sessionId + '.json')
  const counts = { searchChoices: 0, toastRequests: 0, toastCallsReturned: 0, toastPrimary: 0, toastSecondary: 0,
    confirmationRequests: 0, confirmationResponses: 0, confirmationConfirmed: 0, confirmationDismissed: 0,
    formDateChanges: 0, formDateSubmissions: 0, actionDateChanges: 0, dropdownSearches: 1, dropdownChanges: 1, tagChanges: 2 }
  const flags = { formDateKindKnown: false, formDateFullDay: false, actionDateKindKnown: false, actionDateFullDay: false,
    dropdownGreenSearchSeen: true, dropdownSelectionKnown: true, dropdownGreenSelected: true, tagSelectionKnown: true, tagHasRed: false, tagHasBlue: true }
  const save = () => writeFile(progressPath, JSON.stringify({ schema: keyboardScene.KEYBOARD_SESSION_PROGRESS_SCHEMA, sessionId, counts, flags }), { mode: 0o600 })
  await save()
  const partial = keyboardScene.readKeyboardSessionProgress({ supportPath })
  assert.equal(partial.allCallbackChecksPassed, false)
  assert.deepEqual(partial.callbackChecks, { dropdownAndTags: true, search: false, bothToastActions: false,
    twoDismissalResponses: false, formDate: false, actionDate: false })
  Object.assign(counts, { searchChoices: 1, toastRequests: 2, toastCallsReturned: 2, toastPrimary: 1, toastSecondary: 1,
    confirmationRequests: 2, confirmationResponses: 2, confirmationDismissed: 2, formDateChanges: 1, formDateSubmissions: 1, actionDateChanges: 1 })
  Object.assign(flags, { formDateKindKnown: true, formDateFullDay: true, actionDateKindKnown: true })
  await save()
  const complete = keyboardScene.readKeyboardSessionProgress({ supportPath })
  assert.ok(complete.allCallbackChecksPassed)
  assert.equal(complete.physicalKeypressObservedByRunner, false)
  assert.equal(complete.voiceOverSpeechObservedByRunner, false)
})

test('partial progress preserves a full-day Form Date edit without claiming the unfinished picker or submission steps', { skip: process.platform !== 'darwin' }, async t => {
  const supportPath = await mkdtemp('/private/tmp/keyboard-session-partial.noindex-')
  t.after(() => rm(supportPath, { recursive: true, force: true }))
  const sessionId = '13d8d6fa-d2b1-44e3-9e0c-18ec9aef39a1'
  const { counts } = await writeKeyboardProgressFixture(supportPath, sessionId, {
    searchChoices: 1,
    toastRequests: 2,
    toastCallsReturned: 2,
    toastPrimary: 1,
    toastSecondary: 1,
    confirmationRequests: 2,
    confirmationResponses: 2,
    confirmationConfirmed: 0,
    confirmationDismissed: 2,
    actionDateChanges: 1,
  }, {
    actionDateKindKnown: true,
    actionDateFullDay: false,
  })

  const progress = keyboardScene.readKeyboardSessionProgress({ supportPath })
  assert.deepEqual(progress.counts, counts)
  assert.deepEqual(progress.pickerChecks, { dropdown: false, tags: false })
  assert.deepEqual(progress.callbackChecks, {
    dropdownAndTags: false,
    search: true,
    bothToastActions: true,
    twoDismissalResponses: true,
    formDate: false,
    actionDate: true,
  })
  assert.equal(progress.allCallbackChecksPassed, false)
  assert.equal(progress.physicalKeypressObservedByRunner, false)
  assert.equal(progress.voiceOverSpeechObservedByRunner, false)
})

test('the admitted Electron argv keeps mock keychain first and the new proof flag exact', () => {
  assert.equal(LAUNCHER_INSTALLED_FIRST_USE_FLAG, '--tockteam-launcher-installed-first-use-smoke')
  assert.deepEqual([LAUNCHER_INSTALLED_FIRST_USE_FLAG, LAUNCHER_OWNED_KEYBOARD_SESSION_PROOF_FLAG], [
    '--tockteam-launcher-installed-first-use-smoke', '--tockteam-launcher-owned-keyboard-session-proof',
  ])
})

function mockPackagedProcessCensus(t: TestContext): void {
  t.mock.method(childProcess, 'execFile', ((command: string, args: string[], _options: unknown,
    callback: (error: Error | null, stdout: string, stderr: string) => void) => {
    assert.equal(command, '/bin/ps')
    assert.deepEqual(args, ['-A', '-o', 'pid=,ppid=,pgid=,uid=,lstart=,sess='])
    const query = new EventEmitter()
    queueMicrotask(() => {
      callback(null, '', '')
      query.emit('close', 0, null)
    })
    return query
  }) as unknown as typeof childProcess.execFile)
}

function inertPackagedChild() {
  const child = Object.assign(new EventEmitter(), {
    connected: true,
    exitCode: null as number | null,
    signalCode: null,
    stdout: new EventEmitter(),
    stderr: new EventEmitter(),
    disconnect: () => {},
  })
  const signals: string[] = []
  Object.assign(child, { kill(signal: string) {
    signals.push(signal)
    child.exitCode = 0
    child.connected = false
    child.emit('close', 0)
    return true
  } })
  return { child, signals }
}

test('keyboard session launch reaches only the owned spawn boundary with its dedicated marker', { skip: process.platform !== 'darwin' }, async t => {
  const privateRoot = await mkdtemp('/private/tmp/raycast-packaged-desktop.noindex-')
  t.after(() => rm(privateRoot, { recursive: true, force: true }))
  const privateUserData = join(privateRoot, 'user-data')
  const { child, signals } = inertPackagedChild()
  Object.defineProperty(child, 'pid', { value: 424242 })
  mockPackagedProcessCensus(t)
  const processKill = t.mock.method(process, 'kill', () => { throw new Error('Inert launch test must not signal or probe a process') })
  let spawnInput: { args: string[]; options: { cwd: string; detached: boolean; env: NodeJS.ProcessEnv; stdio: string[] } } | undefined
  let observed = false
  t.mock.method(childProcess, 'spawn', ((_executable: string, args: string[], spawnOptions: { cwd: string; detached: boolean; env: NodeJS.ProcessEnv; stdio: string[] }) => {
    spawnInput = { args, options: spawnOptions }
    return child
  }) as unknown as typeof childProcess.spawn)
  const staleEnvironmentKeys = [
    'TOCKTEAM_PACKAGED_SMOKE', 'TOCKTEAM_LAUNCHER_INACTIVE_VISUAL_PROOF',
    'TOCKTEAM_LAUNCHER_HIDDEN_VISUAL_PROOF', LAUNCHER_OWNED_FILE_PICKER_FOREGROUND_APPROVED_ENV,
    LAUNCHER_OWNED_PREFERENCE_PICKERS_FOREGROUND_APPROVED_ENV, LAUNCHER_OWNED_KEYBOARD_SESSION_FOREGROUND_APPROVED_ENV,
    'TOCKTEAM_LAUNCHER_VISUAL_PROOF_NONCE', 'TOCKTEAM_TRUSTED_RAYCAST_DENY_EFFECTS_PROOF',
  ]
  const staleEnv = new Map<string, string | undefined>(staleEnvironmentKeys.map(key => [key, process.env[key]] as const))
  try {
    process.env.TOCKTEAM_PACKAGED_SMOKE = '1'
    process.env.TOCKTEAM_LAUNCHER_INACTIVE_VISUAL_PROOF = '1'
    process.env.TOCKTEAM_LAUNCHER_HIDDEN_VISUAL_PROOF = '1'
    process.env[LAUNCHER_OWNED_FILE_PICKER_FOREGROUND_APPROVED_ENV] = 'stale'
    process.env[LAUNCHER_OWNED_PREFERENCE_PICKERS_FOREGROUND_APPROVED_ENV] = 'stale'
    process.env[LAUNCHER_OWNED_KEYBOARD_SESSION_FOREGROUND_APPROVED_ENV] = 'stale'
    process.env.TOCKTEAM_LAUNCHER_VISUAL_PROOF_NONCE = 'stale'
    process.env.TOCKTEAM_TRUSTED_RAYCAST_DENY_EFFECTS_PROOF = '0'
    syncBuiltinESMExports()
    await assert.rejects(host.launchPackaged('/not-an-executable', privateUserData, port, [LAUNCHER_OWNED_KEYBOARD_SESSION_PROOF_FLAG], {
      ...options,
      onSpawn: async (actual: ChildProcess) => {
        assert.equal(actual, child)
        assert.equal(child.listenerCount('message'), 0, 'foreground launch must not install the inactive focus-proof client')
        observed = true
        throw new Error('stop at the owned spawn boundary')
      },
    }), /stop at the owned spawn boundary/u)
    assert.equal(observed, true)
    assert.ok(spawnInput)
    const { args, options: spawnOptions } = spawnInput
    assert.deepEqual(args.slice(0, 3), ['--use-mock-keychain', LAUNCHER_INSTALLED_FIRST_USE_FLAG, LAUNCHER_OWNED_KEYBOARD_SESSION_PROOF_FLAG])
    assert.ok(args.includes('--tockteam-launcher-installed-smoke'))
    assert.equal(args.includes('--tockteam-launcher-packaged-smoke'), false)
    assert.equal(args.includes('--toggle'), false)
    assert.ok(args.includes(`--user-data-dir=${privateUserData}`))
    assert.ok(args.includes('--remote-debugging-address=127.0.0.1'))
    assert.ok(args.includes(`--remote-debugging-port=${String(port)}`))
    assert.deepEqual(spawnOptions.stdio, ['ignore', 'pipe', 'pipe', 'ipc'])
    assert.equal(spawnOptions.detached, true)
    assert.equal(spawnOptions.env.HOME, process.env.HOME)
    assert.equal(spawnOptions.env.TOCKTEAM_INSTALLED_SMOKE, '1')
    assert.equal(spawnOptions.env[LAUNCHER_OWNED_KEYBOARD_SESSION_FOREGROUND_APPROVED_ENV], '1')
    assert.equal(spawnOptions.env[LAUNCHER_OWNED_FILE_PICKER_FOREGROUND_APPROVED_ENV], undefined)
    assert.equal(spawnOptions.env[LAUNCHER_OWNED_PREFERENCE_PICKERS_FOREGROUND_APPROVED_ENV], undefined)
    assert.equal(spawnOptions.env.TOCKTEAM_TRUSTED_RAYCAST_DENY_EFFECTS_PROOF, '1')
    assert.match(spawnOptions.env.TOCKTEAM_LAUNCHER_VISUAL_PROOF_NONCE ?? '', /^[a-f0-9]{64}$/u)
    assert.equal(spawnOptions.env.TOCKTEAM_PACKAGED_SMOKE, undefined)
    assert.equal(spawnOptions.env.TOCKTEAM_LAUNCHER_INACTIVE_VISUAL_PROOF, undefined)
    assert.equal(spawnOptions.env.TOCKTEAM_LAUNCHER_HIDDEN_VISUAL_PROOF, undefined)
    assert.equal(signals.length, 1)
    assert.equal(hasOwnedChildRetired(child as unknown as ChildProcess, { group: true }), true)
    assert.equal(processKill.mock.callCount(), 0)
  } finally {
    for (const [key, value] of staleEnv) {
      if (value === undefined) delete process.env[key]
      else process.env[key] = value
    }
    t.mock.restoreAll()
    syncBuiltinESMExports()
  }
})

test('keyboard session reports each selection only after its visible result arrives', async () => {
  const dropdown = Promise.withResolvers<void>()
  const tagWaitStarted = Promise.withResolvers<void>()
  const tag = Promise.withResolvers<void>()
  const dropdownObserved = Promise.withResolvers<void>()
  const events: string[] = []
  const childWitnesses = ['owned-keyboard-child']
  const waiting = keyboardScene.waitForKeyboardSessionSelections({
    page: {
      async waitForFunction(_predicate: unknown, text: string) {
        if (text === 'Green Search Yes · Green Selected Yes') return dropdown.promise
        assert.equal(text, 'Red Removed · Blue Present')
        tagWaitStarted.resolve()
        return tag.promise
      },
    },
    phase(name: string) {
      events.push(name)
      if (name === 'keyboard-session-dropdown-selection-observed') dropdownObserved.resolve()
    },
    activeChildren: () => childWitnesses,
    childWitnesses,
    signal: new AbortController().signal,
  })
  await tagWaitStarted.promise
  const atStart = [...events]
  dropdown.resolve()
  await dropdownObserved.promise
  const afterDropdown = [...events]
  const timedOut = assert.rejects(waiting, /tag selection timed out/)
  tag.reject(new Error('tag selection timed out'))
  await timedOut
  assert.deepEqual(atStart, [])
  assert.deepEqual(afterDropdown, ['keyboard-session-dropdown-selection-observed'])
  assert.deepEqual(events, afterDropdown, 'A timed-out tag choice has no observation')
})

test('a visible Tags result is retained when the window closes before Color is observed', async () => {
  const color = Promise.withResolvers<void>()
  const tags = Promise.withResolvers<void>()
  const tagsObserved = Promise.withResolvers<void>()
  const requested: string[] = []
  const phases: string[] = []
  let closed = false
  let liveChildren = ['owned-keyboard-child']
  const page = {
    isClosed: () => closed,
    async waitForFunction(_predicate: unknown, expectedText: string) {
      requested.push(expectedText)
      if (expectedText === 'Green Search Yes · Green Selected Yes') return color.promise
      assert.equal(expectedText, 'Red Removed · Blue Present')
      return tags.promise
    },
  }
  const waiting = keyboardScene.waitForKeyboardSessionSelections({
    page,
    phase(name: string) {
      phases.push(name)
      if (name === 'keyboard-session-tag-selection-observed') tagsObserved.resolve()
    },
    activeChildren: () => liveChildren,
    childWitnesses: ['owned-keyboard-child'],
    signal: new AbortController().signal,
  })

  assert.deepEqual(requested.sort(), ['Green Search Yes · Green Selected Yes', 'Red Removed · Blue Present'])
  tags.resolve()
  await tagsObserved.promise
  assert.deepEqual(phases, ['keyboard-session-tag-selection-observed'])
  assert.equal(closed, false)

  // This is only a read-side wait observation: no keyboard or callback is synthesized.
  closed = true
  liveChildren = []
  color.reject(new Error('Target closed before Color result appeared'))
  const result = await waiting
  assert.deepEqual(result.pickerChecks, { dropdown: false, tags: true })
  assert.equal(result.allPickerChecksPassed, false)
  assert.deepEqual(phases, ['keyboard-session-tag-selection-observed'])
  assert.equal(result.runnerSentGlobalKeyboardInput, false)
  assert.equal(result.physicalKeypressObservedByRunner, false)
  assert.equal(result.voiceOverSpeechObservedByRunner, false)
})

test('normal quit publishes authenticated partial progress without promoting unfinished keyboard checks', { skip: process.platform !== 'darwin' }, async t => {
  const supportPath = await mkdtemp('/private/tmp/keyboard-session-quit-partial.noindex-')
  t.after(() => rm(supportPath, { recursive: true, force: true }))
  const sessionId = '214de12e-4e40-4f37-b47f-efc00f38a3c5'
  const { counts, flags } = await writeKeyboardProgressFixture(supportPath, sessionId,
    { tagChanges: 2 }, { tagSelectionKnown: true, tagHasRed: false, tagHasBlue: true })

  const color = Promise.withResolvers<void>()
  const tags = Promise.withResolvers<void>()
  const quit = Promise.withResolvers<{ code: number; signal: null }>()
  const requested: Array<{ text: string; sessionId: string }> = []
  let tagPredicateMatched = false
  let closed = false
  let liveChildren = ['owned-keyboard-child']
  const report: {
    progress?: ReturnType<typeof keyboardScene.readKeyboardSessionProgress>
    operatorObservation?: Awaited<ReturnType<typeof keyboardScene.waitForKeyboardSessionSelections>>
    flow?: { children: string[]; statuses: string[] }
  } = {}
  const waiting = keyboardScene.observeKeyboardSessionUntilQuit({
    page: {
      isClosed: () => closed,
      async waitForFunction(predicate: (argument: { text: string; sessionId: string }) => boolean,
        expected: { text: string; sessionId: string }) {
        assert.equal(expected.sessionId, sessionId)
        requested.push(expected)
        if (expected.text === 'Green Search Yes · Green Selected Yes') return color.promise
        assert.equal(expected.text, 'Red Removed · Blue Present')
        assert.equal(evaluateSessionStatusPredicate(predicate, expected, sessionId), true)
        tagPredicateMatched = true
        return tags.promise
      },
    },
    fixtures: { supportPath },
    phase: () => {},
    activeChildren: () => liveChildren,
    signal: new AbortController().signal,
    childWitnesses: ['owned-keyboard-child'],
    waitForQuit: () => quit.promise,
    report,
    waitMs: 250,
  })

  assert.deepEqual(requested.sort((left, right) => left.text.localeCompare(right.text)), [
    { text: 'Green Search Yes · Green Selected Yes', sessionId },
    { text: 'Red Removed · Blue Present', sessionId },
  ].sort((left, right) => left.text.localeCompare(right.text)))
  assert.equal(tagPredicateMatched, true)
  closed = true
  liveChildren = []
  tags.resolve()
  color.reject(new Error('Target closed before Color result appeared'))
  quit.resolve({ code: 0, signal: null })
  const outcome = await waiting

  assert.deepEqual(outcome, { code: 0, signal: null })
  assert.ok(report.progress)
  assert.ok(report.operatorObservation)
  assert.ok(report.flow)
  assert.deepEqual(report.progress.counts, counts)
  assert.deepEqual(report.progress.flags, flags)
  assert.deepEqual(report.progress.pickerChecks, { dropdown: false, tags: true })
  assert.equal(report.progress.allCallbackChecksPassed, false)
  assert.deepEqual(report.operatorObservation.pickerChecks, { dropdown: false, tags: true })
  assert.equal(report.operatorObservation.allPickerChecksPassed, false)
  assert.deepEqual(report.operatorObservation.statuses, ['Red Removed · Blue Present'])
  assert.deepEqual(report.flow.children, ['owned-keyboard-child'])
  assert.deepEqual(report.flow.statuses, ['Red Removed · Blue Present'])
  assert.equal(report.operatorObservation.physicalKeypressObservedByRunner, false)
  assert.equal(report.operatorObservation.voiceOverSpeechObservedByRunner, false)
})

test('normal quit retains the Tag observation when Color times out on the same session', { skip: process.platform !== 'darwin' }, async t => {
  const supportPath = await mkdtemp('/private/tmp/keyboard-session-tag-before-color.noindex-')
  t.after(() => rm(supportPath, { recursive: true, force: true }))
  const sessionId = 'b3801152-7f14-4447-8305-39f3877a3f10'
  const { counts, flags } = await writeKeyboardProgressFixture(supportPath, sessionId,
    { tagChanges: 2 }, { tagSelectionKnown: true, tagHasRed: false, tagHasBlue: true })

  const color = Promise.withResolvers<void>()
  const tags = Promise.withResolvers<void>()
  const tagObserved = Promise.withResolvers<void>()
  const quit = Promise.withResolvers<{ code: number; signal: null }>()
  const requests: Array<{ text: string; sessionId: string }> = []
  const phases: string[] = []
  const report: {
    progress?: ReturnType<typeof keyboardScene.readKeyboardSessionProgress>
    operatorObservation?: Awaited<ReturnType<typeof keyboardScene.waitForKeyboardSessionSelections>>
    flow?: { children: string[]; statuses: string[] }
    selectionObservationError?: string
  } = {}
  const waiting = keyboardScene.observeKeyboardSessionUntilQuit({
    page: {
      isClosed: () => false,
      async waitForFunction(_predicate: unknown, expected: { text: string; sessionId: string }) {
        requests.push(expected)
        assert.equal(expected.sessionId, sessionId)
        if (expected.text === 'Green Search Yes · Green Selected Yes') return color.promise
        assert.equal(expected.text, 'Red Removed · Blue Present')
        return tags.promise
      },
    },
    fixtures: { supportPath },
    phase(name: string) {
      phases.push(name)
      if (name === 'keyboard-session-tag-selection-observed') tagObserved.resolve()
    },
    activeChildren: () => ['owned-keyboard-child'],
    signal: new AbortController().signal,
    childWitnesses: ['owned-keyboard-child'],
    waitForQuit: () => quit.promise,
    report,
    waitMs: 250,
  })

  assert.deepEqual(requests.sort((left, right) => left.text.localeCompare(right.text)), [
    { text: 'Green Search Yes · Green Selected Yes', sessionId },
    { text: 'Red Removed · Blue Present', sessionId },
  ].sort((left, right) => left.text.localeCompare(right.text)))
  tags.resolve()
  await tagObserved.promise
  color.reject(new Error('Timeout 250ms exceeded while waiting for Color'))
  quit.resolve({ code: 0, signal: null })
  assert.deepEqual(await waiting, { code: 0, signal: null })

  assert.ok(report.progress)
  assert.ok(report.operatorObservation)
  assert.deepEqual(report.progress.counts, counts)
  assert.deepEqual(report.progress.flags, flags)
  assert.deepEqual(report.operatorObservation.pickerChecks, { dropdown: false, tags: true })
  assert.equal(report.operatorObservation.allPickerChecksPassed, false)
  assert.deepEqual(report.operatorObservation.statuses, ['Red Removed · Blue Present'])
  assert.match(report.selectionObservationError ?? '', /timeout/iu)
  assert.deepEqual(phases, ['keyboard-session-tag-selection-observed'])
})

test('a different nonempty session owner cannot satisfy the visible picker predicate', async () => {
  const sessionId = '9787aa94-2a83-4c5d-97e7-3e2f14289277'
  const otherSessionId = '8405ef4d-3ef9-4939-a12e-477c18616d35'
  const observedPhases: string[] = []
  const page = {
    isClosed: () => false,
    async waitForFunction(predicate: (argument: { text: string; sessionId: string }) => boolean,
      argument: { text: string; sessionId: string }) {
      const matched = evaluateSessionStatusPredicate(predicate, argument, otherSessionId)
      if (!matched) throw new Error('No matching owned session status before timeout')
    },
  }

  await assert.rejects(keyboardScene.waitForKeyboardSessionSelections({
    page,
    sessionId,
    phase: (name: string) => observedPhases.push(name),
    activeChildren: () => ['owned-keyboard-child'],
    childWitnesses: ['owned-keyboard-child'],
    signal: new AbortController().signal,
    waitMs: 250,
  }), /No matching owned session status/u)
  assert.deepEqual(observedPhases, [])
})

test('a changed staged keyboard command is refused when the operator returns', { skip: process.platform !== 'darwin' }, async t => {
  const root = await mkdtemp('/private/tmp/raycast-packaged-desktop.noindex-')
  t.after(() => rm(root, { recursive: true, force: true }))
  const profile = join(root, 'user-data'), fixture = join(root, 'first-party-command')
  await mkdir(profile, { mode: 0o700 })
  await mkdir(fixture, { mode: 0o700 })
  const prepared = await keyboardScene.prepareKeyboardSessionProof(fixture, profile)
  await writeFile(join(fixture, 'session.js'), 'changed staged fixture')
  assert.throws(() => keyboardScene.verifyPreparedKeyboardSessionProof(prepared), /Staged Keyboard session session\.js/u)
})
