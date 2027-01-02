#!/usr/bin/env node

import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { execFile, spawn } from 'node:child_process'
import { createReadStream, existsSync } from 'node:fs'
import { lstat, mkdir, mkdtemp, readFile, readdir, realpath, rm, stat, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, isAbsolute, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { build } from 'electron-builder'
import {
  canonicalPath,
  currentTarget,
  freePort,
  formatDiagnosticError,
  launchPackaged,
  packagedBuilderConfig,
  preparePackagedArtifact,
  prepareSmokeEnvironmentRoots,
  withSmokeEnvironment,
  runRendererSmoke,
  inspectPackage,
  stopPackagedChild,
  smokeEnvironment as packagedSmokeEnvironment,
  waitFor,
} from './launcher-packaged-smoke.mjs'
import { replaceMacBundle, validateMacBundle } from './install-mac.mjs'
import { replaceWindowsPortableArchive, validateWindowsPortableRoot } from './install-windows.mjs'
import {
  windowsPortableArchiveArgs,
  writeWindowsPortableArchiveMetadata,
} from './windows-portable-archive.mjs'
import { runBundledTrustedRaycastInstalledSmoke, runCanIUseInstalledSmoke, runTrustedRaycastInstalledRestartSmoke } from './trusted-raycast-can-i-use-installed-proof.mjs'
export {
  PORTABLE_MANIFEST_MAX_ENTRIES,
  WINDOWS_PORTABLE_MARKER,
  normalizePortableManifestPath,
  windowsPortableArchiveArgs,
  writeWindowsPortableArchiveMetadata,
} from './windows-portable-archive.mjs'
import { assertOwnedProcessGone } from './process-cleanup.mjs'
import { findFocusProofResidue, focusProofDescendants, readFocusProofProcessSnapshot } from './trusted-raycast-focus-proof-client.ts'
import { hasOwnedChildRetired, observeOwnedChild } from './trusted-raycast-process.mjs'
import { LAUNCHER_INSTALLED_FIRST_USE_FLAG } from '../src/launcher-proof-mode.ts'
import { waitForTrustedProofPage } from './trusted-raycast-proof-pages.ts'
import { admitTrustedRaycastArtifact } from '../src/trusted-raycast-artifact-admission.ts'
import { trustedRaycastDescriptors } from '../src/trusted-raycast-descriptors.ts'

const execFileAsync = promisify(execFile)
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const contract = JSON.parse(await readFile(join(root, 'scripts/ueli/desktop-release-contract.json'), 'utf8'))
const packageJson = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'))
const electronPackage = JSON.parse(await readFile(join(root, 'node_modules/electron/package.json'), 'utf8'))
const smokeFlag = '--tockteam-launcher-installed-smoke'
const smokeMarker = 'TOCKTEAM_INSTALLED_SMOKE '

export function createInstalledBrowserErrorProof() {
  let shuttingDown = false
  const proof = { pageErrors: [], consoleErrors: [], shutdownPageErrors: [], shutdownConsoleErrors: [] }
  return {
    proof,
    pageError: message => (shuttingDown ? proof.shutdownPageErrors : proof.pageErrors).push(message),
    consoleError: message => (shuttingDown ? proof.shutdownConsoleErrors : proof.consoleErrors).push(message),
    beginShutdown() {
      assert.deepEqual(proof.pageErrors, [])
      assert.deepEqual(proof.consoleErrors, [])
      shuttingDown = true
      Object.freeze(proof.pageErrors); Object.freeze(proof.consoleErrors)
    },
    finishShutdown() {
      assert.deepEqual(proof.shutdownPageErrors, [])
      assert.ok(proof.shutdownConsoleErrors.every(message => message === 'Failed to load resource: net::ERR_INCOMPLETE_CHUNKED_ENCODING'), 'Unexpected console error during app shutdown')
    },
  }
}

export function installedPlaywrightPackagePath(inventory) {
  const paths = [...new Set(inventory.flatMap(item => {
    const candidate = item.dependencies?.['@playwright/cli']?.path
    return typeof candidate === 'string' ? [candidate] : []
  }))]
  assert.equal(paths.length, 1, 'Expected one installed Playwright CLI package; install @playwright/cli globally')
  assert.ok(isAbsolute(paths[0]), 'Playwright package path must be absolute')
  return join(paths[0], 'package.json')
}

export async function loadInstalledPlaywright() {
  const { stdout } = await execFileAsync('pnpm', ['list', '--global', '@playwright/cli', '--depth', '0', '--json'], { timeout: 10_000, maxBuffer: 64 * 1024 })
  const requirePlaywright = createRequire(await realpath(installedPlaywrightPackagePath(JSON.parse(stdout))))
  const chromium = requirePlaywright('playwright').chromium
  assert.equal(typeof chromium?.connectOverCDP, 'function', 'Installed Playwright must expose the Chromium CDP API')
  return chromium
}

export function shouldRemoveInstalledSmokeRoot({ firstUse, processTreesGone }) {
  return !firstUse || processTreesGone === true
}

/** Installed/package proof admits either an explicit update candidate or the repository-owned reviewed bundle. */
export function assertTrustedRaycastInstalledSmokeArtifact(path) {
  const candidate = typeof path === 'string' && path.trim() !== '' ? path.trim() : join(root, 'plugins', 'trusted-raycast', 'vendor', 'google-translate.tar')
  assert.ok(isAbsolute(candidate), 'TRUSTED_RAYCAST_ARTIFACT_TAR must point to the absolute reviewed artifact')
  admitTrustedRaycastArtifact(trustedRaycastDescriptors['google-translate'], candidate)
  return candidate
}

function trustedWindowsTool(name) {
  const systemRoot = process.env.SystemRoot?.trim()
  assert.ok(typeof systemRoot === 'string' && isAbsolute(systemRoot), 'Windows SystemRoot must be an absolute path')
  const tool = join(systemRoot, 'System32', name)
  assert.equal(existsSync(tool), true, `trusted Windows tool is missing: ${tool}`)
  return tool
}

const smokeOverrideKeys = Object.freeze([
  'TOCKTEAM_RESOURCES_ROOT',
  'TOCKTEAM_WEB_ROOT',
  'TOCKTEAM_SOURCE_ROOT',
  'TOCKTEAM_SURFACES',
  'TOCKTEAM_MARKETPLACE_CATALOG',
  'TOCKTEAM_MARKETPLACE_AGENT_URL',
  'TOCKTEAM_MARKETPLACE_AGENT_TOKEN',
  'TOCKTEAM_DESKTOP_APP',
  'TOCKTEAM_TUI_ROOT',
  'TOCKTEAM_TUI_HOME',
  'TOCKTEAM_WEB_HOME',
  'TOCKTEAM_WEB_HOST',
  'TOCKTEAM_WEB_PORT',
  'TOCKTEAM_WEB_OPEN',
  'TOCKTEAM_TUI_CWD',
  'TOCKTEAM_TUI_SESSION_ID',
  'DSH_SOURCE',
  'DSH_HOME',
  'DSH_DESKTOP_GH_PATH',
  'DSH_DESKTOP_SIGN_IDENTITY',
  'DSH_DESKTOP_APP_DATA',
  'DSH_DESKTOP_PROFILE',
  'DSH_DESKTOP_VERSION',
  'DSH_DESKTOP_NODE_VERSION',
  'DSH_DESKTOP_NODE_PLATFORM',
  'DSH_DESKTOP_NODE_ARCH',
  'NODE_OPTIONS',
  'NODE_PATH',
])

function smokeEnvironment(overrides = {}, disposableRoot = undefined) {
  const environment = packagedSmokeEnvironment(overrides, disposableRoot)
  for (const key of smokeOverrideKeys) delete environment[key]
  delete environment.ELECTRON_RUN_AS_NODE
  return environment
}

export async function runProcess(command, args, options = {}) {
  const { disposableRoot, timeoutMs = 180_000, ...spawnOptions } = options
  if (disposableRoot !== undefined) await prepareSmokeEnvironmentRoots(disposableRoot)
  return await new Promise((resolvePromise, reject) => {
    const child = spawn(command, args, {
      cwd: root,
      stdio: ['ignore', 'pipe', 'pipe'],
      detached: process.platform !== 'win32',
      ...spawnOptions,
      env: smokeEnvironment(spawnOptions.env ?? {}, disposableRoot),
    })
    let stdout = ''
    let stderr = ''
    let finished = false
    const timeout = setTimeout(() => {
      if (finished) return
      finished = true
      void stopPackagedChild(child).finally(() => reject(new Error(`${command} timed out after ${String(timeoutMs)}ms`)))
    }, timeoutMs)
    const finish = callback => {
      if (finished) return
      finished = true
      clearTimeout(timeout)
      callback()
    }
    child.stdout?.on('data', chunk => { stdout += String(chunk) })
    child.stderr?.on('data', chunk => { stderr += String(chunk) })
    child.once('error', error => finish(() => reject(error)))
    child.once('close', code => finish(() => {
      void stopPackagedChild(child).then(() => {
        if (code !== 0) {
          reject(new Error(`${command} ${args.join(' ')} failed with status ${String(code)}.\n${stdout}\n${stderr}`))
          return
        }
        resolvePromise({ stdout, stderr })
      }).catch(reject)
    }))
  })
}

async function findFile(rootPath, predicate, depth = 0) {
  if (depth > 10) return undefined
  let entries
  try {
    entries = await readdir(rootPath, { withFileTypes: true })
  } catch {
    return undefined
  }
  for (const entry of entries) {
    const absolutePath = join(rootPath, entry.name)
    if (entry.isFile() && predicate(entry)) return absolutePath
    if (entry.isDirectory() && !entry.isSymbolicLink()) {
      const found = await findFile(absolutePath, predicate, depth + 1)
      if (found !== undefined) return found
    }
  }
  return undefined
}

export function installerBuildPlan(target, formats, baseConfig) {
  const targetFormats = [...formats]
  return {
    formats: targetFormats,
    config: {
      ...baseConfig,
      electronVersion: electronPackage.version,
      [target.key]: { ...baseConfig[target.key], target: targetFormats },
    },
  }
}

async function buildInstallerTargets(artifact, target, formats) {
  const outputDir = join(artifact.rootPath, 'installer')
  await mkdir(outputDir, { recursive: true })
  const baseConfig = packagedBuilderConfig(outputDir, target, artifact.appDir)
  const plan = installerBuildPlan(target, formats, baseConfig)
  await withSmokeEnvironment(async () => await build({
    projectDir: artifact.appDir,
    targets: target.builder.createTarget(plan.formats, target.architecture),
    config: plan.config,
  }), artifact.rootPath)
  return outputDir
}

async function hashFile(path) {
  const hash = createHash('sha256')
  for await (const chunk of createReadStream(path)) hash.update(chunk)
  return hash.digest('hex')
}

const INSTALLED_DIAGNOSTICS_MAX_BYTES = 16_000

export async function writeInstalledSmokeDiagnostics(path, { platform, version, sourceCommit = null, error }) {
  const diagnostics = {
    schemaVersion: 1,
    result: 'failed',
    platform,
    architecture: process.arch,
    version,
    sourceCommit: /^[0-9a-f]{40}$/u.test(sourceCommit ?? '') ? sourceCommit : null,
    errorTail: formatDiagnosticError(error).slice(-INSTALLED_DIAGNOSTICS_MAX_BYTES),
  }
  const diagnosticsPath = resolve(path)
  await mkdir(dirname(diagnosticsPath), { recursive: true })
  await writeFile(diagnosticsPath, `${JSON.stringify(diagnostics, null, 2)}\n`, 'utf8')
  return diagnosticsPath
}

async function installedSmokeSourceCommit() {
  const configuredCommit = process.env.GITHUB_SHA?.trim()
  if (/^[0-9a-f]{40}$/u.test(configuredCommit ?? '')) return configuredCommit
  try {
    const git = process.platform === 'win32' ? 'git.exe' : '/usr/bin/git'
    const sourceCommit = (await execFileAsync(git, ['rev-parse', 'HEAD'])).stdout.trim()
    return /^[0-9a-f]{40}$/u.test(sourceCommit) ? sourceCommit : null
  } catch {
    return null
  }
}

async function inspectMacBundle(appPath) {
  await validateMacBundle(appPath)
  const executable = join(appPath, 'Contents', 'MacOS', contract.identity.productName)
  assert.equal((await stat(executable)).isFile(), true)
  const asarPath = join(appPath, 'Contents', 'Resources', 'app.asar')
  assert.equal((await stat(asarPath)).isFile(), true)
  const canonicalAsarPath = await canonicalPath(asarPath)
  assert.ok(canonicalAsarPath !== undefined, 'installed macOS app.asar could not be canonicalized')
  const plistPath = join(appPath, 'Contents', 'Info.plist')
  const plist = await execFileAsync('/usr/bin/plutil', ['-convert', 'json', '-o', '-', plistPath])
  const metadata = JSON.parse(plist.stdout)
  assert.equal(metadata.CFBundleIdentifier, contract.identity.appId)
  assert.equal(metadata.CFBundleName, contract.identity.productName)
  const signature = await execFileAsync('/usr/bin/codesign', ['-dv', '--verbose=4', appPath]).catch(error => ({ stdout: error.stdout ?? '', stderr: error.stderr ?? '' }))
  const signatureText = `${signature.stdout}\n${signature.stderr}`
  assert.match(signatureText, /Signature=adhoc/u, 'local installed evidence must be ad-hoc, not public signing evidence')
  return Object.freeze({
    appId: metadata.CFBundleIdentifier,
    asarPath: canonicalAsarPath,
    executable,
    signature: 'adhoc',
    resources: true,
  })
}

async function installedSession(executable, userData, inventory, target, options = {}) {
  const port = await freePort()
  const smokeArgs = ['--enable-logging=stderr', ...(options.args ?? [])]
  const launched = await launchPackaged(
    executable,
    userData,
    port,
    smokeArgs,
    { flag: smokeFlag, env: { TOCKTEAM_INSTALLED_SMOKE: '1' } },
  )
  try {
    const renderer = await runRendererSmoke(launched.workbench, launched.launcher, inventory, userData, options.installRoot)
    const platform = await runPlatformOutcomeSmoke(launched.workbench, launched.launcher, target)
    const secondInstance = await runSecondInstanceSmoke(executable, userData, launched.workbench, launched.launcher, smokeArgs, launched.temporaryRoot, options.applicationPath)
    return Object.freeze({ platform, renderer, secondInstance, launched })
  } catch (error) {
    let failure = error
    try {
      const diagnostics = await launched.diagnostics()
      failure = new Error(`${error instanceof Error ? error.message : String(error)}\n${diagnostics}`, { cause: error })
    } catch (diagnosticsError) {
      failure = new AggregateError([error, diagnosticsError], 'installed session assertion failed and process diagnostics were unavailable')
    }
    try {
      await closeInstalledSession({ launched }, executable, options.installRoot)
    } catch (cleanupError) {
      throw new AggregateError([failure, cleanupError], 'installed session assertion and cleanup both failed')
    }
    throw failure
  }
}

export async function createInstalledFirstUseProcessEvidence(child, processBaseline, pathMarkers, readSnapshot = readFocusProofProcessSnapshot) {
  const rootPid = child.pid
  const observedProcesses = new Map()
  let samplingError, sampling, cleaned
  const running = () => child.exitCode === null && child.signalCode === null
  const captureProcesses = async () => {
    if (!running()) return
    try {
      await observeOwnedChild(child)
      if (!running()) return
      const snapshot = await readSnapshot()
      if (!running()) return
      for (const row of focusProofDescendants(snapshot, rootPid)) observedProcesses.set(row.pid, row)
      for (const row of snapshot) if (pathMarkers.some(marker => row.command.includes(marker))) observedProcesses.set(row.pid, row)
    } catch (error) {
      samplingError ??= error
    }
  }
  const observe = () => sampling ??= captureProcesses().finally(() => { sampling = undefined })
  const sampler = setInterval(observe, 100)
  sampler.unref()
  await observe()
  return {
    observe,
    async cleanup() {
      if (cleaned !== undefined) return cleaned
      clearInterval(sampler)
      await sampling
      if (!Number.isSafeInteger(rootPid) || rootPid <= 0) throw new Error('installed first-use proof has no root PID')
      if (!hasOwnedChildRetired(child, { group: true })) throw new Error('installed first-use process retirement was not verified')
      if (samplingError !== undefined) throw new Error(`installed process sampling failed: ${samplingError instanceof Error ? samplingError.message : String(samplingError)}`)
      // This scan is diagnostic. The retained child owner supplies all signal authority.
      const residue = findFocusProofResidue(processBaseline, await readSnapshot(), {
        gatePgid: rootPid, markers: pathMarkers, observedDescendants: [...observedProcesses.values()],
      })
      if (residue.length) throw new Error(`owned installed processes remain or ownership is unknown (PIDs ${residue.map(row => row.pid).join(', ')})`)
      cleaned = Object.freeze({ observedPids: [...observedProcesses.keys()].sort((left, right) => left - right), residuePids: [], rootPid })
      return cleaned
    },
  }
}

async function installedFirstUseSession(executable, userData, inventory, options = {}) {
  const port = await freePort()
  const processBaseline = await readFocusProofProcessSnapshot()
  const launch = options.launch ?? launchPackaged
  const launched = await launch(
    executable,
    userData,
    port,
    options.args ?? [],
    { flag: smokeFlag, env: { TOCKTEAM_INSTALLED_SMOKE: '1' }, inactiveVisualProof: true },
  )
  let browser
  let browserErrors
  let processEvidence
  const pathMarkers = [userData, options.installRoot].filter(marker => typeof marker === 'string' && marker !== '')
  try {
    assert.ok(launched.focus !== undefined, 'installed first-use proof must authenticate inherited focus IPC')
    assert.ok(launched.child.pid !== undefined, 'installed first-use proof must expose a root PID')
    processEvidence = await createInstalledFirstUseProcessEvidence(launched.child, processBaseline, pathMarkers)
    const workbenchOnly = launched.launcher === undefined
    const startupCheckpoint = await launched.focus.checkpoint('installed-first-use-ready')
    if (workbenchOnly) await launched.workbench.evaluate('(async () => await window.dshDesktop.launcher.show())()')
    launched.assertRendererCdp()
    browser = await options.chromium.connectOverCDP(`http://127.0.0.1:${port}`, { timeout: 15_000 })
    const context = browser.contexts()[0]
    context.setDefaultTimeout(10_000)
    const page = await waitForTrustedProofPage(() => context.pages(), 'launcher')
    const workbench = await waitForTrustedProofPage(() => context.pages(), 'workbench')
    browserErrors = createInstalledBrowserErrorProof()
    for (const observed of [page, workbench]) {
      observed.on('pageerror', error => browserErrors.pageError(error.message))
      observed.on('console', message => { if (message.type() === 'error') browserErrors.consoleError(message.text()) })
    }
    await workbench.evaluate(() => window.dshDesktop.syncLauncherTheme({ mode: 'dark', skinId: null }))
    const cdp = await context.newCDPSession(page)
    if (workbenchOnly) await cdp.send('Emulation.setFocusEmulationEnabled', { enabled: true })
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1512, height: 949, deviceScaleFactor: 2, mobile: false })
    const geometry = () => page.evaluate(() => ({ width: innerWidth, height: innerHeight, dpr: devicePixelRatio, colorScheme: document.documentElement.style.colorScheme, skin: document.documentElement.dataset.tockteamSkin ?? null }))
    const expectedGeometry = { width: 1512, height: 949, dpr: 2, colorScheme: 'dark', skin: null }
    await page.waitForFunction(() => document.documentElement.style.colorScheme === 'dark' && !document.documentElement.dataset.tockteamSkin)
    const initialGeometry = await geometry()
    assert.deepEqual(initialGeometry, expectedGeometry)
    const launcher = { evaluate: expression => page.evaluate(expression), pressKey: key => page.keyboard.press(key) }
    const clickExactText = async (page, text) => await page.evaluate(`(() => { const button = [...document.querySelectorAll('button, summary')].find(element => element.textContent?.trim() === ${JSON.stringify(text)} && element.getClientRects().length && !element.matches(':disabled')); if (!(button instanceof HTMLElement)) return false; button.click(); return true })()`)
    const clickSelector = selector => launcher.evaluate(`(() => { const element = document.querySelector(${JSON.stringify(selector)}); if (!(element instanceof HTMLElement) || element.hidden || !element.getClientRects().length || element.matches(':disabled')) return false; element.focus(); if (document.activeElement !== element) return false; element.click(); return true })()`)
    const proof = options.proof === undefined
      ? {
          bundled: await runBundledTrustedRaycastInstalledSmoke(launcher, userData, { waitFor, clickExactText }, { clickSelector }),
          canIUse: await runCanIUseInstalledSmoke(launcher, userData, { waitFor, clickExactText }, { clickSelector, firstUseOnly: true }),
        }
      : { proof: await options.proof(launcher, { launcher: page, workbench, cdp, launched }) }
    const finalGeometry = await geometry()
    assert.deepEqual(finalGeometry, expectedGeometry)
    assert.deepEqual(browserErrors.proof.pageErrors, [])
    assert.deepEqual(browserErrors.proof.consoleErrors, [])
    const finalCheckpoint = await launched.focus.checkpoint('installed-first-use-complete')
    await launched.focus.assertClean()
    return Object.freeze({
      ...proof,
      browser,
      browserErrors,
      browserProof: { driver: 'Playwright over Loopback CDP', initialGeometry, finalGeometry, ...browserErrors.proof },
      checkpoints: Object.freeze({ final: finalCheckpoint, startup: startupCheckpoint }),
      launch: Object.freeze({ argv: Object.freeze([...(launched.child.spawnargs ?? [])].map(value => String(value))), pid: launched.child.pid }),
      launched,
      inventory,
      processEvidence,
    })
  } catch (error) {
    let failure = error
    try {
      const diagnostics = await launched.diagnostics()
      failure = new Error(`${error instanceof Error ? error.message : String(error)}\n${diagnostics}`, { cause: error })
    } catch (diagnosticsError) {
      failure = new AggregateError([error, diagnosticsError], 'installed first-use assertion and diagnostics both failed')
    }
    try {
      await closeInstalledSession({ launched, browser, browserErrors, processEvidence }, executable, options.installRoot)
    } catch (cleanupError) {
      throw new AggregateError([failure, cleanupError], 'installed first-use assertion and cleanup both failed')
    }
    throw failure
  }
}

