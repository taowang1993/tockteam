import assert from 'node:assert/strict'
import fs from 'node:fs'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { dirname, join, posix } from 'node:path'
import { fingerprintMacBundle } from '/Users/taowang/projects/tockteam/scripts/raycast-private-bundle.mjs'

const repo = '/Users/taowang/projects/tockteam'
const buildRoot = join(repo, '.cache/raycast-build-menu-snapshot-20261030.noindex')
const packageRoot = join(repo, '.cache/raycast-private-mac-package.noindex-FmYNHg')
const expectedHead = '2a431c53bad265363fb6fae7272794ead3a17e41'
const output = join(buildRoot, 'package-reconciliation.json')
const sha = bytes => createHash('sha256').update(bytes).digest('hex')
const read = path => JSON.parse(fs.readFileSync(path, 'utf8'))
const pin = path => { const bytes = fs.readFileSync(path); return { path, bytes: bytes.length, sha256: sha(bytes) } }
const git = (...args) => execFileSync('/usr/bin/git', args, { cwd: repo, encoding: 'utf8' }).trim()

function tree(path) {
  const result = []
  const visit = path => {
    const stat = fs.lstatSync(path)
    if (stat.isSymbolicLink()) result.push({ path, symlink: fs.readlinkSync(path), mode: stat.mode })
    else if (stat.isFile()) result.push({ ...pin(path), mode: stat.mode })
    else {
      assert.ok(stat.isDirectory(), path)
      result.push({ path, directory: true, mode: stat.mode })
      for (const name of fs.readdirSync(path).sort()) visit(join(path, name))
    }
  }
  visit(path)
  return result
}
const rebased = (path, target) => tree(path).map(entry => ({ ...entry, path: posix.join(target, posix.relative(path, entry.path)) }))
function compare(actual, expected, label) {
  const previous = new Map(expected.map(entry => [entry.path, entry]))
  const current = new Map(actual.map(entry => [entry.path, entry]))
  assert.equal(current.size, actual.length, label + ': duplicate actual path')
  assert.equal(previous.size, expected.length, label + ': duplicate expected path')
  const differences = []
  for (const path of new Set([...previous.keys(), ...current.keys()])) {
    if (!current.has(path)) differences.push({ path, change: 'missing' })
    else if (!previous.has(path)) differences.push({ path, change: 'extra' })
    else if (!Object.keys(current.get(path)).every(key => Object.hasOwn(previous.get(path), key))
      || Object.keys(current.get(path)).length !== Object.keys(previous.get(path)).length
      || Object.entries(current.get(path)).some(([key, value]) => previous.get(path)[key] !== value)) differences.push({ path, change: 'changed' })
  }
  assert.equal(differences.length, 0, label + ': ' + JSON.stringify(differences.slice(0, 20)))
  return { label, entries: actual.length, files: actual.filter(entry => entry.sha256).length,
    bytes: actual.reduce((sum, entry) => sum + (entry.bytes ?? 0), 0), treeSha256: sha(JSON.stringify(actual)) }
}
function matcher(patterns) {
  assert.ok(Array.isArray(patterns) && patterns.length > 0)
  const selectors = patterns.map(pattern => {
    assert.equal(typeof pattern, 'string')
    assert.ok(pattern.length > 0 && !pattern.startsWith('/') && !pattern.includes('\\') && !pattern.includes('\0'))
    const suffix = pattern.endsWith('/**/*') ? '/**/*' : pattern.endsWith('/**') ? '/**' : ''
    const value = suffix ? pattern.slice(0, -suffix.length) : pattern
    assert.equal(posix.normalize(value), value)
    assert.ok(!value.startsWith('../') && value !== '..' && !/[?*\[\]{}!]/u.test(value), 'Unsupported selector: ' + pattern)
    return { value, recursive: suffix !== '' }
  })
  return path => selectors.some(selector => selector.recursive ? path.startsWith(selector.value + '/') : path === selector.value)
}
function project(entries, patterns, mandatory = []) {
  const selected = matcher([...patterns, ...mandatory])
  const files = entries.filter(entry => !entry.directory && selected(entry.path))
  for (const path of mandatory) assert.ok(files.some(entry => entry.path === path), 'Missing mandatory build path: ' + path)
  const paths = new Set(files.map(entry => entry.path))
  for (const entry of files) for (let parent = posix.dirname(entry.path); parent !== '.'; parent = posix.dirname(parent)) paths.add(parent)
  return entries.filter(entry => paths.has(entry.path))
}
function selfTest() {
  const entries = [{ path: 'dist', directory: true, mode: 16877 },
    { path: 'dist/main.js', bytes: 1, sha256: 'a', mode: 33188 },
    { path: 'dist/main.js.map', bytes: 2, sha256: 'b', mode: 33188 },
    { path: 'dist/sub', directory: true, mode: 16877 },
    { path: 'dist/sub/a.js', bytes: 3, sha256: 'c', mode: 33188 }]
  const expected = project(entries, ['dist/sub/**'], ['dist/main.js'])
  assert.deepEqual(expected.map(entry => entry.path), ['dist', 'dist/main.js', 'dist/sub', 'dist/sub/a.js'])
  compare(expected, expected, 'valid projection')
  assert.throws(() => compare(entries, expected, 'unselected extra'))
  assert.throws(() => compare(expected.filter(entry => entry.path !== 'dist/main.js'), expected, 'missing main'))
  for (const patch of [{ sha256: 'wrong' }, { bytes: 2 }, { mode: 33261 }]) {
    assert.throws(() => compare(expected.map(entry => entry.path === 'dist/main.js' ? { ...entry, ...patch } : entry), expected, 'changed required file'))
  }
  assert.throws(() => project(entries, ['dist/*/x.js']))
  assert.throws(() => project(entries, ['../escape']))
  assert.throws(() => project(entries, ['dist/sub/**'], ['dist/absent.js']))
  assert.equal(matcher(['dsh-runtime/**/*'])('dsh-runtime/lib/bin.js'), true)
  assert.deepEqual(project(entries, ['dist/main.js.map'], ['dist/main.js']).map(entry => entry.path), ['dist', 'dist/main.js', 'dist/main.js.map'])
  return { checks: 11, filesystemMutated: false }
}

