import assert from 'node:assert/strict'
import childProcess, { type ChildProcess, type SpawnSyncOptions } from 'node:child_process'
import { EventEmitter } from 'node:events'
import { readFileSync, statSync } from 'node:fs'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { syncBuiltinESMExports } from 'node:module'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { test, type TestContext } from 'node:test'
import { runInNewContext } from 'node:vm'
import { LAUNCHER_COMPOSITION } from '../src/launcher-contract.ts'
import { LAUNCHER_LOCAL_EXTENSION_IMAGE_KEYS } from '../src/launcher-local-extension-assets.ts'
import { LAUNCHER_DISCOVERY_ASSETS } from '../src/launcher-discovery-assets.ts'
import { LAUNCHER_FILE_SEARCH_ASSETS } from '../src/launcher-file-search-assets.ts'
import { LAUNCHER_NETWORK_ASSETS } from '../src/launcher-network-assets.ts'
import { LAUNCHER_OS_ASSETS } from '../src/launcher-os-assets.ts'
import { LAUNCHER_TERMINAL_ASSETS } from '../src/launcher-terminal-assets.ts'
import { LAUNCHER_WORKFLOW_ASSETS } from '../src/launcher-workflow-assets.ts'
import { LAUNCHER_CSP, LAUNCHER_SESSION_PARTITION } from '../src/launcher-security.ts'
import { createLauncherPreloadBridge } from '../src/launcher-preload-bridge.ts'
import { LAUNCHER_INSTALLED_FIRST_USE_FLAG, LAUNCHER_OWNED_FILE_PICKER_FOREGROUND_APPROVED_ENV, LAUNCHER_OWNED_FILE_PICKER_PROOF_FLAG } from '../src/launcher-proof-mode.ts'
import { hasOwnedChildRetired } from '../src/user-raycast-process.ts'
import { currentTarget, launchPackaged, packagedBuilderConfig, preparePackagedArtifact, resolvePackagedLaunchEnvironment, runRendererSmoke, searchPackagedBase64, smokeEnvironment, stopPackagedChild } from '../scripts/launcher-packaged-smoke.mjs'

const { CdpPage, assertForegroundManualFilePickerLaunch } = await import(new URL('../scripts/launcher-packaged-smoke.mjs', import.meta.url).href)

test('the first package build receives existing private temporary and home directories', async t => {
  const smokeRoot = await mkdtemp(join(tmpdir(), 'tockteam-build-environment-'))
  const reachedFirstBuild = new Error('Reached the first package build')
  t.mock.method(childProcess, 'spawnSync', (executable: string, args?: readonly string[] | SpawnSyncOptions, options?: SpawnSyncOptions) => {
    assert.equal(executable, process.execPath)
    assert.ok(Array.isArray(args))
    assert.ok(options)
    assert.deepEqual(args.slice(1), ['run', 'build'])
    const privateTemp = join(smokeRoot, 'tmp')
    const privateHome = join(smokeRoot, 'home')
    assert.deepEqual([options.env?.TMPDIR, options.env?.TEMP, options.env?.TMP], [privateTemp, privateTemp, privateTemp])
    assert.equal(options.env?.HOME, privateHome)
    assert.ok(statSync(privateTemp).isDirectory())
    assert.ok(statSync(privateHome).isDirectory())
    throw reachedFirstBuild
  })
  syncBuiltinESMExports()
  try {
    await assert.rejects(preparePackagedArtifact({ smokeRoot }), error => error === reachedFirstBuild)
  } finally {
    t.mock.restoreAll()
    syncBuiltinESMExports()
    await rm(smokeRoot, { recursive: true, force: true })
  }
})

test('the packaged renderer accepts exactly the launcher preload bridge operations', async () => {
  const smokeRoot = await mkdtemp(join(tmpdir(), 'tockteam-renderer-contract-'))
  const appPath = join(smokeRoot, 'app.asar')
  const securityPath = join(smokeRoot, 'launcher', 'packaged-smoke-security.json')
  const inventory = { appPath, appPathUsesAsar: true }
  const reachedWorkbench = new Error('Reached the workbench checks')
  const workbench = { evaluate: async () => { throw reachedWorkbench } }
  const keys = Object.keys(createLauncherPreloadBridge({ invoke: async () => undefined })).sort()
  const launcher = (apiKeys: string[]) => ({
    async evaluate() {
      return {
        apiKeys,
        csp: LAUNCHER_CSP,
        hasNodeProcess: false,
        hasRequire: false,
        href: 'file:///owned/app.asar/dist/launcher.html',
        notificationPermission: 'denied',
        ready: 'true',
        title: 'TockLauncher',
      }
    },
  })
  try {
    await mkdir(join(smokeRoot, 'launcher'))
    await writeFile(appPath, '')
    await writeFile(securityPath, JSON.stringify({
      appPath, appPathUsesAsar: true, launcherSessionPartition: LAUNCHER_SESSION_PARTITION, sessionMatches: true,
    }))
    await assert.rejects(runRendererSmoke(workbench, launcher(keys), inventory, smokeRoot),
      error => error === reachedWorkbench)
    await assert.rejects(runRendererSmoke(workbench, launcher([...keys, 'unexpectedOperation']), inventory, smokeRoot),
      { code: 'ERR_ASSERTION' })
    await assert.rejects(runRendererSmoke(workbench, launcher(keys.slice(1)), inventory, smokeRoot),
      { code: 'ERR_ASSERTION' })
  } finally {
    await rm(smokeRoot, { recursive: true, force: true })
  }
})

function packagedSearchPage(options: { scanning?: boolean; stale?: boolean; edited?: boolean }) {
  const events: string[] = []
  const dataset = { launcherResultRevision: '3', launcherReady: 'true' }
  const item = { id: 'ueli-local:Base64Conversion', sourceExtension: 'Base64Conversion', defaultAction: { actionId: 'launcher-action:1' } }
  class SearchInput {
    value = ''
    dispatchEvent(event: Event) {
      events.push(event.type)
      assert.equal(this.value, 'Base64 Conversion')
      if (options.edited) this.value = 'private text'
      if (!options.stale) dataset.launcherResultRevision = '4'
    }
  }
  const input = new SearchInput()
  const document = {
    documentElement: { dataset },
    getElementById: (id: string) => id === 'launcher-search' ? input : { dataset: { tone: 'ready' } },
    // A matching row from the prior search can still be on screen.
    querySelector: (selector: string) => selector === '[data-result-id="ueli-local:Base64Conversion"]'
      ? { getClientRects: () => [{}] } : null,
  }
  const search = async () => {
    const rescanStatus = options.scanning && events.length === 0 ? 'scanning' : 'idle'
    events.push(rescanStatus)
    return { before: [], after: [item], status: { rescanStatus } }
  }
  const evaluate = async (script: string) => runInNewContext(script, { document, window: { tockteamLauncher: { search } }, Event, HTMLInputElement: SearchInput })
  return { evaluate, events }
}

