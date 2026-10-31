import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { closeSync, fstatSync, lstatSync, mkdirSync, openSync, readFileSync, readdirSync, writeFileSync, fsyncSync } from 'node:fs'
import path from 'node:path'

const repo = '/Users/taowang/projects/tockteam'
const work = '/Users/taowang/Documents/Codex/2026-10-31/read/work'
const archive = `${repo}/.beads/reports/2026-10-31-raycast-compatibility-build-ledger-fence`
const outerReportPath = `${repo}/.beads/reports/2026-10-31-raycast-compatibility-build-ledger-fence.md`
const maxBytes = 4 * 1024 * 1024
const expected = Object.freeze({
  repositoryHead: '106248fdba198e6ab7877718388cd0f6353cc4a1',
  currentLedgerSha256: '62864549aa53b00208638caed39d4ab05f18599fc437b9b352ebf9735e9c21cb',
  currentChecksSha256: 'f22f687862b228dbc8dcaaaf4b5d44b8c0b3eb19c6240d187de4e986568f8f77',
  outerReportSha256: 'e002fe15d7498b008eba2daebfb3a61f52cccd76d382d75cb5de58b22615bb5f',
  v1DriverSha256: 'c219e9acabce82d3a7afba5131ede350e84bc6d7af2b47052d9ecef6a20efc02',
  v1SupervisorSha256: '5732c2a2c956516ba5e4ea4ac42239b7ef477d10c322d9b22aedcfd829bd4649',
  v2DriverSha256: '1752a596c057350b8ef426f29844d2cd289c523109b53c4cdc285f97f831286c',
  v2SupervisorSha256: 'dc8d292ffb47ff7876075839513647d7635342e24bba15112a92174fb02e88dc',
  custodySha256: '0bbfa58a44d160f305938784a7567827c095bb8da874db41ec3f9022dcb3da41',
  testSha256: '7d1cc0a0198d613eb33794a59d2955f21c8452a0e58acae4b2b05e9a989ac9a3',
  v2PreparationSha256: '64b2c0949448e90095876599efd18c16685ab4237349a6e359435c3353302d12',
  v1PreparationSha256: '4e75a8f9dca0803f0cfdaa1a9cc7c13747cc6950d6e5a1f7cbf2ae7d5910f129',
  v1ReviewSha256: '3abeaf2b82de88244e62c8c95fc9479ad93408a7f65528c4bfd164331bf11dc2',
  v2ReviewSha256: '7d44894bae66461345cf0665969732686c39dd9d2d7e141a37314fb904f869ed',
  baselineArchiveSha256: '487b2523864c62a3a2ce535285ea3a4047b665f92600bf5349b3bb593fcee8df',
  baselineRawSha256: '8cb289127213ca9e331669218e016e6faa18a5d85ddb2789dd3abf2ff7fd8943',
})

const sha256 = bytes => createHash('sha256').update(bytes).digest('hex')
const workPath = name => path.join(work, name)
const repoPath = relative => path.join(repo, relative)

function assertNoSymlinkComponents(file) {
  const absolute = path.resolve(file)
  const parsed = path.parse(absolute)
  let cursor = parsed.root
  for (const part of absolute.slice(parsed.root.length).split(path.sep).filter(Boolean)) {
    cursor = path.join(cursor, part)
    assert.equal(lstatSync(cursor).isSymbolicLink(), false, `symlink component: ${cursor}`)
  }
}

function readRegular(file) {
  assertNoSymlinkComponents(file)
  const before = lstatSync(file)
  assert.equal(before.isSymbolicLink(), false, `symlink input: ${file}`)
  assert.equal(before.isFile(), true, `not a regular file: ${file}`)
  assert(before.size <= maxBytes, `input exceeds ${maxBytes} bytes: ${file}`)
  const fd = openSync(file, 'r')
  try {
    const opened = fstatSync(fd)
    assert.equal(opened.dev, before.dev)
    assert.equal(opened.ino, before.ino)
    const bytes = readFileSync(fd)
    const after = fstatSync(fd)
    assert.equal(after.dev, opened.dev)
    assert.equal(after.ino, opened.ino)
    assert.equal(after.size, opened.size)
    assert.equal(bytes.length, opened.size)
    return { bytes, mode: before.mode & 0o777 }
  } finally {
    closeSync(fd)
  }
}

