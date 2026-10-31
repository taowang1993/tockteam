import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { gzipSync, gunzipSync } from 'node:zlib'

const repo = '/Users/taowang/projects/tockteam'
const work = '/Users/taowang/Documents/Codex/2026-10-31/read/work'
const sha = bytes => createHash('sha256').update(bytes).digest('hex')
const save = (path, bytes) => { writeFileSync(path, bytes, { flag: 'wx', mode: 0o600 }); assert.deepEqual(readFileSync(path), bytes) }
const packPath = join(work, 'current-compatibility-postbuild-pack.json.gz')
const packBytes = readFileSync(packPath)
assert.equal(sha(packBytes), '39e272859fe353e7ad45c7b405785bdb8d53ecb806ea359765fc4f2dc8053242')
const pack = JSON.parse(gunzipSync(packBytes))
const sharedPath = join(repo, pack.sharedStage.path)
const sharedBytes = readFileSync(sharedPath)
assert.equal(sha(sharedBytes), 'ea1397241c0077001ee7ae13f5385006161d2c73b627242d063067e4aa3297e4')
const shared = JSON.parse(gunzipSync(sharedBytes))
const afterRaw = Buffer.from(pack.snapshots.after.prefix + JSON.stringify(shared.stage) + pack.snapshots.after.suffix)
assert.equal(sha(afterRaw), '31ff7d3dc38a4b2bd98d58fae2ce882e77bcbd1afcbe5ce618698dae6c8d6035')
assert.equal(afterRaw.length, pack.snapshots.after.bytes)
const after = JSON.parse(afterRaw)
assert.equal(after.head, '58487e51e68ecf62b6018b7b33633049b0b52874')
assert.equal(after.inputs.length, 3111); assert.equal(after.dist.length, 225); assert.equal(after.stage.length, 292383)
assert.equal(after.dist.filter(row => row.sha256).length, 207)
assert.deepEqual(after.changedStage, []); assert.deepEqual(after.removedStage, [])
const baselinePath = join(work, 'current-compatibility-package-baseline.json.gz')
const baselineBytes = gzipSync(afterRaw, { level: 9 })
assert.deepEqual(gunzipSync(baselineBytes), afterRaw)
const basePath = join(work, 'current-compatibility-build-v2-driver.mjs')
const base = readFileSync(basePath, 'utf8')
assert.equal(sha(Buffer.from(base)), '1752a596c057350b8ef426f29844d2cd289c523109b53c4cdc285f97f831286c')
const driverPath = join(work, 'current-compatibility-package-driver.mjs')
const preparationPath = join(work, 'current-compatibility-package-driver-preparation.json')
for (const path of [baselinePath, driverPath, preparationPath]) assert.equal(existsSync(path), false, path + ' already exists')
const split = base.indexOf("const phase = process.argv[2]")
assert.ok(split > 0)
let prefix = base.slice(0, split)
const replacements = []
const replace = (from, to) => {
  assert.equal(prefix.split(from).length - 1, 1, 'Require exactly one replacement: ' + from)
  prefix = prefix.replace(from, to); replacements.push({ from, to })
}
replace("import { execFileSync } from 'node:child_process'", "import { execFileSync, spawnSync } from 'node:child_process'")
replace("import { basename, dirname, join, relative, resolve } from 'node:path'", "import { basename, dirname, join, posix, relative, resolve } from 'node:path'")
replace("const work = process.env.TOCKTEAM_CONTROLS_BUILD_ROOT", "const work = process.env.TOCKTEAM_RECONCILED_PACKAGE_ROOT")
replace("current-compatibility-build-v2-driver.mjs'", "current-compatibility-package-driver.mjs'")
replace("current-compatibility-build-v2-supervisor.mjs'", "current-compatibility-package-supervisor.mjs'")
replace("const archivePath = '" + join(work, 'current-compatibility-build-baseline.json.gz') + "'", "const archivePath = '" + baselinePath + "'")
replace("const archiveSha256 = '487b2523864c62a3a2ce535285ea3a4047b665f92600bf5349b3bb593fcee8df'", "const archiveSha256 = '" + sha(baselineBytes) + "'")
replace(".beads/reports/2026-10-31-raycast-compatibility-reconciliation/compatibility-ledger.json", ".beads/reports/2026-11-01-raycast-reconciled-source-mac-build/compatibility-ledger.json")
replace("TOCKTEAM_CONTROLS_BUILD_ROOT is required", "TOCKTEAM_RECONCILED_PACKAGE_ROOT is required")
replace("/^raycast-controls-build\\.noindex-", "/^raycast-reconciled-package\\.noindex-")
replace("const ledgerBytes = readFileSync(ledgerPath)", "assert.equal(ledgerPin.sha256, '71b70cc0bcfebc71fb6b33a070dc00a96b62e00f6d68a96bca8522530e6f0482', 'Require the published current CPU ledger')\n  const ledgerBytes = readFileSync(ledgerPath)")
replace("input.push(pinFile(driverPath, `external:${driverPath}`), pinFile(supervisorPath, `external:${supervisorPath}`), pinFile(custodyPath, `external:${custodyPath}`))", "input.push(...[driverPath, supervisorPath, custodyPath, projectionPath, archivePath, ...policyPaths].map(path => pinFile(path, `external:${path}`)))")

