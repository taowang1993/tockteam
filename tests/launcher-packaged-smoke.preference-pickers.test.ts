import assert from 'node:assert/strict'
import childProcess, { type ChildProcess } from 'node:child_process'
import { EventEmitter } from 'node:events'
import { mkdtemp, rm } from 'node:fs/promises'
import { syncBuiltinESMExports } from 'node:module'
import { join } from 'node:path'
import { test, type TestContext } from 'node:test'
import { hasOwnedChildRetired } from '../src/user-raycast-process.ts'
import { LAUNCHER_INSTALLED_FIRST_USE_FLAG } from '../src/launcher-proof-mode.ts'
import {
  LAUNCHER_OWNED_FILE_PICKER_FOREGROUND_APPROVED_ENV,
  LAUNCHER_OWNED_FILE_PICKER_PROOF_FLAG,
  LAUNCHER_OWNED_PREFERENCE_PICKERS_FOREGROUND_APPROVED_ENV,
  LAUNCHER_OWNED_PREFERENCE_PICKERS_PROOF_FLAG,
} from '../src/launcher-proof-mode.ts'
import { assertForegroundManualFilePickerLaunch, assertForegroundManualPreferencePickersLaunch, launchPackaged, resolvePackagedLaunchEnvironment, smokeEnvironment, type PackagedLaunchOptions } from '../scripts/launcher-packaged-smoke.mjs'

const userData = '/private/tmp/raycast-packaged-desktop.noindex-A1b2C3/user-data'
const port = 43210

function preferenceOptions(): PackagedLaunchOptions {
  return {
    authorization: 'user-approved-main-display',
    foregroundManualPreferencePickers: true,
    inactiveVisualProof: false,
    workbenchOnly: true,
    preserveHome: true,
    flag: '--tockteam-launcher-installed-smoke',
    env: { TOCKTEAM_INSTALLED_SMOKE: '1' },
  }
}

function preferenceInput(): Parameters<typeof assertForegroundManualPreferencePickersLaunch>[0] {
  return {
    platform: 'darwin',
    userData,
    port,
    extraArgs: [LAUNCHER_OWNED_PREFERENCE_PICKERS_PROOF_FLAG],
    launchOptions: preferenceOptions(),
  }
}

test('preference-picker launch admits only its exact foreground isolated contract', () => {
  const input = preferenceInput()
  assert.equal(assertForegroundManualPreferencePickersLaunch(input), true)
  assert.equal(assertForegroundManualFilePickerLaunch(input), false)

  const bounded = smokeEnvironment({}, userData)
  const resolved = resolvePackagedLaunchEnvironment(input.launchOptions, bounded)
  assert.equal(resolved.HOME, process.env.HOME)
  assert.equal(resolved.TMPDIR, bounded.TMPDIR)
  assert.equal(resolved.TOCKTEAM_LAUNCHER_SMOKE_EXTENDED_DISPLAY, '0')
  assert.equal(resolved.TOCKTEAM_LAUNCHER_SMOKE_REQUIRE_EXTENDED_DISPLAY, '0')
  assert.deepEqual(bounded, smokeEnvironment({}, userData), 'the caller environment remains unchanged')
})

test('preference-picker launch rejects mode mixing, native inspection and widened inputs', () => {
  const base = preferenceInput()
  const rejected: Array<Readonly<Record<string, unknown>>> = [
    { launchOptions: { ...preferenceOptions(), foregroundManualFilePicker: true } },
    { launchOptions: { ...preferenceOptions(), extendedDisplay: false } },
    { launchOptions: { ...preferenceOptions(), nativeFilePickerObservation: true } },
    { launchOptions: { ...preferenceOptions(), inactiveVisualProof: true } },
    { launchOptions: { ...preferenceOptions(), preserveHome: false } },
    { launchOptions: { ...preferenceOptions(), focusProofTimeoutMs: 10000 } },
    { launchOptions: { ...preferenceOptions(), flag: '--tockteam-launcher-packaged-smoke', env: { TOCKTEAM_PACKAGED_SMOKE: '1' } } },
    { launchOptions: { ...preferenceOptions(), env: { TOCKTEAM_INSTALLED_SMOKE: '1', [LAUNCHER_OWNED_FILE_PICKER_FOREGROUND_APPROVED_ENV]: '1' } } },
    { launchOptions: { ...preferenceOptions(), env: { TOCKTEAM_INSTALLED_SMOKE: '1', [LAUNCHER_OWNED_PREFERENCE_PICKERS_FOREGROUND_APPROVED_ENV]: '1' } } },
    { userData: '/tmp/user-data' },
    { extraArgs: [LAUNCHER_OWNED_PREFERENCE_PICKERS_PROOF_FLAG, '--inspect=127.0.0.1:0'] },
    { extraArgs: [LAUNCHER_OWNED_PREFERENCE_PICKERS_PROOF_FLAG, '--toggle'] },
    { extraArgs: [LAUNCHER_OWNED_FILE_PICKER_PROOF_FLAG] },
    { platform: 'linux' },
  ]
  for (const patch of rejected) {
    const candidate = { ...base, ...patch } as ReturnType<typeof preferenceInput>
    assert.throws(() => assertForegroundManualPreferencePickersLaunch(candidate), /foreground|preference-picker|private profile|macOS-only|dedicated proof argument/iu)
  }
})