async function pollTwice<T>(read: () => T | Promise<T>, accepts: (value: T) => boolean): Promise<T> {
  const first = await read()
  if (accepts(first)) return first
  const last = await read()
  if (accepts(last)) return last
  throw new Error(JSON.stringify(last))
}

test('packaged Base64 search waits for indexing and sends one input event', async () => {
  const page = packagedSearchPage({ scanning: true })
  const found = await searchPackagedBase64(page, pollTwice)
  assert.equal(found.id, 'ueli-local:Base64Conversion')
  assert.deepEqual(page.events, ['scanning', 'idle', 'input'])
})

test('packaged Base64 search rejects an old row or a changed query without logging text', async () => {
  for (const scenario of [{ stale: true }, { edited: true }]) {
    const page = packagedSearchPage(scenario)
    await assert.rejects(searchPackagedBase64(page, pollTwice), (error: Error) => {
      assert.match(error.message, /"rowVisible":true/u)
      assert.match(error.message, scenario.stale ? /"refreshed":false/u : /"queryMatches":false/u)
      assert.doesNotMatch(error.message, /private text|launcher-action:/u)
      return true
    })
    assert.deepEqual(page.events, ['idle', 'input'])
  }
})

test('approved main-display launches override both display selectors after smoke defaults', () => {
  const bounded = smokeEnvironment({}, '/tmp/tockteam-private-workbench')
  const original = { ...bounded }
  const resolved = resolvePackagedLaunchEnvironment({ authorization: 'user-approved-main-display' }, bounded)
  assert.equal(resolved.HOME, resolve('/tmp/tockteam-private-workbench/home'))
  assert.equal(resolved.XDG_CONFIG_HOME, resolve('/tmp/tockteam-private-workbench/xdg/config'))
  assert.equal(resolved.TMPDIR, resolve('/tmp/tockteam-private-workbench/tmp'))
  assert.deepEqual(resolved, {
    ...bounded,
    TOCKTEAM_LAUNCHER_SMOKE_EXTENDED_DISPLAY: '0',
    TOCKTEAM_LAUNCHER_SMOKE_REQUIRE_EXTENDED_DISPLAY: '0',
  })
  assert.deepEqual(bounded, original)
})

test('unapproved display requests preserve the complete ordinary smoke environment', () => {
  const bounded = smokeEnvironment({}, '/tmp/tockteam-default-smoke')
  for (const authorization of [undefined, '', 'main-display', 'user-approved-secondary-display']) {
    assert.deepEqual(resolvePackagedLaunchEnvironment(authorization === undefined ? {} : { authorization }, bounded), bounded)
  }
})

test('authorized inactive package checks can preserve HOME while isolating app and temporary data', t => {
  const bounded = smokeEnvironment({}, '/tmp/tockteam-home-preserving-proof')
  const approved = { authorization: 'user-approved-main-display', inactiveVisualProof: true, preserveHome: true }
  const original = process.env.HOME
  t.after(() => { if (original === undefined) delete process.env.HOME; else process.env.HOME = original })
  delete process.env.HOME
  assert.throws(() => resolvePackagedLaunchEnvironment(approved, bounded), /preserving HOME/i)
  process.env.HOME = resolve('/fixture/home')
  const result = resolvePackagedLaunchEnvironment(approved, bounded)
  assert.equal(result.HOME, process.env.HOME)
  assert.equal(result.TMPDIR, bounded.TMPDIR)
  assert.equal(result.XDG_CONFIG_HOME, bounded.XDG_CONFIG_HOME)
  assert.equal(bounded.HOME, resolve('/tmp/tockteam-home-preserving-proof/home'))
  assert.throws(() => resolvePackagedLaunchEnvironment({ inactiveVisualProof: true, preserveHome: true }, bounded), /preserving HOME/i)
  assert.throws(() => resolvePackagedLaunchEnvironment({ ...approved, inactiveVisualProof: false }, bounded), /preserving HOME/i)
})

test('workbench-only launches require explicit main-display approval and authenticated first-use options', () => {
  const approved = { authorization: 'user-approved-main-display', inactiveVisualProof: true, workbenchOnly: true }
  const bounded = smokeEnvironment({}, '/tmp/tockteam-private-workbench')
  for (const options of [
    { ...approved, authorization: undefined },
    { ...approved, authorization: 'main-display' },
    { ...approved, inactiveVisualProof: false },
    { ...approved, inactiveVisualProof: undefined },
    { ...approved, flag: '--unrecognized-smoke' },
    { ...approved, env: {} },
    { ...approved, flag: '--tockteam-launcher-installed-smoke', env: { TOCKTEAM_INSTALLED_SMOKE: '0' } },
  ]) assert.throws(() => resolvePackagedLaunchEnvironment(options as never, bounded), /workbench-only/i)
  assert.equal(resolvePackagedLaunchEnvironment(approved, bounded).TOCKTEAM_LAUNCHER_SMOKE_EXTENDED_DISPLAY, '0')
  assert.equal(resolvePackagedLaunchEnvironment({
    ...approved, flag: '--tockteam-launcher-installed-smoke', env: { TOCKTEAM_INSTALLED_SMOKE: '1' },
  }, bounded).TOCKTEAM_LAUNCHER_SMOKE_REQUIRE_EXTENDED_DISPLAY, '0')
})