const oldReconcilerPath = join(repo, '.beads/reports/2026-10-30-raycast-menu-snapshot-mac-build/reconcile-menu-snapshot-package-20261030.mjs')
const oldReconciler = readFileSync(oldReconcilerPath, 'utf8')
const start = oldReconciler.indexOf('  const privateStage = compare(')
const end = oldReconciler.indexOf('  const failedAttempt = read(', start)
assert.ok(start > 0 && end > start)
const reconciliationSpan = oldReconciler.slice(start, end)
const imports = `import fs from 'node:fs'\nimport { createRequire } from 'node:module'\nimport { compare, matcher, project, selfTest } from './current-compatibility-package-projection.mjs'\nimport { fingerprintMacBundle } from '${repo}/scripts/raycast-private-bundle.mjs'\n`
const tail = `
const projectionPath = '${work}/current-compatibility-package-projection.mjs'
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
${reconciliationSpan}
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
    const env = { ...process.env, USE_HARD_LINKS: 'false', DSH_DESKTOP_SIGN_IDENTITY: '-' }
    for (const key of Object.keys(env)) if (/^(?:WIN_)?CSC_/u.test(key) || /^APPLE_(?:ID|APP_SPECIFIC_PASSWORD|TEAM_ID|API_KEY|API_KEY_ID|API_ISSUER)$/u.test(key)) delete env[key]
    delete env.VITEST; env.CSC_IDENTITY_AUTO_DISCOVERY = 'false'
    assert.equal(env.HOME, originalHome)
    const raw = runSaved('package-creator', nodePath, [join(repo, 'scripts/raycast-private-mac-package.mjs')], env)
    const events = raw.text.split(/\\r?\\n/u).flatMap(line => { try { const value = JSON.parse(line); return value && typeof value === 'object' ? [value] : [] } catch { return [] } })
    const readyEvents = events.filter(value => value.phase === 'package-ready')
    assert.equal(readyEvents.length, 1)
    const ready = readyEvents[0], packageRoot = realpathSync(ready.work), packageStat = lstatSync(packageRoot)
    assert.equal(packageRoot, ready.work); assert.equal(dirname(packageRoot), join(repo, '.cache'))
    assert.match(basename(packageRoot), /^raycast-private-mac-package\\.noindex-[A-Za-z0-9]+$/u)
    assert.ok(packageStat.isDirectory() && !packageStat.isSymbolicLink() && packageStat.uid === process.getuid() && (packageStat.mode & 0o777) === 0o700)
    assert.equal(ready.result, join(packageRoot, 'result.json'))
    const result = read(ready.result)
    assert.equal(result.work, packageRoot); assert.equal(result.built, true); assert.equal(result.launched, false); assert.equal(result.installed, false); assert.equal(result.homePreserved, true)
    assert.equal(realpathSync(result.privateApp), result.privateApp)
    assert.ok(result.privateApp.startsWith(packageRoot + '/') && result.privateApp.endsWith('.app'))
    const proof = reconcilePackage(packageRoot, result, before)
    checks(owner); assert.deepEqual(sourceInputs(), before.inputs)
    assert.deepEqual(tree('dist'), before.dist); assert.deepEqual(tree('.stage'), before.stage)
    assert.deepEqual(tree('node_modules/electron/dist'), before.electron)
    assert.equal(process.env.HOME, originalHome)
    saveOwned('package.json', { phase, completedAt: new Date().toISOString(), head: owner.head, sourceBuildHead: baseline.head,
      inputs: before.inputs, sharedDistUnchanged: true, sharedStageUnchanged: true, electronInputUnchanged: true,
      node: currentNode, creatorRaw: { stdout: raw.stdout, stderr: raw.stderr }, ...proof }, ownerIdentity)
    console.log(JSON.stringify({ phase, packageWork: packageRoot, built: true, staticAdmission: true, launched: false, installed: false, bundle: result.bundle }))
  } else {
    const packaged = readOwned('package.json', ownerIdentity)
    assert.equal(packaged.admissionPassed, true); assert.equal(packaged.launched, false); assert.equal(packaged.installed, false)
    assert.deepEqual(fingerprintMacBundle(packaged.privateApp), packaged.bundle)
    saveOwned('after.json', { phase, completedAt: new Date().toISOString(), head: owner.head, sourceBuildHead: baseline.head,
      ...sourceSet, packageReceipt: pinFile(join(work, 'package.json')), packageBundleUnchanged: true, launched: false, installed: false }, ownerIdentity)
    console.log(JSON.stringify({ phase, inputs: currentInputs.length, distEntries: currentDist.length, stageEntries: currentStage.length, electronEntries: currentElectron.length, packageBundleUnchanged: true }))
  }
}
`
const driver = imports + prefix + tail
save(baselinePath, baselineBytes)
save(driverPath, Buffer.from(driver))
const receipt = { version: 1, preparedAt: new Date().toISOString(), sourceHead: after.head,
  baseline: { path: baselinePath, bytes: baselineBytes.length, sha256: sha(baselineBytes), rawBytes: afterRaw.length, rawSha256: sha(afterRaw) },
  originalDriver: { path: basePath, sha256: sha(Buffer.from(base)) },
  sourcePack: { path: packPath, sha256: sha(packBytes) }, sharedStage: { path: sharedPath, sha256: sha(sharedBytes) },
  driver: { path: driverPath, bytes: Buffer.byteLength(driver), sha256: sha(Buffer.from(driver)) }, replacements,
  copiedReconciliation: { path: oldReconcilerPath, sha256: sha(Buffer.from(oldReconciler)), start, end, spanSha256: sha(Buffer.from(reconciliationSpan)) },
  ownerCreated: false, filesystemInventoried: false, processQueried: false, packageExecuted: false, appLaunched: false }
save(preparationPath, Buffer.from(JSON.stringify(receipt, null, 2) + '\n'))
console.log(JSON.stringify(receipt, null, 2))
