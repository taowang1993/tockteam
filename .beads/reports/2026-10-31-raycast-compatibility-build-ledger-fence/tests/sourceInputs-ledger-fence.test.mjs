import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync as readSourceFile, writeFileSync } from 'node:fs'
import path from 'node:path'
import { runInNewContext } from 'node:vm'
import test from 'node:test'
import ts from '/Users/taowang/projects/tockteam/node_modules/typescript/lib/typescript.js'

const work = '/Users/taowang/Documents/Codex/2026-10-31/read/work'
const repo = '/fixture/tockteam'
const ledgerRelative = '.beads/reports/2026-10-31-raycast-compatibility-reconciliation/compatibility-ledger.json'
const ledgerPath = path.join(repo, ledgerRelative)
const sourcePinPath = 'src/pinned-input.ts'
const trackedPaths = Object.freeze(['src/tracked-input.ts', 'tests/tracked-input.test.ts'])
const gitScopes = Object.freeze(['src', 'plugins', 'scripts', 'tests', 'web', 'assets', 'bin', 'package.json', 'pnpm-lock.yaml', 'dsh-source.json', 'cordis.patch.yml', 'tsconfig.json', 'THIRD_PARTY_NOTICES.md', 'LICENSE'])
const fixedPaths = Object.freeze([
  'plugins/tocktutor/build-manifest.json',
  'tests/desktop-package-notices.test.ts',
  'tests/stage-dsh.test.ts',
  'src/launcher-command-aliases.ts',
  'src/launcher-user-raycast-command-aliases.ts',
  'src/user-raycast-command-alias-contract.ts',
  'tests/launcher-command-aliases.test.ts',
  'tests/launcher-user-raycast-command-alias-renderer.test.ts',
  'tests/user-raycast-command-alias-contract.test.ts',
  'node_modules/typescript/bin/tsc',
  'node_modules/typescript/lib/tsc.js',
  'node_modules/typescript/lib/_tsc.js',
  'node_modules/typescript/lib/typescript.js',
  'node_modules/typescript/package.json',
  '.stage/node-runtime/bin/node',
])
const virtualDriverPath = `${work}/current-compatibility-build-v2-driver.mjs`
const virtualSupervisorPath = `${work}/current-compatibility-build-v2-supervisor.mjs`
const virtualCustodyPath = `${work}/current-compatibility-build-process-custody.mjs`
const redSnapshotsPath = path.join(work, 'current-compatibility-build-ledger-fence-red-snapshots.json')
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex')
const originalDriverPath = path.join(work, 'current-compatibility-build-v2-driver.mjs')
const driverBytes = readSourceFile(originalDriverPath)
const driverSource = driverBytes.toString('utf8')
const sourceFile = ts.createSourceFile(originalDriverPath, driverSource, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS)
assert.equal(sourceFile.parseDiagnostics.length, 0, 'v2 driver must parse before helper extraction')
const sourceInputFunctions = sourceFile.statements.filter(statement => ts.isFunctionDeclaration(statement)
  && statement.name?.text === 'sourceInputs')
assert.equal(sourceInputFunctions.length, 1, 'exactly one sourceInputs function must exist')
const sourceInputsText = sourceInputFunctions[0].getText(sourceFile)
const sourceInputsSha256 = sha256(Buffer.from(sourceInputsText))
const sourceBytes = Buffer.from('export const pinnedInput = "frozen-source"\n')
const correctSourceSha256 = sha256(sourceBytes)
const frozenRepositoryFiles = Object.freeze([
  Object.freeze([sourcePinPath, sourceBytes.toString('utf8')]),
  ...trackedPaths.map(relative => Object.freeze([relative, `tracked: ${relative}\n`])),
  ...fixedPaths.map(relative => Object.freeze([relative, `fixed: ${relative}\n`])),
])
const virtualExternalFiles = Object.freeze([
  Object.freeze([virtualDriverPath, 'virtual v2 driver bytes\n']),
  Object.freeze([virtualSupervisorPath, 'virtual v2 supervisor bytes\n']),
  Object.freeze([virtualCustodyPath, 'virtual custody bytes\n']),
])