test('foreground manual FilePicker launch requires the exact isolated first-use contract', { skip: process.platform === 'win32' && 'macOS profile paths' }, () => {
  const userData='/private/tmp/raycast-packaged-desktop.noindex-A1b2C3/user-data'
  const launchOptions={authorization:'user-approved-main-display',foregroundManualFilePicker:true,inactiveVisualProof:false,
    workbenchOnly:true,preserveHome:true,flag:'--tockteam-launcher-installed-smoke',env:{TOCKTEAM_INSTALLED_SMOKE:'1'}}
  const input={platform:'darwin',userData,port:43210,extraArgs:[LAUNCHER_OWNED_FILE_PICKER_PROOF_FLAG],launchOptions}
  assert.equal(assertForegroundManualFilePickerLaunch(input),true)
  const bounded=smokeEnvironment({},userData)
  const resolved=resolvePackagedLaunchEnvironment(launchOptions,bounded)
  assert.equal(resolved.HOME,process.env.HOME)
  assert.equal(resolved.TMPDIR,bounded.TMPDIR)
  assert.equal(resolved.TOCKTEAM_LAUNCHER_SMOKE_EXTENDED_DISPLAY,'0')
  assert.equal(bounded.HOME,userData+'/home')
  for (const patch of [
    {platform:'linux'},
    {platform:'darwin',launchOptions:{...launchOptions,authorization:undefined}},
    {platform:'darwin',launchOptions:{...launchOptions,foregroundManualFilePicker:'true'}},
    {platform:'darwin',launchOptions:{...launchOptions,workbenchOnly:false}},
    {platform:'darwin',launchOptions:{...launchOptions,preserveHome:false}},
    {platform:'darwin',launchOptions:{...launchOptions,inactiveVisualProof:true}},
    {platform:'darwin',launchOptions:{...launchOptions,inactiveVisualProof:undefined}},
    {platform:'darwin',launchOptions:{...launchOptions,focusProofTimeoutMs:10000}},
    {platform:'darwin',launchOptions:{...launchOptions,flag:'--tockteam-launcher-packaged-smoke'}},
    {platform:'darwin',launchOptions:{...launchOptions,env:{TOCKTEAM_INSTALLED_SMOKE:'1',TOCKTEAM_PACKAGED_SMOKE:'1'}}},
    {platform:'darwin',launchOptions:{...launchOptions,anotherProof:true}},
    {platform:'darwin',userData:'/tmp/user-data'},
    {platform:'darwin',port:0},
    {platform:'darwin',extraArgs:[LAUNCHER_OWNED_FILE_PICKER_PROOF_FLAG,'--toggle']},
    {platform:'darwin',extraArgs:[LAUNCHER_OWNED_FILE_PICKER_PROOF_FLAG,'--tockteam-launcher-open-url-command-link-proof']},
  ]) assert.throws(() => assertForegroundManualFilePickerLaunch({...input,...patch}), /foreground|FilePicker|private profile|dedicated proof argument|valid loopback port/iu)
  assert.throws(() => resolvePackagedLaunchEnvironment({...launchOptions,foregroundManualFilePicker:false,env:{TOCKTEAM_INSTALLED_SMOKE:'1',[LAUNCHER_OWNED_FILE_PICKER_FOREGROUND_APPROVED_ENV]:'1'}},bounded), /Foreground FilePicker marker/u)
})

test('extended display is opt-in only for the approved foreground manual FilePicker launch', { skip: process.platform === 'win32' && 'macOS profile paths' }, () => {
  const userData='/private/tmp/raycast-packaged-desktop.noindex-A1b2C3/user-data'
  const launchOptions={authorization:'user-approved-main-display',foregroundManualFilePicker:true,inactiveVisualProof:false,
    workbenchOnly:true,preserveHome:true,flag:'--tockteam-launcher-installed-smoke',env:{TOCKTEAM_INSTALLED_SMOKE:'1'}}
  const input={platform:'darwin',userData,port:43210,extraArgs:[LAUNCHER_OWNED_FILE_PICKER_PROOF_FLAG],launchOptions:{...launchOptions,extendedDisplay:true}}

  assert.equal(assertForegroundManualFilePickerLaunch(input),true)
  const bounded=smokeEnvironment({},userData)
  const extended=resolvePackagedLaunchEnvironment(input.launchOptions,bounded)
  assert.equal(extended.TOCKTEAM_LAUNCHER_SMOKE_EXTENDED_DISPLAY,'1')
  assert.equal(extended.TOCKTEAM_LAUNCHER_SMOKE_REQUIRE_EXTENDED_DISPLAY,'1')
  assert.deepEqual(bounded,smokeEnvironment({},userData))

  for (const options of [launchOptions,{...launchOptions,extendedDisplay:false}]) {
    const mainDisplay=resolvePackagedLaunchEnvironment(options,bounded)
    assert.equal(mainDisplay.TOCKTEAM_LAUNCHER_SMOKE_EXTENDED_DISPLAY,'0')
    assert.equal(mainDisplay.TOCKTEAM_LAUNCHER_SMOKE_REQUIRE_EXTENDED_DISPLAY,'0')
  }

  assert.throws(() => resolvePackagedLaunchEnvironment({authorization:'user-approved-main-display',extendedDisplay:true},bounded), /extended display|foreground.*FilePicker/iu)
  assert.throws(() => assertForegroundManualFilePickerLaunch({...input,launchOptions:{...launchOptions,extendedDisplay:true,foregroundManualFilePicker:false}}), /extended display|foreground.*FilePicker/iu)
  assert.throws(() => resolvePackagedLaunchEnvironment({...launchOptions,extendedDisplay:'true'} as never,bounded), /extendedDisplay.*boolean|boolean.*extendedDisplay/iu)
  assert.throws(() => assertForegroundManualFilePickerLaunch({...input,launchOptions:{...launchOptions,extendedDisplay:1} as never}), /extendedDisplay.*boolean|boolean.*extendedDisplay/iu)

  for (const patch of [
    {platform:'linux'},
    {platform:'darwin',launchOptions:{...input.launchOptions,authorization:undefined}},
    {platform:'darwin',launchOptions:{...input.launchOptions,workbenchOnly:false}},
    {platform:'darwin',launchOptions:{...input.launchOptions,preserveHome:false}},
    {platform:'darwin',launchOptions:{...input.launchOptions,inactiveVisualProof:true}},
    {platform:'darwin',launchOptions:{...input.launchOptions,inactiveVisualProof:undefined}},
    {platform:'darwin',launchOptions:{...input.launchOptions,focusProofTimeoutMs:10000}},
    {platform:'darwin',launchOptions:{...input.launchOptions,flag:'--tockteam-launcher-packaged-smoke'}},
    {platform:'darwin',launchOptions:{...input.launchOptions,env:{TOCKTEAM_INSTALLED_SMOKE:'1',TOCKTEAM_PACKAGED_SMOKE:'1'}}},
    {platform:'darwin',launchOptions:{...input.launchOptions,anotherProof:true}},
    {platform:'darwin',userData:'/tmp/user-data'},
    {platform:'darwin',port:0},
    {platform:'darwin',extraArgs:[LAUNCHER_OWNED_FILE_PICKER_PROOF_FLAG,'--toggle']},
    {platform:'darwin',extraArgs:[LAUNCHER_OWNED_FILE_PICKER_PROOF_FLAG,'--tockteam-launcher-open-url-command-link-proof']},
  ]) assert.throws(() => assertForegroundManualFilePickerLaunch({...input,...patch}), /foreground|FilePicker|private profile|dedicated proof argument|valid loopback port/iu)
})