async function closeInstalledSession(session, executable = undefined, installRoot = undefined) {
  const errors = []
  try { if (session.processEvidence !== undefined) await session.processEvidence.observe() } catch (error) { errors.push(error) }
  try { session.browserErrors?.beginShutdown() } catch (error) { errors.push(error) }
  try { if (session.launched.focus !== undefined && !session.launched.focus.closed) await session.launched.focus.shutdownAndWait() } catch (error) { errors.push(error) }
  try { session.launched.launcher?.close() } catch (error) { errors.push(error) }
  try { session.launched.workbench.close() } catch (error) { errors.push(error) }
  try { await stopPackagedChild(session.launched.child) } catch (error) { errors.push(error) }
  // Closing the app first also disconnects the secondary Playwright transport.
  try { await session.browser?.close() } catch (error) { errors.push(error) }
  try { session.browserErrors?.finishShutdown() } catch (error) { errors.push(error) }
  let processEvidence
  try { if (session.processEvidence !== undefined) processEvidence = await session.processEvidence.cleanup() } catch (error) { errors.push(error) }
  if (executable !== undefined) {
    try { await assertOwnedProcessGone(executable, 20, installRoot) } catch (error) { errors.push(error) }
  }
  if (errors.length === 1) throw errors[0]
  if (errors.length > 1) throw new AggregateError(errors, 'installed session cleanup failed')
  return Object.freeze({ processEvidence })
}