test('approval markers stay mode-specific and inherited preference-picker authority is scrubbed', () => {
  const base = preferenceInput()
  assert.throws(() => resolvePackagedLaunchEnvironment({
    authorization: 'user-approved-main-display',
    env: { [LAUNCHER_OWNED_PREFERENCE_PICKERS_FOREGROUND_APPROVED_ENV]: '1' },
  }, {}), /preference-picker marker requires its dedicated launch mode/iu)

  const stale = smokeEnvironment({ [LAUNCHER_OWNED_PREFERENCE_PICKERS_FOREGROUND_APPROVED_ENV]: '1' }, userData)
  assert.equal(stale[LAUNCHER_OWNED_PREFERENCE_PICKERS_FOREGROUND_APPROVED_ENV], undefined)
  assert.equal(assertForegroundManualPreferencePickersLaunch(base), true)
})

test('existing FilePicker authorization and optional observer contract remain unchanged', () => {
  const fileOptions = {
    authorization: 'user-approved-main-display',
    foregroundManualFilePicker: true,
    nativeFilePickerObservation: true,
    inactiveVisualProof: false,
    workbenchOnly: true,
    preserveHome: true,
    flag: '--tockteam-launcher-installed-smoke',
    env: { TOCKTEAM_INSTALLED_SMOKE: '1' },
  }
  const input: Parameters<typeof assertForegroundManualFilePickerLaunch>[0] = {
    platform: 'darwin', userData, port,
    extraArgs: [LAUNCHER_OWNED_FILE_PICKER_PROOF_FLAG, '--inspect=127.0.0.1:0'],
    launchOptions: fileOptions,
  }
  assert.equal(assertForegroundManualFilePickerLaunch(input), true)
  assert.equal(assertForegroundManualPreferencePickersLaunch(input), false)
})

// This mirrors the existing fake-child boundary test. It never starts Electron:
// spawn, the process census, and cleanup are all inert test doubles.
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

