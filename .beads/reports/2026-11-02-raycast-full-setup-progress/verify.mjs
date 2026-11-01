import { createHash } from 'node:crypto'
import {
  closeSync, constants, fstatSync, lstatSync, openSync, opendirSync, readSync, realpathSync,
} from 'node:fs'
import { isAbsolute, join, posix, resolve } from 'node:path'

const expected = Object.freeze({
  schemaVersion: 1,
  purpose: 'pure-full-setup-progress-checkpoint',
  sourceHead: 'c4958b2521ba2d483bd5fd865048d6491b8c5360',
  productHead: 'e78fb59dd37f3c8fab007af59a57cff6dcfd633f',
  ledgerSha256: '09957d93a0020a88510b35d7518394b6290d77fea6c99e8d938bfa92aa3e1257',
  latestTests: 13,
  latestPass: 13,
  latestFail: 0,
  historicalTests: 17,
  historicalPass: 15,
  historicalFail: 2,
  originalProfileApiReturns: 20,
})
const sourceHashes = Object.freeze({
  'idle-red': 'b3a996bd5040392faec9d3ff2072c964c788278fb100160fcd8db7b7feb722a1',
  'idle-green': '0328ab6f5e799bcf3d58b103004c384b0be831fba0e61081fe74017407912bfd',
  'coalescing-red': '0328ab6f5e799bcf3d58b103004c384b0be831fba0e61081fe74017407912bfd',
  'coalescing-green': '5e0d7f114270520e9d83ca144bf44e0b6f6cd7d57b27efbb9a0eabd394c12ae6',
  boundaries: '5e0d7f114270520e9d83ca144bf44e0b6f6cd7d57b27efbb9a0eabd394c12ae6',
})
const profileKeys = Object.freeze(['idle-red', 'idle-green', 'coalescing-red', 'coalescing-green', 'boundaries'])
const proofOnlyFlags = Object.freeze([
  'setupInvoked', 'fixtureCreated', 'fullBuilderImported', 'nativeAddonLoaded',
  'hostResourcesRead', 'performanceMeasured', 'fullGoalComplete',
])
const maxFileBytes = 65536
const maxArchiveBytes = 2 * 1024 * 1024
const maxFiles = 256
const maxDepth = 4
const fail = message => { throw new Error(message) }
const check = (condition, message) => { if (!condition) fail(message) }
const hash = bytes => createHash('sha256').update(bytes).digest('hex')
const sameJson = (actual, wanted, message) => {
  check(JSON.stringify(actual) === JSON.stringify(wanted), message)
}
const ownKeys = (value, wanted, message) => {
  check(value && typeof value === 'object' && !Array.isArray(value), message)
  const actual = Object.keys(value).sort(), sorted = [...wanted].sort()
  sameJson(actual, sorted, message)
}
const fullIdentity = stat => ({
  dev: String(stat.dev), ino: String(stat.ino), uid: String(stat.uid), mode: String(stat.mode),
  size: String(stat.size), mtimeNs: String(stat.mtimeNs), ctimeNs: String(stat.ctimeNs),
})
const directoryIdentity = stat => ({
  dev: String(stat.dev), ino: String(stat.ino), uid: String(stat.uid), mode: String(stat.mode),
})
const verifyDirectory = (path, label) => {
  const stat = lstatSync(path, { bigint: true })
  check(stat.isDirectory() && !stat.isSymbolicLink(), `${label} must be a real directory`)
  check(Number(stat.uid) === process.getuid(), `${label} has an unexpected owner`)
  check((Number(stat.mode) & 0o022) === 0, `${label} is group/world writable`)
  check(realpathSync(path) === path, `${label} path is not canonical`)
  return directoryIdentity(stat)
}
const safeRelative = value => {
  check(typeof value === 'string' && value.length > 0 && value.length <= 1024, 'Invalid relative path')
  check(/^[A-Za-z0-9][A-Za-z0-9_.\/-]*$/u.test(value), 'Relative path must use bounded ASCII names')
  check(!value.includes('\\') && !value.includes('\0') && !isAbsolute(value), 'Unsafe relative path')
  check(posix.normalize(value) === value && value.split('/').every(part => part && part !== '.' && part !== '..'), 'Non-normalized relative path')
  check(!value.split('/').some(part => part.startsWith('.')), 'Hidden paths are not allowed in the archive')
  return value
}
const parseJson = (bytes, label) => {
  try { return JSON.parse(bytes.toString('utf8')) }
  catch (error) { throw new Error(`${label} is not valid JSON`, { cause: error }) }
}
const parseSums = (bytes, label, allowAbsolute = false) => {
  const text = bytes.toString('utf8')
  check(text.endsWith('\n'), `${label} must end with a newline`)
  const rows = text.slice(0, -1).split('\n').map(line => {
    const match = /^([a-f0-9]{64})  (.+)$/u.exec(line)
    check(match, `${label} has an invalid checksum line`)
    const path = match[2]
    if (allowAbsolute && isAbsolute(path)) {
      check(!path.includes('\0') && !path.includes('\\'), `${label} contains an invalid path`)
    } else safeRelative(path)
    return { sha256: match[1], path }
  })
  if (!allowAbsolute) {
    const sorted = [...rows].sort((a, b) => a.path < b.path ? -1 : a.path > b.path ? 1 : 0)
    sameJson(rows, sorted, `${label} entries are not lexically sorted`)
  }
  check(new Set(rows.map(row => row.path)).size === rows.length, `${label} contains duplicate paths`)
  return rows
}