export async function withInstalledSession(session, operation, cleanup) {
  let primaryError
  try {
    return await operation(session)
  } catch (error) {
    primaryError = error
    throw error
  } finally {
    try {
      await cleanup(session)
    } catch (cleanupError) {
      if (primaryError !== undefined) throw new AggregateError([primaryError, cleanupError], 'installed session assertion and cleanup both failed')
      throw cleanupError
    }
  }
}

export function macApplicationLaunchArgs(appPath, args) {
  assert.ok(isAbsolute(appPath) && appPath.endsWith('.app'), 'macOS application launch requires an absolute app bundle')
  assert.ok(Array.isArray(args) && args.every(argument => typeof argument === 'string' && !/[\0\r\n]/u.test(argument)), 'macOS application launch arguments are invalid')
  return Object.freeze(['-n', '--env', 'TOCKTEAM_INSTALLED_SMOKE=1', appPath, '--args', ...args])
}

const macLaunchServicesRegister = '/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister'

export async function withMacApplicationRegistration(appPath, operation, run = execFileAsync) {
  assert.ok(isAbsolute(appPath) && appPath.endsWith('.app'), 'macOS application registration requires an absolute app bundle')
  assert.equal(typeof operation, 'function', 'macOS application registration requires an operation')
  await run(macLaunchServicesRegister, ['-f', appPath])
  return await withInstalledSession(appPath, operation, () => run(macLaunchServicesRegister, ['-u', appPath]))
}