test('file sheet observation admits only its separately selected owned loopback inspector', { skip: process.platform === 'win32' && 'macOS profile paths' }, () => {
  const userData = '/private/tmp/raycast-packaged-desktop.noindex-A1b2C3/user-data'
  const launchOptions = { authorization: 'user-approved-main-display', foregroundManualFilePicker: true,
    nativeFilePickerObservation: true, inactiveVisualProof: false, workbenchOnly: true, preserveHome: true,
    flag: '--tockteam-launcher-installed-smoke', env: { TOCKTEAM_INSTALLED_SMOKE: '1' } }
  const input = { platform: 'darwin', userData, port: 43210, launchOptions,
    extraArgs: [LAUNCHER_OWNED_FILE_PICKER_PROOF_FLAG, '--inspect=127.0.0.1:0'] }
  assert.equal(assertForegroundManualFilePickerLaunch(input), true)
  for (const patch of [
    { launchOptions: { ...launchOptions, foregroundManualFilePicker: false } },
    { launchOptions: { ...launchOptions, nativeFilePickerObservation: false } },
    { launchOptions: { ...launchOptions, nativeFilePickerObservation: 'true' } },
    { launchOptions: { ...launchOptions, nativeFilePickerObservation: undefined } },
    { extraArgs: [LAUNCHER_OWNED_FILE_PICKER_PROOF_FLAG] },
    { extraArgs: [LAUNCHER_OWNED_FILE_PICKER_PROOF_FLAG, '--inspect=0.0.0.0:0'] },
    { extraArgs: [LAUNCHER_OWNED_FILE_PICKER_PROOF_FLAG, '--inspect=127.0.0.1:9229'] },
    { extraArgs: [LAUNCHER_OWNED_FILE_PICKER_PROOF_FLAG, '--inspect-brk=127.0.0.1:0'] },
    { extraArgs: ['--inspect=127.0.0.1:0', LAUNCHER_OWNED_FILE_PICKER_PROOF_FLAG] },
    { extraArgs: [...input.extraArgs, '--inspect=127.0.0.1:0'] },
    { extraArgs: [...input.extraArgs, '--toggle'] },
  ]) assert.throws(() => assertForegroundManualFilePickerLaunch({ ...input, ...patch }), /FilePicker|file.*observation/iu)
})

test('foreground FilePicker mode rejects unsupported hosts before child spawn', { skip: process.platform === 'darwin' }, async t => {
  let spawnCount = 0
  t.mock.method(childProcess, 'spawn', (() => { spawnCount += 1; throw new Error('unsupported foreground mode reached spawn') }) as typeof childProcess.spawn)
  syncBuiltinESMExports()
  try {
    await assert.rejects(launchPackaged('/not-an-executable', '/private/tmp/raycast-packaged-desktop.noindex-A1b2C3/user-data', 43210,
      [LAUNCHER_OWNED_FILE_PICKER_PROOF_FLAG], {
        authorization: 'user-approved-main-display', foregroundManualFilePicker: true, inactiveVisualProof: false,
        workbenchOnly: true, preserveHome: true, flag: '--tockteam-launcher-installed-smoke', env: { TOCKTEAM_INSTALLED_SMOKE: '1' },
      } as never), /macOS-only/u)
    assert.equal(spawnCount, 0)
  } finally {
    t.mock.restoreAll()
    syncBuiltinESMExports()
  }
})

test('packaged launch rejects a supplied non-function startup observer', () => {
  for (const onSpawn of [null, false, 'callback', {}]) {
    assert.throws(() => resolvePackagedLaunchEnvironment({ onSpawn: onSpawn as never }, {}), /onSpawn.*function/i)
  }
  assert.deepEqual(resolvePackagedLaunchEnvironment({ onSpawn: () => {} }, { HOME: '/private/home' }), { HOME: '/private/home' })
})

test('a longer first-use focus wait is bounded and requires the approved workbench route', () => {
  const approved={authorization:'user-approved-main-display',inactiveVisualProof:true,workbenchOnly:true}
  for(const focusProofTimeoutMs of [0,9999,60001,NaN,Infinity,10000.5]) assert.throws(()=>resolvePackagedLaunchEnvironment({...approved,focusProofTimeoutMs} as never,{}),/focus.*timeout/iu)
  for(const patch of [{authorization:undefined},{workbenchOnly:false},{inactiveVisualProof:false}]) assert.throws(()=>resolvePackagedLaunchEnvironment({...approved,...patch,focusProofTimeoutMs:60000} as never,{}),/focus.*timeout|workbench-only/iu)
})

// Inert IPC boundary only: spawn, CDP and OS inspection are replaced in the tests
// below. No executable, browser, network listener or native process is started.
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

