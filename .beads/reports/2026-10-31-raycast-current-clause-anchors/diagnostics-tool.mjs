import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { createRequire } from 'node:module'
import { lstatSync, readFileSync, realpathSync, writeFileSync } from 'node:fs'
import { isAbsolute, relative, resolve, sep } from 'node:path'

const repo = resolve(process.argv[2] || '/Users/taowang/projects/tockteam')
const analysisHead = process.argv[3] || '39545c7a5fa0a2851e38d406a67412a398f9b65d'
const inputPath = '.beads/reports/2026-10-30-raycast-menu-snapshot-progress/member-evidence.json'
const inputSha256 = 'eacfac9f20ebee0b72fc8cf237b227290e1a687954a5fde9808a024c4a35d2fa'
const inputEvidenceCount = 510
const inputRecordCount = 131
const outputPath = resolve('/Users/taowang/Documents/Codex/2026-10-31/read/work/current-compatibility-anchor-check-f71.json')
const MAX_FILE_BYTES = 128 * 1024 * 1024
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex')

function assertSafeRelativePath(value, label) {
  assert.equal(typeof value, 'string', `${label} must be a string path`)
  assert.ok(value.length > 0 && !isAbsolute(value) && !value.includes('\\') && !value.includes('\0'), `${label} must be relative and safe`)
  assert.ok(value.split('/').every(part => part && part !== '.' && part !== '..'), `${label} contains an unsafe path segment`)
  return value
}

function readSafeFile(root, relativePath, label = relativePath) {
  assertSafeRelativePath(relativePath, label)
  const absoluteRoot = resolve(root)
  const absolutePath = resolve(absoluteRoot, relativePath)
  const relativePathFromRoot = relative(absoluteRoot, absolutePath)
  assert.ok(relativePathFromRoot !== '..' && !relativePathFromRoot.startsWith(`..${sep}`) && !isAbsolute(relativePathFromRoot), `${label} escapes its root`)
  let current = absoluteRoot
  const parts = relativePath.split('/')
  for (const [index, part] of parts.entries()) {
    current = resolve(current, part)
    const stat = lstatSync(current)
    assert.equal(stat.isSymbolicLink(), false, `${label} traverses a symbolic link`)
    if (index === parts.length - 1) {
      assert.equal(stat.isFile(), true, `${label} is not a regular file`)
      assert.ok(stat.size <= MAX_FILE_BYTES, `${label} exceeds the bounded read size`)
    } else assert.equal(stat.isDirectory(), true, `${label} has a non-directory parent`)
  }
  return readFileSync(absolutePath)
}

const rootStat = lstatSync(repo)
assert.ok(rootStat.isDirectory() && !rootStat.isSymbolicLink(), 'Repository root must be a regular directory')
assert.equal(realpathSync(repo), repo, 'Repository root must be canonical')
assert.match(analysisHead, /^[0-9a-f]{40}$/u, 'analysisHead must be a parent-supplied full commit identifier')
const inputBytes = readSafeFile(repo, inputPath)
assert.equal(sha256(inputBytes), inputSha256, 'Pinned member-evidence report SHA256 changed')
const input = JSON.parse(inputBytes.toString('utf8'))
assert.equal(input.evidence?.length, inputEvidenceCount, 'Pinned member-evidence row count changed')
assert.equal(input.records?.length, inputRecordCount, 'Pinned member-evidence record count changed')
assert.equal(new Set(input.evidence.map(row => row.id)).size, inputEvidenceCount, 'Evidence IDs must remain unique')
for (const row of input.evidence) {
  assert.ok(row.kind === 'source' || row.kind === 'test', `Unexpected evidence kind for ${row.id}`)
  assert.match(row.sha256, /^[0-9a-f]{64}$/u, `Invalid saved SHA256 for ${row.id}`)
  assertSafeRelativePath(row.path, `evidence path for ${row.id}`)
}