const directoryEntries = path => {
  const before = verifyDirectory(path, 'Selected archive directory'), dir = opendirSync(path), errors = [], names = []
  try {
    for (;;) {
      const entry = dir.readSync()
      if (!entry) break
      names.push(entry.name)
      check(names.length <= maxFiles, 'Directory entry count exceeds its bound')
    }
    sameJson(verifyDirectory(path, 'Selected archive directory'), before, 'Directory identity changed while listing')
  } catch (error) { errors.push(error) }
  try { dir.closeSync() } catch (error) { errors.push(error) }
  if (errors.length === 1) throw errors[0]
  if (errors.length > 1) throw new AggregateError(errors, 'Directory read and close failed', { cause: errors[0] })
  return names.sort()
}

function main() {
  check(process.argv.length === 3, 'Usage: node verify.mjs ABSOLUTE_ARTIFACT_ROOT')
  check(process.version === 'v24.20.0' && process.versions.modules === '137' && process.versions.v8 === '13.6.233.17-node.53', 'Pinned Node version mismatch')
  check(process.execArgv.length === 0 && process.env.NODE_OPTIONS === undefined && process.env.NODE_DISABLE_COMPILE_CACHE === '1', 'Unexpected runtime flags')
  const root = process.argv[2]
  check(isAbsolute(root) && resolve(root) === root, 'Artifact root must be absolute and normalized')
  const initialRootIdentity = verifyDirectory(root, 'Artifact root')
  check(Number.isInteger(constants.O_NOFOLLOW) && Number.isInteger(constants.O_NONBLOCK), 'Required no-follow read flags are unavailable')
  const files = new Map(), directories = new Set(['']), directoryPins = new Map(), directoryNames = new Map()
  let totalBytes = 0, entriesSeen = 0

  const readLeaf = (relPath, fullPath) => {
    const selected = lstatSync(fullPath, { bigint: true })
    check(selected.isFile() && !selected.isSymbolicLink(), `${relPath} must be a regular file`)
    check(Number(selected.uid) === process.getuid(), `${relPath} has an unexpected owner`)
    check((Number(selected.mode) & 0o022) === 0, `${relPath} is group/world writable`)
    check(totalBytes + Number(selected.size) <= maxArchiveBytes, 'Archive exceeds the total read budget')
    check(selected.size <= BigInt(maxFileBytes), `${relPath} exceeds the per-file bound`)
    check(realpathSync(fullPath) === fullPath, `${relPath} resolves outside its selected path`)
    const selectedIdentity = fullIdentity(selected)
    const fd = openSync(fullPath, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK)
    let primaryError, closeError, bytes
    try {
      const opened = fstatSync(fd, { bigint: true })
      check(opened.isFile() && !opened.isSymbolicLink(), `${relPath} descriptor is not a regular file`)
      sameJson(fullIdentity(opened), selectedIdentity, `${relPath} changed before read`)
      const buffer = Buffer.alloc(Number(selected.size) + 1)
      let offset = 0
      while (offset < buffer.length) {
        const count = readSync(fd, buffer, offset, buffer.length - offset, null)
        if (count === 0) break
        offset += count
        check(offset <= maxFileBytes, `${relPath} exceeded the read bound`)
      }
      check(offset === Number(selected.size), `${relPath} size changed while reading`)
      bytes = buffer.subarray(0, offset)
      sameJson(fullIdentity(fstatSync(fd, { bigint: true })), selectedIdentity, `${relPath} changed during read`)
      sameJson(fullIdentity(lstatSync(fullPath, { bigint: true })), selectedIdentity, `${relPath} changed after read`)
      check(realpathSync(fullPath) === fullPath, `${relPath} path changed after read`)
    } catch (error) { primaryError = error }
    try { closeSync(fd) } catch (error) { closeError = error }
    if (primaryError && closeError) throw new AggregateError([primaryError, closeError], `Read and close failed for ${relPath}`, { cause: primaryError })
    if (primaryError) throw primaryError
    if (closeError) throw closeError
    totalBytes += bytes.length
    check(totalBytes <= maxArchiveBytes, 'Archive exceeds the total read budget')
    files.set(relPath, { bytes, identity: selectedIdentity, sha256: hash(bytes) })
  }

  const walk = (directory, relDir, depth) => {
    check(depth <= maxDepth, 'Archive directory depth exceeds its bound')
    const before = verifyDirectory(directory, relDir || 'Artifact root')
    directoryPins.set(relDir, before)
    const names = directoryEntries(directory)
    directoryNames.set(relDir, names)
    for (const name of names) {
      check(name !== '.' && name !== '..' && !name.startsWith('.'), 'Hidden archive entries are not allowed')
      const relPath = relDir ? `${relDir}/${name}` : name
      safeRelative(relPath)
      check(relPath.split('/').length <= maxDepth, 'Archive path depth exceeds its bound')
      entriesSeen++
      check(entriesSeen <= maxFiles, 'Archive entry count exceeds its bound')
      const fullPath = join(directory, name)
      const stat = lstatSync(fullPath, { bigint: true })
      check((Number(stat.mode) & 0o022) === 0, `${relPath} is group/world writable`)
      if (stat.isSymbolicLink()) fail(`${relPath} must not be a symbolic link`)
      if (stat.isDirectory()) { directories.add(relPath); walk(fullPath, relPath, depth + 1) }
      else if (stat.isFile()) readLeaf(relPath, fullPath)
      else fail(`${relPath} has an unsupported filesystem type`)
    }
    sameJson(verifyDirectory(directory, relDir || 'Artifact root'), before, `${relDir || 'Artifact root'} identity changed during traversal`)
    sameJson(directoryEntries(directory), names, `${relDir || 'Artifact root'} entries changed during traversal`)
  }
  walk(root, '', 0)
  sameJson(verifyDirectory(root, 'Artifact root'), initialRootIdentity, 'Artifact root identity changed during verification')

  const get = relPath => {
    safeRelative(relPath)
    const file = files.get(relPath)
    check(file, `Missing archive file: ${relPath}`)
    return file
  }
  const manifest = parseJson(get('artifact-manifest.json').bytes, 'artifact-manifest.json')
  check(manifest.schemaVersion === expected.schemaVersion && manifest.purpose === expected.purpose, 'Manifest schema or purpose mismatch')
  for (const [key, value] of Object.entries(expected)) check(manifest[key] === value, `Manifest ${key} mismatch`)
  for (const flag of proofOnlyFlags) check(manifest[flag] === false, `Manifest ${flag} must remain false`)
  check(manifest.setupInvoked === false && manifest.fixtureCreated === false && manifest.fullBuilderImported === false &&
    manifest.nativeAddonLoaded === false && manifest.hostResourcesRead === false && manifest.performanceMeasured === false &&
    manifest.fullGoalComplete === false, 'Manifest claims activity beyond the pure progress proof')
  check(Array.isArray(manifest.artifacts) && manifest.artifacts.length > 0 && manifest.artifacts.length < 128, 'Invalid artifact inventory size')
  const artifacts = new Map()
  for (const row of manifest.artifacts) {
    ownKeys(row, ['relativePath', 'bytes', 'sha256'], 'Invalid artifact row')
    const relPath = safeRelative(row.relativePath)
    check(!['artifact-manifest.json', 'SHA256SUMS'].includes(relPath), 'Manifest/checksum files are not payload artifacts')
    check(!artifacts.has(relPath), `Duplicate artifact row: ${relPath}`)
    const file = get(relPath)
    check(Number.isSafeInteger(row.bytes) && row.bytes === file.bytes.length && row.bytes <= maxFileBytes, `Artifact size mismatch: ${relPath}`)
    check(row.sha256 === file.sha256, `Artifact SHA-256 mismatch: ${relPath}`)
    artifacts.set(relPath, row)
  }
  for (const required of ['report.md', 'verify.mjs',
    'support/native-history.json', 'support/contract-clarification.json', 'proof/saved-menu-full-setup-progress.mjs']) {
    check(artifacts.has(required), `Required payload artifact is missing: ${required}`)
  }
  const expectedLeafPaths = [...artifacts.keys(), 'artifact-manifest.json', 'SHA256SUMS'].sort()
  sameJson([...files.keys()].sort(), expectedLeafPaths, 'Archive leaves do not exactly match manifest plus control files')
  const expectedDirectories = new Set([''])
  for (const leaf of expectedLeafPaths) {
    const parts = leaf.split('/')
    for (let index = 1; index < parts.length; index++) expectedDirectories.add(parts.slice(0, index).join('/'))
  }
  sameJson([...directories].sort(), [...expectedDirectories].sort(), 'Archive directories do not exactly match payload parents')
  const rootSums = parseSums(get('SHA256SUMS').bytes, 'SHA256SUMS')
  const rootSumRows = [...artifacts.values(), {
    relativePath: 'artifact-manifest.json', bytes: get('artifact-manifest.json').bytes.length,
    sha256: get('artifact-manifest.json').sha256,
  }].map(row => ({ sha256: row.sha256, path: row.relativePath })).sort((a, b) => a.path < b.path ? -1 : a.path > b.path ? 1 : 0)
  sameJson(rootSums, rootSumRows, 'Root SHA256SUMS does not exactly bind payload plus manifest')

  check(manifest.currentSourceTestsRerun === false && manifest.currentExecutableIdentical === true, 'Current comment-only source history mismatch')
  check(manifest.nativeHistoryRelative === 'support/native-history.json', 'Unexpected native history path')
  check(manifest.contractRelative === 'support/contract-clarification.json', 'Unexpected contract path')
  check(manifest.currentSourceRelative === 'proof/saved-menu-full-setup-progress.mjs', 'Unexpected current source path')

  check(Array.isArray(manifest.profiles) && manifest.profiles.length === profileKeys.length, 'Manifest profile inventory is incomplete')
  const profiles = new Map()
  for (const profile of manifest.profiles) {
    ownKeys(profile, ['key', 'relativeRoot', 'expected', 'sourceSha256'], 'Invalid profile row')
    check(profileKeys.includes(profile.key) && !profiles.has(profile.key), 'Unexpected or duplicate profile key')
    check(profile.relativeRoot === `profiles/${profile.key}`, `Unexpected profile root for ${profile.key}`)
    check(profile.sourceSha256 === sourceHashes[profile.key], `Unexpected source pin for ${profile.key}`)
    ownKeys(profile.expected, ['tests', 'pass', 'fail', 'exit'], `Invalid expected TAP result for ${profile.key}`)
    for (const key of ['tests', 'pass', 'fail', 'exit']) check(Number.isSafeInteger(profile.expected[key]), `Invalid ${key} count for ${profile.key}`)
    check(profile.expected.tests > 0 && profile.expected.pass + profile.expected.fail === profile.expected.tests, `Invalid test totals for ${profile.key}`)
    profiles.set(profile.key, profile)
  }
  sameJson([...profiles.keys()].sort(), [...profileKeys].sort(), 'Manifest profile keys differ from the fixed profile set')
  const sum = key => profileKeys.reduce((total, name) => total + profiles.get(name).expected[key], 0)
  check(sum('tests') === manifest.historicalTests && sum('pass') === manifest.historicalPass && sum('fail') === manifest.historicalFail,
    'Historical totals do not equal the profile results')
  const latest = profiles.get('boundaries').expected
  check(latest.tests === manifest.latestTests && latest.pass === manifest.latestPass && latest.fail === manifest.latestFail,
    'Latest totals do not equal the boundaries profile')
  check(profiles.get('idle-red').expected.pass === 0 && profiles.get('idle-red').expected.fail > 0,
    'The idle-red profile must preserve its failing characterization')
  check(profiles.get('coalescing-red').expected.pass === 0 && profiles.get('coalescing-red').expected.fail > 0,
    'The coalescing-red profile must preserve its failing characterization')
  check(profiles.get('idle-red').expected.exit !== 0 && profiles.get('coalescing-red').expected.exit !== 0,
    'RED profiles must retain their failing process exits')
  for (const key of ['idle-green', 'coalescing-green', 'boundaries']) {
    const result = profiles.get(key).expected
    check(result.exit === 0 && result.pass === result.tests && result.fail === 0, `${key} must be a passing profile`)
  }

  const externalExpected = (frozen, label) => {
    const records = [frozen.runtime, frozen.ledger, ...frozen.externalInputs]
    check(frozen.runtime && frozen.ledger && Array.isArray(frozen.externalInputs), `${label} has incomplete external pin metadata`)
    const rows = records.map(record => {
      check(record && typeof record.path === 'string' && isAbsolute(record.path), `${label} has an invalid external path record`)
      check(typeof record.sha256 === 'string' && /^[a-f0-9]{64}$/u.test(record.sha256), `${label} has an invalid external digest`)
      return { sha256: record.sha256, path: record.path }
    }).sort((a, b) => a.path < b.path ? -1 : a.path > b.path ? 1 : 0)
    return rows
  }
  const allProfileFiles = new Map(), frozenByKey = new Map()
  for (const key of profileKeys) {
    const profile = profiles.get(key), base = profile.relativeRoot
    const frozenPath = `${base}/frozen.json`
    const frozen = parseJson(get(frozenPath).bytes, `${key}/frozen.json`)
    frozenByKey.set(key, frozen)
    check(frozen.purpose === 'pure-full-setup-progress-boundary', 'Unexpected frozen profile purpose')
    check(frozen.runtime?.bytes === 121911744 && frozen.runtime.sha256 === '9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a', 'Unexpected frozen runtime pin')
    check(frozen.schemaVersion === 1 && frozen.sourceHead === expected.sourceHead, `${key} frozen metadata pin mismatch`)
    check(frozen.ledger?.sha256 === expected.ledgerSha256, `${key} frozen ledger digest mismatch`)
    check(frozen.expected && frozen.expected.tests === profile.expected.tests && frozen.expected.pass === profile.expected.pass &&
      frozen.expected.fail === profile.expected.fail && frozen.expected.exit === profile.expected.exit, `${key} frozen expected result mismatch`)
    for (const flag of proofOnlyFlags) check(frozen[flag] === false, `${key} frozen ${flag} must remain false`)
    check(frozen.researchArtifact === true, `${key} frozen metadata must identify a research artifact`)
    check(Array.isArray(frozen.files), `${key} frozen file inventory is invalid`)
    check(frozen.files.length === (key === 'boundaries' ? 6 : 3), `${key} frozen file count mismatch`)
    const names = new Set()
    const profileSumRows = [{ sha256: get(frozenPath).sha256, path: 'frozen.json' }]
    let sourceFound = false
    for (const row of frozen.files) {
      check(row && typeof row.name === 'string' && !names.has(row.name), `${key} has a duplicate frozen file`)
      names.add(row.name)
      const rel = safeRelative(row.name)
      check(rel.split('/').length === 1, `${key} frozen file name must be a leaf`)
      const archivePath = `${base}/${rel}`, actual = get(archivePath)
      check(Number.isSafeInteger(row.bytes) && actual.bytes.length === row.bytes, `${archivePath} byte count differs from frozen metadata`)
      check(row.sha256 === actual.sha256, `${archivePath} digest differs from frozen metadata`)
      // originalIdentity describes the source at freeze time; copyIdentity is retained as evidence only.
      check(row.originalIdentity && row.copyIdentity, `${archivePath} lacks frozen identity records`)
      if (row.name === 'saved-menu-full-setup-progress.mjs') {
        sourceFound = true
        check(row.sha256 === profile.sourceSha256, `${key} source hash differs from its profile pin`)
      }
      allProfileFiles.set(`${key}/${row.name}`, actual.bytes)
      profileSumRows.push({ sha256: row.sha256, path: row.name })
    }
    check(sourceFound, `${key} does not contain its source module`)
    const expectedProfileLeaves = [
      `${base}/frozen.json`, `${base}/SHA256SUMS`, `${base}/EXTERNAL-SHA256SUMS`,
      ...[...names].map(name => `${base}/${name}`),
    ].sort()
    sameJson([...files.keys()].filter(path => path.startsWith(`${base}/`)).sort(), expectedProfileLeaves, `${key} contains unexpected or missing leaves`)
    const profileSums = parseSums(get(`${base}/SHA256SUMS`).bytes, `${key}/SHA256SUMS`)
    profileSumRows.sort((a, b) => a.path < b.path ? -1 : a.path > b.path ? 1 : 0)
    sameJson(profileSums, profileSumRows, `${key}/SHA256SUMS does not bind frozen copies and metadata`)
    const externalSums = parseSums(get(`${base}/EXTERNAL-SHA256SUMS`).bytes, `${key}/EXTERNAL-SHA256SUMS`, true)
    externalSums.sort((a, b) => a.path < b.path ? -1 : a.path > b.path ? 1 : 0)
    sameJson(externalSums, externalExpected(frozen, key), `${key}/EXTERNAL-SHA256SUMS differs from frozen external metadata`)
  }

  const history = parseJson(get(manifest.nativeHistoryRelative).bytes, 'native-history.json')
  check(history.schemaVersion === 1, 'Native history schema version mismatch')
  ownKeys(history, ['schemaVersion', 'profiles'], 'Unexpected native history fields')
  ownKeys(history.profiles, profileKeys, 'Native history profile inventory mismatch')
  let nativeReturns = 0
  const readNativeReceipt = (receipt, label, expectedExit) => {
    check(receipt && typeof receipt === 'object' && !Array.isArray(receipt), `${label} is not a native API result`)
    check(typeof receipt.chunk_id === 'string' && receipt.chunk_id.length > 0, `${label} has no native chunk id`)
    check(!Object.hasOwn(receipt, 'session_id'), `${label} must not have a session id`)
    check(Number.isSafeInteger(receipt.exit_code) && receipt.exit_code === expectedExit, `${label} exit code mismatch`)
    check(typeof receipt.output === 'string' && Buffer.byteLength(receipt.output) <= maxFileBytes, `${label} output is missing or overlarge`)
    check(!receipt.output.includes('Warning: truncated output'), `${label} output is truncated`)
    nativeReturns++
    return receipt.output
  }
  const tapCounts = (output, key, profileExpected) => {
    check(!/Warning:|unhandledRejection|asynchronous activity/iu.test(output), key + ' output contains an asynchronous warning')
    const count = label => {
      const matches = [...output.matchAll(new RegExp('^ℹ ' + label + ' (\\d+)$', 'gmu'))]
      check(matches.length === 1, key + ' summary has an invalid ' + label + ' count')
      return Number(matches[0][1])
    }
    const actual = { tests: count('tests'), pass: count('pass'), fail: count('fail'), cancelled: count('cancelled'), skipped: count('skipped'), todo: count('todo') }
    check(actual.tests === profileExpected.tests && actual.pass === profileExpected.pass && actual.fail === profileExpected.fail &&
      actual.cancelled === 0 && actual.skipped === 0 && actual.todo === 0, key + ' totals do not match the expected profile')
    return actual
  }
  const nativeChunks = new Set()
  for (const key of profileKeys) {
    const run = history.profiles[key], profile = profiles.get(key), frozen = frozenByKey.get(key), base = profile.relativeRoot
    ownKeys(run, ['freeze', 'external', 'execution', 'post'], key + ' native history record is incomplete')
    for (const action of ['freeze', 'external', 'post']) readNativeReceipt(run[action], key + '/' + action, 0)
    const exp = profile.expected, output = readNativeReceipt(run.execution, key + '/execution', exp.exit)
    for (const action of ['freeze', 'external', 'execution', 'post']) {
      check(!nativeChunks.has(run[action].chunk_id), 'A native return was reused')
      nativeChunks.add(run[action].chunk_id)
    }
    tapCounts(output, key, exp)
    if (key === 'idle-red') check(/0 !== 1/u.test(output), 'Idle RED does not preserve its initial request-count failure')
    if (key === 'coalescing-red') check(output.includes('Got unwanted exception') && /pending request/iu.test(output), 'Coalescing RED does not preserve its initial busy-observation failure')
    const receipt = parseJson(Buffer.from(run.freeze.output), key + ' freeze receipt'), frozenFile = get(base + '/frozen.json')
    check(receipt.root === frozen.root && receipt.files === frozen.files.length && receipt.leaves === frozen.files.length + 3, key + ' freeze receipt root/count mismatch')
    check(receipt.frozen.bytes === frozenFile.bytes.length && receipt.frozen.sha256 === frozenFile.sha256, key + ' freeze receipt metadata mismatch')
    check(receipt.testsInvoked === false && receipt.setupInvoked === false && receipt.fixtureCreated === false && receipt.fullGoalComplete === false, key + ' freeze receipt scope mismatch')
    const local = frozen.files.map(p => ({ name: p.name, sha256: p.sha256 })).concat({ name: 'frozen.json', sha256: frozenFile.sha256 }).sort((a, b) => a.name < b.name ? -1 : 1)
    const external = externalExpected(frozen, key)
    const expectedExternalOutput = local.map(p => p.name + ': OK').concat(external.map(p => p.path + ': OK')).join('\n') + '\n'
    check(run.external.output === expectedExternalOutput, key + ' original external checksum return mismatch')
    check(receipt.localChecksumEntries === local.length && receipt.externalChecksumEntries === external.length, key + ' checksum receipt count mismatch')
    const originalsPath = 'support/' + key + '-originals.json'
    const originals = parseJson(get(originalsPath).bytes, originalsPath)
    sameJson(originals, { freeze: run.freeze, external: run.external, execution: run.execution }, key + ' saved original three returns mismatch')
    const post = parseJson(Buffer.from(run.post.output), key + ' post receipt')
    check(post.proofLeaves === frozen.files.length + 3 && post.currentOriginals === frozen.files.length, key + ' post receipt count mismatch')
    check(post.tests === exp.tests && post.pass === exp.pass && post.fail === exp.fail && post.firstAssertionOnly === (exp.exit === 1), key + ' post receipt result mismatch')
    check(post.pureOnly === true && post.setupInvoked === false && post.fixtureCreated === false && post.fullGoalComplete === false, key + ' post scope mismatch')
    check(post.originals.bytes === get(originalsPath).bytes.length && post.originals.sha256 === get(originalsPath).sha256, key + ' post originals hash mismatch')
    const invPath = 'support/' + key + '-inventory.json', invFile = get(invPath), inv = parseJson(invFile.bytes, invPath)
    check(post.inventory.bytes === invFile.bytes.length && post.inventory.sha256 === invFile.sha256, key + ' post inventory hash mismatch')
    check(inv.root === frozen.root && inv.sourceHead === expected.sourceHead && inv.proofs.length === frozen.files.length + 3, key + ' saved inventory scope/count mismatch')
    sameJson(inv.proofRoot, frozen.proofRoot, key + ' saved original proof-root identity mismatch')
    for (const p of inv.proofs) {
      check(typeof p.name === 'string' && !p.name.includes('/'), key + ' inventory file is not a leaf')
      const f = get(base + '/' + p.name)
      check(p.bytes === f.bytes.length && p.sha256 === f.sha256, key + ' saved inventory bytes/hash mismatch')
    }
  }
  check(nativeReturns === manifest.originalProfileApiReturns, 'Original native API return count mismatch')

  const contract = parseJson(get(manifest.contractRelative).bytes, 'contract-clarification.json')
  check(contract.schemaVersion === 1 && contract.testsRerun === false, 'Contract clarification scope mismatch')
  check(contract.previous?.bytes === 6082 && contract.previous.sha256 === sourceHashes['coalescing-green'], 'Previous source pin mismatch')
  check(contract.previous.previousSha256 === sourceHashes['coalescing-red'], 'Previous implementation lineage mismatch')
  check(contract.current?.bytes === 6513 && contract.current.sha256 === '1ffb9d2a5feffdd8957cbd41a1b95239f0b41b1f3d2d73e61cd8ea5831d47ff7', 'Current source pin mismatch')
  for (const flag of ['setupInvoked', 'fixtureCreated', 'fullGoalComplete']) check(contract[flag] === false, `Contract ${flag} must remain false`)
  check(contract.executableBytesIdentical === true && contract.executableSha256 === 'cabc363c277bb8655b535035eacffb6bebb454274470a83747905cc4f158d591',
    'Executable-preservation claim mismatch')
  const currentSource = get(manifest.currentSourceRelative).bytes
  check(currentSource.length === contract.current.bytes && hash(currentSource) === contract.current.sha256, 'Current archived source does not match its fixed pin')
  const previousSource = allProfileFiles.get('coalescing-green/saved-menu-full-setup-progress.mjs')
  const currentText = currentSource.toString('utf8'), previousText = previousSource.toString('utf8')
  const occurrences = (text, fragment) => text.split(fragment).length - 1
  check(occurrences(currentText, contract.newComment) === 1 && occurrences(previousText, contract.oldComment) === 1,
    'Contract comments do not occur exactly once in their pinned sources')
  const executableCurrent = Buffer.from(currentText.replace(contract.newComment, ''), 'utf8')
  const executablePrevious = Buffer.from(previousText.replace(contract.oldComment, ''), 'utf8')
  check(hash(executableCurrent) === contract.executableSha256 && hash(executablePrevious) === contract.executableSha256 &&
    executableCurrent.equals(executablePrevious), 'Current and previous executable bytes differ beyond the documented comment')
  const recommentedPrevious = Buffer.from(previousText.replace(contract.oldComment, () => contract.newComment), 'utf8')
  check(recommentedPrevious.equals(currentSource), 'Current source is not exactly the documented comment replacement')

  for (const [red, green, name, sha256] of [
    ['idle-red', 'idle-green', 'saved-menu-full-setup-progress.test.mjs', '2b5177f69868174121e79bff1fb6f6d4ccdcbbaaaae347c766df812adbbcd087'],
    ['coalescing-red', 'coalescing-green', 'saved-menu-full-setup-progress-coalescing-02.test.mjs', 'dac0e97f1dd19ff51a86b279e787ad596d4429806beddb958fa37f028fdf73d6'],
  ]) {
    const redBytes = allProfileFiles.get(red + '/' + name), greenBytes = allProfileFiles.get(green + '/' + name)
    check(redBytes && greenBytes && redBytes.equals(greenBytes) && hash(redBytes) === sha256, 'A TDD primary changed between RED and GREEN')
  }
  for (const name of [
    'saved-menu-full-setup-progress.test.mjs', 'saved-menu-full-setup-progress-coalescing-02.test.mjs',
    'saved-menu-full-setup-progress-state-boundaries-01.test.mjs', 'saved-menu-full-setup-progress-input-boundaries-01.test.mjs',
  ]) check(get('proof/' + name).bytes.equals(allProfileFiles.get('boundaries/' + name)), 'Current test source differs from the boundary profile')
  check(manifest.sourceReviewRelative === 'support/source-review-02.json', 'Unexpected source review path')
  const review = parseJson(get(manifest.sourceReviewRelative).bytes, 'Source review')
  check(Array.isArray(review.currentFindings) && review.currentFindings.length === 0 &&
    Array.isArray(review.currentProductFindings) && review.currentProductFindings.length === 0 &&
    review.fullProbeOrIntegrationApproved === false, 'Source review scope/findings mismatch')
  sameJson([...review.referencesApplied].sort(), ['code-simplification', 'performance-optimization', 'security-and-hardening'], 'Source review does not apply all three references')
  for (const [rel, pin] of directoryPins) {
    const path = rel ? join(root, rel) : root
    sameJson(verifyDirectory(path, 'Final archive directory'), pin, 'Directory identity changed after traversal')
    sameJson(directoryEntries(path), directoryNames.get(rel), 'Directory entries changed after traversal')
  }
  for (const [rel, file] of files) {
    const path = join(root, rel)
    sameJson(fullIdentity(lstatSync(path, { bigint: true })), file.identity, rel + ' identity changed after read')
    check(realpathSync(path) === path, rel + ' path changed after read')
  }

  process.stdout.write(JSON.stringify({
    event: 'artifact-verified', artifactCount: artifacts.size, profileCount: profileKeys.length,
    leafCount: files.size, bytesRead: totalBytes, nativeApiReturns: nativeReturns,
    latestTests: manifest.latestTests, historicalTests: manifest.historicalTests,
    setupInvoked: false, fixtureCreated: false, nativeAddonLoaded: false, fullGoalComplete: false,
  }) + '\n')
}

try { main() }
catch (error) {
  process.stderr.write(JSON.stringify({ event: 'artifact-verification-failed', error: String(error?.stack ?? error).slice(0, 8192) }) + '\n')
  process.exitCode = 1
}