assert.equal(process.argv.length, 3)
assert.ok(['--self-test', '--admit'].includes(process.argv[2]))
if (process.argv[2] === '--self-test') {
  console.log(JSON.stringify(selfTest()))
} else {
  process.chdir(repo)
  assert.equal(process.env.HOME, '/Users/taowang')
  assert.equal(fs.realpathSync(process.execPath), fs.realpathSync(join(repo, '.stage/node-runtime/bin/node')))
  assert.equal(pin(process.execPath).sha256, '9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a')
  assert.equal(git('rev-parse', 'HEAD'), expectedHead)
  assert.equal(git('status', '--porcelain=v1'), '')
  assert.equal(fs.existsSync(output), false)
  const sourcePin = pin(import.meta.filename)
  const sourceReceipts = Object.fromEntries(['before', 'build1', 'after'].map(name => [name, pin(join(buildRoot, name + '.json'))]))
  assert.equal(sourceReceipts.after.sha256, 'c5af37f957584de998344fb301866a68901e44a822a2e8a2ed5deefb3d77e6dc')
  assert.equal(sourceReceipts.build1.sha256, '67ebbe7f4d5d3c6cc60d6527eb1c1861ce692525b4d5cba6ee02aa24391db484')
  const after = read(sourceReceipts.after.path), built = read(sourceReceipts.build1.path), manifest = read('package.json')
  assert.equal(after.head, expectedHead)
  assert.equal(built.head, expectedHead)
  assert.deepEqual(after.inputs, built.inputs)
  assert.deepEqual(after.dist, built.dist)
  const resultPath = join(packageRoot, 'result.json'), resultPin = pin(resultPath), result = read(resultPath)
  assert.equal(resultPin.sha256, 'f4f0f4ba27d421dc436eb29a77472ed61df7a6afc323de1971e57d9bdc26d141')
  const creatorInputPin = pin(join(packageRoot, 'inputs.json')), creator = read(creatorInputPin.path)
  assert.equal(creatorInputPin.sha256, 'da16c140289ae60cda418ca07ccf569b987d34d18ac8277a80a23b5ed66838a6')
  assert.equal(creator.revision, expectedHead)
  assert.equal(result.work, packageRoot)
  assert.equal(result.built, true)
  assert.equal(result.launched, false)
  assert.equal(result.installed, false)
  assert.equal(result.homePreserved, true)
  assert.equal(result.bundle.sha256, '9f0bc96cd159bcf15b150a8eee48adbd8e129286183fe6ea372a3c21de5caf5f')
  for (const input of creator.inputs) assert.deepEqual(pin(input.path), input)
  const verifyRecordedInputs = () => {
    for (const input of after.inputs) {
      const path = posix.isAbsolute(input.path) ? input.path : join(repo, input.path), stat = fs.lstatSync(path)
      if (input.symlink !== undefined) { assert.ok(stat.isSymbolicLink()); assert.equal(fs.readlinkSync(path), input.symlink) }
      else if (input.kind === 'Directory' || input.directory) assert.ok(stat.isDirectory() && !stat.isSymbolicLink())
      else { assert.ok(stat.isFile() && !stat.isSymbolicLink()); assert.equal(pin(path).sha256, input.sha256) }
      if (input.mode !== undefined) assert.equal(stat.mode, input.mode)
    }
  }
  verifyRecordedInputs()
  assert.deepEqual(fingerprintMacBundle(result.privateApp), result.bundle)
  const shared = { dist: compare(tree('dist'), after.dist, 'shared dist'), stage: compare(tree('.stage'), after.stage, 'shared stage') }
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
  const failedAttempt = read(join(buildRoot, 'package-result.json'))
  assert.deepEqual(failedAttempt.terminal, { code: 1, signal: null })
  assert.equal(failedAttempt.processCleanupPassed, true)
  assert.equal(failedAttempt.childClosed, true)
  assert.deepEqual(failedAttempt.remainingOwned, [])
  assert.deepEqual(failedAttempt.unownedMarkerMatches, [])
  assert.equal(failedAttempt.cleanupPassed, false)
  const subsequentCleanup = read(join(buildRoot, 'package-tmp-cleanup.json'))
  assert.equal(subsequentCleanup.subsequentTemporaryCleanupPassed, true)
  try { fs.lstatSync(failedAttempt.tmp); assert.fail('Package temporary root should have been removed') }
  catch (error) { assert.equal(error.code, 'ENOENT') }
  const receipt = { schemaVersion: 1, head: expectedHead, productSourceCheckpoint: '46463044b552bffca25803f39b0f391f91db3a82',
    recordedAt: new Date().toISOString(), admissionPassed: true, sourcePin, selfTests: selfTest(), sourceReceipts,
    sharedBindings: shared, privateStage, completeDeploySource: deploy, appInput, npmPatterns, mandatory,
    omittedNpmEntries: built.dist.filter(entry => !npmExpected.some(selected => selected.path === entry.path)),
    shippedPatterns, packagedFiles, shippedFiles: packagedFiles.length, physicalUnpackedFiles: unpacked.filter(entry => entry.sha256).length, extraResources,
    explicitResourceExclusion: { source: omittedMarker, policyFiles, observedDuringReconciliation: true,
      reason: 'The extraResources copy route uses builder-util walk, which skips the basename .gitkeep before filtering. Only this exact source-verified zero-byte marker is omitted; every remaining runtime entry is checked strictly.' },
    creatorInputs: creatorInputPin, packageWork: packageRoot,
    packageResult: { path: resultPath, pin: resultPin, built: true, launched: false, installed: false, privateApp: result.privateApp, bundleFingerprint: result.bundle },
    originalWrapperFailure: pin(join(buildRoot, 'package-result.json')), originalPackageAttemptPassed: false,
    subsequentTemporaryCleanup: pin(join(buildRoot, 'package-tmp-cleanup.json')),
    qualifications: ['The original wrapper failure remains a failure. This read-only admission validates the existing artifact without rerunning packaging.',
      'Installed local build/test dependencies were not fully sealed at package execution. The three copy-policy modules are pinned during reconciliation; no reproducible or independent dependency provenance is claimed.',
      'This proves static copied/packaged bytes only. No app, native popup, physical input, real account or system installation occurred.'] }
  const receiptBytes = Buffer.from(JSON.stringify(receipt, null, 2) + '\n'), temporaryOutput = output + '.pending-' + process.pid
  fs.writeFileSync(temporaryOutput, receiptBytes, { flag: 'wx', mode: 0o600 })
  assert.deepEqual(fs.readFileSync(temporaryOutput), receiptBytes)
  const temporaryIdentity = fs.lstatSync(temporaryOutput)
  try {
    fs.linkSync(temporaryOutput, output)
    assert.deepEqual(fs.readFileSync(output), receiptBytes)
  } finally {
    const current = fs.lstatSync(temporaryOutput)
    assert.ok(current.isFile() && !current.isSymbolicLink())
    assert.equal(current.dev, temporaryIdentity.dev)
    assert.equal(current.ino, temporaryIdentity.ino)
    assert.deepEqual(fs.readFileSync(temporaryOutput), receiptBytes)
    fs.unlinkSync(temporaryOutput)
  }
  console.log(JSON.stringify({ output, sha256: pin(output).sha256, head: expectedHead, appInputFiles: appInput.files, shippedFiles: packagedFiles.length, physicalUnpackedFiles: unpacked.filter(entry => entry.sha256).length, extraResourcesVerified: true, admissionPassed: true, originalWrapperStillFailed: true }))
}