const requireFromRepo = createRequire(resolve(repo, 'package.json'))
const ts = requireFromRepo(resolve(repo, 'node_modules/typescript/lib/typescript.js'))
const fileCache = new Map()

function currentFile(relativePath) {
  assertSafeRelativePath(relativePath, 'evidence path')
  if (fileCache.has(relativePath)) return fileCache.get(relativePath)
  const bytes = readSafeFile(repo, relativePath)
  const entry = {
    path: relativePath,
    bytesBefore: bytes.length,
    sha256Before: sha256(bytes),
    text: bytes.toString('utf8'),
    lines: bytes.toString('utf8').split(/\r?\n/u),
    expectedPins: new Set(),
    ast: undefined,
    testCalls: undefined,
  }
  fileCache.set(relativePath, entry)
  return entry
}

function literalOccurrences(text, snippet) {
  if (typeof snippet !== 'string' || snippet.length === 0) return []
  const lines = []
  let from = 0
  while (from <= text.length - snippet.length) {
    const offset = text.indexOf(snippet, from)
    if (offset < 0) break
    let line = 1
    for (let cursor = 0; cursor < offset; cursor++) if (text.charCodeAt(cursor) === 10) line += 1
    lines.push({ line, offset })
    from = offset + Math.max(1, snippet.length)
  }
  return lines
}

function classifyLiteralMarker(file, savedLine, snippet, mayBeTruncated) {
  const matches = literalOccurrences(file.text, snippet)
  let location
  if (matches.length === 0) location = 'missing'
  else if (matches.length > 1) location = 'multiple'
  else location = matches[0].line === savedLine ? 'exact-saved-line' : 'unique-moved'
  return {
    location,
    prefixOnly: mayBeTruncated === true,
    semanticProof: false,
    matchLines: matches.map(match => match.line),
  }
}

function staticTestName(tsNode) {
  if (ts.isStringLiteralLike(tsNode) || ts.isNoSubstitutionTemplateLiteral(tsNode)) return tsNode.text
  return undefined
}

function baseTestIdentifier(expression) {
  let current = expression
  while (current) {
    if (ts.isIdentifier(current)) return current.text
    if (ts.isPropertyAccessExpression(current) || ts.isElementAccessExpression(current)) current = current.expression
    else if (ts.isCallExpression(current)) current = current.expression
    else return undefined
  }
  return undefined
}

function isFunctionCallback(node) {
  return ts.isArrowFunction(node) || ts.isFunctionExpression(node)
}

function testCalls(file) {
  if (file.testCalls) return file.testCalls
  const extension = file.path.toLowerCase()
  const scriptKind = extension.endsWith('.tsx') || extension.endsWith('.jsx')
    ? ts.ScriptKind.TSX
    : extension.endsWith('.js') || extension.endsWith('.mjs') || extension.endsWith('.cjs')
      ? ts.ScriptKind.JS
      : ts.ScriptKind.TS
  const sourceFile = ts.createSourceFile(file.path, file.text, ts.ScriptTarget.Latest, true, scriptKind)
  const calls = []
  const visit = node => {
    if (ts.isCallExpression(node) && ['it', 'test'].includes(baseTestIdentifier(node.expression))) {
      const first = node.arguments[0]
      const name = first ? staticTestName(first) : undefined
      const callback = node.arguments.slice(1).find(isFunctionCallback)
      const lineAt = position => sourceFile.getLineAndCharacterOfPosition(position).line + 1
      const callbackBounds = callback
        ? { startLine: lineAt(callback.getStart(sourceFile)), endLine: lineAt(callback.getEnd()) }
        : undefined
      calls.push({
        name,
        dynamicName: name === undefined,
        startLine: lineAt(node.getStart(sourceFile)),
        endLine: lineAt(node.getEnd()),
        callbackBounds,
      })
    }
    ts.forEachChild(node, visit)
  }
  visit(sourceFile)
  file.ast = sourceFile
  file.testCalls = calls
  return calls
}

