import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { closeSync, constants, fstatSync, lstatSync, openSync, readSync, readdirSync, realpathSync } from 'node:fs'
import { basename, dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { checkedFile, directoryPin, sourcePins } from './saved-menu-snapshot-custody-prepare.mjs'
import { assessSnapshotCustodyPhase } from './saved-menu-snapshot-custody-assessment.mjs'
import { createSnapshotResourceBoundary } from './saved-menu-snapshot-resources.mjs'

/** The collector's checkpoint read boundary, exposed without running collection. */
export function readSnapshotCheckpoint(path) {
  // Keep general evidence retention small; only checkpoints admit the writer's 512 KiB bound.
  const maximum = 512 * 1024
  const selected = checkedFile(path, maximum, false)
  const identity = stat => Object.fromEntries(['dev', 'ino', 'uid', 'mode', 'size', 'mtimeNs', 'ctimeNs'].map(key => [key, String(stat[key])]))
  const fd = openSync(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK)
  const errors = []
  let content
  try {
    assert.equal(realpathSync(path), path)
    assert.deepEqual(identity(fstatSync(fd, { bigint: true })), selected.identity)
    const buffer = Buffer.alloc(selected.bytes + 1)
    let total = 0
    while (total < buffer.length) {
      const count = readSync(fd, buffer, total, buffer.length - total, null)
      if (count === 0) break
      total += count
      assert.ok(total <= maximum)
    }
    assert.equal(total, selected.bytes)
    content = buffer.subarray(0, total)
    assert.equal(createHash('sha256').update(content).digest('hex'), selected.sha256)
    assert.deepEqual(identity(fstatSync(fd, { bigint: true })), selected.identity)
    assert.deepEqual(identity(lstatSync(path, { bigint: true })), selected.identity)
    assert.equal(realpathSync(path), path)
  } catch (error) { errors.push(error) }
  try { closeSync(fd) } catch (error) { errors.push(error) }
  if (errors.length === 1) throw errors[0]
  if (errors.length > 1) throw new AggregateError(errors, 'Checkpoint read and close failed', { cause: errors[0] })
  return { ...selected, content }
}

const repository = '/Users/taowang/projects/tockteam'
const work = '/Users/taowang/Documents/Codex/2026-10-31/read/work'
const node = join(repository, '.stage/node-runtime/bin/node')
const head = '96552b573b87e7f7a39ff9202a7fdf7f4f3ed9d6'
const preparerSha256 = 'ad7f9a096e7fef4aa9c1aed86ddfbf6794ad9e846bb6c5ff86f077592d784e3b'
const assessmentSha256 = 'c8149831f58e681ec2d4c9b5a1eb67902ae9bc15e7c949281788086b66b053bb'
const runtimeSha256 = '9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a'
const self = fileURLToPath(import.meta.url)
const json = selected => JSON.parse(selected.content.toString('utf8'))
const lines = output => {
  assert.equal(typeof output, 'string'); assert.ok(Buffer.byteLength(output) <= 65536)
  assert.ok(!output.includes('Warning: truncated output'))
  return output.split('\n').filter(line => line.trim()).map(line => JSON.parse(line))
}
const toolReceipt = value => {
  assert.ok(value && typeof value === 'object' && !Array.isArray(value))
  assert.equal(value.session_id, undefined)
  assert.ok(typeof value.chunk_id === 'string' && value.chunk_id.length > 0 && value.chunk_id.length <= 128)
  assert.ok(Number.isSafeInteger(value.exit_code))
  return value
}
const invocationTrace = envelope => {
  const chunks = envelope.executionChunks
  assert.ok(Array.isArray(chunks) && chunks.length > 0 && chunks.length <= 16)
  const receipt = toolReceipt(envelope.execution)
  assert.deepEqual(chunks.at(-1), receipt)
  const session = chunks.length > 1 ? chunks[0].session_id : undefined
  if (chunks.length > 1) assert.ok(Number.isSafeInteger(session) && session > 0)
  const outputs = chunks.map((chunk, index) => {
    assert.ok(chunk && typeof chunk === 'object' && !Array.isArray(chunk))
    assert.ok(typeof chunk.chunk_id === 'string' && chunk.chunk_id.length > 0 && chunk.chunk_id.length <= 128)
    assert.equal(typeof chunk.output, 'string')
    if (index < chunks.length - 1) { assert.equal(chunk.exit_code, undefined); assert.equal(chunk.session_id, session) }
    assert.ok(!chunk.output.includes('Warning: truncated output'))
    return chunk.output
  })
  const output = outputs.join('')
  assert.ok(Buffer.byteLength(output) <= 65536)
  return { receipt, output, chunkIds: chunks.map(chunk => chunk.chunk_id) }
}
const mode600 = selected => assert.equal(Number(selected.identity.mode) & 0o777, 0o600)
const absent = path => {
  try { lstatSync(path) }
  catch (error) { if (error.code === 'ENOENT') return true; throw error }
  return false
}

/** Read-only join. Trusted tool-receipt origin and pre-evaluation source checks remain caller obligations. */
function main() {
  assert.equal(self, join(work, 'saved-menu-snapshot-custody-collect.mjs'))
  assert.equal(realpathSync(process.execPath), node)
  assert.equal(process.version, 'v24.20.0'); assert.equal(process.versions.modules, '137')
  assert.equal(process.versions.v8, '13.6.233.17-node.53'); assert.equal(process.arch, 'arm64'); assert.equal(process.platform, 'darwin')
  assert.deepEqual(process.execArgv, []); assert.equal(process.argv.length, 7)
  const [phase, preparationPath, preparationSha256, invocationPath, invocationSha256] = process.argv.slice(2)
  assert.ok(['success', 'failure', 'hold'].includes(phase))
  const environmentNames = new Set(['HOME', 'PATH', 'LANG', 'LC_ALL', 'NODE_DISABLE_COMPILE_CACHE', '__CF_USER_TEXT_ENCODING'])
  assert.ok(Object.keys(process.env).every(key => environmentNames.has(key)))
  assert.equal(process.env.PATH, '/usr/bin:/bin'); assert.equal(process.env.LANG, 'C'); assert.equal(process.env.LC_ALL, 'C')
  assert.equal(process.env.NODE_DISABLE_COMPILE_CACHE, '1')
  assert.ok(typeof process.env.HOME === 'string' && process.env.HOME.length > 0)
  if (process.env.__CF_USER_TEXT_ENCODING !== undefined) assert.match(process.env.__CF_USER_TEXT_ENCODING, /^0x[0-9a-f]{1,16}:0x[0-9a-f]{1,16}:0x[0-9a-f]{1,16}$/iu)
  const git = args => execFileSync('/usr/bin/git', args, { cwd: repository, encoding: 'utf8', timeout: 5000, maxBuffer: 1024 * 1024,
    env: { HOME: process.env.HOME, PATH: '/usr/bin:/bin:/usr/sbin:/sbin', LANG: 'C', LC_ALL: 'C' } })
  assert.equal(git(['rev-parse', 'HEAD']).trim(), head)
  assert.equal(git(['status', '--porcelain=v1', '-z', '--untracked-files=all']), '')
  const collector = checkedFile(self, 65536), preparer = checkedFile(join(work, 'saved-menu-snapshot-custody-prepare.mjs'), 65536)
  const assessor = checkedFile(join(work, 'saved-menu-snapshot-custody-assessment.mjs'), 65536)
  assert.equal(preparer.sha256, preparerSha256); assert.equal(assessor.sha256, assessmentSha256)
  const readReceipt = (path, digest) => {
    assert.ok(typeof path === 'string' && path.startsWith(work + '/') && path.length <= 1024 && resolve(path) === path && path.endsWith('.json'))
    assert.match(digest, /^[0-9a-f]{64}$/u)
    const selected = checkedFile(path, 65536); assert.equal(selected.sha256, digest)
    return { selected, value: json(selected) }
  }
  const preparation = readReceipt(preparationPath, preparationSha256), invocation = readReceipt(invocationPath, invocationSha256)
  const preparationEnvelope = preparation.value
  assert.equal(preparationEnvelope.schemaVersion, 1); assert.equal(preparationEnvelope.kind, 'snapshot-custody-preparation-invocation'); assert.equal(preparationEnvelope.phase, phase)
  assert.deepEqual(preparationEnvelope.command, { executable: node, args: [join(work, 'saved-menu-snapshot-custody-prepare.mjs'), phase], cwd: repository,
    environment: { HOME: process.env.HOME, PATH: '/usr/bin:/bin', LANG: 'C', LC_ALL: 'C', NODE_DISABLE_COMPILE_CACHE: '1' } })
  const preparationTrace = invocationTrace(preparationEnvelope), preparationReceipt = preparationTrace.receipt
  assert.equal(preparationReceipt.exit_code, 0)
  const events = lines(preparationTrace.output)
  assert.deepEqual(events.map(event => event.event), ['custody-root-planned', 'custody-root-created', 'custody-prepared'])
  const [planned, created, prepared] = events
  assert.equal(prepared.phase, phase); assert.equal(prepared.head, head); assert.equal(prepared.sourceFiles, 11); assert.equal(prepared.resourceReads, 1)
  for (const key of ['actualChildLaunched', 'nativeAddonLoaded', 'largeFixtureCreated', 'performanceMeasured', 'launchApproved', 'fullGoalComplete']) assert.equal(prepared[key], false)
  assert.equal(planned.phase, phase); assert.equal(planned.root, prepared.root); assert.equal(planned.rootCreated, false); assert.equal(planned.actualChildLaunched, false)
  assert.equal(created.phase, phase); assert.equal(created.actualChildLaunched, false)
  const root = prepared.root, ownerSha256 = prepared.ownerSha256
  assert.ok(typeof root === 'string' && root.length <= 1024 && resolve(root) === root && dirname(root) === work)
  assert.match(basename(root), /^saved-menu-custody\.noindex-[A-Za-z0-9][A-Za-z0-9-]{0,63}$/u)
  assert.match(ownerSha256, /^[0-9a-f]{64}$/u)
  const rootIdentity = directoryPin(root, true), frozen = join(root, 'frozen'), frozenIdentity = directoryPin(frozen, true)
  assert.deepEqual(rootIdentity, created.rootIdentity)
  const ownerFile = checkedFile(join(root, 'owner.json'), 16384); mode600(ownerFile)
  assert.equal(ownerFile.sha256, ownerSha256); assert.deepEqual(ownerFile.identity, prepared.ownerIdentity)
  const owner = json(ownerFile)
  assert.equal(owner.schemaVersion, 1); assert.equal(owner.purpose, 'snapshot-custody-control'); assert.equal(owner.phase, phase); assert.equal(owner.head, head)
  assert.equal(owner.home, process.env.HOME); assert.equal(owner.resourceReads, 1)
  assert.deepEqual(owner.root, rootIdentity); assert.deepEqual(owner.frozen, frozenIdentity)
  assert.deepEqual(owner.resourceTarget, prepared.resourceTarget); assert.deepEqual(directoryPin(work), owner.resourceTarget)
  assert.equal(rootIdentity.dev, owner.resourceTarget.dev); assert.equal(frozenIdentity.dev, rootIdentity.dev)
  assert.deepEqual(owner.preparer, { path: join(work, 'saved-menu-snapshot-custody-prepare.mjs'), bytes: preparer.bytes, sha256: preparer.sha256, identity: preparer.identity })
  const runtime = checkedFile(node, 121911744, false)
  assert.equal(runtime.bytes, 121911744); assert.equal(runtime.sha256, runtimeSha256)
  assert.deepEqual(owner.runtime, { path: node, bytes: runtime.bytes, sha256: runtime.sha256, identity: runtime.identity })
  assert.deepEqual(owner.resourceRecord, prepared.resourceRecord)
  assert.deepEqual(owner.resourceSample.failures, [])
  const setupResources = createSnapshotResourceBoundary({ readResources: () => owner.resourceSample.values })
  assert.deepEqual(setupResources.check('before-custody-setup'), owner.resourceRecord)
  const names = Object.keys(sourcePins).sort()
  assert.deepEqual(readdirSync(frozen).sort(), names)
  assert.deepEqual(owner.files.map(row => row.name).sort(), names)
  const sourceFiles = []
  for (const row of owner.files) {
    assert.equal(row.sha256, sourcePins[row.name])
    const selected = checkedFile(join(frozen, row.name), 65536); mode600(selected)
    assert.equal(selected.sha256, row.sha256); assert.equal(selected.bytes, row.bytes)
    sourceFiles.push({ name: row.name, bytes: selected.bytes, sha256: selected.sha256, identity: selected.identity })
  }
  const envelope = invocation.value
  assert.equal(envelope.schemaVersion, 1); assert.equal(envelope.kind, 'snapshot-custody-parent-invocation')
  assert.equal(envelope.phase, phase); assert.equal(envelope.ownerSha256, ownerSha256); assert.deepEqual(envelope.command, prepared.command)
  assert.deepEqual(prepared.command, { executable: node, args: [join(frozen, 'saved-menu-snapshot-custody-supervisor.mjs'), phase], cwd: repository,
    environment: { HOME: owner.home, PATH: '/usr/bin:/bin', LANG: 'C', LC_ALL: 'C', NODE_DISABLE_COMPILE_CACHE: '1',
      TOCKTEAM_SNAPSHOT_CUSTODY_ROOT: root, TOCKTEAM_SNAPSHOT_CUSTODY_OWNER_SHA256: ownerSha256 } })
  const parentTrace = invocationTrace(envelope), parentReceipt = parentTrace.receipt, summaries = lines(parentTrace.output)
  assert.equal(summaries.length, 1)
  const summary = summaries[0], resultFile = checkedFile(join(root, `${phase}-result.json`), 65536); mode600(resultFile)
  const result = json(resultFile)
  const assessment = assessSnapshotCustodyPhase({ expected: { phase, root, head, ownerSha256 }, owner, result, summary, exitCode: parentReceipt.exit_code })
  assert.deepEqual(result.lastSample.failures, [])
  assert.equal(result.resourceSnapshots.length, 1)
  const childResources = createSnapshotResourceBoundary({ readResources: () => result.lastSample.values })
  assert.deepEqual(childResources.check('before-child'), result.resourceSnapshots[0])
  const stages = ['admission-clock', 'admission-resources', 'begin-work', 'actors-stopped', 'fixture-removed', 'terminal-evidence']
  const checkpoints = stages.map((stage, sequence) => {
    const name = `snapshot-progress-${String(sequence).padStart(3, '0')}.json`, selected = readSnapshotCheckpoint(join(root, name)); mode600(selected)
    const value = json(selected)
    assert.equal(value.schemaVersion, 1); assert.equal(value.sequence, sequence); assert.equal(value.stage, stage); assert.equal(value.ownerSha256, ownerSha256)
    return { name, stage, sha256: selected.sha256, identity: selected.identity, value }
  })
  assert.deepEqual(checkpoints[1].value.metadata, result.resourceSnapshots[0])
  for (const checkpoint of checkpoints.slice(2)) assert.equal(checkpoint.value.metadata.successClaim, false)
  assert.equal(checkpoints[3].value.metadata.actorsStopped, true); assert.equal(checkpoints[3].value.metadata.fixtureRemoved, false)
  assert.equal(checkpoints[4].value.metadata.fixtureRemoved, true)
  const terminal = checkpoints[5].value.metadata
  assert.equal(terminal.actorsStopped, true); assert.equal(terminal.fixtureRemoved, true); assert.equal(terminal.terminalEvidenceWritten, false)
  assert.equal(terminal.workCompleted, phase === 'success'); assert.equal(terminal.failureCount, phase === 'success' ? 0 : 1)
  const logFile = checkedFile(join(root, `${phase}-child.log`), 65536); mode600(logFile)
  const log = lines(logFile.content.toString('utf8'))
  assert.deepEqual(log, [{ event: 'custody-ready', phase, pid: result.rootIdentity.pid, parentPid: result.rootIdentity.parent }])
  assert.equal(absent(join(root, `${phase}-tmp.noindex`)), true)
  assert.deepEqual(readdirSync(root).sort(), ['frozen', 'owner.json', `${phase}-child.log`, `${phase}-result.json`, ...checkpoints.map(row => row.name)].sort())
  const after = checkedFile(join(root, 'owner.json'), 16384)
  assert.deepEqual(after.identity, ownerFile.identity); assert.ok(after.content.equals(ownerFile.content))
  assert.deepEqual(directoryPin(root, true), rootIdentity); assert.deepEqual(directoryPin(frozen, true), frozenIdentity)
  assert.equal(git(['rev-parse', 'HEAD']).trim(), head)
  process.stdout.write(JSON.stringify({ event: 'custody-phase-evidence-collected', phase, root, ownerSha256, head, assessment,
    requiresTrustedToolReceiptOrigin: true, sourceFiles, checkpoints: checkpoints.map(({ name, stage, sha256, identity }) => ({ name, stage, sha256, identity })),
    preparationReceipt: { chunkId: preparationReceipt.chunk_id, chunkIds: preparationTrace.chunkIds, sha256: preparation.selected.sha256 },
    parentReceipt: { chunkId: parentReceipt.chunk_id, chunkIds: parentTrace.chunkIds, exitCode: parentReceipt.exit_code, sha256: invocation.selected.sha256 },
    result: { sha256: resultFile.sha256, identity: resultFile.identity }, childLog: { sha256: logFile.sha256, identity: logFile.identity },
    collector: { path: self, sha256: collector.sha256, identity: collector.identity },
    independentTemporaryAbsence: true, actualOsProcessQuery: false, actualOsSignal: false, actualHostResourcesRead: false,
    nativeAddonLoaded: false, largeFixtureCreated: false, performanceMeasured: false, launchApproved: false, fullGoalComplete: false }) + '\n')
}

if (process.argv[1] && resolve(process.argv[1]) === self) {
  try { main() }
  catch (error) { process.stderr.write(JSON.stringify({ event: 'custody-collection-failed', error: String(error?.stack ?? error).slice(0, 8192), fullGoalComplete: false }) + '\n'); process.exitCode = 1 }
}