export function macMainProcessPids(output, executable) {
  if (!isAbsolute(executable)) return Object.freeze([])
  return Object.freeze(String(output).split(/\r?\n/u).flatMap(line => {
    const match = line.match(/^\s*(\d+)\s+(.+)$/u)
    const pid = Number(match?.[1])
    const command = match?.[2]
    return Number.isSafeInteger(pid) && pid > 0 && (command === executable || command?.startsWith(`${executable} `) === true) ? [pid] : []
  }))
}

export function linuxDebInstallArgs(artifact, packageName) {
  // Debian containers can exclude documentation during unpacking. Keep the
  // package's generated changelog so its checksum can still be verified.
  return [`--path-include=/usr/share/doc/${packageName}/changelog.gz`, '--install', artifact]
}

export async function recoverDebTransition({ candidate, prior, install, validatePrior, validateCandidate, validateRecovery }) {
  await install(prior)
  await validatePrior?.()
  let candidateError
  try {
    await install(candidate)
    await validateCandidate()
  } catch (error) { candidateError = error }
  if (candidateError === undefined) throw new Error('candidate transition must fail validation before recovery')
  try {
    await install(prior)
    await validateRecovery()
  } catch (recoveryError) {
    throw new AggregateError([candidateError, recoveryError], 'candidate validation and prior-package recovery both failed')
  }
  return candidateError
}

async function runSecondInstanceSmoke(executable, userData, workbench, launcher, extraArgs = [], temporaryRoot = undefined, applicationPath = undefined) {
  const secondArgs = [
    ...(process.platform === 'darwin' ? ['--use-mock-keychain'] : []),
    ...extraArgs,
    `--user-data-dir=${userData}`,
    '--toggle',
    smokeFlag,
  ]
  const second = applicationPath === undefined ? spawn(executable, secondArgs, {
    cwd: root,
    detached: process.platform !== 'win32',
    stdio: 'ignore',
    env: smokeEnvironment({ TOCKTEAM_INSTALLED_SMOKE: '1' }, userData, temporaryRoot),
  }) : undefined
  const verify = async () => {
    if (applicationPath !== undefined) await execFileAsync('/usr/bin/open', macApplicationLaunchArgs(applicationPath, secondArgs))
    await waitFor(() => workbench.evaluate('(async () => (await window.dshDesktop?.launcher?.getState())?.visible)()'), visible => visible === true, 10_000)
    let applicationLaunch
    if (applicationPath !== undefined) {
      const persistentPids = await waitFor(
        async () => macMainProcessPids((await execFileAsync('/bin/ps', ['-axo', 'pid=,command='])).stdout, executable),
        pids => pids.length === 1,
        10_000,
      )
      applicationLaunch = Object.freeze({ launchPath: 'macOS Launch Services (/usr/bin/open)', persistentAppProcesses: persistentPids.length, toggleDelivered: true })
    }
    await launcher.evaluate('(async () => await window.tockteamLauncher?.dismiss())()')
    await waitFor(() => workbench.evaluate('(async () => (await window.dshDesktop?.launcher?.getState())?.visible)()'), visible => visible === false, 10_000)
    return Object.freeze({ singleInstance: true, permissions: 'renderer-permission-denied', ...(applicationLaunch ?? {}) })
  }
  let primaryError
  try {
    return applicationPath === undefined
      ? await verify()
      : await withMacApplicationRegistration(applicationPath, verify)
  } catch (error) {
    primaryError = error
    throw error
  } finally {
    if (second !== undefined) {
      try {
        await stopPackagedChild(second)
      } catch (cleanupError) {
        if (primaryError !== undefined) throw new AggregateError([primaryError, cleanupError], 'second-instance assertion and cleanup both failed')
        throw cleanupError
      }
    }
  }
}

export function assertPackageParity(expected, actual) {
  assert.equal(actual.appId, expected.appId, 'installed app identity drifted')
  assert.equal(actual.productName, expected.productName, 'installed product name drifted')
  assert.equal(actual.version, expected.version, 'installed package version drifted')
  assert.equal(actual.assetCount, expected.assetCount, 'installed launcher asset count drifted')
  const expectedVendorScan = expected.vendorScan
  const actualVendorScan = actual.vendorScan
  assert.ok(expectedVendorScan !== null && typeof expectedVendorScan === 'object', 'expected vendor-scan contract is missing')
  assert.ok(actualVendorScan !== null && typeof actualVendorScan === 'object', 'installed vendor-scan contract is missing')
  for (const key of ['scope', 'maxDepth', 'maxEntries', 'forbiddenSourceFound', 'launcherSourceAbsent']) {
    assert.deepEqual(actualVendorScan[key], expectedVendorScan[key], `installed vendor-scan invariant drifted: ${key}`)
  }
  for (const [label, scan] of [['expected', expectedVendorScan], ['installed', actualVendorScan]]) {
    assert.ok(Number.isSafeInteger(scan.checkedEntries) && scan.checkedEntries >= 0 && scan.checkedEntries <= scan.maxEntries, `${label} vendor-scan count is outside its bound`)
  }
  assert.deepEqual(actual.extraResources.roots, expected.extraResources.roots, 'installed extra-resource roots drifted')
}

export async function verifyWorkbenchSetting(workbench, key, expected, write = false) {
  const read = () => workbench.evaluate(`(async () => (await window.dshDesktop?.launcher?.settings?.getSnapshot())?.values?.[${JSON.stringify(key)}] ?? null)()`)
  if (write) {
    const initial = await read()
    assert.ok(initial === null || Number.isFinite(initial), 'the prior deb stored setting must be numeric when present')
    assert.notEqual(initial, expected, 'the prior deb setting must change before testing recovery')
    await workbench.evaluate(`(async () => await window.dshDesktop.launcher.settings.updateSetting(${JSON.stringify(key)}, ${JSON.stringify(expected)}))()`)
  }
  const value = write ? await waitFor(read, value => value === expected) : await read()
  assert.deepEqual(value, expected)
  return value
}

async function checkPersistedSetting(executable, userData, target, key, expected, installRoot, { write = false } = {}) {
  const port = await freePort()
  const launched = await launchPackaged(
    executable,
    userData,
    port,
    target.key === 'linux' ? ['--no-sandbox', '--disable-gpu'] : [],
    { flag: smokeFlag, env: { TOCKTEAM_INSTALLED_SMOKE: '1' } },
  )
  return await withInstalledSession({ launched }, async session => {
    const workbench = session.launched.workbench
    const value = await verifyWorkbenchSetting(workbench, key, expected, write)
    await session.launched.launcher.evaluate('(async () => await window.tockteamLauncher?.dismiss())()')
    return Object.freeze({ processTreesGone: true, restored: value, runtimeReady: await workbench.evaluate('(async () => (await window.dshDesktop?.getRuntimeSnapshot())?.status)()') })
  }, session => closeInstalledSession(session, executable, installRoot))
}

