#!/usr/bin/env node

import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { dirname, join, posix, resolve, win32 } from 'node:path'
import { fileURLToPath } from 'node:url'
import { canonicalPathSync, pathContainedSync } from './path-identity.mjs'
import { LAUNCHER_CSP } from '../src/launcher-security.ts'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const EXPECTED_ROOTS = Object.freeze(['dsh-runtime', 'node-runtime', 'tockteam-desktop.png', 'lib/tockteam/cli.js', 'lib/tockteam/package.json', 'bin/tockteam', 'bin/tockteam.cmd'])
const { identity, launcherPreloadKeys } = JSON.parse(await readFile(join(root, 'scripts/ueli/desktop-release-contract.json'), 'utf8'))
const EXPECTED_LAUNCHER_API_KEYS = Object.freeze([...launcherPreloadKeys])
const SAVED_SEARCH_FUZZINESS = 0.6

function failure(failures, condition, message) {
  if (!condition) failures.push(message)
}

function object(value) {
  return value !== null && typeof value === 'object'
}

function reportedPathContained(rootPath, candidatePath, platform) {
  const path = platform === 'win32' ? win32 : posix
  if (typeof rootPath !== 'string' || typeof candidatePath !== 'string' || !path.isAbsolute(rootPath) || !path.isAbsolute(candidatePath)) return false
  const normalize = (value) => {
    const resolved = path.resolve(value)
    return platform === 'darwin' && /^\/private\/(?:tmp|var)(?:\/|$)/u.test(resolved) ? resolved.slice('/private'.length) : resolved
  }
  const child = path.relative(normalize(rootPath), normalize(candidatePath))
  const lexical = child === '' || (child !== '..' && !child.startsWith(`..${path.sep}`) && !path.isAbsolute(child))
  return lexical && (platform !== process.platform || pathContainedSync(rootPath, candidatePath))
}

function inspectPackageInventory(failures, packageInventory, installRoot, expected) {
  failure(failures, object(packageInventory), 'post-install package inventory is missing')
  if (!object(packageInventory)) return
  failure(failures, packageInventory.version === expected.version, 'post-install package version differs from the report')
  failure(failures, packageInventory.appId === expected.appId, 'post-install package identity is missing')
  failure(failures, packageInventory.productName === expected.productName, 'post-install package product identity is missing')
  // Current packages contain 65 pinned reference images and the owned logo.
  failure(failures, packageInventory.assetCount === (expected.assetCount ?? 66), 'post-install launcher asset inventory is incomplete')
  failure(failures, packageInventory.assetsVerified === true, 'post-install launcher asset hashes were not verified')
  failure(failures, packageInventory.noticesVerified === true, 'post-install notices were not verified')
  failure(failures, packageInventory.appPathUsesAsar === true && /(?:^|[\\/])app\.asar$/u.test(packageInventory.appPath ?? ''), 'post-install package ASAR identity is missing')
  failure(failures, reportedPathContained(installRoot, packageInventory.appPath, expected.platform), 'post-install app.asar escaped its install root')
  const resourceRoots = Array.isArray(packageInventory.extraResources?.roots)
    ? packageInventory.extraResources.roots.map(root => typeof root === 'string' ? root.replaceAll('\\', '/') : root)
    : packageInventory.extraResources?.roots
  failure(failures, JSON.stringify(resourceRoots) === JSON.stringify(EXPECTED_ROOTS), 'post-install extra-resource roots differ from the exact contract')
  const vendorScan = packageInventory.vendorScan
  failure(failures, object(vendorScan), 'post-install vendor scan is missing')
  failure(failures, vendorScan?.scope === 'bounded-no-follow', 'post-install vendor scan scope is not bounded-no-follow')
  failure(failures, Number.isSafeInteger(vendorScan?.maxEntries) && vendorScan.maxEntries === 4_096, 'post-install vendor scan maxEntries is invalid')
  failure(failures, Number.isSafeInteger(vendorScan?.checkedEntries) && vendorScan.checkedEntries >= 0 && vendorScan.checkedEntries <= (vendorScan.maxEntries ?? -1), 'post-install vendor scan entry count is invalid')
  failure(failures, Number.isSafeInteger(vendorScan?.maxDepth) && vendorScan.maxDepth === 2, 'post-install vendor scan maxDepth is invalid')
  failure(failures, vendorScan?.forbiddenSourceFound === false && vendorScan?.launcherSourceAbsent === true, 'post-install vendor scan did not prove its declared bounded scope')
}

