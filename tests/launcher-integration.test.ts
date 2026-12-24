import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { runInNewContext } from 'node:vm'
import ts from 'typescript'

const main = readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8')
const launcher = readFileSync(new URL('../src/launcher.ts', import.meta.url), 'utf8')
const launcherFileSearchTool = readFileSync(new URL('../src/launcher-file-search-tool.ts', import.meta.url), 'utf8')
const launcherNetworkTool = readFileSync(new URL('../src/launcher-network-extension-tool.ts', import.meta.url), 'utf8')
const client = readFileSync(new URL('../src/client.ts', import.meta.url), 'utf8')
const security = readFileSync(new URL('../src/launcher-security.ts', import.meta.url), 'utf8')
const preload = readFileSync(new URL('../src/preload.ts', import.meta.url), 'utf8')
const contracts = readFileSync(new URL('../src/contracts.ts', import.meta.url), 'utf8')
const sidebar = readFileSync(new URL('../plugins/sidebar/src/client/plugin.tsx', import.meta.url), 'utf8')
const launcherFallback = readFileSync(new URL('../plugins/sidebar/src/client/desktop-launcher-fallback.tsx', import.meta.url), 'utf8')
const i18n = readFileSync(new URL('../plugins/sidebar/src/client/i18n.ts', import.meta.url), 'utf8')
const tockTutorRoute = readFileSync(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/src/route.tsx', import.meta.url), 'utf8')
const webPatch = readFileSync(new URL('../web/cordis.patch.yml', import.meta.url), 'utf8')
const tuiPatch = readFileSync(new URL('../plugins/tui/cordis.patch.yml', import.meta.url), 'utf8')
const electronSmoke = readFileSync(new URL('../scripts/launcher-electron-smoke.mjs', import.meta.url), 'utf8')
const packagedSmoke = readFileSync(new URL('../scripts/launcher-packaged-smoke.mjs', import.meta.url), 'utf8')
const installedSmoke = readFileSync(new URL('../scripts/launcher-installed-smoke.mjs', import.meta.url), 'utf8')
const smokeRuntime = readFileSync(new URL('../scripts/smoke-runtime.mjs', import.meta.url), 'utf8')

test('main does not spawn Windows system helpers by a bare search-path name', () => {
  assert.doesNotMatch(main, /execFileAsync\('(powershell|explorer)\.exe'/u)
})

test('main captures native origin before showing the launcher panel', () => {
  const source = ts.createSourceFile('main.ts', main, ts.ScriptTarget.ES2024, true), captures: ts.Expression[] = []
  const findCapture = (node: ts.Node): void => {
    if (ts.isVariableDeclaration(node) && node.name.getText(source) === 'captureCommandOrigin' && node.initializer) captures.push(node.initializer)
    ts.forEachChild(node, findCapture)
  }
  findCapture(source)
  assert.equal(captures.length, 1)
  let calls = 0
  const findCall = (node: ts.Node): void => {
    if (ts.isCallExpression(node) && node.expression.getText(source) === 'trustedRaycastOrigin.capture') calls++
    ts.forEachChild(node, findCall)
  }
  findCall(captures[0]!)
  assert.equal(calls, 1, 'The opening callback itself must capture the native origin')
  assert.match(main, /beforeShow: captureCommandOrigin/u)
  assert.match(main, /createWindow: \(\) => createLauncherWindow\(\{ launcherSession, urlPolicy \}\)/u)
  assert.match(main, /return globalShortcut\.register\(accelerator, callback\)/u)
  assert.doesNotMatch(main, /trustedRaycastPriorCaptureTimer|captureTranslatePriorApp/u)
})

test('main assembles one launcher owner without branching the DSH workbench factory', () => {
  assert.match(main, /globalShortcut/u)
  assert.match(main, /session\.fromPartition\(LAUNCHER_SESSION_PARTITION\)/u)
  assert.match(security, /persist:tockteam-launcher/u)
  assert.match(main, /alwaysOnTop: true/u)
  assert.match(main, /frame: false/u)
  assert.match(main, /show: false/u)
  assert.match(main, /skipTaskbar: true/u)
  assert.match(main, /width: 750/u)
  assert.match(main, /height: 475/u)
  assert.match(main, /transparent: true, type: 'panel'/u)
  assert.match(main, /setWindowOpenHandler\(\(\) => \(\{ action: 'deny' \}\)\)/u)
  assert.match(main, /will-attach-webview/u)
  assert.match(main, /will-redirect/u)
  assert.match(main, /launcherController\?\.destroyWindow\(\)/u)
  assert.match(main, /launcherController\?\.dispose\(\)/u)
  assert.match(main, /executeTockTeamDestination\(record, \(\) =>/u)
  assert.match(main, /fileSearch\.executeAction\(record\)[\s\S]+network\.executeAction\(record\)[\s\S]+executeTockTeamDestination/u)
  assert.match(main, /createLauncherLocalExtensions/u)
  assert.match(main, /createLauncherOsExtensions/u)
  assert.match(main, /createLauncherTerminal/u)
  assert.match(main, /resolveTerminalInvocation/u)
  assert.match(main, /resolveTrustedWindowsTerminalExecutable/u)
  assert.match(main, /revalidateTrustedWindowsTerminalExecutable/u)
  assert.match(main, /launchDetachedTerminalInvocation/u)
  assert.match(main, /launchExecutable: async \(executable, args, signal\) => \{(?:(?!\n\s*openApplication:)[\s\S])*launchDetachedLauncherExecutable\(executable, args, undefined, \{(?:(?!\n\s*\}).)*signal(?:(?!\n\s*\}).)*\}\)/u)
  assert.match(main, /launcherAwaitAbortableWithTimeout/u)
  assert.match(main, /properties: \['openFile'\][\s\S]+Browser applications|Browser executables/u)
  assert.match(main, /os\.loadIndexedItems\(signal(?:, preserveSignal)?/u)
  assert.match(main, /terminal\.executeAction\(record\)/u)
  assert.match(main, /os\.executeAction\(record\)/u)
  assert.match(main, /invalidateAllLauncherProviders/u)
  assert.match(main, /onWindowCleared/u)
  assert.match(main, /waitForLauncherProvidersIdle/u)
  assert.match(main, /launcherOwnerReady/u)
  assert.match(main, /ttlMsForSource/u)
  assert.match(main, /TOCKTEAM_OS_FIXTURE/u)
  assert.match(main, /TOCKTEAM_TERMINAL_FIXTURE/u)
  assert.match(main, /TOCKTEAM_BROWSER_FIXTURE/u)
  assert.match(main, /launcherBrowserFixtureMarker/u)
  assert.match(main, /launcherOsFixtureMarker/u)
  assert.match(main, /launcherTerminalFixtureMarker/u)
  assert.match(main, /acceptedEffects/u)
  assert.match(main, /Unexpected fixture/u)
  assert.match(main, /Action: \$\{request\.actionName\}/u)
  assert.match(main, /signal,\s*timeout: 15_000/u)
  assert.match(main, /local\.loadIndexedItems\(\)/u)
  assert.match(main, /local\.searchInstant\(searchTerm\)/u)
  assert.match(main, /terminal\.searchInstant\(searchTerm\)/u)
  assert.match(main, /local\.executeAction\(record\)/u)
  assert.match(main, /searchInstant: async searchTerm => \{[\s\S]+networkResults\.lastError[\s\S]+fileResults\.lastError/u)
  assert.doesNotMatch(main, /getIndexedError: \(\) => \{[\s\S]+network\.getLastError\(\)[\s\S]+fileSearch\.getLastError\(\)[\s\S]+os\.getLastError\(\)/u)
  assert.match(main, /const launcherNetworkFixtureEnabled = !app\.isPackaged && process\.env\.TOCKTEAM_NETWORK_FIXTURE === '1'/u)
  assert.doesNotMatch(main, /launcherNetworkFixtureEnabled = process\.env\.TOCKTEAM_NETWORK_FIXTURE/u)
  assert.match(main, /const launcherPackagedSmokeEnabled = app\.isPackaged[\s\S]+TOCKTEAM_PACKAGED_SMOKE/u)
  assert.match(main, /appDataPath: launcherPackagedSmokeEnabled \? app\.getPath\('userData'\) : app\.getPath\('appData'\)/u)
  assert.match(main, /if \(launcherPackagedSmokeEnabled\) return false/u)
  assert.match(main, /process\.platform === 'darwin' && launcherPackagedSmokeEnabled\) app\.commandLine\.appendSwitch\('use-mock-keychain'\)/u)
  assert.match(main, /writeLauncherPackagedSmokeSecurity/u)
  assert.match(main, /launcherCoreFlush = async \(\) => \{[\s\S]+discovery\.close\(\)[\s\S]+fileSearch\.close\(\)[\s\S]+network\.close\(\)[\s\S]+os\.close\(\)[\s\S]+local\.close\(\)[\s\S]+await coreSearch\.close\(\)/u)
  assert.match(main, /updateSetting: async \(key, value\) => await runLauncherSettingsOperation\([\s\S]+runLauncherMutation\('launcher-setting-update'[\s\S]+requireLauncherPersistence\(\)\.updateSetting\(key, value, signal\)[\s\S]+launcherRescan/u)
  assert.match(main, /persistSettings: async values => await runLauncherSettingsOperation\([\s\S]+runLauncherMutation\('launcher-core-settings-mutation'[\s\S]+repository\.updateSettings\(values, signal\)[\s\S]+\{ mutation: true \}/u)
  assert.match(main, /importSettings:[\s\S]+runLauncherMutation\('launcher-settings-import'/u)
  assert.match(main, /resetSettings:[\s\S]+runLauncherMutation\('launcher-settings-reset'/u)
  assert.match(main, /selectExternalSettings:[\s\S]+runLauncherMutation\('launcher-external-settings-select'/u)
  assert.match(main, /importSettings: async \(\) => \{[\s\S]+if \(!result\.canceled\) await queueSecureRelaunch\('launcher-settings-import'\)/u)
  assert.match(main, /resetSettings: async \(\) => \{[\s\S]+if \(!result\.canceled\) await queueSecureRelaunch\('launcher-settings-reset'\)/u)
  assert.match(main, /selectExternalSettings: async \(\) => \{[\s\S]+if \(!result\.canceled\) await queueSecureRelaunch\('launcher-settings-import'\)/u)
  assert.doesNotMatch(main, /async function importLauncherSettings(?:(?!\nasync function ).)*queueSecureRelaunch/u)
  assert.doesNotMatch(main, /async function resetLauncherSettings(?:(?!\nasync function ).)*queueSecureRelaunch/u)
  assert.doesNotMatch(main, /async function selectExternalLauncherSettings(?:(?!\nasync function ).)*queueSecureRelaunch/u)
  assert.match(main, /attemptSecureRelaunchWithRecovery/u)
  assert.match(main, /reconcileLauncherAfterRelaunchFailure/u)
  assert.match(main, /reconcileLauncherAfterRelaunchFailure[\s\S]+launcherSettingsOperations\.reopenMutations\(\)/u)
  assert.match(main, /runtimeUrl === undefined\) return false/u)
  assert.match(main, /createLauncherWorkbenchRouteDelivery/u)
  assert.match(main, /workbenchRouteDelivery\.markUnready/u)
  assert.match(main, /currentWorkbenchDestination: TockTeamDestination|let currentWorkbenchDestination: TockTeamDestination = 'tockcoder'/u)
  assert.match(main, /function invalidateWorkbenchReadiness[\s\S]+queueCurrentWorkbenchRoute/u)
  assert.match(main, /sender !== mainWindow\?\.webContents[\s\S]+markWorkbenchReady/u)
  assert.match(main, /workbenchReadyGeneration !== workbenchGeneration/u)
  assert.match(main, /render-process-gone[\s\S]+recoverWorkbenchRenderer/u)
  assert.match(main, /function replaceWorkbenchAfterRendererFailure[\s\S]+assignMainWindow\(createWindow\(\)\)/u)
  assert.match(main, /RuntimeStartGate|runtimeStartGate\.start/u)
  assert.match(main, /async function prepareUpdaterInstall[\s\S]+transitioning = true[\s\S]+stopRuntimeAndChannels/u)
  assert.match(main, /async function recoverUpdaterInstall[\s\S]+launcherUpdaterRuntimeWasActive = false[\s\S]+startRuntime/u)
  assert.match(main, /runtimeStartGate\.invalidate\(\)[\s\S]+invalidateWorkbenchReadiness/u)
  assert.match(main, /async function stopRuntimeAndChannels[\s\S]+invalidateAllLauncherProviders\('launcher-runtime-relaunch'/u)
  assert.match(main, /function requestSecureQuit[\s\S]+invalidateAllLauncherProviders\('launcher-shutdown'/u)
  assert.match(main, /async function startRuntimeOwned[\s\S]+if \(runtime !== undefined \|\| runtimeUrl !== undefined\) return/u)
  assert.match(main, /startChannel[\s\S]+ensureCurrent\(\)/u)
  assert.match(main, /runtimeStartGate\.close\(\)/u)
  assert.match(sidebar, /syncWorkbenchDestination/u)
  assert.match(main, /createDesktopAppUpdater/u)
  assert.match(main, /new SingleOwnedTray/u)
  assert.match(main, /window\.on\('close'[\s\S]+shouldCloseToTray/u)
  assert.match(main, /Notification\.isSupported\(\)[\s\S]+still running in the tray/u)
  assert.match(main, /requestSecureQuit/u)
  assert.match(main, /showLauncher: 'Show TockLauncher'/u)
  assert.match(main, /text\.showLauncher[\s\S]+launcherLifecycle\?\.invokeCommand\('show'\)/u)
  assert.match(main, /flushQueuedProtocols[\s\S]+publishProtocol\(pending\[index\]!\)[\s\S]+queuedProtocolUrls\.push/u)
  assert.match(main, /if \(toggle\)[\s\S]+flushQueuedOpenRequests\(\)[\s\S]+return/u)
  assert.match(main, /async function startLiveForMarketplace\(\)[\s\S]+if \(quitting\) return/u)
  assert.match(main, /handleUnexpectedRuntimeExit/u)
  assert.match(main, /stopLiveRuntimeForMarketplace/u)
  assert.match(client, /unsubscribeTheme\(\)[\s\S]+unsubscribeRoute\(\)[\s\S]+unsubscribeCommand\(\)/u)
  assert.match(client, /deferSettingsOpen\([\s\S]+requestAnimationFrame[\s\S]+queueMicrotask/u)
  assert.match(client, /#tockteam-rail-root button\[aria-label="Settings"\]/u)
  assert.doesNotMatch(main, /createWindow\([^)]*launcher/u)
})

test('Electron main exclusively applies the after-invocation window policy', () => {
  const dispatch = main.slice(main.indexOf('const actions = new LauncherActionStore'), main.indexOf('launcherCore = coreSearch'))
  assert.equal(dispatch.match(/controller\?\.hideAfterInvocation/gu)?.length, 1)
  assert.match(dispatch, /if \(record\.hideWindowAfterInvocation\) controller\?\.hideAfterInvocation\(record\.owner\.webContentsId\)/u)
  for (const renderer of [launcher, launcherFileSearchTool, launcherNetworkTool]) {
    assert.doesNotMatch(renderer, /action\.hideWindowAfterInvocation[\s\S]{0,160}bridge\.dismiss/u)
  }
})

test('fixture smoke reads host-owned effect counters instead of renderer authority', () => {
  assert.match(electronSmoke, /os-fixture-marker\.json/u)
  assert.match(electronSmoke, /terminal-fixture-marker\.json/u)
  assert.match(electronSmoke, /browser-fixture-marker\.json/u)
  assert.match(electronSmoke, /acceptedEffects/u)
  assert.match(electronSmoke, /fixture accepted/u)
  assert.match(electronSmoke, /declinedConfirmations/u)
  assert.match(electronSmoke, /canceledConfirmations/u)
  assert.match(electronSmoke, /forbiddenEffects/u)
  assert.match(electronSmoke, /Cancel workflow/u)
  assert.match(electronSmoke, /fileSearchMenuItemClicked/u)
  assert.match(electronSmoke, /Show in Finder/u)
  assert.match(electronSmoke, /window\.hideWindowOn/u)
  assert.match(electronSmoke, /launcherVisible/u)
  assert.match(electronSmoke, /pressKey\('Escape'\)/u)
  assert.match(electronSmoke, /TOCKTEAM_WORKFLOW_SLOW_HISTORY/u)
})

test('Desktop smoke records file reveals without opening Finder, even when fixture setup is incomplete', async () => {
  // Exercise the actual Main adapters with stand-ins for the OS. No Electron process or real files.
  const setup = [
    main.match(/^const launcherOsFixtureEnabled = .+$/mu)?.[0],
    main.match(/^const launcherFileSearchFixturePath = .+$/mu)?.[0],
    main.slice(main.indexOf('type LauncherOsFixtureMarker ='), main.indexOf('function launcherNetworkFixtureResponse(')),
    main.slice(main.indexOf('const fileSearch = createLauncherFileSearchExtensions('), main.indexOf('launcherFileSearch = fileSearch')),
    'resetLauncherOsFixtureMarker(); fileSearch.effects',
  ].join('\n')
  const script = ts.transpileModule(setup, { compilerOptions: { target: ts.ScriptTarget.ES2024 } }).outputText
  const sample = '/fixture/sample.txt', signal = new AbortController().signal
  const calls: string[] = [], records: string[] = []
  const adapters = (env: Record<string, string>, isPackaged = false) => runInNewContext(script, {
    app: { isPackaged, getPath: () => '/test' }, process: { env }, platform: 'macOS',
    join: (...args: string[]) => args.join('/'), dirname: () => '/test', mkdirSync: () => {},
    writeFileSync: (_file: string, data: string) => records.push(data),
    createLauncherFileSearchExtensions: (options: unknown) => options,
    launcherEnabledLocalExtensionIds: () => [], fileSearchScanners: {},
    launcherAwaitAbortable: (value: unknown) => value, launcherAbortError: () => new Error('aborted'),
    openDesktopPath: (file: string) => { calls.push('open ' + file); return Promise.resolve('') },
    revealDesktopPath: (file: string) => { calls.push('reveal ' + file) },
  }) as { openPath(file: string, signal: AbortSignal): Promise<void>; revealPath(file: string, signal: AbortSignal): void }

  const env = { TOCKTEAM_OS_FIXTURE: '1', TOCKTEAM_FILE_SEARCH_FIXTURE_PATH: sample }
  const smoke = adapters(env)
  for (let i = 1; i <= 3; i++) {
    smoke.revealPath(sample, signal)
    assert.deepEqual(calls, [])
    const marker = JSON.parse(records.at(-1)!)
    assert.equal(marker.acceptedEffects.fileReveals, i)
    assert.equal(marker.forbiddenEffects, 0)
    assert.ok(!records.at(-1)!.includes(sample))
  }
  assert.throws(() => smoke.revealPath(sample, AbortSignal.abort()), /aborted/u)
  assert.equal(JSON.parse(records.at(-1)!).acceptedEffects.fileReveals, 3)
  assert.throws(() => smoke.revealPath(sample + '.other', signal), /Unexpected fixture effect/u)
  await assert.rejects(smoke.openPath(sample, signal), /Unexpected fixture effect/u)
  assert.equal(JSON.parse(records.at(-1)!).forbiddenEffects, 2)
  assert.equal(JSON.parse(records.at(-1)!).acceptedEffects.fileReveals, 3)
  for (const partial of [{ TOCKTEAM_OS_FIXTURE: '1' }, { TOCKTEAM_FILE_SEARCH_FIXTURE_PATH: sample }]) {
    assert.throws(() => adapters(partial).revealPath(sample, signal), /Unexpected fixture effect/u)
  }
  assert.deepEqual(calls, [])
  for (const live of [adapters({}), adapters(env, true)]) {
    live.revealPath(sample, signal)
    await live.openPath(sample, signal)
    assert.deepEqual(calls.splice(0), ['reveal ' + sample, 'open ' + sample])
  }
})

test('the Electron smoke allows graceful runtime shutdown and requires a clean exit', async () => {
  const source = ts.createSourceFile('smoke.mjs', electronSmoke, ts.ScriptTarget.ESNext, true)
  const helpers = source.statements.filter(node => ts.isFunctionDeclaration(node)
    && (node.name?.text === 'waitFor' || node.name?.text === 'waitForCleanExit'))
  assert.equal(helpers.length, 2)
  assert.ok(electronSmoke.includes('await waitForCleanExit(child)'))
  assert.ok(electronSmoke.includes('await waitForCleanExit(restartedChild)'))

  let elapsed = 0
  const wait = runInNewContext(helpers.map(node => node.getText(source)).join('\n') + '\nwaitForCleanExit', {
    assert, Date: { now: () => elapsed }, sleep: async (ms: number) => { elapsed += ms },
  }) as (child: { exitCode: number | null; signalCode: string | null }) => Promise<void>

  await wait({ get exitCode() { return elapsed >= 8_250 ? 0 : null }, signalCode: null })
  assert.ok(elapsed >= 8_250)
  await assert.rejects(wait({ exitCode: 1, signalCode: null }), /clean exit/u)
  await assert.rejects(wait({ exitCode: null, signalCode: 'SIGTERM' }), /clean exit/u)
  const beforeTimeout = elapsed
  await assert.rejects(wait({ exitCode: null, signalCode: null }), /Timed out/u)
  assert.equal(elapsed - beforeTimeout, 15_000)
})

test('the Electron smoke rejects pending and later requests when a page closes', async () => {
  const source = ts.createSourceFile('smoke.mjs', electronSmoke, ts.ScriptTarget.ESNext, true)
  const page = source.statements.find(node => ts.isClassDeclaration(node) && node.name?.text === 'CdpPage')
  assert.ok(page)
  class Socket extends EventTarget {
    static OPEN = 1
    readyState = Socket.OPEN
    constructor() { super(); queueMicrotask(() => this.dispatchEvent(new Event('open'))) }
    send() {}
    close() { this.readyState = 3; this.dispatchEvent(new Event('close')) }
  }
  const client = runInNewContext(page.getText(source) + '\nCdpPage', { WebSocket: Socket }) as {
    connect(url: string): Promise<{ close(): void; call(method: string): Promise<unknown> }>
  }
  const connection = await client.connect('fixture')
  const pending = connection.call('Page.enable')
  connection.close()
  await assert.rejects(pending, /connection closed during Page.enable/u)
  await assert.rejects(Promise.race([
    connection.call('Runtime.evaluate'),
    new Promise(resolve => setImmediate(resolve)),
  ]), /connection closed during Runtime.evaluate/u)
})

test('temporary Electron smoke launches use Chromium mock keychain on macOS', () => {
  const inlineMacSmokeArgs = /\.\.\.\(process\.platform === 'darwin' \? \['--use-mock-keychain'\] : \[\]\)/gu
  assert.equal(electronSmoke.match(inlineMacSmokeArgs)?.length, 3)
  assert.match(packagedSmoke, /const childArgs = \[\s*\.\.\.\(process\.platform === 'darwin' \? \['--use-mock-keychain'\] : \[\]\),/u)
  assert.match(installedSmoke, /const secondArgs = \[\s*\.\.\.\(process\.platform === 'darwin' \? \['--use-mock-keychain'\] : \[\]\),/u)
  assert.match(smokeRuntime, /const macElectronSmokeArgs = process\.platform === 'darwin' \? \['--use-mock-keychain'\] : \[\]/u)
  assert.match(smokeRuntime, /const client = spawnSync\(electronBinary, \[\s*\.\.\.macElectronSmokeArgs,/u)
})

test('workbench preload waits for route readiness before initial launcher appearance sync', () => {
  assert.match(preload, /const workbenchReady = [\s\S]*ipcRenderer\.invoke\(LAUNCHER_WORKBENCH_ROUTE_READY_CHANNEL\)/u)
  assert.match(preload, /syncLauncherLocale:[\s\S]*?await workbenchReady[\s\S]*?LAUNCHER_WINDOW_IPC_CHANNELS\.syncLocale/u)
  assert.match(preload, /syncLauncherTheme:[\s\S]*?await workbenchReady[\s\S]*?LAUNCHER_WINDOW_IPC_CHANNELS\.syncThemeSource/u)
})

test('workbench bridge and Desktop navigation expose only finite launcher operations', () => {
  assert.match(contracts, /launcher: DesktopLauncherBridge/u)
  assert.match(contracts, /getState\(\): Promise<DesktopLauncherState>/u)
  assert.match(contracts, /show\(\): Promise<DesktopLauncherState>/u)
  assert.match(preload, /LAUNCHER_WINDOW_IPC_CHANNELS\.getState/u)
  assert.match(preload, /LAUNCHER_WINDOW_IPC_CHANNELS\.show/u)
  assert.match(sidebar, /<div className="mt-auto flex flex-col gap-1 pb-1">\s*<DesktopLauncherFallback t=\{t\} \/>\s*<Tooltip>[\s\S]*aria-label="Settings"/u)
  assert.doesNotMatch(sidebar, /aria-label="Plugins"/u)
  assert.match(launcherFallback, /window\.dshDesktop\?\.launcher/u)
  assert.match(launcherFallback, /bridge\.getState\(\)/u)
  assert.match(launcherFallback, /bridge\.show\(\)/u)
  assert.match(launcherFallback, /Shortcut Unavailable|launcher\.shortcut-unavailable/u)
  assert.ok(launcherFallback.includes('aria-label={accessibleLabel}'))
  assert.doesNotMatch(tockTutorRoute, /Open TockLauncher|launcher\.show\(\)/u)
  assert.match(launcherFallback, /<Search aria-hidden="true" \/>/u)
  assert.match(launcherFallback, /className="sr-only" role="status" aria-live="polite"/u)
  assert.match(i18n, /'launcher\.button'/u)
  assert.match(i18n, /'launcher\.shortcut-unavailable'/u)
  assert.doesNotMatch(sidebar, /inject[^\n]*desktopShell/u)
})

test('Web and TUI patch layers do not receive launcher authority', () => {
  assert.doesNotMatch(webPatch, /launcher-window|tockteamLauncher|globalShortcut/u)
  assert.doesNotMatch(tuiPatch, /launcher-window|tockteamLauncher|globalShortcut/u)
})
