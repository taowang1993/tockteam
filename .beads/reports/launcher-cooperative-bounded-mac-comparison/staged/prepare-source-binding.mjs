import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { closeSync, fsyncSync, lstatSync, openSync, readFileSync, realpathSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const repo = '/Users/taowang/projects/tockteam'
const stage = fileURLToPath(new URL('.', import.meta.url)).replace(/\/$/u, '')
const priorStage = '/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-cooperative-bounded-observer.noindex-TAgSpf'
const templatePath = join(priorStage, 'source-binding.json')
const head = '9776c0522ff2ea61e8ea258a378a3add864c2d7a'
const baselineRevision = 'd0375ab430a4c35fd2606fc76fad2de47a1b5063'
const templateCandidateRevision = 'c5c5792acd5c6f046b71904108368faacfda60a4'
const candidateRevision = 'f25c66a94cc73bd803dc31f2edf862e6cdeb0241'
const templateSha256 = '0c4adc7bba784aae316389b1104b46db2aaf23ff180be31b3537ab3732f7b4b3'
const baselineReceiptPath = join(repo, '.cache/raycast-private-mac-package.noindex-H4cR2m/result.json')
const candidateReceiptPath = join(repo, '.cache/raycast-private-mac-package.noindex-dDaNco/result.json')
const baselineReceiptSha = 'efeb8e5e2fc23498448f2f9e255afe8f86e88bc919973db11f14c1d00ab3fc4f'
const candidateReceiptSha = '37ff9a66ec63d480b80ece366e9292498a5d0c19cf7ff1d1d964396310856535'
const expectedChanged = [
  'src/user-raycast-bundle-files.ts',
  'src/user-raycast-catalog.ts',
  'src/user-raycast-desktop-menus.ts',
  'src/user-raycast-install.ts',
].sort()
const outputPath = join(stage, 'source-binding.json')
const hash = bytes => createHash('sha256').update(bytes).digest('hex')
const git = (...args) => execFileSync('/usr/bin/git', [
  '--no-optional-locks', '-C', repo, '-c', 'core.fsmonitor=false', '-c', 'core.hooksPath=/dev/null',
  '-c', 'core.untrackedCache=false', '-c', 'core.attributesFile=/dev/null', ...args,
], {
  cwd: repo,
  env: { ...process.env, GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: '/dev/null', GIT_ATTR_NOSYSTEM: '1', GIT_NO_REPLACE_OBJECTS: '1', GIT_NO_LAZY_FETCH: '1' },
  timeout: 15000,
  maxBuffer: 8 * 1024 ** 2,
})
const pinBytes = (path, expected) => {
  assert.equal(realpathSync(path), path)
  const stat = lstatSync(path)
  assert.ok(stat.isFile() && !stat.isSymbolicLink(), path)
  const bytes = readFileSync(path)
  const result = { path, bytes: bytes.length, sha256: hash(bytes) }
  assert.deepEqual(result, expected)
  return { result, bytes }
}
const checkCheckout = () => {
  assert.equal(git('rev-parse', 'HEAD').toString().trim(), head)
  assert.equal(git('status', '--porcelain=v1', '--untracked-files=all').length, 0)
}
const checkStage = () => {
  assert.equal(realpathSync(stage), stage)
  const stat = lstatSync(stage, { bigint: true })
  assert.ok(stat.isDirectory() && !stat.isSymbolicLink())
  assert.deepEqual([stat.dev, stat.ino, stat.uid, stat.mode], [16777234n, 577726521n, 501n, 0o40700n])
}

const [providedTemplateSha, ...extra] = process.argv.slice(2)
assert.ok(extra.length === 0 && (providedTemplateSha === undefined || providedTemplateSha === templateSha256))
assert.equal(process.cwd(), repo)
assert.equal(process.execPath, join(repo, '.stage/node-runtime/bin/node'))
assert.equal(process.version, 'v24.20.0')
checkCheckout()
checkStage()
assert.throws(() => lstatSync(outputPath), { code: 'ENOENT' }, 'Fresh source binding already exists')

const { result: templatePin, bytes: templateBytes } = pinBytes(templatePath, {
  path: templatePath, bytes: 40726, sha256: templateSha256,
})
assert.equal(hash(templateBytes), templateSha256)
const template = JSON.parse(templateBytes.toString('utf8'))
assert.equal(template.head, '3ce5542188f811525ddc95cc488aa6366637efdd')
assert.deepEqual(template.modules.map(row => [row.role, row.revision, row.inputCount]), [
  ['baseline', baselineRevision, 125],
  ['candidate', templateCandidateRevision, 125],
])
assert.deepEqual(template.changedClosure, expectedChanged)
assert.ok(template.sourceManifest, 'Retain the historical source-manifest derivation pointer')
assert.equal(template.compiledSourceBindings.length, 2)
const baselineTemplateRows = template.compiledSourceBindings.find(rows => rows[0]?.roleRevision === baselineRevision)
const candidateTemplateRows = template.compiledSourceBindings.find(rows => rows[0]?.roleRevision === templateCandidateRevision)
assert.equal(baselineTemplateRows.length, 83)
assert.equal(candidateTemplateRows.length, 83)
const paths = baselineTemplateRows.map(row => row.path)
assert.deepEqual(paths, candidateTemplateRows.map(row => row.path))
assert.deepEqual([...paths].sort(), paths, 'The original role source roster must remain canonical')
assert.equal(new Set(paths).size, 83)

function signedReceipt(role, revision, path, sha256, expected) {
  assert.equal(realpathSync(path), path)
  const bytes = readFileSync(path)
  assert.equal(hash(bytes), sha256, `${role} signed package receipt`)
  const receipt = JSON.parse(bytes.toString('utf8'))
  assert.deepEqual([receipt.sourceRevision, receipt.signatureVerified, receipt.adHoc, receipt.homePreserved,
    receipt.installed, receipt.launched], [revision, true, true, true, false, false])
  const artifacts = {
    archiveSha256: receipt.inspection.archive.sha256,
    mainSha256: receipt.inspection.main.sha256,
    menuNativeSha256: receipt.inspection.native.sha256,
  }
  assert.deepEqual(artifacts, expected)
  return {
    role,
    revision,
    receipt: { path, bytes: bytes.length, sha256 },
    ...artifacts,
  }
}

const signedReceipts = [
  signedReceipt('baseline', baselineRevision, baselineReceiptPath, baselineReceiptSha, {
    archiveSha256: 'cf0de5f619446ffee1a4cd043e32825a52dd83b2e4c49f9e2fdbf883c818a1ae',
    mainSha256: '7e0feca5b7a6225736c682b62eae62d43b4209981059d0d60c8c8b3a230e627a',
    menuNativeSha256: 'b1f8a614c68b5075f644927e44459bd7f9c6c7243056d81761d387e14bc0947c',
  }),
  signedReceipt('candidate', candidateRevision, candidateReceiptPath, candidateReceiptSha, {
    archiveSha256: 'bf531a0c3f2e27709026507c928051bb3c831b4a18dc2cc207affa487d00b189',
    mainSha256: '6f03987a51d2ad00e8a1cd627e3ebb56609c83c0759257a3f4a60acbbbff84f5',
    menuNativeSha256: '3b2385202f515399f8e65308a50c12912b5b86831b310ad3db7a0d977a7c3b98',
  }),
]

const roleRows = []
for (const { role, revision, templateRows } of [
  { role: 'baseline', revision: baselineRevision, templateRows: baselineTemplateRows },
  { role: 'candidate', revision: candidateRevision, templateRows: candidateTemplateRows },
]) {
  const rows = []
  for (const templateRow of templateRows) {
    assert.equal(templateRow.roleRevision, role === 'baseline' ? baselineRevision : templateCandidateRevision)
    const source = git('show', `${revision}:${templateRow.path}`)
    const sha256 = hash(source)
    if (role === 'baseline') assert.equal(sha256, templateRow.sha256, `Preserve baseline source row: ${templateRow.path}`)
    else assert.equal(sha256, templateRow.sha256, `Current signed-product graph differs from template: ${templateRow.path}`)
    rows.push({ path: templateRow.path, sha256, roleRevision: revision })
  }
  assert.equal(rows.length, 83)
  roleRows.push(rows)
}
assert.deepEqual(roleRows[0].map(row => row.path), roleRows[1].map(row => row.path))
const sourceHashes = revision => new Map(roleRows.find(rows => rows[0]?.roleRevision === revision).map(row => [row.path, row.sha256]))
const baselineHashes = sourceHashes(baselineRevision)
const candidateHashes = sourceHashes(candidateRevision)
const changedClosure = [...baselineHashes].flatMap(([path, sha256]) => candidateHashes.get(path) === sha256 ? [] : [path]).sort()
assert.deepEqual(changedClosure, expectedChanged)
assert.ok(changedClosure.every(path => paths.includes(path)))

const output = {
  phase: 'signed-role-source-input-binding-before-bounded-module-compilation',
  head,
  sourceManifest: template.sourceManifest,
  signedReceipts,
  modules: [
    { role: 'baseline', revision: baselineRevision, inputCount: 125 },
    { role: 'candidate', revision: candidateRevision, inputCount: 125 },
  ],
  changedClosure,
  compiledSourceBindings: roleRows,
  sourceBindingStatus: 'verified-read-only-precompile-inputs',
  derivation: {
    template: templatePin,
    templateHead: template.head,
    templateCandidateRevision,
    recomputedRoleRevisions: [baselineRevision, candidateRevision],
    roleSourceRows: 83,
    expectedCompiledInputCount: 125,
    compiledTreesReused: false,
  },
  limitations: [
    'The 83 role source rows were recomputed from git show for the pinned baseline and signed candidate. The 125 input count is the expected bounded graph size; this generator does not compile modules or claim compiled module outputs.',
    'The sourceManifest field is the original historical graph derivation pointer. The bounded module builder must independently verify compiler inputs and the 125-input graph before any application launch.',
  ],
  measurementReader: template.measurementReader,
  memoryProof: template.memoryProof,
  benchmarkObserver: template.benchmarkObserver,
}
checkCheckout()
checkStage()
assert.throws(() => lstatSync(outputPath), { code: 'ENOENT' }, 'Fresh source binding already exists')
const bytes = Buffer.from(JSON.stringify(output, null, 2) + '\n')
const fd = openSync(outputPath, 'wx', 0o600)
try {
  writeFileSync(fd, bytes)
  fsyncSync(fd)
} finally { closeSync(fd) }
console.log(JSON.stringify({ sourceBinding: { path: outputPath, bytes: bytes.length, sha256: hash(bytes) }, sourceRows: 83, expectedCompiledInputs: 125, changedClosure }))
