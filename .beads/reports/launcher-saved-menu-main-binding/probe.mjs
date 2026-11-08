import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { basename, isAbsolute, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { runInNewContext } from 'node:vm'

const repo = '/Users/taowang/projects/tockteam'
const packageRevision = '173e6f940d7b442e4c7eb1b6e27304b50e31cd47'
const sourceHead = '012d8f815afdb17c86a90b704b5d843068babea5'
const proofPath = join(repo, '.cache/raycast-private-mac-package.noindex-qmByD2/result.json')
const packageSha256 = '1a80926a0e69a327ff33d2187001af1b6532b35b9e8cb8c8ce4a930d88ddec47'
const expectedMain = 'b6589106376c195d8cc131e315da5e9e3fd0b87fa70cb31fa8b6dba06a76e6f8'
const expectedNative = 'd1029e2eab3fce28770d88a53be8b8dc63289caaaa31436496ceb5b69ad4fc2f'
const require = createRequire(join(repo, 'package.json'))
const ts = require('typescript')
const builderRequire = createRequire(require.resolve('electron-builder'))
const { extractFile, statFile } = createRequire(builderRequire.resolve('app-builder-lib'))('@electron/asar')
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex')
const url = path => pathToFileURL(path).href
const identity = path => {
  const entry = lstatSync(path, { bigint: true })
  return Object.fromEntries(['dev', 'ino', 'uid', 'mode', 'size', 'mtimeNs', 'ctimeNs'].map(key => [key, String(entry[key])]))
}
const fromRepo = path => import(url(join(repo, path)))
const git = (...args) => execFileSync('/usr/bin/git', [
  '-c', 'core.hooksPath=/dev/null', '-c', 'core.fsmonitor=false', '-c', 'core.untrackedCache=false',
  ...args,
], { cwd: repo, timeout: 10000, encoding: 'utf8', env: {
  ...process.env, GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1', GIT_NO_REPLACE_OBJECTS: '1', GIT_OPTIONAL_LOCKS: '0',
} }).trim()

assert.equal(process.cwd(), repo)
assert.equal(process.execPath, join(repo, '.stage/node-runtime/bin/node'))
assert.equal(process.platform, 'darwin')
assert.equal(process.arch, 'arm64')
assert.equal(process.type, undefined)
assert.equal(git('rev-parse', 'HEAD'), sourceHead)
const connectedPaths = [
  'src/main.ts', 'src/trusted-raycast-paths.ts', 'src/user-raycast-bundle-files.ts', 'src/user-raycast-catalog.ts',
  'src/user-raycast-install.ts', 'src/user-raycast-desktop-menu.ts', 'src/user-raycast-desktop-menus.ts',
  'src/user-raycast-mac-menu.ts', 'src/user-raycast-menu-bundle-native.h', 'src/user-raycast-menu-native.mm',
  'src/user-raycast-owned-directory.ts', 'src/user-raycast-menu-state.ts',
]
assert.equal(git('diff', '--name-only', packageRevision + '..' + sourceHead, '--', ...connectedPaths), '')
assert.equal(git('diff', '--name-only', 'HEAD', '--', ...connectedPaths), '')

const proofBytes = readFileSync(proofPath)
assert.equal(sha256(proofBytes), packageSha256)
const proof = JSON.parse(proofBytes)
assert.equal(proof.signatureVerified, true)
assert.equal(proof.installed, false)
assert.equal(proof.homePreserved, true)
const appPath = join(proof.work, 'output/mac-arm64/TockTeam Desktop.app')
const archive = join(appPath, 'Contents/Resources/app.asar')
const nativePath = join(archive + '.unpacked', 'dist/user-raycast/menu-native.node')
assert.equal(proof.privateApp, appPath)
assert.equal(proof.inspection.appPath, archive)
assert.equal(proof.inspection.native.path, nativePath)
const sealedPaths = [proofPath, archive, nativePath]
for (const path of sealedPaths) {
  assert.equal(realpathSync(path), path)
  assert.ok(lstatSync(path).isFile())
}
const before = sealedPaths.map(identity)
assert.equal(sha256(readFileSync(archive)), proof.inspection.archive.sha256)
assert.equal(sha256(readFileSync(nativePath)), expectedNative)
assert.equal(proof.inspection.native.sha256, expectedNative)
execFileSync('/usr/bin/codesign', ['--verify', '--strict', '--deep', appPath], { timeout: 60000 })
const entry = JSON.parse(extractFile(archive, 'package.json')).main
assert.equal(entry, 'dist/main.js')
const mainBytes = extractFile(archive, entry)
assert.equal(sha256(mainBytes), expectedMain)
assert.equal(statFile(archive, entry).integrity.hash, expectedMain)

const signed = ts.createSourceFile(entry, mainBytes.toString(), ts.ScriptTarget.Latest, true, ts.ScriptKind.JS)
const current = ts.createSourceFile('src/main.ts', readFileSync(join(repo, 'src/main.ts'), 'utf8'), ts.ScriptTarget.Latest, true)
const one = (values, label) => {
  assert.equal(values.length, 1, 'Expected one ' + label)
  return values[0]
}
function collect(node, check) {
  const matches = []
  const visit = child => {
    if (check(child)) matches.push(child)
    ts.forEachChild(child, visit)
  }
  visit(node)
  return matches
}
const nameOf = node => ts.isIdentifier(node) ? node.text : undefined
function mainBinding(file) {
  const within = node => node.getText(file)
  const declaration = name => one(collect(file, node => ts.isVariableDeclaration(node) && nameOf(node.name) === name), name)
  const menuPath = declaration('menuNativePath')
  const pathRoot = declaration('trustedCandidateRoot')
  const assign = one(collect(file, node => ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.EqualsToken
    && nameOf(node.left) === 'userRaycastDesktopMenu' && ts.isCallExpression(node.right)
    && nameOf(node.right.expression) === 'createUserRaycastDesktopMenus'), 'Main controller assignment')
  assert.ok(ts.isExpressionStatement(assign.parent) && ts.isBlock(assign.parent.parent))
  const block = assign.parent.parent, platform = block.parent
  assert.ok(ts.isIfStatement(platform) && platform.thenStatement === block)
  assert.ok(block.statements.includes(menuPath.parent.parent))
  assert.equal(within(platform.expression).replaceAll('"', "'"), "process.platform === 'darwin'")
  const startup = one(block.statements.filter(node => ts.isExpressionStatement(node) && ts.isCallExpression(node.expression)
    && nameOf(node.expression.expression) === 'restoreUserRaycastMenus'), 'restore startup call')
  assert.ok(assign.getStart(file) < startup.getStart(file))
  const options = assign.right.arguments[0]
  assert.ok(ts.isObjectLiteralExpression(options))
  const port = one(options.properties.filter(node => ts.isPropertyAssignment(node) && nameOf(node.name) === 'readSavedMenuBatch'), 'batch port')
  const fn = port.initializer
  assert.ok(ts.isArrowFunction(fn) && ts.isConditionalExpression(fn.body))
  assert.equal(within(fn.body.condition).replaceAll('"', "'"), "process.platform === 'darwin'")
  assert.ok(ts.isCallExpression(fn.body.whenTrue) && nameOf(fn.body.whenTrue.expression) === 'readUserRaycastMacMenuBatch')
  assert.equal(nameOf(fn.body.whenTrue.arguments[0]), 'menuNativePath')
  assert.equal(nameOf(fn.body.whenTrue.arguments[1]), nameOf(fn.parameters[0].name))
  return { file, pathRoot, menuPath, assign, startup, platform, port }
}
const currentMain = mainBinding(current), signedMain = mainBinding(signed)
const lineOf = (file, node) => file.getLineAndCharacterOfPosition(node.getStart(file)).line + 1
const locations = binding => Object.fromEntries(['platform', 'pathRoot', 'menuPath', 'assign', 'port', 'startup'].map(key => [key, lineOf(binding.file, binding[key])]))
const declaration = name => one(signed.statements.filter(node => ts.isFunctionDeclaration(node) && nameOf(node.name) === name), name)
const exactFunctions = [
  'trustedRaycastCandidateRoot', 'assertMacMenuPath', 'loadMacMenu', 'readUserRaycastMacMenuBatch',
  'createUserRaycastMacMenu', 'createUserRaycastDesktopMenus', 'restoreUserRaycastMenus',
].map(declaration)
const exactText = exactFunctions.map(node => node.getText(signed)).join('\n')
assert.equal(exactText.split('import.meta.url').length, 2)
const signedLimit = one(collect(signed, node => ts.isVariableDeclaration(node) && nameOf(node.name) === 'USER_RAYCAST_SAVED_MENU_RESTORE_LIMIT'), 'native menu limit')
assert.ok(ts.isNumericLiteral(signedLimit.initializer))
assert.equal(signedLimit.initializer.text, '64')
const program = [
  exactText.replace('import.meta.url', 'packagedMainUrl'),
  'const limit = ' + signedLimit.initializer.text + ';',
  signedMain.pathRoot.parent.parent.getText(signed),
  'if (' + signedMain.platform.expression.getText(signed) + ') {',
  signedMain.menuPath.parent.parent.getText(signed),
  signedMain.assign.parent.getText(signed),
  'globalThis.startupRestore = ' + signedMain.startup.expression.getText(signed) + ';',
  '}',
].join('\n')

const { UserRaycastInstallCatalog } = await fromRepo('src/user-raycast-catalog.ts')
const { createUserRaycastDesktopMenu } = await fromRepo('src/user-raycast-desktop-menu.ts')
const addon = require(nativePath)
assert.equal(addon.abiVersion, 6)
for (const key of ['create', 'readSavedMenuBatch', 'readSavedMenuBatchWithRevisionCheck']) {
  assert.equal(typeof Object.getOwnPropertyDescriptor(addon, key)?.value, 'function')
}

const root = mkdtempSync(join(realpathSync(tmpdir()), 'tockteam-signed-main-binding.noindex-'))
const rootBefore = identity(root)
assert.equal(Number(rootBefore.mode) & 0o7777, 0o700)
console.error('fixtureRoot=' + root + ' identity=' + rootBefore.dev + ':' + rootBefore.ino)
const stockIcon = readFileSync(join(repo, 'assets/icon.png'))
const sourceCode = "throw Error('The cold restore must not execute this command')\n"
const titles = ['Proof Menu A', 'Proof Menu B']
const scenarios = []
async function seed() {
  const launcher = join(root, 'user-data', 'launcher')
  mkdirSync(launcher, { mode: 0o700, recursive: true })
  const catalog = new UserRaycastInstallCatalog({ root: join(launcher, 'user-raycast-catalog'), legacyRoot: join(launcher, 'user-raycast-install') })
  for (const [index, title] of titles.entries()) {
    const source = join(root, 'source-' + index)
    mkdirSync(source, { mode: 0o700 })
    writeFileSync(join(source, 'package.json'), JSON.stringify({
      name: 'signed-main-proof-' + index, author: 'First-party Fixture', title, commands: [{ name: 'run', mode: 'menu-bar' }],
    }), { mode: 0o600, flag: 'wx' })
    writeFileSync(join(source, 'run.js'), sourceCode, { mode: 0o600, flag: 'wx' })
    writeFileSync(join(source, 'icon.png'), stockIcon, { mode: 0o600, flag: 'wx' })
    const candidate = await catalog.prepare(source, 'run'), { install } = await catalog.approve(candidate.digest)
    install.enable()
    install.activateMenu('run', {}, candidate.digest)
    install.updateMenuButton(candidate.extensionId, 'run', candidate.digest, {}, {
      type: 'root', props: {}, children: [{ type: 'raycast-menu-bar', props: { title, tooltip: title, icon: 'Circle' }, children: [] }],
    })
  }
  return catalog
}
try {
  const catalog = await seed()
  for (const scenario of ['grouped', 'legacy', 'absent', 'accessor', 'renderer', 'other-platform', 'edited-after-read']) {
    const events = [], snapshots = [], jobCounts = [], revisions = [], loadPaths = [], logs = []
    let closes = 0, refresh = 0, getters = 0
    const noChild = () => assert.fail('Cold restore invoked an extension callback')
    const bridge = { abiVersion: addon.abiVersion, create(click, tracking) {
      assert.equal(typeof click, 'function')
      assert.equal(typeof tracking, 'function')
      return {
        update(wire) { events.push('publish'); snapshots.push(JSON.parse(wire)) },
        close() { closes++ },
      }
    } }
    if (scenario === 'legacy' || scenario === 'grouped' || scenario === 'edited-after-read') {
      bridge.readSavedMenuBatch = jobs => {
        events.push('legacy-read')
        jobCounts.push(jobs.length)
        return addon.readSavedMenuBatch(jobs)
      }
    }
    if (scenario === 'grouped' || scenario === 'edited-after-read') {
      bridge.readSavedMenuBatchWithRevisionCheck = jobs => {
        events.push('grouped-read')
        jobCounts.push(jobs.length)
        const result = addon.readSavedMenuBatchWithRevisionCheck(jobs)
        const verify = Object.getOwnPropertyDescriptor(result, 'verifyRevisions')?.value
        assert.equal(typeof verify, 'function')
        assert.equal(result.length, 2)
        Object.defineProperty(result, 'verifyRevisions', { value: () => {
          events.push('revision-check')
          if (scenario === 'edited-after-read') {
            const jobFile = jobs[1][1].find(frame => basename(frame[0]) === 'run.js')[0]
            assert.ok(jobFile.startsWith(root + '/') && realpathSync(jobFile) === jobFile)
            const oldBytes = readFileSync(jobFile)
            assert.deepEqual(oldBytes, Buffer.from(sourceCode))
            writeFileSync(jobFile, Buffer.from(sourceCode.replace('must', 'will')))
            assert.equal(lstatSync(jobFile).size, oldBytes.length)
          }
          const values = verify()
          revisions.push(...values)
          return values
        } })
        return result
      }
    }
    if (scenario === 'accessor') {
      Object.defineProperty(bridge, 'readSavedMenuBatchWithRevisionCheck', { get() { getters++; assert.fail('Unsafe reader getter was invoked') } })
    }
    const box = {
      Error, setImmediate, join5: join, join33: join, isAbsolute27: isAbsolute, basename11: basename, lstatSync24: lstatSync,
      packagedMainUrl: url(join(archive, entry)),
      process: Object.freeze({ platform: scenario === 'other-platform' ? 'linux' : 'darwin', type: scenario === 'renderer' ? 'renderer' : 'browser' }),
      createRequire2(base) {
        assert.equal(base, box.packagedMainUrl)
        return path => {
          loadPaths.push(path)
          assert.equal(path, nativePath)
          return bridge
        }
      },
      app: { isPackaged: true, getAppPath: () => archive },
      userRaycastCatalog: catalog,
      userRaycastDesktopMenu: undefined,
      userRaycastRefresh: { sync() { refresh++ } },
      quitting: false, userRaycastSourceBusy: false,
      userRaycastSelection: undefined,
      userRaycast: { startSavedMenu: noChild, send: noChild, setMenuTracking: noChild },
      createUserRaycastDesktopMenu,
      appendLog: (...args) => logs.push(args),
      nativeImage: { createFromBuffer(bytes) {
        assert.deepEqual(bytes, stockIcon)
        return { resize(size) {
          assert.equal(size.width, 36)
          assert.equal(size.height, 36)
          return { isEmpty: () => false, toPNG: () => bytes }
        } }
      } },
    }
    runInNewContext(program, box, { filename: 'sealed-dist-main-binding.js', timeout: 1000 })
    try {
      await box.startupRestore
      const expectedEvents = {
        grouped: ['grouped-read', 'revision-check', 'publish', 'publish'],
        legacy: ['legacy-read', 'publish', 'publish'],
        absent: ['publish', 'publish'],
        accessor: [],
        renderer: [],
        'other-platform': [],
        'edited-after-read': ['grouped-read', 'revision-check'],
      }[scenario]
      assert.deepEqual(events, expectedEvents)
      const published = expectedEvents.includes('publish')
      assert.deepEqual(snapshots.map(wire => wire.title).sort(), published ? titles : [])
      assert.ok(snapshots.every(wire => !Object.hasOwn(wire, 'sessionId') && wire.placeholder === true && wire.loading === false && wire.busy === false
        && wire.rows.length === 1 && wire.rows[0].title === 'Loading…' && wire.rows[0].eventId === ''))
      assert.equal(refresh, published ? 1 : 0)
      assert.equal(getters, 0)
      assert.deepEqual(logs, [])
      assert.deepEqual(jobCounts, expectedEvents.some(event => event.endsWith('-read')) ? [2] : [])
      assert.deepEqual(revisions, scenario === 'grouped' ? [true, true] : scenario === 'edited-after-read' ? [true, false] : [])
      assert.deepEqual(loadPaths, Array(published ? 3 : scenario === 'other-platform' || scenario === 'renderer' ? 0 : 1).fill(nativePath))
      assert.equal(typeof box.userRaycastDesktopMenu?.restore, scenario === 'other-platform' ? 'undefined' : 'function')
      scenarios.push({ scenario, events, jobCounts, revisions, exactNativePathLoads: loadPaths.length, titles: snapshots.map(wire => wire.title), refresh, getters })
    } finally { box.userRaycastDesktopMenu?.close() }
    assert.equal(closes, snapshots.length)
    scenarios.at(-1).closes = closes
  }
} finally {
  const rootAfter = identity(root)
  for (const key of ['dev', 'ino', 'uid', 'mode']) assert.equal(rootAfter[key], rootBefore[key])
  rmSync(root, { recursive: true })
}
assert.equal(existsSync(root), false)
assert.deepEqual(sealedPaths.map(identity), before)
assert.equal(sha256(readFileSync(archive)), proof.inspection.archive.sha256)
assert.equal(sha256(readFileSync(nativePath)), expectedNative)
console.log(JSON.stringify({
  schema: 'launcher-signed-main-saved-menu-binding/v1',
  packageRevision, sourceHead, node: process.version,
  packageProof: { path: proofPath, sha256: packageSha256, strictSignatureVerified: true },
  packageEntries: { main: entry, mainSha256: expectedMain, archiveSha256: proof.inspection.archive.sha256, nativePath, nativeSha256: expectedNative, abiVersion: addon.abiVersion },
  mainLines: { source: locations(currentMain), signed: locations(signedMain), signedFunctions: Object.fromEntries(exactFunctions.map(node => [node.name.text, lineOf(signed, node)])) },
  publishedWithInertAppKit: true, startedElectron: false, extensionChildStarted: false,
  fixture: { root, identity: rootBefore, retired: true }, packageFilesPreserved: true, scenarios,
}, null, 2))