function ledgerText({ marker = 'frozen-ledger-v1', declaredSha256 = correctSourceSha256, path = sourcePinPath } = {}) {
  const sourcePin = Object.freeze({ path, sha256: declaredSha256 })
  const ledger = Object.freeze({
    version: 1,
    marker,
    sourcePins: Object.freeze([sourcePin]),
  })
  return JSON.stringify(ledger)
}

function makeFixture({ marker, declaredSha256 = correctSourceSha256, sourcePath = sourcePinPath, sourceKind = 'file', ledgerKind = 'file', mutateLedgerReadNumber = 0 }) {
  const files = new Map()
  for (const [relative, text] of frozenRepositoryFiles) files.set(path.join(repo, relative), Buffer.from(text))
  for (const [absolute, text] of virtualExternalFiles) files.set(absolute, Buffer.from(text))
  files.set(ledgerPath, Buffer.from(ledgerText({ marker, declaredSha256, path: sourcePath })))
  const kinds = new Map()
  if (sourceKind !== 'file') kinds.set(path.join(repo, sourcePath), sourceKind)
  if (ledgerKind !== 'file') kinds.set(ledgerPath, ledgerKind)
  const fakeCallCounts = { execFileSync: 0, readFileSync: 0, lstatSync: 0, pinFile: 0, readlinkSync: 0 }
  const ledgerReadCount = { count: 0 }

  function fakeReadFileSync(file) {
    fakeCallCounts.readFileSync += 1
    assert.equal(typeof file, 'string', 'fake readFileSync accepts only absolute string paths')
    let bytes = files.get(file)
    assert.ok(bytes, `unexpected fake read path: ${file}`)
    if (file === ledgerPath) {
      ledgerReadCount.count += 1
      if (ledgerReadCount.count === mutateLedgerReadNumber) {
        bytes = Buffer.from(ledgerText({ marker: `mutated-on-read-${ledgerReadCount.count}`, declaredSha256, path: sourcePath }))
      }
    }
    return Buffer.from(bytes)
  }

  function fakeLstatSync(file) {
    fakeCallCounts.lstatSync += 1
    assert.equal(typeof file, 'string', 'fake lstatSync accepts only absolute string paths')
    const kind = kinds.get(file) ?? 'file'
    assert.ok(files.has(file), `unexpected fake lstat path: ${file}`)
    const stat = {
      mode: kind === 'directory' ? 0o040755 : kind === 'symlink' ? 0o120777 : 0o100644,
      isSymbolicLink: () => kind === 'symlink',
      isDirectory: () => kind === 'directory',
      isFile: () => kind === 'file',
    }
    return stat
  }

  function fakeReadlinkSync(file) {
    fakeCallCounts.readlinkSync += 1
    assert.equal(kinds.get(file), 'symlink', 'fake readlinkSync is available only for a seeded symlink')
    return '/fixture/target'
  }

  function fakeExecFileSync(file, args, options) {
    fakeCallCounts.execFileSync += 1
    assert.equal(file, 'git', 'sourceInputs may request only the frozen Git tracked-path list')
    assert.deepEqual(Array.from(args), ['ls-files', '-z', '--', ...gitScopes])
    assert.equal(options.cwd, repo)
    assert.equal(options.encoding, 'utf8')
    return `${trackedPaths.join('\0')}\0`
  }

  function fakePinFile(file, label = file) {
    fakeCallCounts.pinFile += 1
    const stat = fakeLstatSync(file)
    assert.ok(stat.isFile() && !stat.isSymbolicLink(), `fake pinFile requires a regular file: ${label}`)
    const bytes = fakeReadFileSync(file)
    return { path: label, bytes: bytes.length, sha256: sha256(bytes), mode: stat.mode }
  }

  const context = {
    assert,
    repo,
    ledgerPath,
    driverPath: virtualDriverPath,
    supervisorPath: virtualSupervisorPath,
    custodyPath: virtualCustodyPath,
    parseJson: bytes => JSON.parse(bytes.toString('utf8')),
    execFileSync: fakeExecFileSync,
    lstatSync: fakeLstatSync,
    readFileSync: fakeReadFileSync,
    readlinkSync: fakeReadlinkSync,
    pinFile: fakePinFile,
    sha256: bytes => createHash('sha256').update(bytes).digest('hex'),
    join: path.join,
    relative: path.relative,
    resolve: path.resolve,
  }
  const sourceInputs = runInNewContext(`(${sourceInputsText})`, context, { timeout: 500 })
  assert.equal(typeof sourceInputs, 'function')
  return {
    sourceInputs: () => JSON.parse(JSON.stringify(sourceInputs())),
    fakeCallCounts,
    ledgerBytes: Buffer.from(files.get(ledgerPath)),
    sourcePinBytes: Buffer.from(files.get(path.join(repo, sourcePath))),
    expectedLedgerPath: ledgerRelative,
    sourcePath,
  }
}