function inertPackagedChild(closeBeforeReady = false, readyDelayMs = 0) {
  const child = Object.assign(new EventEmitter(), { connected: true, exitCode: null as number | null, signalCode: null,
    stdout: new EventEmitter(), stderr: new EventEmitter(), disconnect: () => {},
  })
  const state = { nonce: '', sequence: 0, shutdowns: 0, readySent: false, closed: false }
  const originalOn = child.on.bind(child)
  child.on = ((event: string, listener: (...args: any[]) => void) => {
    originalOn(event, listener)
    if (event === 'message') {
      const ready = () => {
      if (closeBeforeReady) { state.closed = true; child.exitCode = 0; child.connected = false; child.emit('close', 0); return }
      state.readySent = true
      child.emit('message', { channel: 'tockteam-launcher-focus-proof', type: 'READY', nonce: state.nonce,
        sequence: ++state.sequence, faulted: false, focusInconclusiveCount: 0 })
      }
      if(readyDelayMs>0){const timer=setTimeout(ready,readyDelayMs);child.once('close',()=>clearTimeout(timer))}
      else queueMicrotask(ready)
    }
    return child
  }) as typeof child.on
  Object.assign(child, { send(message: { command: string; sequence: number }, callback: (error: Error | null) => void) {
    assert.equal(message.command, 'SHUTDOWN')
    state.shutdowns += 1
    callback(null)
    queueMicrotask(() => {
      child.emit('message', { channel: 'tockteam-launcher-focus-proof', type: 'SHUTDOWN_ACK', nonce: state.nonce,
        sequence: ++state.sequence, requestSequence: message.sequence, faulted: false, focusInconclusiveCount: 0 })
      state.closed = true
      child.exitCode = 0
      child.emit('close', 0)
    })
    return true
  } })
  return { child, state }
}

for (const failure of ['sync', 'async', 'closed-before-ready']) test(`startup observer failure (${failure}) retains first-use shutdown`, async t => {
  const privateRoot = await mkdtemp(join(tmpdir(), 'tockteam-packaged-observer-'))
  const { child, state } = inertPackagedChild(failure === 'closed-before-ready')
  const mac = process.platform === 'darwin'
  if (mac) {
    Object.defineProperty(child, 'pid', { value: 424242 })
    mockPackagedProcessCensus(t)
  }
  const signalMock = t.mock.method(process, 'kill', () => { throw new Error('Inert launch test must not signal or probe a process') })
  let observed = false
  t.mock.method(childProcess, 'spawn', ((_executable: string, args: string[], options: { env: NodeJS.ProcessEnv; stdio: string[] }) => {
    if (process.platform === 'darwin') assert.equal(args[0], '--use-mock-keychain')
    assert.equal(args.includes('--toggle'), false)
    assert.ok(args.includes('--tockteam-launcher-installed-first-use-smoke'))
    assert.deepEqual(options.stdio, ['ignore', 'pipe', 'pipe', 'ipc'])
    assert.equal(options.env.TOCKTEAM_TRUSTED_RAYCAST_DENY_EFFECTS_PROOF, '1')
    assert.equal(options.env.TOCKTEAM_LAUNCHER_SMOKE_EXTENDED_DISPLAY, '0')
    assert.equal(options.env.TOCKTEAM_LAUNCHER_SMOKE_REQUIRE_EXTENDED_DISPLAY, '0')
    assert.equal(options.env.HOME, join(privateRoot, 'home'))
    state.nonce = options.env.TOCKTEAM_LAUNCHER_VISUAL_PROOF_NONCE!
    assert.match(state.nonce, /^[a-f0-9]{64}$/u)
    return child
  }) as unknown as typeof childProcess.spawn)
  syncBuiltinESMExports()
  try {
    await assert.rejects(launchPackaged('/not-an-executable', privateRoot, 43210, [], {
      authorization: 'user-approved-main-display', inactiveVisualProof: true, workbenchOnly: true,
      onSpawn: (actual: unknown) => {
        assert.equal(actual, child)
        assert.equal(state.readySent, false)
        assert.equal(child.listenerCount('message'), 1)
        assert.equal(child.stdout.listenerCount('data'), 1)
        assert.equal(child.stderr.listenerCount('data'), 1)
        observed = true
        if (failure === 'sync') throw new Error('startup observer stopped the launch')
        return Promise.resolve().then(() => { throw new Error('startup observer stopped the launch') })
      },
    }), /startup observer stopped the launch/u)
    assert.equal(observed, true)
    assert.equal(state.shutdowns, failure === 'closed-before-ready' ? 0 : 1)
    assert.equal(signalMock.mock.callCount(), 0)
    if (mac) assert.equal(hasOwnedChildRetired(child as unknown as ChildProcess, { group: true }), true)
  } finally {
    t.mock.restoreAll()
    syncBuiltinESMExports()
    await rm(privateRoot, { recursive: true, force: true })
  }
})