function safeRelative(relative) {
  assert.equal(typeof relative, 'string')
  assert(relative.length > 0 && !relative.startsWith('/') && !relative.includes('\\'), `unsafe archive path: ${relative}`)
  assert(relative.split('/').every(part => part && part !== '.' && part !== '..'), `unsafe archive path: ${relative}`)
  return relative
}

function ensureDirectory(relativeDirectory) {
  let cursor = archive
  for (const part of safeRelative(relativeDirectory).split('/')) {
    cursor = path.join(cursor, part)
    try {
      mkdirSync(cursor, { mode: 0o700 })
    } catch (error) {
      if (error.code !== 'EEXIST') throw error
    }
    const stat = lstatSync(cursor)
    assert.equal(stat.isDirectory(), true, `archive path is not a directory: ${cursor}`)
    assert.equal(stat.isSymbolicLink(), false, `archive path is a symlink: ${cursor}`)
  }
}

function writeExclusive(file, bytes, mode = 0o600) {
  const fd = openSync(file, 'wx', mode)
  try {
    writeFileSync(fd, bytes)
    fsyncSync(fd)
  } finally {
    closeSync(fd)
  }
}

function walkFiles(directory, prefix = '') {
  const files = []
  for (const entry of readdirSync(directory, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    const relative = prefix ? `${prefix}/${entry.name}` : entry.name
    safeRelative(relative)
    const absolute = path.join(directory, entry.name)
    const stat = lstatSync(absolute)
    assert.equal(stat.isSymbolicLink(), false, `archive symlink: ${relative}`)
    if (stat.isDirectory()) files.push(...walkFiles(absolute, relative))
    else {
      assert.equal(stat.isFile(), true, `archive special file: ${relative}`)
      files.push(relative)
    }
  }
  return files
}

const inputs = [
  { source: workPath('current-compatibility-build-driver.mjs'), sourcePath: workPath('current-compatibility-build-driver.mjs'), path: 'tools/v1/current-compatibility-build-driver.mjs', category: 'v1-helper', sha256: expected.v1DriverSha256 },
  { source: workPath('current-compatibility-build-supervisor.mjs'), sourcePath: workPath('current-compatibility-build-supervisor.mjs'), path: 'tools/v1/current-compatibility-build-supervisor.mjs', category: 'v1-helper', sha256: expected.v1SupervisorSha256 },
  { source: workPath('current-compatibility-build-process-custody.mjs'), sourcePath: workPath('current-compatibility-build-process-custody.mjs'), path: 'tools/v1/current-compatibility-build-process-custody.mjs', category: 'shared-custody', sha256: expected.custodySha256 },
  { source: workPath('current-compatibility-build-v2-driver.mjs'), sourcePath: workPath('current-compatibility-build-v2-driver.mjs'), path: 'tools/v2/current-compatibility-build-v2-driver.mjs', category: 'v2-helper', sha256: expected.v2DriverSha256 },
  { source: workPath('current-compatibility-build-v2-supervisor.mjs'), sourcePath: workPath('current-compatibility-build-v2-supervisor.mjs'), path: 'tools/v2/current-compatibility-build-v2-supervisor.mjs', category: 'v2-helper', sha256: expected.v2SupervisorSha256 },
  { source: workPath('current-compatibility-build-process-custody.mjs'), sourcePath: workPath('current-compatibility-build-process-custody.mjs'), path: 'tools/v2/current-compatibility-build-process-custody.mjs', category: 'shared-custody', sha256: expected.custodySha256 },
  { source: workPath('current-compatibility-build-ledger-fence.test.mjs'), sourcePath: workPath('current-compatibility-build-ledger-fence.test.mjs'), path: 'tests/sourceInputs-ledger-fence.test.mjs', category: 'pure-helper-test', sha256: expected.testSha256 },
  { source: workPath('current-compatibility-build-ledger-fence-preparation.json'), sourcePath: workPath('current-compatibility-build-ledger-fence-preparation.json'), path: 'receipts/v2-preparation.json', category: 'v2-preparation', sha256: expected.v2PreparationSha256 },
  { source: workPath('current-compatibility-build-ledger-fence-red.stdout.log'), sourcePath: workPath('current-compatibility-build-ledger-fence-red.stdout.log'), path: 'receipts/original-red.stdout.log', category: 'original-red-log', sha256: '53623b60112ed80b00b422b33e243d5d6659d0d1cd9abd148f709f9052efe433' },
  { source: workPath('current-compatibility-build-ledger-fence-red-snapshots.json'), sourcePath: workPath('current-compatibility-build-ledger-fence-red-snapshots.json'), path: 'receipts/original-red-snapshots.json', category: 'original-red-snapshots', sha256: '8f583ed33b26b51bebdb2f1b201820a1f8be3545f814697e5d6d59e4397381ee' },
  { source: workPath('current-compatibility-build-ledger-fence-green.stdout.log'), sourcePath: workPath('current-compatibility-build-ledger-fence-green.stdout.log'), path: 'receipts/final-green.stdout.log', category: 'final-green-log', sha256: 'e9100f6234b4e728d2199bf3be2ea700a33924c2c86c94eee62bd73e43e6fd64' },
  { source: workPath('current-compatibility-build-ledger-fence-root-final.tap'), sourcePath: workPath('current-compatibility-build-ledger-fence-root-final.tap'), path: 'receipts/root-final.tap', category: 'root-final-tap', sha256: '174ded85a9eedc5b113ba3d087a7d43e3a96f32a9cd33f0623e8b6a8fdf6a816' },
  { source: workPath('current-compatibility-build-ledger-fence-root-before.json'), sourcePath: workPath('current-compatibility-build-ledger-fence-root-before.json'), path: 'receipts/root-before.json', category: 'root-before-pins', sha256: '29d6175ef7d274d660eb2d28f803f78e8bb4ff03f707d312d81e68d42817f7b2' },
  { source: workPath('current-compatibility-build-ledger-fence-root-after.json'), sourcePath: workPath('current-compatibility-build-ledger-fence-root-after.json'), path: 'receipts/root-after.json', category: 'root-after-pins', sha256: '29d6175ef7d274d660eb2d28f803f78e8bb4ff03f707d312d81e68d42817f7b2' },
  { source: workPath('current-compatibility-build-ledger-fence-root-pin.mjs'), sourcePath: workPath('current-compatibility-build-ledger-fence-root-pin.mjs'), path: 'scripts/root-pin-writer.mjs', category: 'root-pin-writer', sha256: '61ef82b3f9ad9825b3f0e94ef6a135d33bb3cfa7e49a77518166af15151f6e32' },
  { source: workPath('current-compatibility-build-pre-owner-check.mjs'), sourcePath: workPath('current-compatibility-build-pre-owner-check.mjs'), path: 'scripts/v1-pre-owner-check.mjs', category: 'v1-pre-owner-check', sha256: 'e779f9497824bbc6e852d626e9c497312362157f76bb7570d42f0bacdf05fe7d' },
  { source: workPath('current-compatibility-build-v2-pre-owner-check.mjs'), sourcePath: workPath('current-compatibility-build-v2-pre-owner-check.mjs'), path: 'scripts/v2-pre-owner-check.mjs', category: 'v2-pre-owner-check', sha256: '22b2bd446fcd78a68bdd1a5e89c83c4b923a145672b29bbf7a323f473dd03f78' },
  { source: workPath('current-compatibility-build-prelaunch-review.md'), sourcePath: workPath('current-compatibility-build-prelaunch-review.md'), path: 'reviews/v1-corrected-review.md', category: 'v1-corrected-review', sha256: expected.v1ReviewSha256 },
  { source: workPath('current-compatibility-build-v2-prelaunch-review.md'), sourcePath: workPath('current-compatibility-build-v2-prelaunch-review.md'), path: 'reviews/v2-final-review.md', category: 'v2-final-review', sha256: expected.v2ReviewSha256 },
  { source: workPath('current-compatibility-build-preparation.json'), sourcePath: workPath('current-compatibility-build-preparation.json'), path: 'receipts/original-v1-preparation.json', category: 'v1-preparation', sha256: expected.v1PreparationSha256 },
  { source: workPath('current-compatibility-build-reconstruct-baseline.mjs'), sourcePath: workPath('current-compatibility-build-reconstruct-baseline.mjs'), path: 'scripts/reconstruct-baseline.mjs', category: 'saved-data-reconstruction-script', sha256: '8b80d4a9d7542e3a4d73fa7a382998aca77ed336a5ed32390526ec3594b2da18' },
  { source: workPath('current-compatibility-build-root-preparation-check.json'), sourcePath: workPath('current-compatibility-build-root-preparation-check.json'), path: 'receipts/root-preparation-check.json', category: 'root-static-preparation-check', sha256: '7dcc38b2286155c9a2b1170ad677588937e67047a004d6d3fe600dee68dec31f' },
  { source: workPath('current-compatibility-build-root-preparation-check.log'), sourcePath: workPath('current-compatibility-build-root-preparation-check.log'), path: 'receipts/root-preparation-check.stdout.log', category: 'root-preparation-check-log', sha256: '9083d88ca6ab5042d1f78c7cf698119d9e874775727ac0f179cd557536b7f651' },
  { source: workPath('current-compatibility-build-baseline-reconstruction-receipt.json'), sourcePath: workPath('current-compatibility-build-baseline-reconstruction-receipt.json'), path: 'receipts/baseline-reconstruction-receipt.json', category: 'baseline-reconstruction-receipt', sha256: 'cd2a989ff583c6a3e2a86f27da38d40424beb9fcfc556624054527656ffb37b9' },
  { source: workPath('current-compatibility-build-reconstruction.stdout.log'), sourcePath: workPath('current-compatibility-build-reconstruction.stdout.log'), path: 'receipts/baseline-reconstruction.stdout.log', category: 'baseline-reconstruction-log', sha256: '68d57df750450acbcb1254d3db029e23faaa4bb75584e9e4cde2370c31a81c3d' },
  { source: repoPath('.beads/reports/2026-10-31-raycast-compatibility-reconciliation/compatibility-ledger.json'), sourcePath: '.beads/reports/2026-10-31-raycast-compatibility-reconciliation/compatibility-ledger.json', path: 'references/current-compatibility-ledger.json', category: 'current-ledger-reference', sha256: expected.currentLedgerSha256 },
  { source: repoPath('.beads/reports/2026-10-31-raycast-compatibility-reconciliation/checks.json'), sourcePath: '.beads/reports/2026-10-31-raycast-compatibility-reconciliation/checks.json', path: 'references/current-reconciliation-checks.json', category: 'current-reconciliation-checks-reference', sha256: expected.currentChecksSha256 },
  { source: outerReportPath, sourcePath: '.beads/reports/2026-10-31-raycast-compatibility-build-ledger-fence.md', path: 'report.md', category: 'outer-report-copy', sha256: expected.outerReportSha256 },
  { source: workPath('archive-compatibility-build-ledger-fence.mjs'), sourcePath: workPath('archive-compatibility-build-ledger-fence.mjs'), path: 'provenance/archive-compatibility-build-ledger-fence.mjs', category: 'archive-generator' },
  { source: workPath('verify-compatibility-build-ledger-fence-archive.mjs'), sourcePath: workPath('verify-compatibility-build-ledger-fence-archive.mjs'), path: 'provenance/verify-compatibility-build-ledger-fence-archive.mjs', category: 'saved-file-verifier' },
]

function readInput(input) {
  const { bytes, mode } = readRegular(input.source)
  const digest = sha256(bytes)
  if (input.sha256) assert.equal(digest, input.sha256, `input pin changed: ${input.sourcePath}`)
  return { input, bytes, mode, sha256: digest }
}

function parseJsonByPath(pins, archivePath) {
  const entry = pins.find(item => item.input.path === archivePath)
  assert(entry, `missing input JSON: ${archivePath}`)
  return JSON.parse(entry.bytes.toString('utf8'))
}

function textByPath(pins, archivePath) {
  const entry = pins.find(item => item.input.path === archivePath)
  assert(entry, `missing input text: ${archivePath}`)
  return entry.bytes.toString('utf8')
}

const archiveStat = lstatSync(archive, { throwIfNoEntry: false })
assert.equal(archiveStat, undefined, 'exclusive archive directory already exists or is partial; refusing to overwrite')
const pinnedInputs = inputs.map(readInput)
const outer = pinnedInputs.find(entry => entry.input.path === 'report.md')
assert(outer)
assert.equal(sha256(readRegular(outerReportPath).bytes), outer.sha256, 'outer report changed before archive preparation')

const v1Preparation = parseJsonByPath(pinnedInputs, 'receipts/original-v1-preparation.json')
const v2Preparation = parseJsonByPath(pinnedInputs, 'receipts/v2-preparation.json')
assert.equal(v1Preparation.newPins.driver.prepared.sha256, expected.v1DriverSha256)
assert.equal(v1Preparation.newPins.supervisor.prepared.sha256, expected.v1SupervisorSha256)
assert.equal(v1Preparation.newPins.custody.prepared.sha256, expected.custodySha256)
assert.equal(v2Preparation.newHelpers.driver.sha256, expected.v2DriverSha256)
assert.equal(v2Preparation.newHelpers.supervisor.sha256, expected.v2SupervisorSha256)
assert.equal(v2Preparation.inputPins.custodyUnchanged.sha256, expected.custodySha256)
assert.equal(v2Preparation.redGreenEvidence.testFixtureAndScript.sha256, expected.testSha256)
assert.equal(v2Preparation.redGreenEvidence.directGreenCommandExitCode, 0)

const redLog = textByPath(pinnedInputs, 'receipts/original-red.stdout.log')
assert.match(redLog, /ℹ tests 6[\s\S]*ℹ pass 0[\s\S]*ℹ fail 6/u)
const redSnapshots = parseJsonByPath(pinnedInputs, 'receipts/original-red-snapshots.json')
assert.equal(redSnapshots.ledgerOnlyJsonBytesChanged, true)
assert.equal(redSnapshots.ledgerRowPresentBefore, false)
assert.equal(redSnapshots.ledgerRowPresentAfterLedgerOnlyChange, false)
assert.equal(redSnapshots.sourcePinPathsUnchanged, true)
assert.equal(redSnapshots.inputSnapshotsEqualBeforePatch, true)
assert.equal(redSnapshots.baseSnapshot.length, 21)
assert.equal(redSnapshots.changedLedgerOnlySnapshot.length, 21)
const greenLog = textByPath(pinnedInputs, 'receipts/final-green.stdout.log')
assert.match(greenLog, /ℹ tests 8[\s\S]*ℹ pass 8[\s\S]*ℹ fail 0/u)
const finalTap = textByPath(pinnedInputs, 'receipts/root-final.tap')
for (const [key, count] of Object.entries({ tests: 8, suites: 0, pass: 8, fail: 0, cancelled: 0, skipped: 0, todo: 0 })) {
  assert.match(finalTap, new RegExp(`^# ${key} ${count}$`, 'mu'))
}
assert.doesNotMatch(finalTap, /^not ok /mu)

const before = parseJsonByPath(pinnedInputs, 'receipts/root-before.json')
const after = parseJsonByPath(pinnedInputs, 'receipts/root-after.json')
assert.equal(before.length, 13)
assert.equal(after.length, 13)
assert.deepEqual(before, after, 'all 13 Root before/after pins must match')

const rootPreparationCheck = parseJsonByPath(pinnedInputs, 'receipts/root-preparation-check.json')
assert.equal(rootPreparationCheck.currentDistOrStageScanned, false)
assert.equal(rootPreparationCheck.ownerCreated, false)
assert.equal(rootPreparationCheck.processCensus, false)
assert.equal(rootPreparationCheck.buildExecuted, false)
assert.equal(rootPreparationCheck.baselineRaw.sha256, expected.baselineRawSha256)
const reconstruction = parseJsonByPath(pinnedInputs, 'receipts/baseline-reconstruction-receipt.json')
assert.equal(reconstruction.reconstructedSnapshot.head, 'f71f447db6f397723c7f97917be4acb942a5b53f')
assert.equal(reconstruction.reconstructedSnapshot.bytes, 82923790)
assert.equal(reconstruction.reconstructedSnapshot.sha256, expected.baselineRawSha256)
assert.equal(reconstruction.outputArchive.bytes, 10745103)
assert.equal(reconstruction.outputArchive.sha256, expected.baselineArchiveSha256)

const ledgerBytes = pinnedInputs.find(entry => entry.input.path === 'references/current-compatibility-ledger.json').bytes
const reconciliationChecksBytes = pinnedInputs.find(entry => entry.input.path === 'references/current-reconciliation-checks.json').bytes
const ledger = JSON.parse(ledgerBytes.toString('utf8'))
assert(ledger && typeof ledger === 'object')
assert.equal(sha256(ledgerBytes), expected.currentLedgerSha256)
assert.equal(sha256(reconciliationChecksBytes), expected.currentChecksSha256)
assert.equal(pinnedInputs.filter(entry => entry.input.category === 'current-ledger-reference').length, 1)
assert.equal(pinnedInputs.filter(entry => entry.input.category === 'current-reconciliation-checks-reference').length, 1)
assert(!inputs.some(input => input.source.includes('current-compatibility-build-baseline.json.gz')), '10 MB baseline archive must remain metadata-only')

const rootReportText = outer.bytes.toString('utf8')
assert.match(rootReportText, /The v2 pre-owner check remains unexecuted/u)
assert.match(rootReportText, /full-goal acceptance remains false/u)

const artifactRows = pinnedInputs.map(({ input, bytes, mode, sha256 }) => ({
  path: safeRelative(input.path),
  sourcePath: input.sourcePath,
  category: input.category,
  bytes: bytes.length,
  sha256,
  sourceMode: mode,
})).sort((a, b) => a.path.localeCompare(b.path))
assert.equal(new Set(artifactRows.map(row => row.path)).size, artifactRows.length)
assert(!artifactRows.some(row => /(?:^|\/)(?:node-runtime|typescript)(?:\/|$)/u.test(row.path)), 'runtime and TypeScript binaries must not be archived')

const artifact = relative => {
  const row = artifactRows.find(item => item.path === relative)
  assert(row, `missing pinned archive artifact: ${relative}`)
  return row
}
const checks = {
  schemaVersion: 1,
  purpose: 'Durable evidence archive for the v2 sourceInputs ledger-fence preparation and its saved-file checks.',
  expectedRepositoryHead: expected.repositoryHead,
  compatibilitySourceHead: 'e78fb59dd37f3c8fab007af59a57cff6dcfd633f',
  baselineSourceHead: 'f71f447db6f397723c7f97917be4acb942a5b53f',
  artifacts: artifactRows,
  sources: [],
  helperPins: {
    v1: {
      driver: { archivePath: 'tools/v1/current-compatibility-build-driver.mjs', sha256: artifact('tools/v1/current-compatibility-build-driver.mjs').sha256 },
      supervisor: { archivePath: 'tools/v1/current-compatibility-build-supervisor.mjs', sha256: artifact('tools/v1/current-compatibility-build-supervisor.mjs').sha256 },
      custody: { archivePath: 'tools/v1/current-compatibility-build-process-custody.mjs', sha256: artifact('tools/v1/current-compatibility-build-process-custody.mjs').sha256 },
    },
    v2: {
      driver: { archivePath: 'tools/v2/current-compatibility-build-v2-driver.mjs', sha256: artifact('tools/v2/current-compatibility-build-v2-driver.mjs').sha256 },
      supervisor: { archivePath: 'tools/v2/current-compatibility-build-v2-supervisor.mjs', sha256: artifact('tools/v2/current-compatibility-build-v2-supervisor.mjs').sha256 },
      custody: { archivePath: 'tools/v2/current-compatibility-build-process-custody.mjs', sha256: artifact('tools/v2/current-compatibility-build-process-custody.mjs').sha256 },
    },
  },
  pureTest: { archivePath: 'tests/sourceInputs-ledger-fence.test.mjs', sha256: artifact('tests/sourceInputs-ledger-fence.test.mjs').sha256 },
  preparations: {
    v1: { archivePath: 'receipts/original-v1-preparation.json', sha256: artifact('receipts/original-v1-preparation.json').sha256 },
    v2: { archivePath: 'receipts/v2-preparation.json', sha256: artifact('receipts/v2-preparation.json').sha256 },
  },
  reviews: {
    v1: { archivePath: 'reviews/v1-corrected-review.md', sha256: artifact('reviews/v1-corrected-review.md').sha256 },
    v2: { archivePath: 'reviews/v2-final-review.md', sha256: artifact('reviews/v2-final-review.md').sha256 },
  },
  redEvidence: {
    log: 'receipts/original-red.stdout.log',
    snapshots: 'receipts/original-red-snapshots.json',
    tests: 6,
    passed: 0,
    failed: 6,
    unpatchedDriverSha256: redSnapshots.driverSha256,
    unpatchedSourceInputsSha256: redSnapshots.sourceInputsFunctionSha256,
    ledgerRowMissingBeforeAndAfterLedgerOnlyBytesChanged: true,
    snapshotsEqual: true,
  },
  greenEvidence: {
    log: 'receipts/final-green.stdout.log',
    rootTap: 'receipts/root-final.tap',
    tests: 8,
    passed: 8,
    failed: 0,
    skipped: 0,
    cancelled: 0,
  },
  rootPins: {
    beforeArchivePath: 'receipts/root-before.json',
    afterArchivePath: 'receipts/root-after.json',
    writer: { archivePath: 'scripts/root-pin-writer.mjs', sha256: artifact('scripts/root-pin-writer.mjs').sha256 },
    rows: 13,
    beforeAndAfterEqual: true,
  },
  preOwnerChecks: {
    v1Script: { archivePath: 'scripts/v1-pre-owner-check.mjs', sha256: artifact('scripts/v1-pre-owner-check.mjs').sha256 },
    v2Script: { archivePath: 'scripts/v2-pre-owner-check.mjs', sha256: artifact('scripts/v2-pre-owner-check.mjs').sha256 },
    v2ExecutionPerformed: false,
    ownerCreated: false,
    buildExecuted: false,
  },
  references: {
    currentLedger: {
      originalPath: '.beads/reports/2026-10-31-raycast-compatibility-reconciliation/compatibility-ledger.json',
      archivePath: 'references/current-compatibility-ledger.json',
      bytes: ledgerBytes.length,
      sha256: expected.currentLedgerSha256,
    },
    currentReconciliationChecks: {
      originalPath: '.beads/reports/2026-10-31-raycast-compatibility-reconciliation/checks.json',
      archivePath: 'references/current-reconciliation-checks.json',
      bytes: reconciliationChecksBytes.length,
      sha256: expected.currentChecksSha256,
    },
    outerReport: {
      originalPath: '.beads/reports/2026-10-31-raycast-compatibility-build-ledger-fence.md',
      archivePath: 'report.md',
      bytes: outer.bytes.length,
      sha256: expected.outerReportSha256,
    },
  },
  baseline: {
    snapshotHead: 'f71f447db6f397723c7f97917be4acb942a5b53f',
    rawBytes: 82923790,
    rawSha256: expected.baselineRawSha256,
    counts: { inputs: 3109, distEntries: 225, distFiles: 207, stageEntries: 292383, observedActors: 17 },
    compressedArchive: {
      originalPath: workPath('current-compatibility-build-baseline.json.gz'),
      bytes: 10745103,
      sha256: expected.baselineArchiveSha256,
      copied: false,
      reason: 'The reconstructed 10 MB compressed baseline is retained as a pinned metadata reference; its full bytes are not copied into this finite archive.',
    },
  },
  state: {
    sourceIndexComplete: false,
    semanticAcceptance: false,
    requirementAuditComplete: false,
    fullAcceptance: false,
    goalComplete: false,
    currentRootSelectionMembershipEstablished: false,
    executionReadiness: false,
    buildExecuted: false,
    processCensus: false,
    ownerCreated: false,
    nativeAcceptance: false,
    browserAcceptance: false,
    installedAcceptance: false,
    humanAcceptance: false,
  },
  allAcceptanceAndExecutionFlagsFalse: true,
  manifestCompanionPath: 'checks.sha256',
  scopeLimit: 'This archive preserves exact helper/test/review/check inputs and validates their saved bytes. It does not establish semantic coverage, current root-selection membership, product build, process ownership, native/browser/installed/user acceptance, requirement audit, full acceptance, or goal completion.',
}

const sourceSnapshots = pinnedInputs.map(({ input, bytes }) => ({ input, sha256: sha256(bytes), bytes: bytes.length }))
for (const snapshot of sourceSnapshots) {
  const input = inputs.find(row => row.path === snapshot.input.path)
  const current = readRegular(input.source).bytes
  assert.equal(current.length, snapshot.bytes, `source changed before archive creation: ${input.sourcePath}`)
  assert.equal(sha256(current), snapshot.sha256, `source changed before archive creation: ${input.sourcePath}`)
}

mkdirSync(archive, { mode: 0o700 })
for (const row of pinnedInputs) {
  const parts = safeRelative(row.input.path).split('/')
  const fileName = parts.pop()
  if (parts.length > 0) ensureDirectory(parts.join('/'))
  writeExclusive(path.join(archive, ...parts, fileName), row.bytes)
}

const checksBytes = Buffer.from(`${JSON.stringify(checks, null, 2)}\n`)
writeExclusive(path.join(archive, 'checks.json'), checksBytes)
const checksDigest = sha256(checksBytes)
writeExclusive(path.join(archive, 'checks.sha256'), Buffer.from(`${checksDigest}\n`))

for (const row of artifactRows) {
  const archivedFile = readRegular(path.join(archive, ...row.path.split('/'))).bytes
  assert.equal(archivedFile.length, row.bytes, `archive byte count: ${row.path}`)
  assert.equal(sha256(archivedFile), row.sha256, `archive hash: ${row.path}`)
}
assert.deepEqual(readRegular(path.join(archive, 'report.md')).bytes, readRegular(outerReportPath).bytes)
assert.deepEqual(readRegular(path.join(archive, 'references/current-compatibility-ledger.json')).bytes, readRegular(repoPath('.beads/reports/2026-10-31-raycast-compatibility-reconciliation/compatibility-ledger.json')).bytes)
assert.deepEqual(readRegular(path.join(archive, 'references/current-reconciliation-checks.json')).bytes, readRegular(repoPath('.beads/reports/2026-10-31-raycast-compatibility-reconciliation/checks.json')).bytes)
const expectedTree = [...artifactRows.map(row => row.path), 'checks.json', 'checks.sha256'].sort()
assert.deepEqual(walkFiles(archive).sort(), expectedTree, 'written archive must exactly match its pinned artifact list')
console.log(JSON.stringify({
  archive,
  expectedRepositoryHead: expected.repositoryHead,
  artifacts: artifactRows.length,
  checksBytes: checksBytes.length,
  checksSha256: checksDigest,
  currentLedgerSha256: expected.currentLedgerSha256,
  currentReconciliationChecksSha256: expected.currentChecksSha256,
  outerReportSha256: expected.outerReportSha256,
  rootBeforeAfterRows: before.length,
  finalTap: { tests: 8, pass: 8, fail: 0, skipped: 0 },
  originalRed: { tests: 6, pass: 0, fail: 6, missingLedgerRow: true, snapshotsEqual: true },
  sources: 0,
  baselineArchiveCopied: false,
  allAcceptanceAndExecutionFlagsFalse: true,
}, null, 2))