function ledgerRow(snapshot) {
  return snapshot.find(row => row.path === ledgerRelative)
}

function runWithPureAdapters(fixture) {
  const snapshot = fixture.sourceInputs()
  assert.equal(fixture.fakeCallCounts.execFileSync, 1, 'only the frozen Git-list fake should run')
  assert.ok(fixture.fakeCallCounts.pinFile > 0)
  return snapshot
}

if (process.env.CURRENT_COMPATIBILITY_CAPTURE_RED === '1') {
  const baseFixture = makeFixture({ marker: 'red-ledger-v1' })
  const changedFixture = makeFixture({ marker: 'red-ledger-v2' })
  const baseSnapshot = runWithPureAdapters(baseFixture)
  const changedSnapshot = runWithPureAdapters(changedFixture)
  const receipt = {
    purpose: 'original unpatched sourceInputs snapshots captured before the ledger-fence patch',
    driverPath: originalDriverPath,
    driverSha256: sha256(driverBytes),
    sourceInputsFunctionSha256: sourceInputsSha256,
    ledgerPath,
    ledgerRelative,
    sourcePinPaths: [sourcePinPath],
    ledgerOnlyJsonBytesChanged: !baseFixture.ledgerBytes.equals(changedFixture.ledgerBytes),
    ledgerRowPresentBefore: Boolean(ledgerRow(baseSnapshot)),
    ledgerRowPresentAfterLedgerOnlyChange: Boolean(ledgerRow(changedSnapshot)),
    sourcePinPathsUnchanged: baseSnapshot.map(row => row.path).join('\0') === changedSnapshot.map(row => row.path).join('\0'),
    inputSnapshotsEqualBeforePatch: JSON.stringify(baseSnapshot) === JSON.stringify(changedSnapshot),
    baseSnapshot,
    changedLedgerOnlySnapshot: changedSnapshot,
    fakeAdaptersUsedOnly: ['readFileSync', 'lstatSync', 'execFileSync', 'pinFile', 'readlinkSync'],
    noOsCommandsOrProcessIdentityAccess: true,
  }
  assert.equal(receipt.ledgerOnlyJsonBytesChanged, true)
  assert.equal(receipt.ledgerRowPresentBefore, false)
  assert.equal(receipt.ledgerRowPresentAfterLedgerOnlyChange, false)
  assert.equal(receipt.inputSnapshotsEqualBeforePatch, true)
  writeFileSync(redSnapshotsPath, `${JSON.stringify(receipt, null, 2)}\n`, { flag: 'wx', mode: 0o600 })
}

