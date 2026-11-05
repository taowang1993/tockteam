import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import { basename, dirname, join, relative } from 'node:path'
import { pathToFileURL } from 'node:url'
import os from 'node:os'

const WORK = '/Users/taowang/Documents/Codex/2026-10-31/read/work'
const FIELDS = ['dev', 'ino', 'uid', 'mode', 'size', 'mtimeNs', 'ctimeNs']
const ENV = { HOME: '/Users/taowang', PATH: '/usr/bin:/bin', LANG: 'C', LC_ALL: 'C', NODE_DISABLE_COMPILE_CACHE: '1', __CF_USER_TEXT_ENCODING: '0x1F5:0x0:0x52' }
const hash = bytes => createHash('sha256').update(bytes).digest('hex')
const full = stat => Object.fromEntries(FIELDS.map(key => [key, String(stat[key])]))
const fixed = id => Object.fromEntries(['dev', 'ino', 'uid', 'mode'].map(key => [key, id[key]]))
const same = (a, b, message) => assert.deepEqual(a, b, message)

function pinBytes(pin, maximum = 65536, expectedParent = WORK) {
  assert.ok(pin && typeof pin.name === 'string' && typeof pin.path === 'string')
  assert.equal(dirname(pin.path), expectedParent); assert.equal(basename(pin.path), pin.name)
  assert.ok(Number.isSafeInteger(pin.bytes) && pin.bytes > 0 && pin.bytes <= maximum)
  assert.match(pin.sha256, /^[a-f0-9]{64}$/u)
  assert.equal(fs.realpathSync(pin.path), pin.path)
  const before = fs.lstatSync(pin.path, { bigint: true })
  assert.ok(before.isFile() && !before.isSymbolicLink() && before.uid === 501n && (Number(before.mode) & 0o022) === 0)
  if (pin.identity) same(full(before), pin.identity, 'Pinned file identity changed: ' + pin.name)
  const id = full(before), fd = fs.openSync(pin.path, fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW | fs.constants.O_NONBLOCK)
  const errors = []; let bytes
  try {
    same(full(fs.fstatSync(fd, { bigint: true })), id)
    const buffer = Buffer.alloc(pin.bytes + 1); let used = 0
    while (used < buffer.length) { const n = fs.readSync(fd, buffer, used, buffer.length - used, null); if (!n) break; used += n }
    assert.equal(used, pin.bytes); bytes = buffer.subarray(0, used); assert.equal(hash(bytes), pin.sha256)
    same(full(fs.fstatSync(fd, { bigint: true })), id); same(full(fs.lstatSync(pin.path, { bigint: true })), id)
  } catch (error) { errors.push(error) }
  try { fs.closeSync(fd) } catch (error) { errors.push(error) }
  if (errors.length) throw new AggregateError(errors, 'Pinned input read/close failed: ' + pin.name)
  return bytes
}

function own(pin, maximum = 65536) {
  const bytes = pinBytes(pin, maximum)
  return { value: JSON.parse(bytes.toString('utf8')), bytes }
}

function statDir(path, expected) {
  assert.equal(fs.realpathSync(path), path)
  const stat = fs.lstatSync(path, { bigint: true })
  assert.ok(stat.isDirectory() && !stat.isSymbolicLink() && stat.uid === 501n && (Number(stat.mode) & 0o022) === 0)
  if (expected) same(full(stat), expected, 'Directory F7 differs: ' + path)
  return full(stat)
}

function statFile(path, expected) {
  assert.equal(fs.realpathSync(path), path)
  const stat = fs.lstatSync(path, { bigint: true })
  assert.ok(stat.isFile() && !stat.isSymbolicLink() && stat.uid === 501n && stat.nlink >= 1n && (Number(stat.mode) & 0o022) === 0)
  if (expected) same(full(stat), expected, 'File F7 differs: ' + path)
  return full(stat)
}