test('preference-picker launch reaches only the owned spawn boundary with its own approval channel', { skip: process.platform !== 'darwin' }, async t => {
  const privateRoot = await mkdtemp('/private/tmp/raycast-packaged-desktop.noindex-')
  const userData = join(privateRoot, 'user-data')
  const { child, signals } = inertPackagedChild()
  Object.defineProperty(child, 'pid', { value: 424242 })
  mockPackagedProcessCensus(t)
  const processKill = t.mock.method(process, 'kill', () => { throw new Error('Inert launch test must not signal or probe a process') })
  let spawnInput: { args: string[]; options: { cwd: string; detached: boolean; env: NodeJS.ProcessEnv; stdio: string[] } } | undefined
  let observed = false
  t.mock.method(childProcess, 'spawn', ((_executable: string, args: string[], options: { cwd: string; detached: boolean; env: NodeJS.ProcessEnv; stdio: string[] }) => {
    spawnInput = { args, options }
    return child
  }) as unknown as typeof childProcess.spawn)
  const staleEnvironmentKeys = [
    'TOCKTEAM_PACKAGED_SMOKE', 'TOCKTEAM_LAUNCHER_INACTIVE_VISUAL_PROOF',
    'TOCKTEAM_LAUNCHER_HIDDEN_VISUAL_PROOF', LAUNCHER_OWNED_FILE_PICKER_FOREGROUND_APPROVED_ENV,
    LAUNCHER_OWNED_PREFERENCE_PICKERS_FOREGROUND_APPROVED_ENV,
    'TOCKTEAM_LAUNCHER_VISUAL_PROOF_NONCE', 'TOCKTEAM_TRUSTED_RAYCAST_DENY_EFFECTS_PROOF',
  ]
  const staleEnv = new Map<string, string | undefined>(staleEnvironmentKeys.map(key => [key, process.env[key]] as const))
  try {
    process.env.TOCKTEAM_PACKAGED_SMOKE = '1'
    process.env.TOCKTEAM_LAUNCHER_INACTIVE_VISUAL_PROOF = '1'
    process.env.TOCKTEAM_LAUNCHER_HIDDEN_VISUAL_PROOF = '1'
    process.env[LAUNCHER_OWNED_FILE_PICKER_FOREGROUND_APPROVED_ENV] = 'stale'
    process.env[LAUNCHER_OWNED_PREFERENCE_PICKERS_FOREGROUND_APPROVED_ENV] = 'stale'
    process.env.TOCKTEAM_LAUNCHER_VISUAL_PROOF_NONCE = 'stale'
    process.env.TOCKTEAM_TRUSTED_RAYCAST_DENY_EFFECTS_PROOF = '0'
    syncBuiltinESMExports()
    const extraArgs: string[] = [LAUNCHER_OWNED_PREFERENCE_PICKERS_PROOF_FLAG]
    await assert.rejects(launchPackaged('/not-an-executable', userData, port, extraArgs, {
      ...preferenceOptions(),
      onSpawn: async (actual: ChildProcess) => {
        assert.equal(actual, child)
        assert.equal(child.listenerCount('message'), 0, 'foreground launch must not install the inactive focus-proof client')
        observed = true
        throw new Error('stop at the owned spawn boundary')
      },
    }), /stop at the owned spawn boundary/u)
    assert.equal(observed, true)
    assert.ok(spawnInput)
    const { args, options } = spawnInput
    assert.deepEqual(args.slice(0, 3), ['--use-mock-keychain', LAUNCHER_INSTALLED_FIRST_USE_FLAG, LAUNCHER_OWNED_PREFERENCE_PICKERS_PROOF_FLAG])
    assert.ok(args.includes('--tockteam-launcher-installed-smoke'))
    assert.equal(args.includes('--tockteam-launcher-packaged-smoke'), false)
    assert.equal(args.includes('--toggle'), false)
    assert.deepEqual(args.filter(argument => argument.includes('-proof')), [LAUNCHER_OWNED_PREFERENCE_PICKERS_PROOF_FLAG])
    assert.ok(args.includes(`--user-data-dir=${userData}`))
    assert.ok(args.includes('--remote-debugging-address=127.0.0.1'))
    assert.ok(args.includes(`--remote-debugging-port=${String(port)}`))
    assert.deepEqual(options.stdio, ['ignore', 'pipe', 'pipe', 'ipc'])
    assert.equal(options.detached, true)
    assert.equal(options.env.HOME, process.env.HOME)
    assert.equal(options.env.TOCKTEAM_INSTALLED_SMOKE, '1')
    assert.equal(options.env[LAUNCHER_OWNED_PREFERENCE_PICKERS_FOREGROUND_APPROVED_ENV], '1')
    assert.equal(options.env[LAUNCHER_OWNED_FILE_PICKER_FOREGROUND_APPROVED_ENV], undefined)
    assert.equal(options.env.TOCKTEAM_TRUSTED_RAYCAST_DENY_EFFECTS_PROOF, '1')
    assert.match(options.env.TOCKTEAM_LAUNCHER_VISUAL_PROOF_NONCE ?? '', /^[a-f0-9]{64}$/u)
    assert.equal(options.env.TOCKTEAM_PACKAGED_SMOKE, undefined)
    assert.equal(options.env.TOCKTEAM_LAUNCHER_INACTIVE_VISUAL_PROOF, undefined)
    assert.equal(options.env.TOCKTEAM_LAUNCHER_HIDDEN_VISUAL_PROOF, undefined)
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
    await rm(privateRoot, { recursive: true, force: true })
  }
})