async function runPlatformOutcomeSmoke(workbench, launcher, target) {
  const extraIds = target.key === 'win'
    ? ['WindowsControlPanel', 'TerminalLauncher']
    : target.key === 'linux'
      ? ['BrowserBookmarks', 'FileSearch', 'TerminalLauncher']
      : ['WindowsControlPanel', 'TerminalLauncher']
  const snapshot = await workbench.evaluate(`(async () => await window.dshDesktop?.launcher?.settings?.getSnapshot())()`)
  const original = Array.isArray(snapshot?.values?.['extensions.enabledExtensionIds'])
    ? snapshot.values['extensions.enabledExtensionIds']
    : []
  const enabled = [...new Set([...original, ...extraIds])]
  await workbench.evaluate(`(async () => await window.dshDesktop?.launcher?.settings?.updateSetting('extensions.enabledExtensionIds', ${JSON.stringify(enabled)}))()`)
  const expectedStates = target.key === 'win'
    ? { TerminalLauncher: 'ready' }
    : target.key === 'linux'
      ? { BrowserBookmarks: 'unsupported', FileSearch: 'unsupported', TerminalLauncher: 'unsupported' }
      : { WindowsControlPanel: 'unsupported' }
  const settings = await waitFor(
    () => launcher.evaluate('(async () => await window.tockteamLauncher?.getSurfaceSettings())()'),
    value => Array.isArray(value?.providerStatuses)
      && value.providerStatuses.length === 24
      && Object.entries(expectedStates).every(([id, state]) => value.providerStatuses.some(status => status.extensionId === id && status.state === state)),
    10_000,
  )
  const statuses = Object.fromEntries(settings.providerStatuses.map(status => [status.extensionId, status.state]))
  assert.equal(settings.providerStatuses.length, 24, 'installed launcher provider catalog is incomplete')
  if (target.key === 'linux') {
    assert.equal(statuses.FileSearch, 'unsupported')
    assert.equal(statuses.TerminalLauncher, 'unsupported')
    assert.equal(statuses.BrowserBookmarks, 'unsupported')
    assert.equal(snapshot.customBrowserStatus ?? 'none', 'none')
    return Object.freeze({ customBrowser: 'system-browser-only', fileSearch: statuses.FileSearch, providerCount: settings.providerStatuses.length, terminal: statuses.TerminalLauncher })
  }
  if (target.key === 'mac') {
    assert.equal(statuses.WindowsControlPanel, 'unsupported')
    return Object.freeze({ controlPanel: statuses.WindowsControlPanel, destructiveEffects: 'not-invoked', providerCount: settings.providerStatuses.length, terminal: statuses.TerminalLauncher })
  }
  assert.ok(statuses.WindowsControlPanel === 'ready' || statuses.WindowsControlPanel === 'unavailable')
  assert.equal(statuses.TerminalLauncher, 'ready')
  const terminalAction = await launcher.evaluate(`(async () => {
    const response = await window.tockteamLauncher?.search('> echo tockteam-installed-smoke', { fuzziness: 0.5, maxSearchResultItems: 50, searchEngineId: 'fuzzysort' })
    return [...(response?.before ?? []), ...(response?.after ?? [])].find(item => item.sourceExtension === 'TerminalLauncher')?.defaultAction ?? null
  })()`)
  assert.equal(terminalAction?.requiresConfirmation, true, 'Windows terminal actions must require elevation confirmation')
  return Object.freeze({ controlPanel: statuses.WindowsControlPanel, destructiveEffects: 'not-invoked', elevation: 'confirmation-required-not-invoked', providerCount: settings.providerStatuses.length, terminal: statuses.TerminalLauncher })
}

// The caller owns the private installation directory and its outer teardown trap.
// Do not accept arbitrary app locations, existing profiles, environment overrides or launch flags.
export async function runInstalledBundledVisual({ id, root: directory, asarSha256, chromium, onStarted }) {
  assert.equal(typeof onStarted, 'function', 'Missing installed process observer')
  assert.equal(typeof chromium?.connectOverCDP, 'function', 'Missing browser connection')
  assert.equal(process.platform, 'darwin')
  const visual = await import('./launcher-bundled-visual.mjs')
  visual.bundledScene(id)
  assert.equal(await realpath(directory), directory)
  const parent = dirname(directory)
  assert.ok(parent.endsWith('.noindex') && [await realpath(tmpdir()), '/private/tmp'].includes(dirname(parent)))
  for (const path of [parent, directory]) {
    const info = await stat(path)
    assert.equal(info.uid, process.getuid())
    assert.equal(info.mode & 0o077, 0)
  }
  const app = join(directory, 'Applications', 'TockTeam Desktop.app')
  const userData = join(directory, 'profile')
  const destination = join(directory, 'captures')
  assert.equal(await realpath(app), app)
  assert.equal(existsSync(destination), false)
  const identity = await inspectMacBundle(app)
  assert.equal(identity.asarPath, join(app, 'Contents/Resources/app.asar'))
  assert.equal(await hashFile(identity.asarPath), asarSha256)
  await execFileAsync('/usr/bin/codesign', ['--verify', '--deep', '--strict', app], { timeout: 180_000 })
  visual.verifyBundledPrograms(app)
  const inventory = await inspectPackage(app, currentTarget(), { executable: identity.executable, reviewedMainSha256: visual.reviewedMainSha256 })
  assert.equal(inventory.appPath, identity.asarPath)
  assert.ok(inventory.assetsVerified && inventory.noticesVerified)
  const before = await visual.protectedProfileDigest()
  await mkdir(userData, { mode: 0o700 })
  await writeFile(join(userData, 'skins.json'), JSON.stringify({ activeId: null, fallbackTheme: 'dark' }), { flag: 'wx', mode: 0o600 })
  const session = await installedFirstUseSession(identity.executable, userData, inventory, {
    installRoot: app, chromium,
    launch: (exe, data, port, args, options) => launchPackaged(exe, data, port, args, {
      ...options,
      onSpawn: async child => {
        await observeOwnedChild(child)
        assert.equal(child.spawnargs[1], '--use-mock-keychain')
        assert.ok(child.spawnargs.includes('--user-data-dir=' + userData))
        await onStarted(child.pid)
      },
    }),
    proof: async (_api, pages) => await visual.runBundledVisual({ ...pages, id, userData, asar: identity.asarPath }),
  })
  const { processEvidence } = await closeInstalledSession(session, identity.executable, app)
  assert.equal(await visual.protectedProfileDigest(), before, 'Live profile changed during the installed check')
  await visual.publishBundledVisual(session.proof, destination, {
    ...processEvidence, browser: session.browserProof, focus: session.checkpoints, pid: session.launch.pid,
    asarSha256, mainSha256: visual.reviewedMainSha256, signature: identity.signature, protectedProfilesUnchanged: true,
  })
}

export async function runInstalledFirstUseSmoke(artifact, chromium, { launch = launchPackaged } = {}) {
  assert.equal(process.platform, 'darwin', 'installed first-use proof currently targets macOS')
  const sourceApp = artifact.inventory.executable.split('/Contents/MacOS/')[0]
  const installRoot = join(artifact.rootPath, 'first-use-installed')
  const destination = join(installRoot, 'TockTeam Desktop.app')
  const backupDirectory = join(installRoot, 'Trash')
  await mkdir(installRoot, { recursive: true })
  const copyBundle = async (from, to) => {
    try {
      await execFileAsync('/bin/cp', ['-cR', from, to])
    } catch (error) {
      const detail = `${error?.message ?? ''} ${error?.stderr ?? ''}`
      if (!/(?:clone|illegal option|operation not supported|not supported)/iu.test(detail)) throw error
      await execFileAsync('/usr/bin/ditto', [from, to])
    }
  }
  await replaceMacBundle({ source: sourceApp, destination, backupDirectory, copyBundle })
  const identity = await inspectMacBundle(destination)
  const inventory = await inspectPackage(destination, artifact.target, { executable: identity.executable })
  assertPackageParity(artifact.inventory, inventory)
  await mkdir(artifact.userData, { recursive: true })
  await writeFile(join(artifact.userData, 'skins.json'), JSON.stringify({ activeId: null, fallbackTheme: 'dark' }), { flag: 'wx' })
  const first = await installedFirstUseSession(identity.executable, artifact.userData, inventory, { installRoot: destination, chromium, launch })
  let cleanup
  const firstProof = await withInstalledSession(first, async session => ({ canIUse: session.canIUse, bundled: session.bundled }), async session => { cleanup = await closeInstalledSession(session, identity.executable, destination); return cleanup })
  assert.ok(cleanup?.processEvidence !== undefined, 'installed first-use proof is missing process evidence')
  assert.equal(cleanup.processEvidence.residuePids.length, 0, 'installed first-use process tree was not fully cleaned before restart')
  const restarted = await installedFirstUseSession(identity.executable, artifact.userData, inventory, {
    installRoot: destination,
    chromium,
    launch,
    proof: async launcher => await runTrustedRaycastInstalledRestartSmoke(launcher, artifact.userData, { waitFor }),
  })
  let restartCleanup
  const restartProof = await withInstalledSession(restarted, async session => session.proof, async session => { restartCleanup = await closeInstalledSession(session, identity.executable, destination); return restartCleanup })
  assert.ok(restartCleanup?.processEvidence !== undefined, 'installed restart proof is missing process evidence')
  assert.equal(restartCleanup.processEvidence.residuePids.length, 0, 'installed restart process tree was not fully cleaned')
  assert.notEqual(first.launch.pid, restarted.launch.pid, 'persisted disablement proof did not relaunch the packaged app')
  await rm(destination, { recursive: true, force: true })
  await rm(backupDirectory, { recursive: true, force: true })
  assert.equal(existsSync(destination), false)
  return Object.freeze({
    classification: 'unsigned/internal macOS first-use evidence (ad-hoc signed for local execution); not notarized or public distribution',
    installed: {
      directExecutable: identity.executable,
      firstUse: firstProof.canIUse,
      bundled: firstProof.bundled,
      restart: restartProof,
      installRoot: destination,
      launch: first.launch,
      restartLaunch: restarted.launch,
      package: inventory,
      checkpoints: first.checkpoints,
      restartCheckpoints: restarted.checkpoints,
      browserProof: first.browserProof,
      restartBrowserProof: restarted.browserProof,
      cleanupEvidence: cleanup.processEvidence,
      restartCleanupEvidence: restartCleanup.processEvidence,
      observedPids: [...cleanup.processEvidence.observedPids, ...restartCleanup.processEvidence.observedPids],
      processTreesGone: cleanup.processEvidence.residuePids.length === 0 && restartCleanup.processEvidence.residuePids.length === 0,
      temporaryInstallRemoved: true,
    },
  })
}