function inspectPackage(failures, packageInventory, renderer, installRoot, expected) {
  inspectPackageInventory(failures, packageInventory, installRoot, expected)
  failure(failures, object(renderer), 'post-install renderer evidence is missing')
  if (!object(renderer)) return
  const launcher = renderer.launcher
  const security = renderer.security
  failure(failures, security?.appPath === packageInventory?.appPath && security?.appPathUsesAsar === true && security?.launcherSessionPartition === 'persist:tockteam-launcher' && security?.sessionMatches === true, 'installed renderer security evidence is incomplete')
  failure(failures, JSON.stringify(launcher?.apiKeys) === JSON.stringify(expected.launcherPreloadKeys ?? EXPECTED_LAUNCHER_API_KEYS), 'installed renderer bridge differs from the exact contract')
  failure(failures, launcher?.csp === (expected.launcherCsp ?? LAUNCHER_CSP) && launcher?.hasNodeProcess === false && launcher?.hasRequire === false, 'installed renderer security boundary differs from the exact contract')
  failure(failures, launcher?.notificationPermission === 'denied' && launcher?.ready === 'true' && launcher?.title === 'TockLauncher', 'installed renderer launcher evidence is incomplete')
  failure(failures, renderer.search?.sourceExtension === 'Base64Conversion', 'installed renderer action evidence is incomplete')
  failure(failures, renderer.settingsRoundTrip?.changed === SAVED_SEARCH_FUZZINESS && renderer.settingsRoundTrip?.restored === 0.5, 'installed renderer settings evidence is incomplete')
  let workbenchUrl
  try { workbenchUrl = new URL(renderer.workbench?.href) } catch { workbenchUrl = undefined }
  failure(failures, workbenchUrl?.protocol === 'http:' && workbenchUrl.hostname === '127.0.0.1' && workbenchUrl.pathname === '/tockcoder' && renderer.workbench?.marker === 'workbench-before-dismiss' && renderer.workbench?.title === 'TockCoder', 'installed renderer workbench evidence is incomplete')
}

function inspectSettings(failures, settings, installRoot, expected) {
  failure(failures, object(settings), 'installed settings-reinstall evidence is missing')
  inspectPackageInventory(failures, settings?.package, installRoot, expected)
  const restored = settings?.settings?.restored
  failure(failures, restored === SAVED_SEARCH_FUZZINESS, restored === undefined
    ? 'installed settings-reinstall value is missing'
    : 'installed settings-reinstall value differs from the saved value')
  failure(failures, settings?.settings?.runtimeReady === 'ready', 'installed settings-reinstall runtime was not ready')
}

function inspectSecondInstance(failures, secondInstance) {
  failure(failures, secondInstance?.singleInstance === true, 'installed second-instance evidence is missing')
  failure(failures, secondInstance?.permissions === 'renderer-permission-denied', 'installed permission evidence is missing')
}

function inspectLinuxRollback(failures, rollback, installRoot, expected) {
  if (rollback?.state === 'workflow-required') return
  failure(failures, object(rollback), 'Linux deb rollback evidence is missing')
  if (!object(rollback)) return
  const { prior, recovered } = rollback
  failure(failures, rollback.atomic === false && rollback.mechanism === 'reinstall-preserved-prior-deb', 'Linux deb rollback must report the non-atomic prior-package reinstall mechanism')
  failure(failures, rollback.validationFailureRecovered === true, 'Linux deb rollback did not recover the controlled validation failure')
  failure(failures, /\.deb$/iu.test(prior?.artifact ?? '') && /^[0-9a-f]{64}$/u.test(prior?.sha256 ?? ''), 'Linux prior deb artifact evidence is missing')
  failure(failures, prior?.packageName === identity.executableName && typeof prior.version === 'string' && prior.version.length > 0 && /^\d+$/u.test(prior.sourceRun ?? ''), 'Linux prior deb identity/version evidence is missing')
  failure(failures, recovered?.version === prior?.version, 'Linux recovered deb version differs from the preserved prior artifact')
  if (prior?.asarSha256 === undefined && recovered?.asarSha256 === undefined) {
    // Previously recorded rollback reports validated the prior package against the candidate inventory.
    inspectSettings(failures, recovered, installRoot, { ...expected, version: prior?.version })
    return
  }
  failure(failures, /^[0-9a-f]{64}$/u.test(prior?.asarSha256 ?? '') && recovered?.asarSha256 === prior.asarSha256, 'Linux recovered deb ASAR differs from the preserved prior payload')
  failure(failures, /^[a-z0-9][a-z0-9-]*$/u.test(prior?.architecture ?? '') && recovered?.architecture === prior.architecture, 'Linux recovered deb architecture differs from the preserved prior artifact')
  failure(failures, prior?.setting === SAVED_SEARCH_FUZZINESS && recovered?.settings?.restored === prior.setting, 'Linux recovered deb setting differs from the saved value')
  failure(failures, recovered?.settings?.runtimeReady === 'ready' && recovered?.settings?.processTreesGone === true, 'Linux recovered deb runtime or process cleanup was not verified')
}