for (const mutation of ['none', 'arguments', 'options'] as const) test('foreground FilePicker launch uses owned cleanup without activating the inactive focus channel'
  + (mutation === 'none' ? '' : ` when the caller changes ${mutation}`), { skip: process.platform !== 'darwin' }, async t => {
  const privateRoot = await mkdtemp('/private/tmp/raycast-packaged-desktop.noindex-')
  const userData = join(privateRoot, 'user-data')
  const { child } = inertPackagedChild()
  Object.defineProperty(child, 'pid', { value: 424242 })
  const signals: string[] = []
  Object.assign(child, { kill(signal: string) {
    signals.push(signal)
    child.exitCode = 0
    child.connected = false
    child.emit('close', 0)
    return true
  } })
  mockPackagedProcessCensus(t)
  const processKill = t.mock.method(process, 'kill', () => { throw new Error('Foreground FilePicker fake-child test must not signal an OS process') })
  let spawnInput: { args: string[]; options: { cwd: string; detached: boolean; env: NodeJS.ProcessEnv; stdio: string[] } } | undefined
  let observed = false
  t.mock.method(childProcess, 'spawn', ((_executable: string, args: string[], options: { cwd: string; detached: boolean; env: NodeJS.ProcessEnv; stdio: string[] }) => {
    spawnInput = { args, options }
    return child
  }) as unknown as typeof childProcess.spawn)
  const staleEnvironmentKeys = [
    'TOCKTEAM_PACKAGED_SMOKE', 'TOCKTEAM_LAUNCHER_INACTIVE_VISUAL_PROOF',
    'TOCKTEAM_LAUNCHER_HIDDEN_VISUAL_PROOF', LAUNCHER_OWNED_FILE_PICKER_FOREGROUND_APPROVED_ENV,
    'TOCKTEAM_LAUNCHER_VISUAL_PROOF_NONCE', 'TOCKTEAM_TRUSTED_RAYCAST_DENY_EFFECTS_PROOF',
  ]
  const staleEnv = new Map<string, string | undefined>(staleEnvironmentKeys.map(key => [key, process.env[key]] as const))
  try {
    process.env.TOCKTEAM_PACKAGED_SMOKE = '1'
    process.env.TOCKTEAM_LAUNCHER_INACTIVE_VISUAL_PROOF = '1'
    process.env.TOCKTEAM_LAUNCHER_HIDDEN_VISUAL_PROOF = '1'
    process.env[LAUNCHER_OWNED_FILE_PICKER_FOREGROUND_APPROVED_ENV] = 'stale'
    process.env.TOCKTEAM_LAUNCHER_VISUAL_PROOF_NONCE = 'stale'
    process.env.TOCKTEAM_TRUSTED_RAYCAST_DENY_EFFECTS_PROOF = '0'
    syncBuiltinESMExports()
    const extraArgs: string[] = [LAUNCHER_OWNED_FILE_PICKER_PROOF_FLAG]
    const launchOptions = {
      authorization: 'user-approved-main-display', foregroundManualFilePicker: true, inactiveVisualProof: false,
      workbenchOnly: true, preserveHome: true, flag: '--tockteam-launcher-installed-smoke',
      env: { TOCKTEAM_INSTALLED_SMOKE: '1' },
      onSpawn: async (actual: unknown) => {
        assert.equal(actual, child)
        assert.equal(child.listenerCount('message'), 0, 'foreground launch must not install the inactive focus-proof client')
        observed = true
        throw new Error('stop at the owned spawn boundary')
      },
    }
    const launching = launchPackaged('/not-an-executable', userData, 43210, extraArgs, launchOptions)
    if (mutation === 'arguments') extraArgs.push('--no-sandbox')
    if (mutation === 'options') {
      launchOptions.preserveHome = false
      launchOptions.env.TOCKTEAM_INSTALLED_SMOKE = '0'
      launchOptions.onSpawn = async () => { throw new Error('caller replaced the startup observer') }
    }
    await assert.rejects(launching, /stop at the owned spawn boundary/u)
    assert.equal(observed, true)
    assert.ok(spawnInput)
    const { args, options } = spawnInput
    assert.deepEqual(args.slice(0, 3), ['--use-mock-keychain', LAUNCHER_INSTALLED_FIRST_USE_FLAG, LAUNCHER_OWNED_FILE_PICKER_PROOF_FLAG])
    assert.ok(args.includes('--tockteam-launcher-installed-smoke'))
    assert.equal(args.includes('--tockteam-launcher-packaged-smoke'), false)
    assert.equal(args.includes('--toggle'), false)
    assert.equal(args.includes('--no-sandbox'), false, 'Changing caller arguments during setup cannot add Chromium switches')
    assert.deepEqual(args.filter(argument => argument.includes('-proof')), [LAUNCHER_OWNED_FILE_PICKER_PROOF_FLAG])
    assert.ok(args.includes(`--user-data-dir=${userData}`))
    assert.ok(args.includes('--remote-debugging-address=127.0.0.1'))
    assert.ok(args.includes('--remote-debugging-port=43210'))
    assert.deepEqual(options.stdio, ['ignore', 'pipe', 'pipe', 'ipc'])
    assert.equal(options.detached, true, 'the foreground command must use the tracked detached-child path')
    assert.equal(options.env.HOME, process.env.HOME)
    assert.equal(options.env.TOCKTEAM_INSTALLED_SMOKE, '1')
    assert.equal(options.env[LAUNCHER_OWNED_FILE_PICKER_FOREGROUND_APPROVED_ENV], '1')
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

for(const slow of [false,true]) test(`workbench-only launch returns the current ready Desktop page without onboarding or Launcher work${slow?' after a slow native startup':''}`, async t => {
  const privateRoot = await mkdtemp(join(tmpdir(), 'tockteam-packaged-workbench-'))
  const { child, state } = inertPackagedChild(false,slow?11000:0)
  const mac = process.platform === 'darwin'
  // A synthetic PID is consumed only by the mocked OS-inspection boundary.
  Object.defineProperty(child, 'pid', { get: () => mac || !state.closed ? 424242 : undefined })
  if (mac) mockPackagedProcessCensus(t)
  const endpoint = 'ws://127.0.0.1:43210/devtools/page/workbench'
  const evaluations: string[] = []
  const cdpEvents: string[] = []
  let lsofChecks = 0
  let wildcardListener = false
  const workbench = { evaluate: async (expression: string) => {
    evaluations.push(expression)
    if (expression.includes('getRuntimeSnapshot')) return 'ready'
    if (expression === 'document.documentElement.dataset.tockteamDesktop') return 'true'
    throw new Error(`Unexpected page interaction: ${expression}`)
  } }
  t.mock.method(childProcess, 'spawn', ((_executable: string, args: string[], options: { env: NodeJS.ProcessEnv }) => {
    assert.equal(args.includes('--toggle'), false)
    state.nonce = options.env.TOCKTEAM_LAUNCHER_VISUAL_PROOF_NONCE!
    return child
  }) as unknown as typeof childProcess.spawn)
  t.mock.method(childProcess, 'spawnSync', ((command: string, args: string[]) => {
    if (process.platform === 'win32') return { status: 0, stdout: 'TCP 127.0.0.1:43210 0.0.0.0:0 LISTENING 424242\n' }
    if (mac && command === '/usr/sbin/lsof') {
      assert.deepEqual(args, ['-nP', '-a', '-p', '424242', '-iTCP:43210', '-sTCP:LISTEN', '-Fpn'])
      lsofChecks += 1
      const owned = lsofChecks > 1
      cdpEvents.push(`lsof:${owned ? 'owned' : 'foreign'}`)
      return { status: 0, stdout: `p${owned ? 424242 : 424241}\nf7\nn${wildcardListener ? '*' : '127.0.0.1'}:43210\n` }
    }
    assert.deepEqual(args, ['-p', '424242', '-o', 'command='])
    cdpEvents.push('process:ps')
    return { status: 0, stdout: 'inert --remote-debugging-address=127.0.0.1 --remote-debugging-port=43210' }
  }) as unknown as typeof childProcess.spawnSync)
  const signalMock = t.mock.method(process, 'kill', () => { throw new Error('Inert launch test must not signal or probe a process') })
  t.mock.method(globalThis, 'fetch', (async (url: unknown) => {
    cdpEvents.push('fetch')
    assert.equal(url, 'http://127.0.0.1:43210/json/list')
    return { ok: true, json: async () => [{ title: 'TockCoder', webSocketDebuggerUrl: endpoint }] }
  }) as typeof fetch)
  t.mock.method(CdpPage, 'connect', async (url: string) => { cdpEvents.push('connect'); assert.equal(url, endpoint); return workbench })
  syncBuiltinESMExports()
  let launched: any
  try {
    launched = await launchPackaged('/not-an-executable', privateRoot, 43210, [], {
      authorization: 'user-approved-main-display', inactiveVisualProof: true, workbenchOnly: true,
      onSpawn: actual => { assert.equal(actual, child) },
      ...(slow?{focusProofTimeoutMs:60000}:{}),
    })
    if (mac) {
      const firstFetch = cdpEvents.indexOf('fetch')
      const firstOwnedCheck = cdpEvents.indexOf('lsof:owned')
      const connect = cdpEvents.indexOf('connect')
      assert.ok(lsofChecks >= 2, 'guarded Mac CDP must verify listener ownership before contacting loopback')
      assert.equal(cdpEvents[0], 'lsof:foreign', 'the initial guarded listener probe must fail closed for a foreign PID')
      assert.ok(firstOwnedCheck >= 0 && firstOwnedCheck < firstFetch, 'CDP page listing must wait until lsof reports the launched PID owns the listener')
      assert.ok(connect > 0 && cdpEvents[connect - 1] === 'lsof:owned', 'listener ownership must be rechecked immediately before the CDP socket connects')
      launched.assertRendererCdp()
      assert.equal(cdpEvents.at(-1), 'lsof:owned', 'callers must be able to recheck renderer CDP ownership after launch')
      wildcardListener = true
      assert.throws(launched.assertRendererCdp, /requires one loopback listener/u)
    }
    assert.equal(launched.workbench, workbench)
    assert.equal(launched.launcher, undefined)
    assert.equal(evaluations.length, 2)
    assert.equal(launched.launchTiming.requestedReadyTimeoutMs,slow?60000:10000)
    if(slow)assert.ok(launched.launchTiming.focusReadyAfterMs>=10000)
    assert.equal(signalMock.mock.callCount(), 0)
    await launched.focus.assertClean()
  } finally {
    try {
      if (launched) {
        await launched.focus.shutdownAndWait()
        if (mac) {
          await stopPackagedChild(launched.child)
          assert.equal(hasOwnedChildRetired(launched.child, { group: true }), true)
        }
        assert.equal(signalMock.mock.callCount(), 0)
      }
    }
    finally {
      t.mock.restoreAll()
      syncBuiltinESMExports()
      await rm(privateRoot, { recursive: true, force: true })
    }
  }
})

const root = join(import.meta.dirname, '..')
const packageJson = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as {
  homepage?: string
  dependencies?: Record<string, string>
  files?: readonly string[]
  build?: { asar?: boolean; asarUnpack?: unknown; files?: readonly string[]; extraResources?: unknown }
}
const mainSource = readFileSync(join(root, 'src/main.ts'), 'utf8')
const splashSource = readFileSync(join(root, 'src/splash.html'), 'utf8')
const contract = JSON.parse(readFileSync(join(root, 'scripts/ueli/desktop-release-contract.json'), 'utf8')) as {
  identity: { appId: string; displayName: string; executableName: string; packageName: string; productName: string }
  foundation: { launcherAssets: readonly { key: string; path: string; sha256: string }[]; launcherNotices: readonly unknown[] }
  resources: { asar: boolean; npmFiles: readonly string[]; builderFiles: readonly string[]; builderExtraResources: readonly unknown[] }
}

const packagedSmoke = readFileSync(join(root, 'scripts/launcher-packaged-smoke.mjs'), 'utf8')

test('package metadata exposes the canonical homepage for packaged inputs', () => {
  assert.equal(packageJson.homepage, 'https://github.com/taowang1993/tockteam')
  assert.match(packagedSmoke, /const appManifest = \{ \.\.\.packageJson \}/u)
})

test('native product surfaces identify the app as TockTeam', () => {
  assert.match(mainSource, /const PRODUCT_NAME = 'TockTeam'/u)
  assert.match(mainSource, /app\.setName\(PRODUCT_NAME\)/u)
  assert.match(splashSource, /<title>TockTeam<\/title>/u)
  assert.match(splashSource, />TockTeam<\/h1>/u)
  assert.doesNotMatch(splashSource, /TockTeam Desktop/u)
})

test('package contract admits the complete launcher resource inventory', () => {
  assert.equal(packageJson.build?.asar, true)
  assert.deepEqual(packageJson.build?.asarUnpack, [
    'dist/trusted-raycast/**',
    'dist/trusted-raycast-kaomoji/**',
    'dist/trusted-raycast-can-i-use/**',
    'dist/user-raycast/**',
  ])
  assert.equal(contract.resources.asar, true)
  assert.deepEqual(packageJson.files, contract.resources.npmFiles)
  assert.deepEqual(packageJson.build?.files, contract.resources.builderFiles)
  assert.deepEqual(packageJson.build?.extraResources, contract.resources.builderExtraResources)
  assert.ok(contract.resources.builderFiles.includes('dist/main.js'))
  assert.ok(contract.resources.builderFiles.includes('dist/preload.cjs'))
  assert.ok(contract.resources.builderFiles.includes('dist/launcher.html'))
  assert.ok(contract.resources.builderFiles.includes('dist/launcher.js'))
  assert.ok(contract.resources.builderFiles.includes('dist/launcher.css'))
  assert.ok(contract.resources.builderFiles.includes('dist/launcher-preload.cjs'))
  for (const resource of ['dist/user-raycast-alert-preload.cjs', 'dist/user-raycast-alert-preload.cjs.map']) {
    assert.ok(packageJson.files?.includes(resource), `npm package omits ${resource}`)
    assert.ok(packageJson.build?.files?.includes(resource), `Desktop builder omits ${resource}`)
    assert.ok(contract.resources.builderFiles.includes(resource), `release contract omits ${resource}`)
  }
  assert.ok(contract.resources.builderFiles.includes('dist/launcher-assets/**'))
  assert.ok(contract.resources.builderFiles.includes('THIRD_PARTY_NOTICES.md'))
  assert.equal(contract.foundation.launcherAssets.length, 65)
  assert.equal(
    new Set([
      ...Object.values(LAUNCHER_LOCAL_EXTENSION_IMAGE_KEYS).map(imageKey => `${imageKey}.png`),
      ...LAUNCHER_DISCOVERY_ASSETS.map(asset => asset.fileName),
      ...LAUNCHER_FILE_SEARCH_ASSETS.map(asset => asset.fileName),
      ...LAUNCHER_NETWORK_ASSETS.map(asset => asset.fileName),
      ...LAUNCHER_OS_ASSETS.map(asset => asset.fileName),
      ...LAUNCHER_TERMINAL_ASSETS.map(asset => asset.fileName),
      ...LAUNCHER_WORKFLOW_ASSETS.map(asset => asset.fileName),
    ]).size,
    65,
  )
  assert.equal(contract.foundation.launcherNotices.length, 4)
})

test('programmatic electron-builder config leaves publishing unset', () => {
  const config = packagedBuilderConfig('/tmp/tockteam-output', currentTarget(), '/tmp/tockteam-app')
  assert.deepEqual(config.asarUnpack, packageJson.build?.asarUnpack)
  assert.equal(Object.hasOwn(config, 'publish'), false)
  assert.equal(config.publish, undefined)
})

test('packaged builder configs isolate nested mutations from later builds and source metadata', () => {
  const target = currentTarget() as { key: string }
  const sourceBuild = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).build
  const first = packagedBuilderConfig('/tmp/tockteam-output-one', target, '/tmp/tockteam-app-one')
  const firstPlatform = first[target.key] as { target: string[] }
  firstPlatform.target.push('mutated')
  firstPlatform.target = null as never
  const firstResources = first.extraResources as Array<{ filter?: string[] }>
  assert.ok(Array.isArray(firstResources[0]?.filter))
  firstResources[0]!.filter!.push('mutated')
  firstResources[0]!.filter = null as never

  const second = packagedBuilderConfig('/tmp/tockteam-output-two', target, '/tmp/tockteam-app-two')
  const secondPlatform = second[target.key] as { target: string[] }
  assert.deepEqual(secondPlatform.target, ['dir'])
  assert.deepEqual((second.extraResources as Array<{ filter?: string[] }>)[0]?.filter, sourceBuild.extraResources[0].filter)
  assert.deepEqual(JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).build, sourceBuild)
})

test('packaged smoke is actual TockTeam ASAR execution, not a source fixture', () => {
  assert.match(packagedSmoke, /electron-builder/u)
  assert.match(packagedSmoke, /app\.asar/u)
  assert.match(packagedSmoke, /app\.isPackaged/u)
  assert.match(packagedSmoke, /TOCKTEAM_PACKAGED_SMOKE/u)
  assert.match(packagedSmoke, /step\('wait for Desktop browser client',.*dataset\.tockteamDesktop/u)
  assert.match(packagedSmoke, /tockteam-launcher-packaged-smoke/u)
  assert.match(packagedSmoke, /contextIsolation/u)
  assert.match(packagedSmoke, /nodeIntegration/u)
  assert.match(packagedSmoke, /sandbox/u)
  assert.match(packagedSmoke, /notificationPermission/u)
  assert.match(packagedSmoke, /LAUNCHER_CSP|default-src 'none'/u)
  assert.match(packagedSmoke, /vendor/u)
  assert.match(packagedSmoke, /ueli/u)
  assert.match(packagedSmoke, /TockLauncher/u)
  assert.match(packagedSmoke, /TockTeam/u)
  assert.match(packagedSmoke, /Base64 Conversion/u)
  assert.match(packagedSmoke, /getSnapshot/u)
  assert.match(packagedSmoke, /updateSetting/u)
  assert.match(packagedSmoke, /clean|finally/u)
  assert.doesNotMatch(packagedSmoke, /TOCKTEAM_SKIP_LAUNCHER_PACKAGE_BUILD/u)
  assert.match(packagedSmoke, /build:tocktutor/u)
  assert.match(packagedSmoke, /build:dsh/u)
  assert.match(packagedSmoke, /stage:dsh/u)
  assert.match(mainSource, /launcherPackagedSmokeEnabled/u)
  assert.match(mainSource, /app\.isPackaged[\s\S]+TOCKTEAM_PACKAGED_SMOKE/u)
  assert.match(mainSource, /packaged-smoke-security\.json/u)
  assert.match(mainSource, /LAUNCHER_SESSION_PARTITION/u)
  assert.match(readFileSync(join(root, 'src/launcher-security.ts'), 'utf8'), /persist:tockteam-launcher/u)
  assert.deepEqual(LAUNCHER_COMPOSITION.extensionIds.length, 24)
  assert.equal(contract.identity.packageName, '@tockteam/desktop')
  assert.equal(contract.identity.productName, 'TockTeam Desktop')
  assert.equal(contract.identity.displayName, 'TockTeam')
  assert.equal(contract.identity.appId, 'ai.deepseek.tockteam-desktop')
  assert.equal(contract.identity.executableName, 'tockteam-desktop')
  assert.equal(LAUNCHER_CSP, "default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self' data:; img-src 'self' data:; connect-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'; object-src 'none'")
})

test('packaged dependency contract has no unreviewed Ueli runtime closure', () => {
  assert.equal(packageJson.dependencies?.['fuse.js'], '7.1.0')
  assert.equal(packageJson.dependencies?.fuzzysort, '3.1.0')
  assert.equal(packageJson.dependencies?.color, '4.2.3')
  assert.equal(packageJson.dependencies?.mathjs, '15.2.0')
  assert.equal(packageJson.dependencies?.uuid, '14.0.0')
  assert.equal(Object.keys(packageJson.dependencies ?? {}).includes('ueli'), false)
  assert.equal(JSON.stringify(packageJson).includes('vendor/ueli'), false)
})