test('sourceInputs pins the ledger bytes, SHA-256, and mode as an input row', () => {
  const fixture = makeFixture({ marker: 'ledger-row' })
  const snapshot = runWithPureAdapters(fixture)
  const row = ledgerRow(snapshot)
  assert.ok(row, 'ledger path must appear in the snapshot')
  assert.deepEqual(row, {
    path: ledgerRelative,
    bytes: fixture.ledgerBytes.length,
    sha256: sha256(fixture.ledgerBytes),
    mode: 0o100644,
  })
})

test('changing only ledger JSON bytes changes the input snapshot even when pin paths stay the same', () => {
  const firstFixture = makeFixture({ marker: 'ledger-marker-one' })
  const secondFixture = makeFixture({ marker: 'ledger-marker-two' })
  assert.deepEqual(JSON.parse(firstFixture.ledgerBytes.toString('utf8')).sourcePins, JSON.parse(secondFixture.ledgerBytes.toString('utf8')).sourcePins)
  assert.notDeepEqual(firstFixture.ledgerBytes, secondFixture.ledgerBytes)
  const first = runWithPureAdapters(firstFixture)
  const second = runWithPureAdapters(secondFixture)
  assert.notDeepEqual(first, second, 'ledger byte changes must change sourceInputs snapshots')
  assert.deepEqual(first.filter(row => row.path !== ledgerRelative), second.filter(row => row.path !== ledgerRelative))
  assert.notEqual(ledgerRow(first).sha256, ledgerRow(second).sha256)
})

test('sourceInputs rejects a declared source pin whose hash does not match measured bytes', () => {
  const fixture = makeFixture({ marker: 'mismatched-pin', declaredSha256: '0'.repeat(64) })
  assert.throws(() => runWithPureAdapters(fixture), /Source pin SHA-256 mismatch: src\/pinned-input\.ts/u)
})

test('sourceInputs rejects malformed or uppercase source pin hashes', () => {
  for (const invalidSha256 of ['A'.repeat(64), 'a'.repeat(63)]) {
    const fixture = makeFixture({ marker: 'malformed-pin', declaredSha256: invalidSha256 })
    assert.throws(() => runWithPureAdapters(fixture), /Source pin SHA-256 must be lowercase 64-hex/u)
  }
})

test('sourceInputs does not admit a symlink as a declared source pin', () => {
  const fixture = makeFixture({ marker: 'symlink-pin', sourceKind: 'symlink' })
  assert.throws(() => runWithPureAdapters(fixture), /Source pin must resolve to a regular file: src\/pinned-input\.ts/u)
})

test('sourceInputs does not admit a directory as a declared source pin', () => {
  const fixture = makeFixture({ marker: 'directory-pin', sourceKind: 'directory' })
  assert.throws(() => runWithPureAdapters(fixture), /Source pin must resolve to a regular file: src\/pinned-input\.ts/u)
})

test('sourceInputs requires the ledger itself to be a regular nonsymlink file', () => {
  for (const ledgerKind of ['symlink', 'directory']) {
    const fixture = makeFixture({ marker: `ledger-${ledgerKind}`, ledgerKind })
    assert.throws(() => fixture.sourceInputs(), /fake pinFile requires a regular file: \.beads\/reports\/2026-10-31-raycast-compatibility-reconciliation\/compatibility-ledger\.json/u)
  }
})

test('sourceInputs detects ledger changes between pin, parse, and input measurement', () => {
  const changedBeforeParse = makeFixture({ marker: 'ledger-before-parse', mutateLedgerReadNumber: 2 })
  assert.throws(() => changedBeforeParse.sourceInputs(), /Compatibility ledger SHA-256 changed while pinning parsed bytes/u)

  const changedDuringMeasurement = makeFixture({ marker: 'ledger-during-measurement', mutateLedgerReadNumber: 3 })
  assert.throws(() => changedDuringMeasurement.sourceInputs(), /Compatibility ledger SHA-256 changed during input measurement/u)
})
