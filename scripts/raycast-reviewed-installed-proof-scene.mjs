// Disposable installed-app verification for the previously reviewed test-data matrix.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { createRequire } from 'node:module'
import { lstatSync, readFileSync, realpathSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { actionOrderingMatrixPackage, formNotificationMatrixPackage, navigationMatrixPackage } from './raycast-archived-matrix-package.mjs'
import { LauncherPersistenceRepository } from '../src/launcher-persistence.ts'
import { LAUNCHER_INSTALLED_FIRST_USE_FLAG } from '../src/launcher-proof-mode.ts'
import { UserRaycastInstallCatalog } from '../src/user-raycast-catalog.ts'
import { digestFiles, readFiles } from '../src/user-raycast-install.ts'
import { createUserRaycastStorage } from '../src/user-raycast-storage.ts'
import { waitFor } from './launcher-packaged-smoke.mjs'
import { reviewedTranslationResponses } from './user-raycast-reviewed-command-proof.mjs'
import { captureReviewedGuardChild, createReviewedBrewMenu, createReviewedGuardTrace, reviewedGuardModes } from './raycast-reviewed-installed-guards.mjs'
import { armReviewedColorMenu, createReviewedColorMenu, reviewedColorKey, reviewedFixtureColor } from './raycast-reviewed-installed-color-menu.mjs'
import { armReviewedNotionCatalog, reviewedNotionCatalogs, reviewedNotionKey, reviewedNotionPackage } from './raycast-reviewed-installed-notion-default.mjs'

const repo = resolve(import.meta.dirname, '..')
const inputPins = {
  builds: { path: '.beads/reports/2026-10-29-raycast-reviewed-builds.json', sha256: '2e409e9e12e6f853a5140a3f4e0064ce6cc93204fec59b626d61c7f5b0beaa2b' },
  chrome: { path: '.beads/reports/2026-11-08-raycast-current-release-verification/evidence/chrome-test-data.json', sha256: '116babd6fb0b0bdea614f0e750c8716a7d2914190403e5e6fd53b634320d4a63' },
  runtime: { path: 'scripts/user-raycast-controlled-runtime.cjs', sha256: '773d46c8c34704b3309cb6fe29840386b2c825a94f37e3151c55e2017f1b8dc3' },
  http: { path: 'scripts/user-raycast-controlled-http.cjs', sha256: '8235753c427b20c976b2b1a366aefc8879735280c40b4f0b0b2379cab9c65f4f' },
}
const viewChecks = new Map([
  ['google-chrome/search-tab', 'Fixture Tab'],
  ['google-translate/translate', '你好'],
  ['kill-process/index', 'FixtureProcess'],
  ['visual-studio-code-recent-projects/index', 'Fixture Project'],
])
const vscodeProduct = '/Applications/Visual Studio Code.app/Contents/Resources/app/product.json'
const hash = bytes => createHash('sha256').update(bytes).digest('hex')
const readPinned = ({ path, sha256 }) => {
  const bytes = readFileSync(join(repo, path))
  assert.equal(hash(bytes), sha256, path + ' changed after review')
  return bytes
}
const save = (path, bytes) => writeFileSync(path, bytes, { flag: 'wx', mode: 0o600 })

// Each receipt binds the reviewed Main and hook positions to one sealed bundle.
const originalReviewedPackage = {
  proofSha256: '214e84763dddaa8541c32dab2239192964030775c4064622a52df84d62952623',
  asarSha256: 'b1e3fe8534d8b621c4d94c48836bacf1b799f55cfb036792bbcdd3a55716dfb7',
  bundleSha256: 'b1a290613ae465f124311255f4d59227481a0e2c1016ff2f35092406483822bc',
  mainSha256: 'd08b2970cbb9ff9a332971f6449524b3e964f6272912535740c035c8d88d7aba',
  color: { beforeLine: 108456, nativeLine: 108459 },
}
const priorReviewedPackage = {
  proofSha256: '1a80926a0e69a327ff33d2187001af1b6532b35b9e8cb8c8ce4a930d88ddec47',
  asarSha256: '70c14c3226a262797d045ac943b0b1be078399889b5fb7d7b7df503485a273c9',
  bundleSha256: '3e16d4fb31bce80d0d218b0e6864dad8c231403ebddd80723cf143afa4de634e',
  mainSha256: 'b6589106376c195d8cc131e315da5e9e3fd0b87fa70cb31fa8b6dba06a76e6f8',
  color: { beforeLine: 108553, nativeLine: 108556 },
  notion: { beforeLine: 25234, startLine: 33632 },
}
const menuOverlapReviewedPackage = {
  proofSha256: 'fef037ac6dedf0c14ddeaf01006f5065993cf0ae8d7d9d858da97afc1db2378d',
  asarSha256: '9db1f9aca5d1359f40208b059a16c8d759aaeed34dbe6a24fba49416f4d8b6d6',
  bundleSha256: 'd2841049a2517a400237a0175fdc5abb6298cd264b170888a23ac79c009f68db',
  mainSha256: '6376b30f608e82f6263c0cbc2460a8df999abccbfde864ca870a6518f81ea1e6',
  color: { beforeLine: 108590, nativeLine: 108593 },
  notion: { beforeLine: 25259, startLine: 33657 },
}
const datePickerReviewedPackage = {
  proofSha256: 'babbbb8d6e20f55303fffafe19e6e77f294fd39be375af04e961619b15967ef7',
  asarSha256: '1279e9013ab68aca2f524ca237dc8e179bf79602438081d7edb3b8b05a4026e2',
  bundleSha256: 'dad5b74b20700e6bf8c31191f10c7527c5c8499a9857e05c8510e9124a0ef803',
  mainSha256: '37473440bf568a2a63f7d7b9c828966c7900edf81dec3c91f10bd9e60b186440',
  color: { beforeLine: 108599, nativeLine: 108602 },
  notion: { beforeLine: 25268, startLine: 33666 },
}
const currentF25ReviewedPackage = {
  proofSha256: '37ff9a66ec63d480b80ece366e9292498a5d0c19cf7ff1d1d964396310856535',
  asarSha256: 'bf531a0c3f2e27709026507c928051bb3c831b4a18dc2cc207affa487d00b189',
  bundleSha256: 'de16dc53778829883c69f2508960e48252563984dfc0a5d562c586a656ca7189',
  mainSha256: '6f03987a51d2ad00e8a1cd627e3ebb56609c83c0759257a3f4a60acbbbff84f5',
  color: { beforeLine: 108940, nativeLine: 108943 },
  notion: { beforeLine: 25408, startLine: 33807 },
}
const current39ReviewedPackage = {
  proofSha256: '52b9390c3f3df228c7e3b6cc4e21028f7e275e5e1953c9fe9ab665e05622515a',
  asarSha256: '14e8a77ced45e0f208d676693323708b42128838a005aad1d06225450b103909',
  bundleSha256: '6bb00a8ee07d7508f559f1cf5389a587df9b3a77dce512a55996c9d08138b4c9',
  mainSha256: '4b42c922d822a99c8199c409b8262557f3dc2d18d8ca22893ce28203baeba274',
  color: { beforeLine: 109381, nativeLine: 109384 },
  notion: { beforeLine: 25432, startLine: 33849 },
}
// The navigation fix changed the renderer. The packaged Main is byte-identical.
const navigationReviewedPackage = {
  ...current39ReviewedPackage,
  ...navigationMatrixPackage,
}
// Popup placement and bundled workers changed. The reviewed Main has the same bytes.
const actionOrderingReviewedPackage = {
  ...current39ReviewedPackage,
  ...actionOrderingMatrixPackage,
}

const formNotificationReviewedPackage = {
  ...actionOrderingReviewedPackage,
  ...formNotificationMatrixPackage,
}

export function reviewedInstalledPackage(proofSha256, notionDefaultOnly = false) {
  if (proofSha256 === datePickerReviewedPackage.proofSha256) return datePickerReviewedPackage
  if (proofSha256 === menuOverlapReviewedPackage.proofSha256) return menuOverlapReviewedPackage
  if (proofSha256 === priorReviewedPackage.proofSha256) return priorReviewedPackage
  if (proofSha256 === currentF25ReviewedPackage.proofSha256) return currentF25ReviewedPackage
  if (proofSha256 === current39ReviewedPackage.proofSha256) return current39ReviewedPackage
  if (proofSha256 === navigationReviewedPackage.proofSha256) return navigationReviewedPackage
  if (proofSha256 === actionOrderingReviewedPackage.proofSha256) return actionOrderingReviewedPackage
  if (proofSha256 === formNotificationReviewedPackage.proofSha256) return formNotificationReviewedPackage
  const previous = notionDefaultOnly ? reviewedNotionPackage : originalReviewedPackage
  assert.equal(proofSha256, previous.proofSha256,
    notionDefaultOnly ? 'Require the exact signed Notion default package' : 'Require an exact signed reviewed command package')
  return previous
}

export function assertReviewedInstalledPackage(pkg, asarSha256, expected) {
  assert.equal(asarSha256, expected.asarSha256, 'Require the reviewed application archive')
  assert.equal(pkg.bundle.sha256, expected.bundleSha256, 'Require the reviewed bundle seal')
  const inspection = pkg?.inspection
  assert.ok(inspection && typeof inspection === 'object' && !Array.isArray(inspection), 'Require reviewed package inspection metadata')
  let mainSha256
  if (Object.hasOwn(inspection, 'main')) {
    assert.ok(inspection.main && typeof inspection.main === 'object' && !Array.isArray(inspection.main)
      && typeof inspection.main.sha256 === 'string' && /^[a-f0-9]{64}$/u.test(inspection.main.sha256),
    'Malformed legacy reviewed Main metadata')
    mainSha256 = inspection.main.sha256
  } else {
    assert.equal(pkg.signatureVerified, true, 'ASAR Main fallback requires a verified signed package')
    const appAsarPath = inspection.appPath
    assert.equal(typeof appAsarPath, 'string', 'ASAR Main fallback requires the packaged archive path')
    assert.equal(resolve(appAsarPath), appAsarPath, 'Packaged archive path must be canonical')
    const privateApp = pkg.privateApp
    assert.equal(typeof privateApp, 'string', 'ASAR Main fallback requires the private application path')
    assert.equal(resolve(privateApp), privateApp, 'Private application path must be canonical')
    assert.equal(appAsarPath, join(privateApp, 'Contents/Resources/app.asar'), 'ASAR Main fallback requires the application archive')
    for (const path of [privateApp, appAsarPath]) {
      const entry = lstatSync(path)
      assert.equal(entry.isSymbolicLink(), false, 'Signed package paths cannot be symbolic links')
      assert.equal(realpathSync(path), path, 'Signed package paths must resolve to their exact locations')
    }
    assert.equal(lstatSync(privateApp).isDirectory(), true, 'Private application must be a directory')
    assert.equal(lstatSync(appAsarPath).isFile(), true, 'Application archive must be a regular file')
    const rootRequire = createRequire(import.meta.url)
    const builderRequire = createRequire(rootRequire.resolve('electron-builder'))
    const asar = builderRequire('@electron/asar')
    const main = asar.extractFile(appAsarPath, 'dist/main.js')
    assert.ok(Buffer.isBuffer(main) && main.length > 0, 'Signed archive must contain dist/main.js')
    mainSha256 = hash(main)
  }
  assert.equal(mainSha256, expected.mainSha256, 'Require the reviewed Main')
}

export async function prepareReviewedInstalledProof(fixture, userData, app,
  { guardsOnly = false, colorOnly = false, notionDefaultOnly = false, reviewedPackage } = {}) {
  assert.ok(!(colorOnly && notionDefaultOnly) && (!(colorOnly || notionDefaultOnly) || guardsOnly))
  const { admissionReceipt } = JSON.parse(readPinned(inputPins.builds))
  const builds = admissionReceipt.results.filter(row => row.success)
  assert.equal(builds.length, 9)
  assert.deepEqual(admissionReceipt.results.filter(row => !row.success).map(row => row.folder), ['linear'])
  const { fixtures: chrome } = JSON.parse(readPinned(inputPins.chrome))
  assert.deepEqual(chrome.map(item => item.function), ['createNewWindow', 'checkAppInstalled', 'getOpenTabs'])
  const controls = [inputPins.runtime, inputPins.http].map(pin => {
    const path = join(fixture, pin.path.split('/').at(-1))
    save(path, readPinned(pin))
    return { path, sha256: pin.sha256 }
  })
  const repository = await LauncherPersistenceRepository.open({ userDataPath: userData, secureStorageAvailable: false })
  try { await repository.updateSettings({ 'keyboardAndMouse.singleClickBehavior': 'selectSearchResultItem' }) }
  finally { await repository.close() }
  const launcher = join(userData, 'launcher')
  const catalog = new UserRaycastInstallCatalog({ root: join(launcher, 'user-raycast-catalog'), legacyRoot: join(launcher, 'user-raycast-install') })
  const rows = [], targets = [], preferenceOverrides = []
  const selectedKey = notionDefaultOnly ? reviewedNotionKey : colorOnly ? reviewedColorKey : undefined
  const candidates = selectedKey ? builds.filter(build => build.folder === selectedKey.split('/')[0]) : builds
  for (const build of candidates) {
    assert.equal(build.built, join(repo, '.cache/raycast-admitted-builds.noindex-Gv1DVy', build.folder))
    assert.equal(realpathSync(build.built), build.built)
    const files = readFiles(build.built)
    assert.equal(digestFiles(files), build.digest)
    assert.equal(files.size, build.files.length)
    for (const file of build.files) {
      const bytes = files.get(file.path)
      assert.ok(bytes && bytes.length === file.bytes && hash(bytes) === file.sha256 && files.isExecutable(file.path) === file.executable, file.path)
    }
    const candidate = await catalog.prepare(build.built, build.selectedCommands[0].command)
    assert.equal(candidate.digest, build.digest)
    const { id, install } = await catalog.approve(build.digest)
    install.enable()
    const { candidate: installed, commands, enabled } = install.inventory()
    assert.equal(installed.digest, build.digest)
    assert.equal(enabled, true)
    for (const { command, mode } of build.selectedCommands) {
      const entry = commands.find(item => item.command === command)
      assert.equal(entry?.mode, mode, build.folder + '/' + command)
      assert.deepEqual(entry.launch.arguments, [])
      const row = { folder: build.folder, id, extensionId: candidate.extensionId, command, title: entry.launch.title, mode, digest: build.digest }
      rows.push(row)
      const key = build.folder + '/' + command
      if (selectedKey ? key !== selectedKey : !(guardsOnly ? reviewedGuardModes : viewChecks).has(key)) continue
      assert.equal(mode, colorOnly ? 'menu-bar' : guardsOnly ? reviewedGuardModes.get(key) : 'view')
      const preferences = colorOnly ? { colorFormat: 'hex' }
        : guardsOnly ? (key === reviewedNotionKey && !notionDefaultOnly ? { open_in: '' } : undefined)
        : build.folder === 'google-translate' ? { autoInput: false, langFrom: 'en', lang1: 'zh-CN', lang2: 'fr', proxy: '' }
          : build.folder === 'visual-studio-code-recent-projects' ? { showGitBranch: false, terminalApp: '' } : undefined
      if (preferences) {
        install.updatePreferences(command, build.digest, install.preferences(command, build.digest).revision, preferences)
        preferenceOverrides.push({ key, preferences })
      }
      if (guardsOnly) {
        const { definitions, values, missingRequired, invalidSaved } = install.preferences(command, build.digest)
        assert.deepEqual(missingRequired, [], key + ' is missing fixture preferences')
        assert.deepEqual(invalidSaved, [], key + ' has invalid fixture preferences')
        const appPickers = definitions.filter(({ kind, name }) => kind === 'appPicker' && Object.hasOwn(values, name))
        assert.deepEqual(appPickers.map(({ name }) => name), notionDefaultOnly ? ['open_in'] : [])
        if (notionDefaultOnly) {
          assert.equal(candidate.extensionId, 'notion')
          assert.equal(appPickers[0].defaultValue, 'Notion')
          assert.equal(appPickers[0].required, false)
          assert.equal(values.open_in, 'Notion')
        }
      }
      if (colorOnly) {
        assert.equal(candidate.extensionId, 'color-picker')
        const storage = createUserRaycastStorage(install.statePath(candidate.extensionId))
        assert.equal(storage.get('history'), undefined)
        storage.set('history', JSON.stringify([{ color: reviewedFixtureColor, isFavorite: true, title: 'Fixture Color' }]))
      }
      const processes = guardsOnly ? [] : [{ method: 'execSync', file: 'brew --prefix', args: [], stdout: join(fixture, 'fixture-brew') + '\n' }]
      if (!guardsOnly && build.folder === 'google-chrome') processes.push(...chrome.slice(1).map(item => item.function === 'getOpenTabs'
        ? { ...item, stdout: 'Fixture Tab~~~https://fixture.invalid/~~~~~~1~~~1\n' } : item))
      if (build.folder === 'kill-process') processes.push({ method: 'execFile', file: 'ps', args: ['-eo', 'pid,ppid,pcpu,rss,comm'], stdout: 'PID PPID %CPU RSS COMM\n900001 1 0.0 64 FixtureProcess\n' })
      const preload = join(fixture, build.folder + '.cjs')
      const config = { row, fixture, runtime: controls[0].path, processes,
        brewService: key === 'brew/services-menu',
        httpResponses: !guardsOnly && build.folder === 'google-translate' ? reviewedTranslationResponses() : undefined, vscodeProduct }
      const source = `(${installReviewedChildControl.toString()})(${JSON.stringify(config)})\n`
      save(preload, source)
      targets.push({ ...row, files: build.files, preload, sha256: hash(source) })
    }
  }
  assert.equal(new Set(rows.map(row => row.id)).size, selectedKey ? 1 : 9)
  assert.equal(rows.length, notionDefaultOnly ? 1 : colorOnly ? 2 : 12)
  assert.equal(targets.length, selectedKey ? 1 : (guardsOnly ? reviewedGuardModes : viewChecks).size)
  const plan = { targets, controls, node: join(app, 'Contents/Resources/node-runtime/bin/node'), temporary: join(userData, 'tmp') }
  if (guardsOnly) plan.guards = { fixture, native: join(app, 'Contents/Resources/app.asar.unpacked/dist/user-raycast/menu-native.node') }
  if (colorOnly) plan.guards.color = {
    fixture, color: reviewedFixtureColor, parentURL: pathToFileURL(join(app, 'Contents/Resources/app.asar/dist/main.js')).href,
    mainSha256: reviewedPackage.mainSha256, ...reviewedPackage.color,
  }
  if (notionDefaultOnly) plan.guards.notion = {
    fixture, digest: targets[0].digest, catalogs: reviewedNotionCatalogs, proofFlag: LAUNCHER_INSTALLED_FIRST_USE_FLAG,
    parentURL: pathToFileURL(join(app, 'Contents/Resources/app.asar/dist/main.js')).href,
    mainSha256: reviewedPackage.mainSha256, ...reviewedPackage.notion,
  }
  return { rows, plan, fixture, inputs: { ...inputPins, preferenceOverrides, preloads: targets.map(({ folder, sha256 }) => ({ folder, sha256 })),
    ...(colorOnly ? { savedColor: reviewedFixtureColor } : {}), ...(notionDefaultOnly ? { notionCatalogs: reviewedNotionCatalogs } : {}) } }
}

function installReviewedChildControl(config) {
  const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path')
  const { row, fixture, runtime, processes, httpResponses } = config
  const workspace = process.cwd()
  assert.equal(process.argv[1], path.join(workspace, 'child.mjs'))
  assert.equal(process.env.HOME, workspace)
  assert.equal(process.env.TOCKTEAM_USER_RAYCAST_ID, row.extensionId)
  assert.equal(process.env.TOCKTEAM_USER_RAYCAST_COMMAND, row.command)
  assert.equal(process.env.TOCKTEAM_USER_RAYCAST_MODE, row.mode)
  if (config.brewService) {
    const prefix = path.join(workspace, 'fixture-brew'), brew = path.join(prefix, 'bin/brew')
    processes.push(
      { method: 'execSync', file: 'brew --prefix', args: [], stdout: prefix + '\n' },
      { method: 'execSync', file: `"${brew}" --cache`, args: [], stdout: path.join(workspace, 'fixture-brew-cache') + '\n' },
      { method: 'exec', file: brew + ' services list --json', args: [], stdout: JSON.stringify([
        { name: 'fixture-service', status: 'stopped', user: null, file: path.join(workspace, 'fixture-service.plist'), exit_code: null },
      ]) },
      { method: 'exec', file: brew + ' services start fixture-service', args: [], stdout: '' },
    )
  }
  require(runtime).installControlledRuntime({ journal: path.join(fixture, `controls-${process.pid}.jsonl`), processes, httpResponses })
  if (row.folder === 'visual-studio-code-recent-projects') {
    assert.ok(!fs.existsSync(config.vscodeProduct), 'Uncontrolled installed product metadata')
    fs.mkdirSync(path.join(workspace, 'Fixture Project'), { mode: 0o700 })
    const storage = path.join(workspace, 'Library/Application Support/Code/User/globalStorage')
    fs.mkdirSync(storage, { recursive: true, mode: 0o700 })
    const folderUri = require('node:url').pathToFileURL(path.join(workspace, 'Fixture Project')).href
    fs.writeFileSync(path.join(storage, 'storage.json'), JSON.stringify({ backupWorkspaces: { folders: [{ folderUri }] } }), { flag: 'wx', mode: 0o600 })
  }
  fs.writeFileSync(path.join(fixture, `child-${process.pid}.json`), JSON.stringify({ row, workspace, pid: process.pid }), { flag: 'wx', mode: 0o600 })
}

// This function is also serialized into the authenticated, paused packaged Main.
export function reviewedInstalledSpawnArgs(plan, file, args, options) {
  const env = (Array.isArray(args) ? options : args ?? options)?.env
  const childEntry = Array.isArray(args) && args.some(arg => typeof arg === 'string' && /tockteam-user-raycast-[^/]+\/child\.mjs$/u.test(arg))
  if (!env?.TOCKTEAM_USER_RAYCAST_ID && !childEntry) return args
  const assert = process.getBuiltinModule('node:assert/strict')
  const fs = process.getBuiltinModule('node:fs'), path = process.getBuiltinModule('node:path')
  const hash = bytes => process.getBuiltinModule('node:crypto').createHash('sha256').update(bytes).digest('hex')
  const target = plan.targets.find(row => row.extensionId === env?.TOCKTEAM_USER_RAYCAST_ID
    && row.command === env.TOCKTEAM_USER_RAYCAST_COMMAND && row.mode === env.TOCKTEAM_USER_RAYCAST_MODE)
  assert.ok(target, plan.guards ? 'Reviewed installed command is outside the authorized guard matrix'
    : 'Reviewed installed command is outside the authorized view matrix')
  assert.equal(file, plan.node)
  assert.ok(Array.isArray(args) && options?.detached === true && !options.shell && !env.NODE_OPTIONS && !env.NODE_PATH)
  const workspace = options.cwd
  assert.equal(path.dirname(workspace), plan.temporary)
  assert.match(path.basename(workspace), /^tockteam-user-raycast-[a-z0-9]{6}$/iu)
  assert.equal(fs.realpathSync(workspace), workspace)
  assert.equal(env.HOME, workspace)
  assert.equal(env.TMPDIR, path.join(workspace, 'tmp'))
  assert.deepEqual(args, [path.join(workspace, 'child.mjs')])
  assert.deepEqual(JSON.parse(env.TOCKTEAM_USER_RAYCAST_LAUNCH), { launchType: 'userInitiated', arguments: {} })
  const source = path.join(workspace, 'source')
  assert.equal(fs.realpathSync(source), source)
  const entries = fs.readdirSync(source, { recursive: true, withFileTypes: true }).filter(entry => !entry.isDirectory())
  const files = new Map(target.files.map(file => [file.path, file]))
  assert.equal(entries.length, files.size)
  for (const entry of entries) {
    const filename = path.join(entry.parentPath, entry.name), expected = files.get(path.relative(source, filename))
    assert.ok(expected && entry.isFile(), 'Unexpected reviewed child snapshot file')
    const stat = fs.lstatSync(filename)
    assert.ok(stat.isFile() && stat.size === expected.bytes && (stat.mode & 0o777) === (expected.executable ? 0o700 : 0o600))
    assert.equal(hash(fs.readFileSync(filename)), expected.sha256, 'Reviewed child snapshot changed')
  }
  for (const { path: filename, sha256 } of [...plan.controls, { path: target.preload, sha256: target.sha256 }]) {
    assert.equal(fs.realpathSync(filename), filename)
    assert.equal(hash(fs.readFileSync(filename)), sha256, 'Reviewed child control changed')
  }
  return ['--require', target.preload, ...args]
}

function armReviewedInstalledSpawn(chooseArgs, plan, receipt, armNotionCatalog, capture, createTrace, createBrewMenu, armColorMenu, createColorMenu) {
  const child = process.getBuiltinModule('node:child_process'), original = child.spawn
  const fs = process.getBuiltinModule('node:fs')
  const started = new Set()
  const electron = () => process.getBuiltinModule('node:module').createRequire(process.execPath)('electron')
  const admitColorMenu = plan.guards?.color
    ? armColorMenu(plan.guards.color, createColorMenu, electron())
    : undefined
  const verifyNotionSpawn = plan.guards?.notion ? armNotionCatalog(plan.guards.notion, electron().app) : undefined
  let brewAdmitted = false, menuCreated = false
  if (plan.guards) {
    const assert = process.getBuiltinModule('node:assert/strict'), path = process.getBuiltinModule('node:path')
    const dlopen = process.dlopen
    process.dlopen = function reviewedMenuDlopen(module, filename) {
      if (path.basename(filename) !== 'menu-native.node') return Reflect.apply(dlopen, this, arguments)
      assert.equal(filename, plan.guards.native)
      module.exports = { abiVersion: 6, create(click) {
        assert.ok(brewAdmitted && !menuCreated, 'Only the reviewed Brew child can create the inert menu')
        menuCreated = true
        const file = path.join(plan.guards.fixture, 'brew-menu.jsonl')
        fs.writeFileSync(file, '', { flag: 'wx', mode: 0o600 })
        return createBrewMenu(click, entry => fs.appendFileSync(file, JSON.stringify(entry) + '\n'))
      } }
    }
  }
  child.spawn = function reviewedInstalledSpawn(file, args, options) {
    const controlled = chooseArgs(plan, file, args, options)
    if (controlled === args) return Reflect.apply(original, this, arguments)
    if (!plan.guards) return original.call(this, file, controlled, options)
    const assert = process.getBuiltinModule('node:assert/strict')
    const target = plan.targets.find(row => row.preload === controlled[1])
    assert.ok(target, 'Reviewed command was not admitted')
    if (verifyNotionSpawn) {
      assert.equal(target.folder + '/' + target.command, 'notion/search-page')
      verifyNotionSpawn(options.env)
    } else {
      assert.ok(!started.has(target.preload), 'Reviewed command was already admitted')
    }
    if (admitColorMenu) {
      assert.equal(target.folder + '/' + target.command, 'color-picker/menu-bar')
      admitColorMenu(options.env.TOCKTEAM_USER_RAYCAST_SESSION)
    }
    if (!verifyNotionSpawn) started.add(target.preload)
    const actual = original.call(this, file, controlled, options)
    brewAdmitted = target.folder === 'brew' && target.command === 'services-menu'
    // The production manager still needs its child handle if private evidence capture fails.
    try { capture(actual, target, options, plan.guards.fixture, createTrace, plan.guards.color?.color) }
    catch (error) { console.error('Reviewed child evidence is unavailable', String(error)) }
    return actual
  }
  process.getBuiltinModule('node:module').syncBuiltinESMExports()
  fs.writeFileSync(receipt, JSON.stringify({ pid: process.pid }), { flag: 'wx', mode: 0o600 })
}

export function reviewedInstalledBeforeEntry({ plan, fixture }) {
  const notionHook = plan.guards?.notion ? armReviewedNotionCatalog.toString() : 'undefined'
  const guardHooks = plan.guards ? ',' + [captureReviewedGuardChild, createReviewedGuardTrace, createReviewedBrewMenu,
    ...(plan.guards.color ? [armReviewedColorMenu, createReviewedColorMenu] : [])].map(hook => hook.toString()).join(',') : ''
  return `(${armReviewedInstalledSpawn.toString()})(${reviewedInstalledSpawnArgs.toString()},${JSON.stringify(plan)},${JSON.stringify(join(fixture, 'armed.json'))},${notionHook}${guardHooks});`
}

export function reviewedUnexpectedDenials(row, pid, events) {
  assert.ok(events.every(event => event.pid === pid && typeof event.allowed === 'boolean'), 'Reviewed control journal identity changed')
  const denied = events.filter(event => !event.allowed)
  if (row.folder !== 'google-chrome' || row.command !== 'search-tab') return denied
  // The approved Search Tabs readiness and action journals each recorded one blocked fetch.
  const expected = denied.findIndex(event => event.kind === 'network' && event.method === 'fetch')
  return denied.filter((_, index) => index !== expected)
}

export async function runReviewedInstalledProof(page, { fixtures, record, phase, shot, observeChildren, appPid }) {
  const { rows, plan, fixture } = fixtures
  assert.deepEqual(JSON.parse(readFileSync(join(fixture, 'armed.json'))), { pid: appPid })
  const search = page.locator('#launcher-search')
  const back = page.getByRole('button', { name: 'Back to Search', exact: true })
  const resultId = row => `user-raycast:${row.id}:${row.command}`
  const result = row => page.getByRole('option').and(page.locator(`[data-result-id="${resultId(row)}"]`))
  const assertIdle = () => assert.deepEqual(observeChildren(), [])
  const returnToSearch = async () => {
    if (await back.isVisible()) await back.click()
    await search.waitFor()
    await waitFor(observeChildren, children => children.length === 0, 10000)
  }
  phase('reviewed-installed-search')
  assertIdle()
  for (const row of rows) {
    const observed = { folder: row.folder, command: row.command, resultId: resultId(row), visible: false }
    record.search.push(observed)
    try {
      await search.fill(row.title)
      const label = result(row).locator('strong').first()
      await label.waitFor({ state: 'visible' })
      assert.equal(await label.textContent(), row.title)
      observed.visible = true
    } catch (error) { observed.failure = String(error) }
  }
  assertIdle()
  for (const [key, text] of viewChecks) {
    const target = plan.targets.find(row => row.folder + '/' + row.command === key)
    const row = rows.find(row => row.id === target.id && row.command === target.command)
    const view = { row, projection: false }
    record.views.push(view)
    phase('reviewed-view-' + target.folder)
    let children
    try {
      await search.fill(target.title)
      await result(target).click()
      await result(target).and(page.locator('[aria-selected="true"]')).waitFor()
      await search.press('Enter')
      children = await waitFor(observeChildren, children => children.length > 0, 10000)
    } catch (error) {
      view.startFailure = String(error)
      view.visibleText = await page.locator('body').innerText({ timeout: 1000 }).catch(() => null)
      await returnToSearch()
      continue
    }
    assert.equal(children.length, 1)
    const [child] = children
    assert.equal(child.parent, appPid)
    assert.equal(child.group, child.pid)
    const receipt = JSON.parse(await waitFor(() => {
      try { return readFileSync(join(fixture, `child-${child.pid}.json`), 'utf8') }
      catch (error) { if (error.code !== 'ENOENT') throw error }
    }, Boolean, 5000))
    assert.deepEqual(receipt, { row, workspace: receipt.workspace, pid: child.pid })
    assert.equal(child.command, `${plan.node} --require ${target.preload} ${join(receipt.workspace, 'child.mjs')}`)
    Object.assign(view, { child, receipt })
    try {
      if (target.folder === 'google-translate') {
        await page.getByRole('button', { name: 'Language Set', exact: true }).waitFor()
        await page.getByRole('searchbox', { name: 'Search Extension', exact: true }).fill('hello')
      }
      await page.getByText(text, { exact: true }).first().waitFor()
      await shot('reviewed-' + target.folder + '.png')
      view.projection = text
    } catch (error) {
      view.projectionFailure = String(error)
      view.visibleText = await page.locator('body').innerText({ timeout: 1000 }).catch(() => null)
    }
    await returnToSearch()
    view.retired = true
    const journal = readFileSync(join(fixture, `controls-${child.pid}.jsonl`), 'utf8')
    view.controls = journal.trim().split('\n').filter(Boolean).map(line => JSON.parse(line))
    view.unexpectedDenials = reviewedUnexpectedDenials(row, child.pid, view.controls)
  }
  assertIdle()
}