async function runMacInstalledSmoke(artifact) {
  // electron-builder's package input and staged node_modules are large. They
  // are no longer needed once the actual app bundle exists, so remove them
  // before copying the bundle into the disposable Applications-like root.
  await rm(artifact.appDir, { recursive: true, force: true })
  await rm(join(dirname(artifact.appDir), 'deploy-source'), { recursive: true, force: true })
  const sourceApp = artifact.inventory.executable.split('/Contents/MacOS/')[0]
  const applicationsRoot = join(artifact.rootPath, 'Applications')
  await mkdir(applicationsRoot, { recursive: true })
  const destination = join(applicationsRoot, 'TockTeam Desktop.app')
  const backupDirectory = join(artifact.rootPath, 'Trash')
  const copyBundle = async (from, to) => {
    // APFS clone copy keeps the atomic pending-bundle replacement semantics
    // without requiring a second 2.5 GiB physical runtime copy. Fall back only
    // when the host filesystem cannot clone; never hide ENOSPC.
    try {
      await execFileAsync('/bin/cp', ['-cR', from, to])
    } catch (error) {
      const detail = `${error?.message ?? ''} ${error?.stderr ?? ''}`
      if (!/(?:clone|illegal option|operation not supported|not supported)/iu.test(detail)) throw error
      await execFileAsync('/usr/bin/ditto', [from, to])
    }
  }
  const install = async () => await replaceMacBundle({
    source: sourceApp,
    destination,
    backupDirectory,
    copyBundle,
  })
  await install()
  const identity = await inspectMacBundle(destination)
  const installedInventory = await inspectPackage(destination, artifact.target, { executable: identity.executable })
  assertPackageParity(artifact.inventory, installedInventory)
  const first = await installedSession(destination + '/Contents/MacOS/TockTeam Desktop', artifact.userData, installedInventory, artifact.target, { applicationPath: destination, installRoot: destination })
  const persistedValue = await withInstalledSession(first, async session => {
    const value = session.renderer.settingsRoundTrip.changed
    await session.launched.workbench.evaluate(`(async () => await window.dshDesktop?.launcher?.settings?.updateSetting('searchEngine.fuzziness', ${String(value)}))()`)
    return value
  }, session => closeInstalledSession(session, destination + '/Contents/MacOS/TockTeam Desktop', destination))
  const firstProcessTreesGone = true

  const reinstall = await install()
  const reinstalledIdentity = await inspectMacBundle(destination)
  const reinstalledInventory = await inspectPackage(destination, artifact.target, { executable: reinstalledIdentity.executable })
  assertPackageParity(artifact.inventory, reinstalledInventory)
  const restored = await checkPersistedSetting(
    destination + '/Contents/MacOS/TockTeam Desktop',
    artifact.userData,
    artifact.target,
    'searchEngine.fuzziness',
    persistedValue,
    destination,
  )
  const beforeRollback = await hashFile(identity.asarPath)
  await assert.rejects(replaceMacBundle({
    source: sourceApp,
    destination,
    backupDirectory,
    copyBundle,
    validateBundle: async path => {
      await validateMacBundle(path)
      if (resolve(path) === resolve(destination)) throw new Error('installed smoke rollback validation failure')
    },
  }), /rollback validation failure/u)
  const afterRollback = await hashFile(join(destination, 'Contents', 'Resources', 'app.asar'))
  assert.equal(afterRollback, beforeRollback)
  assert.equal(existsSync(join(applicationsRoot, '.TockTeam Desktop.app.install.lock')), false)
  await rm(destination, { recursive: true, force: true })
  await rm(backupDirectory, { recursive: true, force: true })
  const temporaryInstallRemoved = !existsSync(destination)
  assert.equal(temporaryInstallRemoved, true)
  return Object.freeze({
    classification: 'unsigned/internal macOS evidence (ad-hoc signed for local execution); not notarized or public distribution',
    installed: {
      identity,
      installRoot: destination,
      package: installedInventory,
      renderer: {
        launcher: first.renderer.launcher,
        runtimeArchitecture: first.renderer.runtimeArchitecture,
        search: first.renderer.search,
        security: first.renderer.security,
        settingsRoundTrip: first.renderer.settingsRoundTrip,
        workbench: first.renderer.workbench,
      },
      reinstallSettings: { backup: reinstall.backup !== undefined, identity: reinstalledIdentity, package: reinstalledInventory, settings: restored, version: reinstalledInventory.version },
      rollback: { preservedAsarSha256: afterRollback, validationFailureRecovered: true },
      provider: first.platform,
      secondInstance: first.secondInstance,
      processTreesGone: firstProcessTreesGone && restored.processTreesGone === true,
      temporaryInstallRemoved,
    },
  })
}

async function buildPortableArchive(artifact) {
  const installerDir = join(artifact.rootPath, 'installer')
  await mkdir(installerDir, { recursive: true })
  const archive = join(installerDir, `TockTeam-Desktop-${packageJson.version}-x64.tar.gz`)
  const manifestPath = join(installerDir, 'tockteam-portable-manifest.txt')
  const { markerPath } = await writeWindowsPortableArchiveMetadata(artifact.outputDir, { appId: contract.identity.appId, productName: contract.identity.productName, version: packageJson.version }, manifestPath, {
    runtimeRoot: join(root, '.stage', 'dsh-runtime'),
    packagedRuntimeRoot: join(artifact.outputDir, 'win-unpacked', 'resources', 'dsh-runtime'),
  })
  await runProcess(trustedWindowsTool('tar.exe'), windowsPortableArchiveArgs({ archive, outputDir: artifact.outputDir, manifestPath }), { cwd: artifact.outputDir, disposableRoot: artifact.rootPath })
  return Object.freeze({ archive, installerDir, markerPath, sha256: await hashFile(archive) })
}

async function runLinuxAppImageSmoke(appImage, artifact) {
  const appImageRoot = join(artifact.rootPath, 'appimage')
  await mkdir(appImageRoot, { recursive: true })
  await runProcess(appImage, ['--appimage-extract'], { cwd: appImageRoot, disposableRoot: artifact.rootPath })
  const extractedRoot = join(appImageRoot, 'squashfs-root')
  const appImageInventory = await inspectPackage(extractedRoot, artifact.target)
  assertPackageParity(artifact.inventory, appImageInventory)
  const appImageSmoke = await installedSession(appImageInventory.executable, join(artifact.userData, 'appimage'), appImageInventory, artifact.target, { args: ['--no-sandbox', '--disable-gpu'], installRoot: extractedRoot })
  await withInstalledSession(appImageSmoke, async () => {}, session => closeInstalledSession(session, appImageInventory.executable, extractedRoot))
  return Object.freeze({
    artifact: appImage,
    installRoot: extractedRoot,
    package: appImageInventory,
    renderer: appImageSmoke.renderer,
    provider: appImageSmoke.platform,
    secondInstance: appImageSmoke.secondInstance,
    runtime: { runtimeReady: true },
  })
}