function testNameCheck(evidence, file) {
  const calls = testCalls(file)
  const named = calls.filter(call => call.name === evidence.testName)
  const savedLine = Number.isSafeInteger(evidence.line) ? evidence.line : undefined
  if (named.length > 1) return { classification: 'multiple', candidateRanges: named }
  if (named.length === 1) {
    const call = named[0]
    return {
      classification: call.startLine === savedLine ? 'exact-saved-line' : 'unique-moved',
      candidateRanges: [call],
      callbackBounds: call.callbackBounds ?? null,
      staticNameMatch: true,
      semanticProof: false,
    }
  }
  const dynamicAtSavedLine = calls.filter(call => call.dynamicName && call.startLine === savedLine)
  if (dynamicAtSavedLine.length) return { classification: 'dynamic-unresolved', candidateRanges: dynamicAtSavedLine, semanticProof: false }
  return { classification: 'missing', candidateRanges: [], semanticProof: false }
}

function assertionChecks(evidence, file, nameCheck) {
  const assertions = Array.isArray(evidence.assertions) ? evidence.assertions : []
  if (assertions.length === 0) return []
  if (nameCheck.classification === 'dynamic-unresolved') {
    return assertions.map(assertion => ({ ...assertion, classification: 'dynamic-test-name-unresolved', candidateLines: [], semanticProof: false }))
  }
  if (!['exact-saved-line', 'unique-moved'].includes(nameCheck.classification)) {
    return assertions.map(assertion => ({ ...assertion, classification: 'test-name-unresolved', candidateLines: [], semanticProof: false }))
  }
  if (!nameCheck.callbackBounds) {
    return assertions.map(assertion => ({ ...assertion, classification: 'callback-bounds-unresolved', candidateLines: [], semanticProof: false }))
  }
  const { startLine, endLine } = nameCheck.callbackBounds
  return assertions.map(assertion => {
    const code = typeof assertion.code === 'string' ? assertion.code.trim() : ''
    const exact = []
    const prefix = []
    for (let line = startLine; line <= endLine; line++) {
      const value = (file.lines[line - 1] ?? '').trim()
      if (value === code) exact.push(line)
      else if (evidence.excerptMayBeTruncated === true && code && value.startsWith(code)) prefix.push(line)
    }
    let classification
    let candidates
    if (exact.length === 1) { classification = 'exact-trimmed-line-in-callback'; candidates = exact }
    else if (exact.length > 1) { classification = 'ambiguous'; candidates = exact }
    else if (prefix.length) { classification = 'prefix-only'; candidates = prefix }
    else { classification = 'missing'; candidates = [] }
    return {
      ...assertion,
      classification,
      candidateLines: candidates,
      excerptMayBeTruncated: evidence.excerptMayBeTruncated === true,
      semanticProof: false,
    }
  })
}

const evidenceResults = []
const evidenceById = new Map()
for (const evidence of input.evidence) {
  const file = currentFile(evidence.path)
  file.expectedPins.add(evidence.sha256)
  const marker = evidence.kind === 'source' && typeof evidence.sourceExcerpt === 'string'
    ? classifyLiteralMarker(file, evidence.line, evidence.sourceExcerpt, evidence.excerptMayBeTruncated)
    : undefined
  const nameCheck = evidence.kind === 'test' ? testNameCheck(evidence, file) : undefined
  const assertionResults = evidence.kind === 'test' ? assertionChecks(evidence, file, nameCheck) : []
  const result = {
    ...evidence,
    diagnostic: {
      currentFileBytes: file.bytesBefore,
      currentFileSha256: file.sha256Before,
      matchesSavedFilePin: file.sha256Before === evidence.sha256,
      sourceMarker: marker,
      testName: nameCheck,
      assertions: assertionResults,
    },
  }
  evidenceResults.push(result)
  evidenceById.set(evidence.id, result)
}

