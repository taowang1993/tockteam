import fs from 'node:fs'
import { createRequire } from 'node:module'
import { compare, matcher, project, selfTest } from './current-compatibility-package-projection.mjs'
import { fingerprintMacBundle } from '/Users/taowang/projects/tockteam/scripts/raycast-private-bundle.mjs'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { execFileSync, spawnSync } from 'node:child_process'
import { gunzipSync } from 'node:zlib'
import { existsSync, lstatSync, readFileSync, readlinkSync, realpathSync, readdirSync, writeFileSync } from 'node:fs'
import { basename, dirname, join, posix, relative, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const repo = '/Users/taowang/projects/tockteam'
const work = process.env.TOCKTEAM_RECONCILED_PACKAGE_ROOT
const ownerPath = work && join(work, 'owner.json')
const driverPath = '/Users/taowang/Documents/Codex/2026-10-31/read/work/current-compatibility-package-v3-driver.mjs'
const supervisorPath = '/Users/taowang/Documents/Codex/2026-10-31/read/work/current-compatibility-package-v3-supervisor.mjs'
const custodyPath = '/Users/taowang/Documents/Codex/2026-10-31/read/work/current-compatibility-build-process-custody.mjs'
const archivePath = '/Users/taowang/Documents/Codex/2026-10-31/read/work/current-compatibility-package-baseline.json.gz'
const archiveSha256 = '3863324968c0adf7105e59742b19c5a4e96e9499f52050e7d9406239a514acb7'
const nodePath = join(repo, '.stage/node-runtime/bin/node')
const nodeSha256 = '9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a'
const ledgerPath = join(repo, '.beads/reports/2026-11-01-raycast-reconciled-source-mac-build/compatibility-ledger.json')
process.chdir(repo)
for (const key of ['NODE_OPTIONS', 'NODE_PATH', 'ELECTRON_RUN_AS_NODE']) assert.equal(process.env[key], undefined, 'Start proof tools with a cleared Node environment')
const parseJson = bytes => JSON.parse(bytes.toString('utf8'))
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex')
const git = (...args) => execFileSync('git', args, { cwd: repo, encoding: 'utf8' }).trim()
const pinFile = (path, label = path) => {
  const stat = lstatSync(path)
  assert.ok(stat.isFile() && !stat.isSymbolicLink(), `Expected a regular file: ${label}`)
  const bytes = readFileSync(path)
  return { path: label, bytes: bytes.length, sha256: sha256(bytes), mode: stat.mode }
}
const currentHead = () => git('rev-parse', 'HEAD')
let ownerFileIdentity
const workIdentity = () => {
  assert.equal(typeof work, 'string', 'TOCKTEAM_RECONCILED_PACKAGE_ROOT is required')
  assert.ok(work.startsWith('/'), 'Build root must be absolute')
  assert.match(basename(work), /^raycast-reconciled-package\.noindex-[A-Za-z0-9][A-Za-z0-9-]{0,63}$/u)
  assert.equal(dirname(work), join(repo, '.cache'), 'Build root must be a direct child of the repository cache')
  const canonical = realpathSync(work)
  assert.equal(canonical, work, 'Build root must be canonical and may not traverse a symlink')
  const stat = lstatSync(work)
  assert.ok(stat.isDirectory() && !stat.isSymbolicLink() && (stat.mode & 0o777) === 0o700, 'Build root must be a private owned directory')
  assert.equal(stat.uid, process.getuid())
  assert.equal(stat.mode & 0o077, 0, 'Build root must be private')
  const ownerStat = lstatSync(ownerPath)
  assert.ok(ownerStat.isFile() && !ownerStat.isSymbolicLink() && (ownerStat.mode & 0o777) === 0o600, 'owner.json must be a private regular file')
  assert.equal(ownerStat.uid, process.getuid())
  const ownerStatIdentity = { dev: ownerStat.dev, ino: ownerStat.ino, uid: ownerStat.uid }
  if (ownerFileIdentity) assert.deepEqual(ownerStatIdentity, ownerFileIdentity, 'owner.json identity changed')
  else ownerFileIdentity = ownerStatIdentity
  const owner = parseJson(readFileSync(ownerPath))
  for (const key of ['dev', 'ino', 'uid', 'head']) assert.ok(Object.hasOwn(owner, key), `owner.json is missing ${key}`)
  assert.deepEqual({ dev: stat.dev, ino: stat.ino, uid: stat.uid, head: currentHead() }, {
    dev: owner.dev, ino: owner.ino, uid: owner.uid, head: owner.head,
  }, 'Build root owner identity, user, or HEAD changed')
  return { path: canonical, dev: stat.dev, ino: stat.ino, uid: stat.uid, head: owner.head }
}
const assertWorkIdentity = expected => assert.deepEqual(workIdentity(), expected, 'Owned build root changed')
const readOwned = (name, expected) => {
  assertWorkIdentity(expected)
  const path = join(work, name)
  const stat = lstatSync(path)
  assert.ok(stat.isFile() && !stat.isSymbolicLink(), `Expected a regular receipt: ${name}`)
  return parseJson(readFileSync(path))
}
const saveOwned = (name, value, expected) => {
  assertWorkIdentity(expected)
  const path = join(work, name)
  writeFileSync(path, JSON.stringify(value) + '\n', { flag: 'wx', mode: 0o600 })
  const stat = lstatSync(path)
  assert.ok(stat.isFile() && !stat.isSymbolicLink() && stat.uid === process.getuid() && (stat.mode & 0o077) === 0)
  assertWorkIdentity(expected)
  return pinFile(path, name)
}

function tree(root) {
  const output = []
  const visit = path => {
    const stat = lstatSync(path)
    if (stat.isSymbolicLink()) output.push({ path, symlink: readlinkSync(path), mode: stat.mode })
    else if (stat.isFile()) output.push({ ...pinFile(path), path, mode: stat.mode })
    else {
      assert.ok(stat.isDirectory(), `Unexpected filesystem entry: ${path}`)
      output.push({ path, directory: true, mode: stat.mode })
      for (const name of readdirSync(path).sort()) visit(join(path, name))
    }
  }
  visit(root)
  return output
}

function sourceInputs() {
  const ledgerRelative = relative(repo, ledgerPath)
  const ledgerPin = pinFile(ledgerPath, ledgerRelative)
  assert.equal(ledgerPin.sha256, '71b70cc0bcfebc71fb6b33a070dc00a96b62e00f6d68a96bca8522530e6f0482', 'Require the published current CPU ledger')
  const ledgerBytes = readFileSync(ledgerPath)
  assert.equal(sha256(ledgerBytes), ledgerPin.sha256, 'Compatibility ledger SHA-256 changed while pinning parsed bytes')
  const ledger = parseJson(ledgerBytes)
  assert.ok(Array.isArray(ledger.sourcePins), 'Latest versioned compatibility ledger has no sourcePins')
  const tracked = execFileSync('git', ['ls-files', '-z', '--', 'src', 'plugins', 'scripts', 'tests', 'web', 'assets', 'bin', 'package.json', 'pnpm-lock.yaml', 'dsh-source.json', 'cordis.patch.yml', 'tsconfig.json', 'THIRD_PARTY_NOTICES.md', 'LICENSE'], { cwd: repo, encoding: 'utf8' })
    .split('\0').filter(Boolean)
  const sourcePinPaths = ledger.sourcePins.map(pin => {
    assert.ok(typeof pin.path === 'string' && pin.path.length > 0 && !pin.path.startsWith('/'), 'Source pin path must be repository-relative')
    assert.ok(typeof pin.sha256 === 'string' && /^[0-9a-f]{64}$/u.test(pin.sha256), 'Source pin SHA-256 must be lowercase 64-hex')
    const absolute = resolve(repo, pin.path)
    assert.ok(absolute.startsWith(repo + '/'), 'Source pin path must stay inside the repository')
    return pin.path
  })
  const paths = new Set([
    ...sourcePinPaths, ...tracked, ledgerRelative,
    'plugins/tocktutor/build-manifest.json', 'tests/desktop-package-notices.test.ts', 'tests/stage-dsh.test.ts',
    'src/launcher-command-aliases.ts', 'src/launcher-user-raycast-command-aliases.ts',
    'src/user-raycast-command-alias-contract.ts', 'tests/launcher-command-aliases.test.ts',
    'tests/launcher-user-raycast-command-alias-renderer.test.ts', 'tests/user-raycast-command-alias-contract.test.ts',
    'node_modules/typescript/bin/tsc', 'node_modules/typescript/lib/tsc.js', 'node_modules/typescript/lib/_tsc.js',
    'node_modules/typescript/lib/typescript.js', 'node_modules/typescript/package.json',
    '.stage/node-runtime/bin/node',
  ])
  const input = [...paths].sort().map(path => {
    const stat = lstatSync(join(repo, path))
    if (stat.isSymbolicLink()) return { path, symlink: readlinkSync(join(repo, path)), mode: stat.mode }
    if (stat.isDirectory()) return { path, kind: 'Directory', scope: 'Submodule identity is supplied by Git/build manifests', mode: stat.mode }
    return pinFile(join(repo, path), path)
  })
  input.push(...[driverPath, supervisorPath, custodyPath, projectionPath, archivePath, ...policyPaths].map(path => pinFile(path, `external:${path}`)))
  const measuredLedger = input.find(entry => entry.path === ledgerRelative)
  assert.ok(measuredLedger && typeof measuredLedger.sha256 === 'string', 'Compatibility ledger must resolve to a regular file')
  assert.equal(measuredLedger.sha256, ledgerPin.sha256, 'Compatibility ledger SHA-256 changed during input measurement')
  for (const pin of ledger.sourcePins) {
    const measured = input.find(entry => entry.path === pin.path)
    assert.ok(measured && typeof measured.sha256 === 'string', `Source pin must resolve to a regular file: ${pin.path}`)
    assert.equal(measured.sha256, pin.sha256, `Source pin SHA-256 mismatch: ${pin.path}`)
  }
  return input.sort((left, right) => left.path.localeCompare(right.path))
}

function checks(owner) {
  assert.equal(currentHead(), owner.head)
  assert.equal(git('status', '--porcelain', '--untracked-files=all'), '', 'Repository must be clean')
  assert.equal(git('diff', '--cached', '--name-only'), '', 'Git index must be clean')
  assert.equal(process.platform, 'darwin')
  assert.equal(process.version, 'v24.20.0')
  assert.equal(realpathSync(process.execPath), realpathSync(nodePath), 'Driver must run on the pinned staged Node')
  assert.ok(!process.env.DSH_SOURCE, 'DSH_SOURCE overrides are not admitted')
  assert.deepEqual(pinFile(nodePath, '.stage/node-runtime/bin/node'), {
    path: '.stage/node-runtime/bin/node', bytes: 121911744,
    sha256: nodeSha256, mode: lstatSync(nodePath).mode,
  })
  const source = parseJson(readFileSync(join(repo, 'dsh-source.json')))
  assert.equal(source.source, 'npm'); assert.equal(source.version, '0.1.2-rc.1'); assert.equal(source.packageManager, 'pnpm@11.20.0')
  assert.equal(readFileSync(join(repo, '.stage/dsh-runtime/.tockteam-dsh-source'), 'utf8'), `npm:${source.version}:${source.integrity}\n`)
  assert.equal(parseJson(readFileSync(join(repo, '.stage/dsh-runtime/package.json'))).version, source.version)
  assert.ok(existsSync(join(repo, '.stage/dsh-runtime/lib/bin.js')))
  assert.equal(parseJson(readFileSync(join(repo, 'node_modules/typescript/package.json'))).version, '6.0.3')
  for (const path of ['dist', '.stage']) {
    const stat = lstatSync(join(repo, path))
    assert.ok(stat.isDirectory() && !stat.isSymbolicLink())
    assert.equal(stat.uid, process.getuid())
  }
}


const projectionPath = '/Users/taowang/Documents/Codex/2026-10-31/read/work/current-compatibility-package-projection.mjs'
const sha = sha256
const require = createRequire(join(repo, 'package.json'))
const builderEntry = createRequire(require.resolve('electron-builder')).resolve('app-builder-lib')
const utilEntry = createRequire(builderEntry).resolve('builder-util')
const policyPaths = [require.resolve('electron-builder'), builderEntry, utilEntry,
  join(dirname(builderEntry), 'platformPackager.js'), join(dirname(builderEntry), 'fileMatcher.js'),
  join(dirname(utilEntry), 'fs.js'), join(dirname(builderEntry), 'electron/ElectronFramework.js'),
  realpathSync(join(repo, 'node_modules/pnpm/package.json')), realpathSync(join(repo, 'node_modules/pnpm/bin/pnpm.cjs')),
  require.resolve('electron/package.json')]
const pin = path => { const { mode, ...value } = pinFile(path); return value }
const read = path => parseJson(readFileSync(path))
const rebase = (path, target) => tree(path).map(row => ({ ...row, path: posix.join(target, posix.relative(path, row.path)) }))
const rebased = rebase
const originalHome = process.env.HOME
assert.ok(originalHome && originalHome.startsWith('/'), 'Preserve the current HOME')

function runSaved(name, command, args, env = process.env, timeout = undefined) {
  const stdout = join(work, name + '.stdout'), stderr = join(work, name + '.stderr')
  let out, err, result
  try {
    assertWorkIdentity(ownerIdentity)
    out = fs.openSync(stdout, 'wx', 0o600); err = fs.openSync(stderr, 'wx', 0o600)
    result = spawnSync(command, args, { cwd: repo, env, shell: false, stdio: ['ignore', out, err], timeout })
  } finally {
    if (out !== undefined) fs.closeSync(out)
    if (err !== undefined) fs.closeSync(err)
  }
  const raw = { stdout: pinFile(stdout), stderr: pinFile(stderr) }
  saveOwned(name + '-command.json', { command, args, code: result.status, signal: result.signal, error: result.error?.message, raw }, ownerIdentity)
  if (result.error) throw result.error
  assert.equal(result.status, 0, name + ' failed; original stdout/stderr retained')
  assert.equal(result.signal, null)
  assert.ok(raw.stdout.bytes <= 32 * 1024 * 1024 && raw.stderr.bytes <= 32 * 1024 * 1024, 'Package command output exceeded its read bound')
  return { ...raw, text: readFileSync(stdout, 'utf8'), errorText: readFileSync(stderr, 'utf8') }
}

function reconcilePackage(packageRoot, result, before) {
  const buildRoot = work, resultPath = join(packageRoot, 'result.json'), resultPin = pin(resultPath)
  const expectedHead = owner.head
  const sourceReceipts = { before: pin(join(work, 'before.json')) }
  const sourcePin = pin(import.meta.filename)
  const creatorInputPin = pin(join(packageRoot, 'inputs.json')), creator = read(creatorInputPin.path)
  const manifest = read(join(repo, 'package.json')), built = baseline, after = baseline
  assert.equal(creator.revision, owner.head)
  for (const input of creator.inputs) assert.deepEqual(pin(input.path), input)
  assert.equal(result.adHoc, true); assert.equal(result.notarized, false)
  assert.equal(result.inspection.node.executed, false)
  const verifyRecordedInputs = () => assert.deepEqual(sourceInputs(), before.inputs, 'Current source and proof inputs changed')
  verifyRecordedInputs()
  assert.deepEqual(fingerprintMacBundle(result.privateApp), result.bundle)
  const shared = { dist: compare(tree('dist'), baseline.dist, 'shared dist'), stage: compare(tree('.stage'), baseline.stage, 'shared stage') }
  const privateStage = compare(rebased(join(packageRoot, 'stage'), '.stage'), after.stage, 'private copied stage')
  const deploy = compare(rebased(join(packageRoot, 'deploy-source/dist'), 'dist'), built.dist, 'complete deploy-source dist')
  const npmPatterns = manifest.files.filter(path => path.startsWith('dist/'))
  assert.equal(manifest.main, 'dist/main.js')
  const mandatory = [manifest.main, 'dist/preload.cjs', 'dist/splash.html']
  const npmExpected = project(built.dist, npmPatterns, mandatory)
  const appInput = compare(rebased(join(packageRoot, 'app-input/dist'), 'dist'), npmExpected, 'declared npm projection')
  const appManifest = read(join(packageRoot, 'app-input/package.json'))
  assert.deepEqual(appManifest.files, manifest.files)
  assert.equal(appManifest.main, manifest.main)
  assert.equal(appManifest.version, manifest.version)
  assert.deepEqual(creator.config.files, manifest.build.files)
  assert.deepEqual(creator.config.asarUnpack, manifest.build.asarUnpack)
  const shippedPatterns = creator.config.files.filter(path => path.startsWith('dist/'))
  const shipped = project(built.dist, shippedPatterns).filter(entry => entry.sha256)
  const archivePath = result.inspection.appPath, archive = fs.readFileSync(archivePath)
  assert.ok(archive.length >= 16)
  const headerSize = archive.readUInt32LE(4), jsonLength = archive.readUInt32LE(12)
  assert.ok(headerSize >= 8 && headerSize <= 64 * 1024 * 1024 && headerSize + 8 <= archive.length)
  assert.ok(jsonLength >= 2 && jsonLength <= headerSize - 8)
  const header = JSON.parse(archive.subarray(16, 16 + jsonLength).toString('utf8'))
  const archiveFiles = new Map()
  const walkHeader = (node, prefix = '') => {
    assert.ok(node && typeof node.files === 'object' && !Array.isArray(node.files))
    for (const [name, entry] of Object.entries(node.files)) {
      assert.ok(name !== '.' && name !== '..' && !name.includes('/') && !name.includes('\\'))
      const path = prefix ? prefix + '/' + name : name
      if (entry.files) walkHeader(entry, path)
      else archiveFiles.set(path, entry)
    }
  }
  walkHeader({ files: { dist: header.files.dist } })
  assert.deepEqual([...archiveFiles.keys()].sort(), shipped.map(entry => entry.path).sort())
  const unpack = matcher(creator.config.asarUnpack), packagedFiles = []
  for (const expected of shipped) {
    const entry = archiveFiles.get(expected.path)
    assert.ok(entry && !entry.files && !entry.link)
    assert.equal(entry.size, expected.bytes)
    assert.equal(Boolean(entry.unpacked), unpack(expected.path), expected.path + ': unpack policy')
    let bytes
    if (entry.unpacked) {
      const path = join(archivePath + '.unpacked', expected.path), stat = fs.lstatSync(path)
      assert.ok(stat.isFile() && !stat.isSymbolicLink())
      assert.equal(stat.mode & 0o777, expected.mode & 0o777)
      bytes = fs.readFileSync(path)
    } else {
      const offset = Number(entry.offset)
      assert.ok(Number.isSafeInteger(offset) && offset >= 0 && 8 + headerSize + offset + entry.size <= archive.length)
      bytes = archive.subarray(8 + headerSize + offset, 8 + headerSize + offset + entry.size)
    }
    assert.equal(bytes.length, expected.bytes)
    assert.equal(sha(bytes), expected.sha256, expected.path)
    packagedFiles.push({ ...expected, unpacked: Boolean(entry.unpacked) })
  }
  const unpacked = rebased(archivePath + '.unpacked/dist', 'dist')
  compare(unpacked, project(project(built.dist, shippedPatterns), creator.config.asarUnpack), 'exact physical unpacked tree')
  const resources = join(result.privateApp, 'Contents/Resources'), extraResources = []
  const configuredResources = manifest.build.extraResources.map(resource => ({ ...resource,
    from: resource.from === '.stage' ? join(packageRoot, 'stage') : posix.resolve(repo, resource.from) }))
  assert.deepEqual(creator.config.extraResources, configuredResources)
  assert.equal(configuredResources.length, 5)
  const require = createRequire(join(repo, 'package.json'))
  const builderEntry = createRequire(require.resolve('electron-builder')).resolve('app-builder-lib')
  const utilEntry = createRequire(builderEntry).resolve('builder-util')
  const policyFiles = [
    [join(dirname(builderEntry), 'platformPackager.js'), '70cfafee4176a4931ee839159f2b6f9c3a15a20e32c520a7c43cbe17e57697bd'],
    [join(dirname(builderEntry), 'fileMatcher.js'), 'fb3f2039238d502a84eb1a465c77e14115d79c64d0069a30dc6cd65409e28c10'],
    [join(dirname(utilEntry), 'fs.js'), '69c433388691bb4dde009f5d50f9650aeaa600ce4d8340c971ac3de98d6afa51'],
  ].map(([path, expected]) => { const receipt = pin(path); assert.equal(receipt.sha256, expected); return receipt })
  assert.ok(fs.readFileSync(policyFiles[2].path, 'utf8').includes('if (name === ".DS_Store" || name === ".gitkeep")'))
  const omittedMarkerPath = '.stage/node-runtime/lib/node_modules/pnpm/dist/node_modules/undici/lib/llhttp/.gitkeep'
  const omittedMarker = after.stage.find(entry => entry.path === omittedMarkerPath)
  assert.ok(omittedMarker && !omittedMarker.directory && !omittedMarker.symlink)
  assert.equal(omittedMarker.bytes, 0)
  assert.equal(omittedMarker.mode, 33188)
  assert.equal(omittedMarker.sha256, sha(Buffer.alloc(0)))
  for (const name of ['dsh-runtime', 'node-runtime']) {
    const expected = after.stage.filter(entry => (entry.path === '.stage/' + name || entry.path.startsWith('.stage/' + name + '/')) && entry.path !== omittedMarkerPath)
    extraResources.push(compare(rebased(join(resources, name), '.stage/' + name), expected, 'packaged ' + name))
  }
  for (const [source, target] of [['assets/icons/512x512.png', 'tockteam-desktop.png'], ['dist/tockteam.js', 'lib/tockteam/cli.js'], ['dist/release-package.json', 'lib/tockteam/package.json'], ['bin/tockteam', 'bin/tockteam'], ['bin/tockteam.cmd', 'bin/tockteam.cmd']]) {
    const expected = pin(source), actual = pin(join(resources, target))
    assert.equal(actual.sha256, expected.sha256)
    assert.equal(actual.bytes, expected.bytes)
    assert.equal(fs.lstatSync(actual.path).mode & 0o111, fs.lstatSync(source).mode & 0o111)
    extraResources.push({ source: expected, target: actual })
  }
  execFileSync('/usr/bin/codesign', ['--verify', '--deep', '--strict', result.privateApp], { timeout: 60000 })
  assert.deepEqual(fingerprintMacBundle(result.privateApp), result.bundle)
  compare(tree('dist'), after.dist, 'final shared dist')
  compare(tree('.stage'), after.stage, 'final shared stage')
  verifyRecordedInputs()
  for (const input of creator.inputs) assert.deepEqual(pin(input.path), input)
  for (const policy of policyFiles) assert.deepEqual(pin(policy.path), policy)
  for (const [name, receipt] of Object.entries(sourceReceipts)) assert.deepEqual(pin(join(buildRoot, name + '.json')), receipt)
  assert.deepEqual(pin(resultPath), resultPin)
  assert.deepEqual(pin(import.meta.filename), sourcePin)
  assert.equal(git('rev-parse', 'HEAD'), expectedHead)
  assert.equal(git('status', '--porcelain=v1'), '')

  const signature = runSaved('package-signature', '/usr/bin/codesign', ['--display', '--verbose=4', result.privateApp], process.env, 60000)
  assert.match(signature.text + signature.errorText, /Signature=adhoc/u)
  assert.doesNotMatch(signature.text + signature.errorText, /^Authority=/mu)
  assert.deepEqual(fingerprintMacBundle(result.privateApp), result.bundle)
  return { schemaVersion: 1, admissionPassed: true, selfTests: selfTest(), sourcePin, sourceReceipts,
    sharedBindings: shared, privateStage, completeDeploySource: deploy, appInput, npmPatterns, mandatory,
    omittedNpmEntries: baseline.dist.filter(entry => !npmExpected.some(selected => selected.path === entry.path)),
    shippedPatterns, packagedFiles, shippedFiles: packagedFiles.length,
    physicalUnpackedFiles: unpacked.filter(entry => entry.sha256).length, extraResources,
    explicitResourceExclusion: { source: omittedMarker, policyFiles,
      reason: 'The pinned copy policy omits this exact zero-byte .gitkeep marker; all other runtime entries compare strictly.' },
    creatorInputs: creatorInputPin, packageResult: resultPin,
    signature: { stdout: signature.stdout, stderr: signature.stderr, adHoc: true },
    packageWork: packageRoot, privateApp: result.privateApp, bundle: result.bundle,
    launched: false, installed: false, addonLoaded: false, fullGoalComplete: false,
    dependencyTreeSealed: false, homePreserved: process.env.HOME === originalHome,
    deploymentNodeHome: 'The existing deployment helper gives the Node package-manager subprocess a private HOME; no Electron process is launched.' }
}

function createPackageEnvironment(base, privateRoot) {
  const env = { ...base }
  for (const key of Object.keys(env)) if (/^(?:(?:WIN_)?CSC_|APPLE_|NPM_|PNPM_)/iu.test(key) || /^(?:NODE_AUTH_TOKEN|YARN_NPM_AUTH_TOKEN|YARN_NPM_AUTH_IDENT)$/iu.test(key)) delete env[key]
  for (const key of ['NODE_OPTIONS', 'NODE_PATH', 'ELECTRON_RUN_AS_NODE', 'VITEST']) delete env[key]
  Object.assign(env, {
    USE_HARD_LINKS: 'false', DSH_DESKTOP_SIGN_IDENTITY: '-', CSC_IDENTITY_AUTO_DISCOVERY: 'false',
    PNPM_CONFIG_IGNORE_SCRIPTS: 'true', PNPM_CONFIG_MANAGE_PACKAGE_MANAGER_VERSIONS: 'false',
    PNPM_CONFIG_VERIFY_DEPS_BEFORE_RUN: 'false', pnpm_config_verify_deps_before_run: 'false',
    PNPM_CONFIG_IGNORE_PNPMFILE: 'true', PNPM_CONFIG_UPDATE_NOTIFIER: 'false',
    NPM_CONFIG_REGISTRY: 'https://registry.npmjs.org/', PNPM_CONFIG_REGISTRY: 'https://registry.npmjs.org/',
    NPM_CONFIG_USERCONFIG: join(privateRoot, 'package.npmrc'), NPM_CONFIG_GLOBALCONFIG: join(privateRoot, 'package-global.npmrc'),
    PNPM_CONFIG_USERCONFIG: join(privateRoot, 'package.npmrc'), PNPM_CONFIG_GLOBALCONFIG: join(privateRoot, 'package-global.npmrc'),
    NPM_CONFIG_CACHE: join(privateRoot, 'package-npm-cache'), PNPM_CONFIG_STORE_DIR: join(privateRoot, 'package-pnpm-store'),
  })
  return env
}

function checkPreflight(currentElectron) {
  const preflightPath = '/Users/taowang/Documents/Codex/2026-10-31/read/work/current-compatibility-package-v3-pre-owner-check.json'
  assert.deepEqual(pinFile(preflightPath), owner.preflight, 'Fresh owner must bind the exact pre-owner receipt')
  const preflight = read(preflightPath)
  assert.equal(preflight.head, owner.head)
  assert.equal(preflight.baselineRawSha256, '31ff7d3dc38a4b2bd98d58fae2ce882e77bcbd1afcbe5ce618698dae6c8d6035')
  assert.ok(Array.isArray(preflight.proofPins) && preflight.proofPins.length >= 10)
  for (const pinned of preflight.proofPins) assert.deepEqual(pinFile(pinned.path), pinned, 'A pre-owner proof/tool pin changed')
  assert.equal(currentElectron.length, preflight.electron.entries)
  assert.equal(sha256(JSON.stringify(currentElectron)), preflight.electron.treeSha256, 'Local Electron input changed after pre-owner admission')
}

const phase = process.argv[2]
assert.ok(['before', 'package', 'after'].includes(phase), 'Expected before, package, or after')
const ownerIdentity = workIdentity(), owner = read(ownerPath)
assert.deepEqual(ownerIdentity, { path: work, dev: owner.dev, ino: owner.ino, uid: owner.uid, head: owner.head })
const archiveBytes = readFileSync(archivePath)
assert.equal(sha256(archiveBytes), archiveSha256)
const baseline = parseJson(gunzipSync(archiveBytes))
assert.equal(baseline.head, '58487e51e68ecf62b6018b7b33633049b0b52874')
assert.equal(baseline.inputs.length, 3111); assert.equal(baseline.dist.length, 225); assert.equal(baseline.stage.length, 292383)
checks(owner)
const currentInputs = sourceInputs(), currentDist = tree('dist'), currentStage = tree('.stage')
const currentNode = pinFile(nodePath, '.stage/node-runtime/bin/node'), currentElectron = tree('node_modules/electron/dist')
assert.deepEqual(currentDist, baseline.dist, 'Generated dist differs from the exact completed current CPU build')
assert.deepEqual(currentStage, baseline.stage, 'Complete shared stage differs from the completed current CPU build')
assert.deepEqual(currentNode, baseline.node)
const inputMap = new Map(currentInputs.map(row => [row.path, row]))
for (const row of baseline.inputs) if (!row.path.startsWith('external:') && row.path !== '.beads/reports/2026-10-31-raycast-compatibility-reconciliation/compatibility-ledger.json') {
  assert.deepEqual(inputMap.get(row.path), row, 'CPU source input changed: ' + row.path)
}
checkPreflight(currentElectron)
const sourceSet = { inputs: currentInputs, dist: currentDist, stage: currentStage, node: currentNode, electron: currentElectron }
if (phase === 'before') {
  for (const name of ['before.json', 'package-admission.json', 'package.json', 'after.json', 'package-creator.stdout', 'package-creator.stderr']) assert.equal(existsSync(join(work, name)), false, 'Fresh receipt exists: ' + name)
  saveOwned('before.json', { phase, createdAt: new Date().toISOString(), head: owner.head, sourceBuildHead: baseline.head, ...sourceSet }, ownerIdentity)
  console.log(JSON.stringify({ phase, inputs: currentInputs.length, distEntries: currentDist.length, stageEntries: currentStage.length, electronEntries: currentElectron.length, baselineMatched: true }))
} else {
  const before = readOwned('before.json', ownerIdentity)
  assert.deepEqual(sourceSet, { inputs: before.inputs, dist: before.dist, stage: before.stage, node: before.node, electron: before.electron })
  if (phase === 'package') {
    saveOwned('package-admission.json', { head: owner.head, admittedAt: new Date().toISOString(), before: pinFile(join(work, 'before.json')) }, ownerIdentity)
    const packageConfigPaths = [join(work, 'package.npmrc'), join(work, 'package-global.npmrc')]
    for (const path of packageConfigPaths) fs.writeFileSync(path, '', { flag: 'wx', mode: 0o600 })
    const packageConfigPins = packageConfigPaths.map(path => pinFile(path))
    const env = createPackageEnvironment(process.env, work)
    assert.equal(env.HOME, originalHome)
    const raw = runSaved('package-creator', nodePath, [join(repo, 'scripts/raycast-private-mac-package.mjs')], env)
    const events = raw.text.split(/\r?\n/u).flatMap(line => { try { const value = JSON.parse(line); return value && typeof value === 'object' ? [value] : [] } catch { return [] } })
    const readyEvents = events.filter(value => value.phase === 'package-ready')
    assert.equal(readyEvents.length, 1)
    const ready = readyEvents[0], packageRoot = realpathSync(ready.work), packageStat = lstatSync(packageRoot)
    assert.equal(packageRoot, ready.work); assert.equal(dirname(packageRoot), join(repo, '.cache'))
    assert.match(basename(packageRoot), /^raycast-private-mac-package\.noindex-[A-Za-z0-9]+$/u)
    assert.ok(packageStat.isDirectory() && !packageStat.isSymbolicLink() && packageStat.uid === process.getuid() && (packageStat.mode & 0o777) === 0o700)
    assert.equal(ready.result, join(packageRoot, 'result.json'))
    const result = read(ready.result)
    assert.equal(result.work, packageRoot); assert.equal(result.built, true); assert.equal(result.launched, false); assert.equal(result.installed, false); assert.equal(result.homePreserved, true)
    assert.equal(realpathSync(result.privateApp), result.privateApp)
    assert.ok(result.privateApp.startsWith(packageRoot + '/') && result.privateApp.endsWith('.app'))
    const proof = reconcilePackage(packageRoot, result, before)
    for (const pinned of packageConfigPins) assert.deepEqual(pinFile(pinned.path), pinned)
    checks(owner); assert.deepEqual(sourceInputs(), before.inputs)
    assert.deepEqual(tree('dist'), before.dist); assert.deepEqual(tree('.stage'), before.stage)
    const finalElectron = tree('node_modules/electron/dist')
    assert.deepEqual(finalElectron, before.electron)
    checkPreflight(finalElectron)
    assert.equal(process.env.HOME, originalHome)
    saveOwned('package.json', { phase, completedAt: new Date().toISOString(), head: owner.head, sourceBuildHead: baseline.head,
      inputs: before.inputs, sharedDistUnchanged: true, sharedStageUnchanged: true, electronInputUnchanged: true,
      node: currentNode, creatorRaw: { stdout: raw.stdout, stderr: raw.stderr },
      packageConfiguration: { registry: env.NPM_CONFIG_REGISTRY, configFiles: packageConfigPins, privateCacheAndStore: true, ambientRegistryAuthAndNodePreloadsRemoved: true }, ...proof }, ownerIdentity)
    console.log(JSON.stringify({ phase, packageWork: packageRoot, built: true, staticAdmission: true, launched: false, installed: false, bundle: result.bundle }))
  } else {
    const packaged = readOwned('package.json', ownerIdentity)
    assert.equal(packaged.admissionPassed, true); assert.equal(packaged.launched, false); assert.equal(packaged.installed, false)
    assert.deepEqual(fingerprintMacBundle(packaged.privateApp), packaged.bundle)
    for (const pinned of packaged.packageConfiguration.configFiles) assert.deepEqual(pinFile(pinned.path), pinned)
    saveOwned('after.json', { phase, completedAt: new Date().toISOString(), head: owner.head, sourceBuildHead: baseline.head,
      ...sourceSet, packageReceipt: pinFile(join(work, 'package.json')), packageBundleUnchanged: true, launched: false, installed: false }, ownerIdentity)
    console.log(JSON.stringify({ phase, inputs: currentInputs.length, distEntries: currentDist.length, stageEntries: currentStage.length, electronEntries: currentElectron.length, packageBundleUnchanged: true }))
  }
}