async function runNonMacInstalledSmoke(artifact) {
  if (artifact.target.key === 'win') {
    const portable = await buildPortableArchive(artifact)
    const report = { installerDir: portable.installerDir, formats: ['tar.gz'] }
    const installDir = join(artifact.rootPath, 'portable-installed')
    const backupDirectory = join(artifact.rootPath, 'portable-backup')
    const expected = { appId: contract.identity.appId, productName: contract.identity.productName, version: packageJson.version }
    const extractArchive = async (archive, pending) => await runProcess(trustedWindowsTool('tar.exe'), ['-a', '-x', '-f', archive, '-C', pending], { disposableRoot: artifact.rootPath })
    const validateInstall = async path => await validateWindowsPortableRoot(path, expected)
    await replaceWindowsPortableArchive({ archive: portable.archive, destination: installDir, backupDirectory, extractArchive, validateInstall })
    const executable = join(installDir, 'win-unpacked', `${contract.identity.productName}.exe`)
    const installedInventory = await inspectPackage(installDir, artifact.target, { executable })
    assertPackageParity(artifact.inventory, installedInventory)
    const smoke = await installedSession(executable, artifact.userData, installedInventory, artifact.target, { installRoot: installDir })
    const persistedValue = await withInstalledSession(smoke, async session => {
      const value = session.renderer.settingsRoundTrip.changed
      await session.launched.workbench.evaluate(`(async () => await window.dshDesktop?.launcher?.settings?.updateSetting('searchEngine.fuzziness', ${String(value)}))()`)
      return value
    }, session => closeInstalledSession(session, executable, installDir))
    const firstProcessTreesGone = true
    await replaceWindowsPortableArchive({ archive: portable.archive, destination: installDir, backupDirectory, extractArchive, validateInstall })
    const reinstalledInventory = await inspectPackage(installDir, artifact.target, { executable })
    assertPackageParity(artifact.inventory, reinstalledInventory)
    const reinstall = await checkPersistedSetting(executable, artifact.userData, artifact.target, 'searchEngine.fuzziness', persistedValue, installDir)
    const beforeRollback = await hashFile(installedInventory.appPath)
    await assert.rejects(replaceWindowsPortableArchive({ archive: portable.archive, destination: installDir, backupDirectory, extractArchive, validateInstall: async path => { await validateInstall(path); if (resolve(path) === resolve(installDir)) throw new Error('portable rollback validation failure') } }), /portable rollback validation failure/u)
    const afterRollback = await hashFile(join(installDir, 'win-unpacked', 'resources', 'app.asar'))
    assert.equal(afterRollback, beforeRollback)
    await rm(installDir, { recursive: true, force: true })
    await rm(backupDirectory, { recursive: true, force: true })
    assert.equal(existsSync(installDir), false)
    report.installed = {
      portableArchive: { path: portable.archive, format: 'tar.gz', version: packageJson.version, sha256: portable.sha256 },
      installRoot: installDir,
      package: installedInventory,
      renderer: smoke.renderer,
      provider: smoke.platform,
      secondInstance: smoke.secondInstance,
      reinstall: { package: reinstalledInventory, settings: reinstall },
      rollback: { preservedAsarSha256: afterRollback, validationFailureRecovered: true },
      cleanup: { installRootRemoved: true },
      processTreesGone: firstProcessTreesGone && reinstall.processTreesGone === true,
    }
    report.temporaryInstallRemoved = true
    return Object.freeze(report)
  }
  const formats = ['deb', 'AppImage']
  const installerDir = await buildInstallerTargets(artifact, artifact.target, formats)
  const report = { installerDir, formats }
  {
    const deb = await findFile(installerDir, entry => entry.name.endsWith('.deb'))
    const appImage = await findFile(installerDir, entry => entry.name.endsWith('.AppImage'))
    assert.ok(deb && appImage)
    const appImageEvidence = await runLinuxAppImageSmoke(appImage, artifact)
    const packageName = (await runProcess('/usr/bin/dpkg-deb', ['-f', deb, 'Package'], { disposableRoot: artifact.rootPath })).stdout.trim()
    const packageVersion = (await runProcess('/usr/bin/dpkg-deb', ['-f', deb, 'Version'], { disposableRoot: artifact.rootPath })).stdout.trim()
    const installRoot = join('/opt', contract.identity.productName)
    assert.equal(existsSync(installRoot), false, 'Linux deb install root already exists on the disposable runner')
    const dpkg = async args => await runProcess('/usr/bin/sudo', ['-n', '/usr/bin/dpkg', ...args], { disposableRoot: artifact.rootPath, timeoutMs: 600_000 })
    const installDeb = async path => { await dpkg(linuxDebInstallArgs(path, packageName)) }
    const dpkgQuery = async args => await runProcess('/usr/bin/dpkg-query', args, { disposableRoot: artifact.rootPath })
    const queryInstalledField = async field => {
      try { return (await dpkgQuery([`--showformat=${field}`, '--show', packageName])).stdout.trim() } catch { return undefined }
    }
    const installedVersion = async () => await queryInstalledField('${Version}')
    const installedArchitecture = async () => await queryInstalledField('${Architecture}')
    const installedStatus = async () => await queryInstalledField('${Status}')
    assert.equal(await installedStatus(), undefined, 'Linux deb package is already registered on the disposable runner')
    const configuredPriorDeb = process.env.TOCKTEAM_LINUX_ROLLBACK_DEB?.trim()
    let rollback = Object.freeze({ state: 'workflow-required', reason: 'a preserved compatible prior deb was not supplied; dpkg has no atomic rollback transaction' })
    let rollbackProcessTreesGone = true
    let installedInventory
    let debSmoke
    let persistedValue
    let debProcessTreesGone
    let reinstalledInventory
    let debReinstall
    let debFailure
    try {
      if (configuredPriorDeb !== undefined && configuredPriorDeb !== '') {
        assert.ok(isAbsolute(configuredPriorDeb) && /\.deb$/iu.test(configuredPriorDeb), 'Linux rollback prior artifact must be an absolute deb path')
        assert.equal((await stat(configuredPriorDeb)).isFile(), true, 'Linux rollback prior artifact is missing')
        assert.notEqual(resolve(configuredPriorDeb), resolve(deb), 'Linux rollback prior and candidate artifacts must be distinct files')
        const priorPackageName = (await runProcess('/usr/bin/dpkg-deb', ['-f', configuredPriorDeb, 'Package'], { disposableRoot: artifact.rootPath })).stdout.trim()
        const priorVersion = (await runProcess('/usr/bin/dpkg-deb', ['-f', configuredPriorDeb, 'Version'], { disposableRoot: artifact.rootPath })).stdout.trim()
        const priorArchitecture = (await runProcess('/usr/bin/dpkg-deb', ['-f', configuredPriorDeb, 'Architecture'], { disposableRoot: artifact.rootPath })).stdout.trim()
        const candidateArchitecture = (await runProcess('/usr/bin/dpkg-deb', ['-f', deb, 'Architecture'], { disposableRoot: artifact.rootPath })).stdout.trim()
        const sourceRun = process.env.TOCKTEAM_LINUX_ROLLBACK_SOURCE_RUN?.trim()
        assert.equal(priorPackageName, packageName, 'Linux rollback prior package identity differs from the candidate')
        assert.ok(priorVersion !== '' && priorArchitecture !== '', 'Linux rollback prior version or architecture is missing')
        assert.equal(priorArchitecture, candidateArchitecture, 'Linux rollback prior architecture differs from the candidate')
        assert.match(sourceRun ?? '', /^\d+$/u, 'Linux rollback prior source run is missing')
        const priorSha256 = await hashFile(configuredPriorDeb)
        assert.notEqual(await hashFile(deb), priorSha256, 'Linux rollback prior and candidate archives must differ')
        const executable = join(installRoot, contract.identity.executableName)
        const asarPath = join(installRoot, 'resources', 'app.asar')
        const inspectPriorInstall = async () => {
          assert.equal(await installedStatus(), 'install ok installed', 'Linux prior deb package is not configured')
          assert.equal(await installedVersion(), priorVersion, 'Linux prior deb package registration/version mismatch')
          const architecture = await installedArchitecture()
          assert.equal(architecture, priorArchitecture, 'Linux prior deb package registration/architecture mismatch')
          const verification = await dpkg(['--verify', packageName])
          assert.equal(verification.stdout.trim(), '', 'Linux installed prior files differ from their Debian checksums')
          const canonicalInstallRoot = await realpath(installRoot)
          for (const path of [executable, asarPath]) {
            assert.equal((await lstat(path)).isFile(), true, 'Linux prior deb payload file is missing or is a symlink')
            assert.equal(await realpath(path), join(canonicalInstallRoot, relative(installRoot, path)), 'Linux prior deb payload file escaped its installed path')
          }
          return Object.freeze({ architecture, asarSha256: await hashFile(asarPath), version: priorVersion })
        }
        const rollbackUserData = join(artifact.userData, 'deb-rollback')
        const rollbackSetting = 0.6
        let priorPayload
        let recoveredPayload
        let recoveredSettings
        const controlledFailure = await recoverDebTransition({
          candidate: deb,
          prior: configuredPriorDeb,
          install: installDeb,
          validatePrior: async () => {
            // The older package comes from a successful run of its own release gate.
            priorPayload = await inspectPriorInstall()
            await checkPersistedSetting(executable, rollbackUserData, artifact.target, 'searchEngine.fuzziness', rollbackSetting, installRoot, { write: true })
          },
          validateCandidate: async () => {
            assert.equal(await installedStatus(), 'install ok installed', 'Linux candidate transition is not configured')
            assert.equal(await installedVersion(), packageVersion, 'Linux candidate transition version mismatch')
            assertPackageParity(artifact.inventory, await inspectPackage(installRoot, artifact.target))
            throw new Error('controlled candidate validation failure after installed package verification')
          },
          validateRecovery: async () => {
            assert.equal(await hashFile(configuredPriorDeb), priorSha256, 'Linux preserved deb archive changed during rollback')
            recoveredPayload = await inspectPriorInstall()
            assert.equal(recoveredPayload.asarSha256, priorPayload.asarSha256, 'Linux recovered deb ASAR differs from the preserved prior payload')
            recoveredSettings = await checkPersistedSetting(executable, rollbackUserData, artifact.target, 'searchEngine.fuzziness', rollbackSetting, installRoot)
          },
        })
        assert.match(String(controlledFailure), /controlled candidate validation failure/u)
        rollbackProcessTreesGone = recoveredSettings.processTreesGone === true
        rollback = Object.freeze({
          atomic: false,
          mechanism: 'reinstall-preserved-prior-deb',
          validationFailureRecovered: true,
          prior: Object.freeze({ ...priorPayload, artifact: configuredPriorDeb, packageName: priorPackageName, setting: rollbackSetting, sha256: priorSha256, sourceRun }),
          recovered: Object.freeze({ ...recoveredPayload, settings: recoveredSettings }),
        })
      }
      await installDeb(deb)
      assert.equal(await installedStatus(), 'install ok installed', 'Linux deb package is not configured')
      assert.equal(await installedVersion(), packageVersion, 'Linux deb package registration/version mismatch')
      installedInventory = await inspectPackage(installRoot, artifact.target)
      assert.ok(installedInventory.executable.includes('/opt/') || installedInventory.executable.includes('\\\\opt\\\\'), 'deb executable did not come from the installed /opt payload')
      assertPackageParity(artifact.inventory, installedInventory)
      debSmoke = await installedSession(installedInventory.executable, artifact.userData, installedInventory, artifact.target, { args: ['--no-sandbox', '--disable-gpu'], installRoot })
      await withInstalledSession(debSmoke, async session => {
        persistedValue = session.renderer.settingsRoundTrip.changed
        await session.launched.workbench.evaluate(`(async () => await window.dshDesktop?.launcher?.settings?.updateSetting('searchEngine.fuzziness', ${String(persistedValue)}))()`)
      }, session => closeInstalledSession(session, installedInventory.executable, installRoot))
      debProcessTreesGone = true
      await installDeb(deb)
      assert.equal(await installedStatus(), 'install ok installed', 'Linux deb reinstall is not configured')
      assert.equal(await installedVersion(), packageVersion, 'Linux deb reinstall/version mismatch')
      reinstalledInventory = await inspectPackage(installRoot, artifact.target)
      assertPackageParity(artifact.inventory, reinstalledInventory)
      debReinstall = await checkPersistedSetting(reinstalledInventory.executable, artifact.userData, artifact.target, 'searchEngine.fuzziness', persistedValue, installRoot)
    } catch (error) {
      debFailure = error
    } finally {
      const purgeFailure = await dpkg(['--purge', packageName]).then(() => undefined, error => error)
      if (debFailure === undefined && purgeFailure !== undefined) debFailure = purgeFailure
    }
    if (debFailure !== undefined) throw debFailure
    assert.equal(await installedStatus(), undefined, 'Linux deb package remained in the runner dpkg database after purge')
    assert.equal(existsSync(installRoot), false, 'Linux deb purge did not remove the installed /opt payload')

    const appImageProcessTreesGone = true
    report.installed = {
      appImage: appImageEvidence,
      deb: { artifact: deb, installRoot, package: installedInventory, renderer: debSmoke.renderer, provider: debSmoke.platform, secondInstance: debSmoke.secondInstance, reinstall: { package: reinstalledInventory, settings: debReinstall }, rollback, uninstall: 'dpkg-purge-passed' },
      processTreesGone: rollbackProcessTreesGone && debProcessTreesGone && debReinstall.processTreesGone === true && appImageProcessTreesGone,
    }
    report.temporaryInstallRemoved = true
  }
  return Object.freeze(report)
}