function digestFile(path, expectedId, expectedBytes, expectedSha) {
  same(statFile(path), expectedId)
  assert.ok(expectedBytes <= 65536, 'Selected package manifest exceeds retained bound')
  const fd = fs.openSync(path, fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW | fs.constants.O_NONBLOCK), h = createHash('sha256'), errors = []
  let content
  try {
    same(full(fs.fstatSync(fd, { bigint: true })), expectedId)
    const buffer = Buffer.alloc(expectedBytes + 1); let total = 0
    while (total < buffer.length) { const n = fs.readSync(fd, buffer, total, buffer.length - total, null); if (!n) break; total += n }
    assert.equal(total, expectedBytes); content = buffer.subarray(0, total); assert.equal(h.update(content).digest('hex'), expectedSha)
    same(full(fs.fstatSync(fd, { bigint: true })), expectedId)
  } catch (error) { errors.push(error) }
  try { fs.closeSync(fd) } catch (error) { errors.push(error) }
  if (errors.length) throw new AggregateError(errors, 'Manifest read/close failed')
  same(statFile(path), expectedId)
  return JSON.parse(content.toString('utf8'))
}

function save(name, value) {
  const path = join(WORK, name), bytes = Buffer.from(JSON.stringify(value) + '\n')
  assert.ok(bytes.length <= 65536); assert.throws(() => fs.lstatSync(path), { code: 'ENOENT' })
  const fd = fs.openSync(path, fs.constants.O_WRONLY | fs.constants.O_CREAT | fs.constants.O_EXCL | fs.constants.O_NOFOLLOW, 0o600), errors = []
  try { fs.writeFileSync(fd, bytes); fs.fsyncSync(fd) } catch (error) { errors.push(error) }
  try { fs.closeSync(fd) } catch (error) { errors.push(error) }
  if (errors.length) throw new AggregateError(errors, 'Control save/close failed')
  const identity = full(fs.lstatSync(path, { bigint: true })); assert.equal(Number(identity.mode), 0o100600)
  return { name, path, bytes: bytes.length, sha256: hash(bytes), identity }
}