const fileResults = []
for (const file of fileCache.values()) {
  let bytesAfter
  let sha256After
  let afterReadError
  try {
    const after = readSafeFile(repo, file.path)
    bytesAfter = after.length
    sha256After = sha256(after)
  } catch (error) { afterReadError = String(error) }
  fileResults.push({
    path: file.path,
    bytesBefore: file.bytesBefore,
    sha256Before: file.sha256Before,
    bytesAfter: bytesAfter ?? null,
    sha256After: sha256After ?? null,
    changedDuringAnalysis: afterReadError !== undefined || bytesAfter !== file.bytesBefore || sha256After !== file.sha256Before,
    afterReadError: afterReadError ?? null,
    expectedSavedSha256: [...file.expectedPins].sort(),
    matchesEverySavedPin: [...file.expectedPins].every(expected => expected === file.sha256Before),
  })
}

const evidenceResultsById = new Map(evidenceResults.map(row => [row.id, row]))
const records = input.records.map(record => ({
  ...record,
  anchorDiagnostics: {
    sourceEvidence: (record.sourceEvidence ?? []).map(id => ({ id, sourceMarker: evidenceResultsById.get(id)?.diagnostic.sourceMarker ?? null })),
    testEvidence: (record.testEvidence ?? []).map(id => {
      const evidence = evidenceResultsById.get(id)
      return {
        id,
        testName: evidence?.diagnostic.testName ?? null,
        assertions: evidence?.diagnostic.assertions ?? [],
      }
    }),
  },
}))

const countBy = (rows, value) => rows.reduce((counts, row) => {
  const key = value(row)
  counts[key] = (counts[key] ?? 0) + 1
  return counts
}, {})
const sourceEvidence = evidenceResults.filter(row => row.kind === 'source')
const testEvidence = evidenceResults.filter(row => row.kind === 'test')
const assertionResults = testEvidence.flatMap(row => row.diagnostic.assertions)
const uniqueGroups = new Set(input.records.map(record => record.group)).size
const explicitExclusions = input.records.filter(record => record.disposition === 'explicit-exclusion').length
assert.equal(uniqueGroups, 37, 'Pinned evidence group count changed')
assert.equal(explicitExclusions, 3, 'Pinned explicit-exclusion count changed')

const output = {
  schemaVersion: 1,
  analysisHead,
  analysisHeadMeaning: 'Parent-supplied label for this read-only analysis; not verified against Git.',
  sourceReport: { path: inputPath, bytes: inputBytes.length, sha256: inputSha256 },
  preservedStatus: {
    summary: input.summary,
    gateSummary: input.gateSummary,
    sourceIndexComplete: input.sourceIndexComplete,
    requirementAuditComplete: input.requirementAuditComplete,
    fullAcceptance: input.fullAcceptance,
    goalComplete: input.goalComplete,
    rootSelectionMembershipInterpretation: input.rootSelectionMembershipInterpretation,
  },
  counts: {
    evidence: evidenceResults.length,
    records: records.length,
    clauses: records.length,
    uniqueGroups,
    explicitExclusions,
    uniqueFilesRead: fileResults.length,
    sourceMarkers: countBy(sourceEvidence, row => row.diagnostic.sourceMarker?.location ?? 'not-applicable'),
    testNames: countBy(testEvidence, row => row.diagnostic.testName?.classification ?? 'not-applicable'),
    assertions: countBy(assertionResults, row => row.classification),
    filePinMatches: fileResults.filter(file => file.matchesEverySavedPin).length,
    filesChangedDuringAnalysis: fileResults.filter(file => file.changedDuringAnalysis).length,
  },
  files: fileResults,
  evidence: evidenceResults,
  records,
  scope: 'Mechanical current-anchor and saved-pin comparison only. Literal matches and test-name/assertion locations do not establish semantic coverage or full acceptance.',
}

writeFileSync(outputPath, JSON.stringify(output, null, 2) + '\n', { flag: 'wx', mode: 0o600 })
console.log(JSON.stringify({ output: outputPath, ...output.counts, analysisHead, wroteWithExclusiveCreate: true }))