async function main() {
  assertTrustedRaycastInstalledSmokeArtifact(process.env.TRUSTED_RAYCAST_ARTIFACT_TAR)
  if (process.platform === 'darwin' && process.arch !== 'arm64' && process.arch !== 'x64') throw new Error(`Unsupported macOS architecture: ${process.arch}`)
  const parent = process.env.TOCKTEAM_INSTALLED_SMOKE_TEMP_ROOT?.trim() || tmpdir()
  await mkdir(parent, { recursive: true })
  const smokeRoot = await mkdtemp(join(parent, 'tockteam-installed-launcher-smoke-'))
  const reportPath = process.env.TOCKTEAM_INSTALLED_SMOKE_REPORT?.trim() || join(parent, `tockteam-installed-smoke-${String(process.pid)}.json`)
  const diagnosticsPath = process.env.TOCKTEAM_INSTALLED_SMOKE_DIAGNOSTICS?.trim() || join(parent, `tockteam-installed-smoke-${String(process.pid)}-diagnostics.json`)
  let evidence
  try {
    if (process.argv.includes(LAUNCHER_INSTALLED_FIRST_USE_FLAG)) assert.equal(process.platform, 'darwin', 'installed first-use proof currently targets macOS')
    // Resolve the existing tool before packaging or starting any app.
    const chromium = process.argv.includes(LAUNCHER_INSTALLED_FIRST_USE_FLAG) ? await loadInstalledPlaywright() : undefined
    const artifact = await preparePackagedArtifact({ smokeRoot })
    evidence = process.argv.includes(LAUNCHER_INSTALLED_FIRST_USE_FLAG)
      ? await runInstalledFirstUseSmoke(artifact, chromium)
      : process.platform === 'darwin'
        ? await runMacInstalledSmoke(artifact)
        : await runNonMacInstalledSmoke(artifact)
    const sourceCommit = await installedSmokeSourceCommit()
    assert.match(sourceCommit ?? '', /^[0-9a-f]{40}$/u, 'installed evidence source commit must be immutable')
    evidence = Object.freeze({
      ...evidence,
      appId: contract.identity.appId,
      architecture: process.arch,
      version: packageJson.version,
      platform: process.platform,
      productName: contract.identity.productName,
      result: 'passed',
      sourceCommit,
    })
  } catch (error) {
    const sourceCommit = await installedSmokeSourceCommit()
    try {
      await writeInstalledSmokeDiagnostics(diagnosticsPath, {
        platform: process.platform,
        version: packageJson.version,
        sourceCommit,
        error,
      })
    } catch (diagnosticsError) {
      throw new AggregateError([error, diagnosticsError], 'installed smoke failed and diagnostics could not be written')
    }
    throw error
  } finally {
    const keepArtifacts = process.env.TOCKTEAM_KEEP_INSTALLED_SMOKE === '1'
      || !shouldRemoveInstalledSmokeRoot({ firstUse: process.argv.includes(LAUNCHER_INSTALLED_FIRST_USE_FLAG), processTreesGone: evidence?.installed?.processTreesGone === true })
    if (!keepArtifacts) await rm(smokeRoot, { recursive: true, force: true })
    else console.log(`TockTeam installed launcher smoke artifacts retained at ${smokeRoot}`)
  }
  const finalEvidence = Object.freeze({
    ...evidence,
    cleanup: {
      processTreesGone: evidence?.processTreesGone === true || evidence?.installed?.processTreesGone === true,
      smokeRootRemoved: process.env.TOCKTEAM_KEEP_INSTALLED_SMOKE === '1' ? false : !existsSync(smokeRoot),
      temporaryInstallRemoved: evidence?.temporaryInstallRemoved === true || evidence?.installed?.temporaryInstallRemoved === true,
    },
  })
  await mkdir(dirname(reportPath), { recursive: true })
  await writeFile(reportPath, `${JSON.stringify(finalEvidence, null, 2)}\n`, 'utf8')
  console.log(`${smokeMarker}${JSON.stringify(finalEvidence)}`)
  console.log(`Installed TockLauncher smoke passed on ${process.platform}-${process.arch}: ${contract.identity.appId}.`)
}

const isDirectInvocation = process.argv[1] !== undefined
  && resolve(process.argv[1]) === fileURLToPath(import.meta.url)
if (isDirectInvocation) {
  if (process.argv.includes(smokeFlag)) {
    await main().catch(error => {
      console.error(formatDiagnosticError(error))
      process.exit(1)
    })
  } else {
    console.error(`This installed smoke requires ${smokeFlag}`)
    process.exitCode = 2
  }
}