export async function runPrivateAppDependencyWiring(cfg) {
  assert.ok(cfg?.scopePin && cfg?.scopeValue && cfg?.codePin && cfg?.reviewPin)
  assert.equal(process.argv.length, 1)
  const scope = cfg.scopeValue, started = Date.now(), deadline = () => assert.ok(Date.now() - started <= 600000, 'Dependency wiring deadline exceeded')
  let appRoot = null, nodeModules = null, startReceipt = null, phase = 'bootstrap', workGuard = () => {}
  const rootFacts = new Map()
  try {
    const workIdentity = statDir(WORK), workFixed = fixed(workIdentity)
    workGuard = () => { assert.equal(fs.realpathSync(WORK), WORK); same(fixed(statDir(WORK)), workFixed, 'Shared WORK fixed identity changed') }
    assert.equal(process.execPath, scope.runtime.node.path); assert.equal(process.version, scope.runtime.version)
    assert.equal(process.versions.modules, scope.runtime.modules); assert.equal(process.versions.v8, scope.runtime.v8)
    assert.deepEqual(process.execArgv, ['--input-type=module']); assert.deepEqual({ ...process.env }, ENV)
    assert.equal(process.arch, 'arm64'); assert.equal(fs.realpathSync(process.execPath), process.execPath)
    same(full(fs.lstatSync(process.execPath, { bigint: true })), scope.runtime.node.identity)
    assert.ok(os.freemem() >= 1024 ** 3)
    assert.equal(cfg.scopePin.name, 'launcher-package-private-app-dependency-wiring-scope-05.json')
    assert.equal(cfg.codePin.name, 'launcher-package-private-app-dependency-wiring-05.mjs')
    assert.equal(cfg.reviewPin.name, 'launcher-package-private-app-dependency-wiring-review-05.json')
    same(JSON.parse(pinBytes(cfg.scopePin).toString('utf8')), scope)
    pinBytes(cfg.codePin)
    const review = own(cfg.reviewPin).value
    assert.equal(review.schema, 'private-app-dependency-wiring-review/v1')
    same(review.scopePin, cfg.scopePin); same(review.codePin, cfg.codePin)
    assert.equal(review.materialFindings, 0); assert.equal(review.dependencyWiringGo, true)
    assert.equal(review.actualPackageOwnerGo, false)
    assert.equal(scope.schema, 'private-app-dependency-wiring-scope/v1')
    assert.match(scope.expectedHead, /^[a-f0-9]{40}$/u)
    assert.equal(scope.reviewContract.schema, review.schema); assert.equal(scope.reviewContract.dependencyWiringGo, true)
    assert.equal(scope.reviewContract.actualPackageOwnerGo, false)

    phase = 'read-and-bind-pinned-inputs'
    const appExtra = own(scope.inputs.appExtraResult).value
    const appExtraScope = own(appExtra.scope).value
    const selector = own(scope.inputs.selectorCandidate).value
    const layout = own(scope.inputs.layoutCandidate).value
    const depResult = own(scope.inputs.dependencyResult).value
    assert.deepEqual([scope.inputs.appExtraResult.name, scope.inputs.appExtraResult.bytes, scope.inputs.appExtraResult.sha256],
      ['launcher-package-private-app-extra-copy-result-01.json', 3388, '38e8d309d16f59d24bc004aceed806c5dfd9a8a155f6590387311190c98d7cd2'])
    assert.deepEqual([scope.inputs.selectorCandidate.name, scope.inputs.selectorCandidate.bytes, scope.inputs.selectorCandidate.sha256],
      ['launcher-package-private-app-selector-candidate-01.json', 19024, 'd9077d3cb88695064c78d64570027113113b1ae94416c783c97bfff4d0dbeba8'])
    assert.deepEqual([scope.inputs.layoutCandidate.name, scope.inputs.layoutCandidate.bytes, scope.inputs.layoutCandidate.sha256],
      ['launcher-package-private-layout-skeleton-candidate-01.json', 31744, '6b2436bcbd5fc1782bbcdf4a97ee6f5dc3f1067b299cc633a5d9712f06027369'])
    assert.equal(appExtra.schema, 'private-app-extra-copy-result/v1')
    assert.equal(appExtra.privateAppExtraFilesCopied, true); assert.equal(appExtra.appInputComplete, false)
    assert.equal(appExtra.actualPackageOwnerGo, false); assert.equal(appExtra.wholeGoalComplete, false)
    assert.equal(appExtraScope.schema, 'private-app-extra-copy-scope/v1')
    assert.equal(appExtraScope.source.expectedFiles, 8); assert.equal(appExtraScope.source.expectedBytes, 313190)
    assert.equal(depResult.schema, 'private-dependency-copy-result/v1')
    assert.equal(depResult.privateDependencyCopyComplete, true); assert.equal(depResult.actualPackageOwnerGo, false)
    assert.equal(depResult.packageExecutionAdmitted, false); assert.equal(depResult.wholeGoalComplete, false)
    assert.deepEqual(depResult.counts, { roots: 330, entries: 12088, files: 10790, directories: 1298,
      sourceSymlinks: 0, aliases: 548, fileBytes: 86031275, copiedFiles: 10790, copiedBytes: 86031275, destinationBytesHashed: 86031275 })
    assert.equal(selector.schema, 'private-app-selector-candidate/v1'); assert.equal(selector.candidateOnly, true)
    assert.equal(selector.copyEligible, false); assert.equal(selector.packageExecutionAdmitted, false)
    assert.equal(layout.schema, 'private-layout-skeleton-candidate/v1'); assert.equal(layout.candidateOnly, true)
    assert.equal(layout.counts.roots, 330); assert.equal(layout.counts.presentAliases, 548)
    assert.equal(selector.plan.selectors.length, 10)
    const modulePins = scope.modules
    for (const pin of Object.values(modulePins)) pinBytes(pin)
    assert.deepEqual([modulePins.sealedArray.name, modulePins.sealedArray.bytes, modulePins.sealedArray.sha256],
      ['launcher-build-sealed-json-tuples-01.mjs', 5004, 'f20ccf801bd4e2cc6724c8942995abf46d4fb4f26db62d8854d2282851e80ce0'])
    assert.deepEqual([modulePins.parserLoader.name, modulePins.parserLoader.bytes, modulePins.parserLoader.sha256],
      ['launcher-build-json-parser-loader-01.mjs', 2672, 'f6b2a7ee885a343d26f8adef36fec379e18f3a78575af2303cde3bcdef8f37df'])
    assert.deepEqual([modulePins.projector.name,modulePins.projector.bytes,modulePins.projector.sha256],['launcher-build-inventory-projector-tuples-01.mjs',10980,'13e2fab79fd9b0902f5b61a6cc93323ca141e072ed7e3b71dd4db2ef8f78ca59'])
    const layoutShards = scope.inputs.layoutShards.map(pin => own(pin).value)
    assert.deepEqual(scope.inputs.layoutShards, layout.shards.filter(shard => shard.kind === 'mounts').map(shard => shard.pin))
    const mounts = []
    const rowsForSeal = []
    for (let i = 0; i < layout.shards.length; i++) {
      const shard = layout.shards[i]
      if (shard.kind !== 'mounts') continue
      assert.equal(shard.firstOutputRowIndex, mounts.length)
      const data = layoutShards.find(value => value.firstOutputRowIndex === shard.firstOutputRowIndex)
      assert.ok(data); assert.equal(data.schema, 'private-layout-skeleton-shard/v1')
      assert.equal(data.kind, 'mounts'); assert.equal(data.rows.length, shard.rows)
      assert.equal(shard.lastOutputRowIndex, mounts.length + data.rows.length - 1)
      for (const mount of data.rows) {
        assert.ok(Array.isArray(mount.provenance) && mount.provenance.length >= 1 && mount.provenance.length <= 2)
        rowsForSeal.push(mount); mounts.push(mount)
      }
    }
    assert.equal(mounts.length, 330); assert.equal(new Set(mounts.map(m => m.destination)).size, 330)
    const mountBytes = Buffer.byteLength(JSON.stringify(rowsForSeal)), mountSha = hash(Buffer.from(JSON.stringify(rowsForSeal)))
    assert.deepEqual(layout.outputSeals.mounts, { rows: 330, bytes: mountBytes, sha256: mountSha })
    const mountByDestination = new Map(mounts.map(m => [m.destination, m]))
    const selected = selector.plan.selectors.map(item => {
      assert.ok(item && typeof item === 'object' && Array.isArray(item.root) && item.root.length === 12)
      const mount = mountByDestination.get(item.targetDestination)
      assert.ok(mount, 'Selector destination is not a reviewed layout mount')
      assert.equal(mount.name, item.root[2]); assert.equal(mount.version, item.root[3])
      assert.ok(/^[a-f0-9]{64}$/u.test(item.root[10]))
      return { selector: item, mount, manifestSha256: item.root[10] }
    })
    assert.equal(new Set(selected.map(row => row.selector.destination)).size, 10)
    assert.equal(new Set(selected.map(row => row.selector.targetDestination)).size, 10)

    const inventory = depResult.destinationInventory
    assert.equal(inventory.rows, 12088); assert.equal(inventory.name, scope.destination.inventoryName)
    const inventoryPin = { ...inventory, path: join(WORK, inventory.name) }
    assert.equal(dirname(inventoryPin.path), WORK)
    const sealedCode = modulePins.sealedArray, parserCode = modulePins.parserLoader
    const [{ readPinnedJsonArray }, { loadPinnedJsonParser }] = await Promise.all([
      import(pathToFileURL(sealedCode.path).href), import(pathToFileURL(parserCode.path).href),
    ])
    const Parser = loadPinnedJsonParser(), rootFactsByIndex = new Map(), currentRoots = new Map()
    const counts = { rows: 0, directories: 0, files: 0, bytes: 0 }, inventoryKeys = new Set()
    const manifestRows = new Map()
    const selectedByIndex = new Map(selected.map(row => [row.mount.index, row]))
    const seal = await readPinnedJsonArray({ source: inventoryPin, Parser, arrayKey: 'records', expectedCount: 12088, onRow: row => {
      assert.ok(Array.isArray(row) && row.length === 5)
      const [index, relativePath, kind, identity, sha256] = row
      assert.ok(Number.isSafeInteger(index) && index >= 0 && index < 330)
      assert.ok(typeof relativePath === 'string' && (relativePath === '' || !relativePath.startsWith('/') && !relativePath.split('/').some(part => !part || part === '.' || part === '..')))
      assert.ok(kind === 'd' || kind === 'f'); assert.ok(Array.isArray(identity) && identity.length === FIELDS.length)
      const id = Object.fromEntries(FIELDS.map((field, n) => [field, String(identity[n])]))
      const key = index + '\0' + relativePath
      assert.ok(!inventoryKeys.has(key), 'Duplicate destination inventory path'); inventoryKeys.add(key)
      for (const field of FIELDS) assert.match(id[field], /^(?:0|[1-9][0-9]*)$/u, 'Invalid destination F7 value')
      assert.equal(id.uid, '501'); assert.equal(Number.isSafeInteger(Number(id.size)), true)
      assert.equal(Number(id.mode) & 0o022, 0)
      if (kind === 'f') { assert.equal(Number(id.mode) & 0o170000, 0o100000); assert.match(sha256, /^[a-f0-9]{64}$/u); counts.files++; counts.bytes += Number(id.size) }
      else { assert.equal(Number(id.mode) & 0o170000, 0o040000); assert.equal(sha256, null); counts.directories++ }
      counts.rows++
      if (relativePath === '') rootFactsByIndex.set(index, { id, kind })
      if (relativePath === 'package.json') {
        const selectedRoot = selectedByIndex.get(index)
        if (selectedRoot) { assert.equal(kind, 'f'); assert.equal(sha256, selectedRoot.manifestSha256); manifestRows.set(index, { id, sha256, bytes: Number(id.size) }) }
      }
    } })
    assert.equal(seal.rows, 12088); assert.equal(seal.sha256, inventory.sha256); assert.equal(seal.bytes, inventory.bytes)
    assert.deepEqual(counts, { rows: 12088, directories: 1298, files: 10790, bytes: 86031275 })
    assert.equal(rootFactsByIndex.size, 330); assert.equal(manifestRows.size, 10)
    for (const row of selected) {
      const index = row.mount.index, rootFact = rootFactsByIndex.get(index), manifest = manifestRows.get(index)
      assert.ok(rootFact && rootFact.kind === 'd' && manifest)
      const destination = join(depResult.root, 'payload', row.mount.destination)
      const expectedManifest = join(destination, 'package.json')
      const liveRoot = statDir(destination, rootFact.id), liveManifest = statFile(expectedManifest, manifest.id)
      const pinnedManifest = { path: expectedManifest, bytes: manifest.bytes, sha256: manifest.sha256, identity: liveManifest }
      const manifestJson = digestFile(expectedManifest, liveManifest, pinnedManifest.bytes, pinnedManifest.sha256)
      assert.equal(manifestJson.name, row.mount.name); assert.equal(manifestJson.version, row.mount.version)
      rootFacts.set(row.selector.destination, { index, root: destination, rootIdentity: liveRoot, manifest: pinnedManifest, selector: row.selector, mount: row.mount })
      currentRoots.set(index, liveRoot)
    }

    phase = 'preflight-owned-roots'
    const depRoot = depResult.root, depNodeModules = join(depRoot, 'payload/node_modules')
    assert.equal(dirname(depRoot), WORK); assert.ok(basename(depRoot).startsWith(scope.destination.dependencyOwnerPrefix))
    statDir(depRoot, depResult.rootIdentity)
    const pathMap = new Map(depResult.wiringDirectoryIdentities.map(item => [item.path, item.identity]))
    for (const rel of ['', 'payload', 'payload/node_modules', 'payload/node_modules/.pnpm']) {
      const path = rel ? join(depRoot, rel) : depRoot, id = pathMap.get(rel)
      assert.ok(id); statDir(path, id)
    }
    assert.deepEqual(fs.readdirSync(depNodeModules, { encoding: 'utf8' }).sort(), ['.pnpm'])

    appRoot = appExtra.app
    assert.equal(dirname(appRoot), appExtra.root); assert.equal(dirname(appExtra.root), WORK)
    statDir(appExtra.root, appExtra.rootIdentity); statDir(appRoot, appExtra.appIdentity)
    const ownerPin = appExtra.owner, manifestPin = appExtra.manifest
    pinBytes({ ...ownerPin, name: basename(ownerPin.path) }, 65536, dirname(ownerPin.path))
    pinBytes({ ...manifestPin, name: basename(manifestPin.path) }, 65536, dirname(manifestPin.path))
    assert.equal(ownerPin.path, join(appExtra.root, 'owner.json')); assert.equal(manifestPin.path, join(appRoot, 'package.json'))
    const initialAppNames = [...appExtraScope.destination.finalAppNames].sort()
    assert.deepEqual(fs.readdirSync(appRoot, { encoding: 'utf8' }).sort(), initialAppNames)
    assert.throws(() => fs.lstatSync(join(appRoot, 'node_modules')), { code: 'ENOENT' })
    for (const name of [scope.destination.startedName, scope.destination.resultName, scope.destination.failureName])
      assert.throws(() => fs.lstatSync(join(WORK, name)), { code: 'ENOENT' })
    const ownerIdentity = full(fs.lstatSync(ownerPin.path, { bigint: true })), appIdentity = full(fs.lstatSync(appRoot, { bigint: true }))
    const appManifestIdentity = full(fs.lstatSync(manifestPin.path, { bigint: true }))
    same(ownerIdentity, ownerPin.identity); same(appManifestIdentity, manifestPin.identity)
    same(full(fs.lstatSync(appRoot, { bigint: true })), appExtra.appIdentity)
    const appFilePaths = [...appExtraScope.source.oldPaths, ...appExtraScope.source.gitPaths].sort()
    assert.equal(appFilePaths.length, 8); assert.equal(new Set(appFilePaths).size, 8)
    const appDirectoryNames = new Map([['bin', ['tockteam', 'tockteam.cmd']],
      ['assets', ['TockTeam-Desktop.icns', 'icons']], ['assets/icons', ['512x512.png']]])
    const appFileIds = new Map(), appDirectoryIds = new Map()
    for (const [path, names] of appDirectoryNames) {
      const dir = join(appRoot, path), id = statDir(dir)
      appDirectoryIds.set(path, id); assert.deepEqual(fs.readdirSync(dir, { encoding: 'utf8' }).sort(), names)
    }
    for (const path of appFilePaths) appFileIds.set(path, statFile(join(appRoot, path)))

    const expectedReal = fs.realpathSync(depNodeModules); assert.equal(expectedReal, depNodeModules)
    workGuard()
    startReceipt = save(scope.destination.startedName, { schema: 'private-app-dependency-wiring-started/v1',
      scopePin: cfg.scopePin, codePin: cfg.codePin, reviewPin: cfg.reviewPin, appRoot, dependencyRoot: depRoot,
      dependencyNodeModules: depNodeModules, startedAt: new Date().toISOString(),
      privateAppDependencyWiringStarted: true, actualPackageOwnerGo: false, packageExecutionAdmitted: false, wholeGoalComplete: false })
    workGuard()

    phase = 'create-ten-direct-dependency-selectors'
    const directAliases = [], directNames = []
    assert.deepEqual(fs.readdirSync(depNodeModules, { encoding: 'utf8' }).sort(), ['.pnpm'])
    for (const row of selected) {
      deadline()
      const item = row.selector, rootFact = rootFacts.get(item.destination), targetRoot = rootFact.root
      const prefix = 'node_modules/'
      assert.ok(item.destination.startsWith(prefix)); const directName = item.destination.slice(prefix.length)
      assert.ok(directName && !directName.includes('/') && !directName.startsWith('@'))
      assert.equal(dirname(item.destination), 'node_modules')
      const linkPath = join(depNodeModules, directName), parentKey = 'payload/node_modules'
      const parentIdentity = pathMap.get(parentKey)
      assert.equal(dirname(linkPath), depNodeModules); assert.ok(parentIdentity)
      same(statDir(depRoot), depResult.rootIdentity); same(statDir(depNodeModules, parentIdentity), parentIdentity)
      assert.equal(fs.realpathSync(targetRoot), targetRoot)
      same(statDir(targetRoot, rootFact.rootIdentity), rootFact.rootIdentity)
      same(statFile(rootFact.manifest.path, rootFact.manifest.identity), rootFact.manifest.identity)
      digestFile(rootFact.manifest.path, rootFact.manifest.identity, rootFact.manifest.bytes, rootFact.manifest.sha256)
      assert.equal(item.targetDestination, row.mount.destination)
      assert.equal(item.literalTarget, relative(depNodeModules, targetRoot))
      assert.ok(item.literalTarget && !item.literalTarget.startsWith('/'))
      assert.throws(() => fs.lstatSync(linkPath), { code: 'ENOENT' })
      workGuard()
      fs.symlinkSync(item.literalTarget, linkPath)
      const linkStat = fs.lstatSync(linkPath, { bigint: true }), linkIdentity = full(linkStat)
      assert.ok(linkStat.isSymbolicLink() && linkStat.uid === 501n && linkStat.nlink === 1n)
      assert.equal(fs.readlinkSync(linkPath, { encoding: 'utf8' }), item.literalTarget)
      assert.equal(fs.realpathSync(linkPath), targetRoot)
      same(statDir(targetRoot, rootFact.rootIdentity), rootFact.rootIdentity)
      same(statFile(rootFact.manifest.path, rootFact.manifest.identity), rootFact.manifest.identity)
      const afterParent = statDir(depNodeModules)
      same(fixed(afterParent), fixed(parentIdentity), 'Selector creation changed immediate parent identity')
      pathMap.set(parentKey, afterParent)
      workGuard()
      directNames.push(directName)
      directAliases.push({ path: linkPath, literalTarget: item.literalTarget,
        targetDestination: item.targetDestination, targetRoot, targetRootIdentity: rootFact.rootIdentity,
        manifest: rootFact.manifest, identity: linkIdentity })
    }
    assert.equal(directAliases.length, 10); assert.equal(new Set(directNames).size, 10)
    nodeModules = depNodeModules
    const expectedDependencyNames = ['.pnpm', ...directNames].sort()
    assert.deepEqual(fs.readdirSync(depNodeModules, { encoding: 'utf8' }).sort(), expectedDependencyNames)
    const depDirFd = fs.openSync(depNodeModules, fs.constants.O_RDONLY | fs.constants.O_DIRECTORY | fs.constants.O_NOFOLLOW)
    const depNodeModulesIdentity = pathMap.get('payload/node_modules')
    try { same(full(fs.fstatSync(depDirFd, { bigint: true })), depNodeModulesIdentity); fs.fsyncSync(depDirFd) }
    finally { fs.closeSync(depDirFd) }
    same(statDir(depNodeModules), depNodeModulesIdentity)

    phase = 'create-approved-app-alias'
    const alias = join(appRoot, 'node_modules'), literal = relative(appRoot, depNodeModules)
    assert.ok(literal && !literal.startsWith('/') && literal === relative(appRoot, depNodeModules))
    assert.equal(fs.realpathSync(appRoot), appRoot); same(full(fs.lstatSync(appRoot, { bigint: true })), appIdentity)
    same(full(fs.lstatSync(ownerPin.path, { bigint: true })), ownerIdentity)
    same(full(fs.lstatSync(manifestPin.path, { bigint: true })), appManifestIdentity)
    workGuard(); fs.symlinkSync(literal, alias)
    const aliasStat = fs.lstatSync(alias, { bigint: true }), aliasIdentity = full(aliasStat)
    assert.ok(aliasStat.isSymbolicLink() && aliasStat.uid === 501n && aliasStat.nlink === 1n)
    assert.equal(fs.readlinkSync(alias, { encoding: 'utf8' }), literal)
    assert.equal(fs.realpathSync(alias), expectedReal); statDir(depNodeModules, pathMap.get('payload/node_modules'))
    const appAfter = statDir(appRoot)
    assert.deepEqual(fixed(appAfter), fixed(appIdentity)); same(full(fs.lstatSync(ownerPin.path, { bigint: true })), ownerIdentity)
    same(full(fs.lstatSync(manifestPin.path, { bigint: true })), appManifestIdentity)
    assert.deepEqual(fs.readdirSync(appRoot, { encoding: 'utf8' }).sort(), [...initialAppNames, 'node_modules'].sort())
    assert.deepEqual(fs.readdirSync(depNodeModules, { encoding: 'utf8' }).sort(), expectedDependencyNames)
    for (const row of selected) {
      const fact = rootFacts.get(row.selector.destination)
      same(statDir(fact.root), fact.rootIdentity); same(statFile(fact.manifest.path), fact.manifest.identity)
      digestFile(fact.manifest.path, fact.manifest.identity, fact.manifest.bytes, fact.manifest.sha256)
    }
    for (const link of directAliases) {
      const st=fs.lstatSync(link.path,{bigint:true});assert.ok(st.isSymbolicLink()&&st.uid===501n&&st.nlink===1n);same(full(st),link.identity)
      assert.equal(fs.readlinkSync(link.path,'utf8'),link.literalTarget);assert.equal(fs.realpathSync(link.path),link.targetRoot)
      same(statDir(link.targetRoot),link.targetRootIdentity)
    }
    for (const path of appFilePaths) same(statFile(join(appRoot, path)), appFileIds.get(path))
    for (const [path, id] of appDirectoryIds) same(statDir(join(appRoot, path)), id)
    const dirFd = fs.openSync(appRoot, fs.constants.O_RDONLY | fs.constants.O_DIRECTORY | fs.constants.O_NOFOLLOW)
    try { same(full(fs.fstatSync(dirFd, { bigint: true })), appAfter); fs.fsyncSync(dirFd) } finally { fs.closeSync(dirFd) }
    same(statDir(depRoot), depResult.rootIdentity); same(statDir(depNodeModules), pathMap.get('payload/node_modules'))
    workGuard()
    const result = { schema: 'private-app-dependency-wiring-result/v1', scopePin: cfg.scopePin, codePin: cfg.codePin,
      reviewPin: cfg.reviewPin, started: startReceipt, appRoot, appRootIdentity: appAfter, dependencyRoot: depRoot,
      dependencyRootIdentity: depResult.rootIdentity, dependencyNodeModules: depNodeModules,
      dependencyNodeModulesIdentity: pathMap.get('payload/node_modules'), selectorCount: 10, directAliases,
      dependencyNamespace: expectedDependencyNames, allowedPhysicalRoots: [appExtra.root, depRoot], appRootPhysicalConfinementClaimed: false,
      selectedPackages: [...rootFacts.entries()].map(([name, fact]) => ({ selector: name, destination: fact.mount.destination,
        rootIdentity: fact.rootIdentity, manifest: fact.manifest })), alias: { path: alias, literal, identity: aliasIdentity,
        resolvedTarget: expectedReal }, appNamespace: [...initialAppNames, 'node_modules'].sort(),
      privateAppDependencyWiringComplete: true, packageExecutionAdmitted: false, actualPackageOwnerGo: false, wholeGoalComplete: false }
    phase = 'write-success-control'; workGuard(); const resultReceipt = save(scope.destination.resultName, result); workGuard()
    return Object.freeze({ ...result, resultReceipt })
  } catch (cause) {
    const failure = { schema: 'private-app-dependency-wiring-failure/v1', scopePin: cfg?.scopePin, codePin: cfg?.codePin,
      reviewPin: cfg?.reviewPin, started: startReceipt, phase, appRoot,
      error: { name: String(cause?.name ?? 'Error').slice(0, 80), message: String(cause?.message ?? cause).slice(0, 1024),
        code: String(cause?.code ?? '').slice(0, 80) }, partialOutputsPreserved: true, retryOrCleanup: false,
      packageExecutionAdmitted: false, actualPackageOwnerGo: false, wholeGoalComplete: false }
    try { if (scope?.destination?.failureName) { workGuard(); failure.failureReceipt = save(scope.destination.failureName, failure); workGuard() } } catch {}
    throw Object.assign(new Error('Private app dependency wiring stopped; preserve partial outputs without retry or cleanup', { cause }), { receipt: Object.freeze(failure) })
  }
}