function inspectLinuxProvider(failures, provider) {
  const expected = { customBrowser: 'system-browser-only', fileSearch: 'unsupported', providerCount: 24, terminal: 'unsupported' }
  failure(failures, object(provider), 'Linux provider evidence is missing')
  if (!object(provider)) return
  failure(failures, JSON.stringify(provider) === JSON.stringify(expected), 'Linux provider evidence differs from the exact contract')
}

function inspectWindowsProvider(failures, provider) {
  const expected = {
    controlPanel: 'ready',
    destructiveEffects: 'not-invoked',
    elevation: 'confirmation-required-not-invoked',
    providerCount: 24,
    terminal: 'ready',
  }
  failure(failures, object(provider), 'Windows provider evidence is missing')
  if (!object(provider)) return
  failure(failures, Object.keys(provider).sort().join(',') === Object.keys(expected).sort().join(','), 'Windows provider evidence shape differs from the exact contract')
  for (const [key, value] of Object.entries(expected)) {
    if (key === 'controlPanel') failure(failures, provider[key] === 'ready' || provider[key] === 'unavailable', 'Windows provider evidence differs for controlPanel')
    else failure(failures, provider[key] === value, `Windows provider evidence differs for ${key}`)
  }
}

export function inspectInstalledReport(report, expected) {
  const failures = []
  failure(failures, object(report), 'installed report is not an object')
  failure(failures, report?.result === 'passed', 'installed report did not pass')
  failure(failures, /^[0-9a-f]{40}$/u.test(report?.sourceCommit ?? ''), 'installed report source commit is not immutable')
  if (expected.commit !== undefined) failure(failures, report?.sourceCommit === expected.commit, 'installed report source commit differs from the workflow commit')
  failure(failures, report?.version === expected.version, `installed report version differs from ${expected.version}`)
  failure(failures, report?.appId === expected.appId, 'installed report app identity is missing')
  failure(failures, report?.productName === expected.productName, 'installed report product identity is missing')
  failure(failures, report?.platform === expected.platform, `installed report platform differs from ${expected.platform}`)
  failure(failures, report?.cleanup?.temporaryInstallRemoved === true, 'installed temporary artifact cleanup did not pass')
  failure(failures, report?.cleanup?.processTreesGone === true, 'installed process-tree cleanup did not pass')
  if (expected.platform === 'win32') {
    const installed = report?.installed
    failure(failures, object(installed), 'Windows installed lifecycle evidence is missing')
    if (object(installed)) {
      failure(failures, installed.portableArchive?.format === 'tar.gz' && /\.tar\.gz$/iu.test(installed.portableArchive?.path ?? ''), 'Windows portable archive evidence is missing')
      failure(failures, installed.portableArchive?.version === expected.version, 'Windows portable archive version differs')
      failure(failures, /^[0-9a-f]{64}$/u.test(installed.portableArchive?.sha256 ?? ''), 'Windows portable archive hash is missing or invalid')
      inspectPackage(failures, installed.package, installed.renderer, installed.installRoot, expected)
      inspectWindowsProvider(failures, installed.provider)
      inspectSettings(failures, installed.reinstall, installed.installRoot, expected)
      inspectSecondInstance(failures, installed.secondInstance)
      failure(failures, installed.rollback?.validationFailureRecovered === true && /^[0-9a-f]{64}$/u.test(installed.rollback?.preservedAsarSha256 ?? ''), 'Windows portable rollback evidence is missing')
      failure(failures, installed.cleanup?.installRootRemoved === true, 'Windows portable install cleanup did not pass')
    }
  } else if (expected.platform === 'darwin') {
    const installed = report?.installed
    failure(failures, object(installed), 'macOS installed lifecycle evidence is missing')
    if (object(installed)) {
      inspectPackage(failures, installed.package, installed.renderer, installed.installRoot, expected)
      const identity = installed.identity
      failure(failures, object(identity), 'macOS installed identity evidence is missing')
      failure(failures, identity?.appId === expected.appId, 'macOS installed identity differs from the report')
      failure(failures, identity?.asarPath === installed.package?.appPath && identity?.signature === 'adhoc' && identity?.resources === true, 'macOS installed signature/resource evidence is missing')
      inspectSettings(failures, installed.reinstallSettings, installed.installRoot, expected)
      const reinstallIdentity = installed.reinstallSettings?.identity
      failure(failures, object(reinstallIdentity), 'macOS reinstall identity evidence is missing')
      failure(failures, reinstallIdentity?.appId === expected.appId && reinstallIdentity?.asarPath === installed.reinstallSettings?.package?.appPath && reinstallIdentity?.signature === 'adhoc' && reinstallIdentity?.resources === true, 'macOS reinstall identity differs from the report')
      failure(failures, installed.rollback?.validationFailureRecovered === true && /^[0-9a-f]{64}$/u.test(installed.rollback?.preservedAsarSha256 ?? ''), 'macOS rollback evidence is missing')
      failure(failures, installed.provider?.providerCount === 24 && installed.provider?.controlPanel === 'unsupported' && installed.provider?.terminal === 'ready' && installed.provider?.destructiveEffects === 'not-invoked', 'macOS provider evidence is incomplete')
      inspectSecondInstance(failures, installed.secondInstance)
      failure(failures, installed.processTreesGone === true, 'macOS process-tree cleanup did not pass')
      failure(failures, installed.temporaryInstallRemoved === true, 'macOS temporary install cleanup did not pass')
    }
  } else if (expected.platform === 'linux') {
    const installed = report?.installed
    failure(failures, object(installed), 'Linux installed lifecycle evidence is missing')
    if (object(installed)) {
      const deb = installed.deb
      const appImage = installed.appImage
      failure(failures, object(deb), 'Linux deb lifecycle evidence is missing')
      if (object(deb)) {
        failure(failures, /\.deb$/iu.test(deb.artifact ?? ''), 'Linux deb artifact evidence is missing')
        inspectPackage(failures, deb.package, deb.renderer, deb.installRoot, expected)
        inspectLinuxProvider(failures, deb.provider)
        inspectSettings(failures, deb.reinstall, deb.installRoot, expected)
        inspectSecondInstance(failures, deb.secondInstance)
        failure(failures, deb.uninstall === 'dpkg-purge-passed', 'Linux deb purge evidence is missing')
        inspectLinuxRollback(failures, deb.rollback, deb.installRoot, expected)
      }
      failure(failures, object(appImage), 'Linux AppImage lifecycle evidence is missing')
      if (object(appImage)) {
        failure(failures, /\.AppImage$/u.test(appImage.artifact ?? ''), 'Linux AppImage artifact evidence is missing')
        inspectPackage(failures, appImage.package, appImage.renderer, appImage.installRoot, expected)
        inspectLinuxProvider(failures, appImage.provider)
        failure(failures, appImage.runtime?.runtimeReady === true, 'Linux AppImage runtime evidence is missing')
        inspectSecondInstance(failures, appImage.secondInstance)
      }
    }
  }
  return Object.freeze({ failures: Object.freeze(failures) })
}

export async function main() {
  const reportPath = process.argv[2]
  if (reportPath === undefined) throw new Error('usage: check-installed-report.mjs <report.json>')
  const report = JSON.parse(await readFile(resolve(reportPath), 'utf8'))
  const packageJson = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'))
  const configuredCommit = process.env.GITHUB_SHA?.trim()
  const result = inspectInstalledReport(report, {
    appId: 'ai.deepseek.tockteam-desktop',
    commit: /^[0-9a-f]{40}$/u.test(configuredCommit ?? '') ? configuredCommit : undefined,
    platform: process.platform,
    productName: 'TockTeam Desktop',
    version: packageJson.version,
  })
  if (result.failures.length > 0) {
    for (const message of result.failures) console.error(`- ${message}`)
    process.exit(1)
  }
  console.log(`Installed report contract passed: ${report.platform} ${report.version} ${report.appId}`)
}

const entryPath = canonicalPathSync(process.argv[1])
if (entryPath !== undefined && entryPath === canonicalPathSync(fileURLToPath(import.meta.url))) {
  main().catch(error => {
    assert(error instanceof Error)
    console.error(error.message)
    process.exit(1)
  })
}
