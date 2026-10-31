import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join, resolve } from 'node:path'

const repo = '/Users/taowang/projects/tockteam'
const work = '/Users/taowang/Documents/Codex/2026-10-31/read/work'
const inputPath = join(work, 'current-compatibility-anchor-check-f71.json')
const inputSha = '0c87f4a0683f89e934b951e171a250e60766dfff11400eb33b505304dfd46c83'
const outputPath = join(work, 'compatibility-test-anchor-resolutions-f71.json')
const MAX = 128 * 1024 * 1024
const require = createRequire(join(repo, 'package.json'))
const ts = require('typescript')
const gitCommit = '10f9eeaac05c921fa4e1175f01fb3e432209303b'
const changedPath = 'tests/launcher-command-inputs.test.ts'
const sha = bytes => createHash('sha256').update(bytes).digest('hex')
const reportBytes = readFileSync(inputPath)
assert.equal(sha(reportBytes), inputSha, 'F71 anchor report must match its pinned SHA')
const report = JSON.parse(reportBytes.toString('utf8'))
const byId = new Map(report.evidence.map(item => [item.id, item]))
const dynamicIds = ['e179', 'e235', 'e237', 'e248', 'e344', 'e486']
const ambiguousIds = ['e253', 'e307', 'e311', 'e368', 'e452', 'e479', 'e482', 'e492']
const dynamicEvidence = dynamicIds.map(id => byId.get(id))
const ambiguousEvidence = ambiguousIds.map(id => byId.get(id))
assert.ok([...dynamicEvidence, ...ambiguousEvidence].every(Boolean), 'All requested evidence IDs must exist')

function readSource(relativePath) {
  const bytes = readFileSync(resolve(repo, relativePath))
  assert.ok(bytes.length <= MAX, `${relativePath} exceeds the source bound`)
  return { bytes, text: bytes.toString('utf8'), sha256: sha(bytes) }
}
function parse(relativePath, text) {
  const sourceFile = ts.createSourceFile(relativePath, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS)
  return { sourceFile, diagnostics: sourceFile.parseDiagnostics.map(diagnostic => ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n')) }
}
function lineAt(sourceFile, line) {
  return sourceFile.text.split(/\r?\n/u)[line - 1]?.trim() ?? null
}
function lineOf(sourceFile, node) {
  return sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile)).line + 1
}
function lineRange(sourceFile, node) {
  return {
    startLine: sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile)).line + 1,
    endLine: sourceFile.getLineAndCharacterOfPosition(node.getEnd()).line + 1,
  }
}
function isFunction(node) { return ts.isArrowFunction(node) || ts.isFunctionExpression(node) }
function walk(node, callback) {
  callback(node)
  ts.forEachChild(node, child => walk(child, callback))
}
function testCalls(sourceFile) {
  const calls = []
  walk(sourceFile, node => {
    if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === 'test') calls.push(node)
  })
  return calls
}
function findCall(sourceFile, evidence, { dynamic = false } = {}) {
  return testCalls(sourceFile).find(call => {
    if (lineOf(sourceFile, call) !== evidence.line) return false
    const name = call.arguments[0]
    if (!name) return false
    if (dynamic) {
      if (!(ts.isTemplateExpression(name) || ts.isNoSubstitutionTemplateLiteral(name))) return false
      return name.getText(sourceFile).slice(1, -1) === evidence.testName
    }
    return ts.isStringLiteralLike(name) && name.text === evidence.testName
  })
}
function callbackFor(call) {
  if (!call) return undefined
  return [...call.arguments].reverse().find(isFunction)
}
function callbackContains(sourceFile, callback, line) {
  if (!callback) return false
  const range = lineRange(sourceFile, callback)
  return line >= range.startLine && line <= range.endLine
}
function locateExactLine(sourceFile, callback, line, code) {
  return callbackContains(sourceFile, callback, line) && lineAt(sourceFile, line) === code.trim()
}
function evidenceResults(evidence, sourceData, dynamic) {
  const parsed = parse(evidence.path, sourceData.text)
  const call = findCall(parsed.sourceFile, evidence, { dynamic })
  const callback = callbackFor(call)
  const assertions = evidence.assertions.map(assertion => {
    const found = Boolean(call && locateExactLine(parsed.sourceFile, callback, assertion.line, assertion.code))
    return {
      savedLine: assertion.line,
      currentLine: found ? assertion.line : null,
      code: assertion.code,
      status: found ? 'exact-line-in-named-callback' : 'unresolved',
      method: found ? (dynamic ? 'exact-saved-file-sha+ast-template-at-saved-line+callback-line' : 'exact-saved-file-sha+static-test-call+saved-assertion-line+callback') : 'exact-anchor-check-failed',
      reason: found ? undefined : 'Test-call, callback range, or exact trimmed saved assertion line did not match.',
    }
  })
  const located = Boolean(call && callback)
  return {
    id: evidence.id,
    path: evidence.path,
    savedFileSha256: evidence.sha256,
    currentFileSha256: sourceData.sha256,
    filePinMatched: sourceData.sha256 === evidence.sha256,
    testName: evidence.testName,
    savedTestLine: evidence.line,
    currentTestLine: call ? lineOf(parsed.sourceFile, call) : null,
    testCallStatus: located ? (dynamic ? 'exact-template-at-saved-line' : 'exact-static-name-at-saved-line') : 'unresolved',
    rawFirstArgument: call?.arguments[0]?.getText(parsed.sourceFile),
    callback: callback ? lineRange(parsed.sourceFile, callback) : null,
    assertions,
    parseDiagnostics: parsed.diagnostics,
    semanticProof: false,
  }
}

const dynamicResults = []
for (const evidence of dynamicEvidence) {
  const source = readSource(evidence.path)
  const record = evidenceResults(evidence, source, true)
  if (!record.filePinMatched) {
    record.testCallStatus = 'unresolved'
    record.reason = 'Saved file SHA does not match current file bytes.'
    for (const assertion of record.assertions) { assertion.status = 'unresolved'; assertion.currentLine = null; assertion.reason = record.reason }
  }
  if (record.parseDiagnostics.length) {
    record.testCallStatus = 'unresolved'
    record.reason = 'TypeScript parser reported diagnostics.'
  }
  dynamicResults.push(record)
}

function gitBlob(relativePath) {
  const bytes = execFileSync('git', ['show', `${gitCommit}:${relativePath}`], { cwd: repo, maxBuffer: MAX })
  assert.ok(bytes.length <= MAX, `Historical blob ${relativePath} exceeds source bound`)
  return { bytes, text: bytes.toString('utf8'), sha256: sha(bytes) }
}
function findAmbiguousAssertions(evidence) {
  const diagByLine = new Map((evidence.diagnostic?.assertions ?? []).map(item => [item.line, item]))
  return evidence.assertions.filter(assertion => diagByLine.get(assertion.line)?.classification === 'ambiguous')
}

const ambiguousResults = []
for (const evidence of ambiguousEvidence) {
  const current = readSource(evidence.path)
  const assertions = findAmbiguousAssertions(evidence)
  if (evidence.path === changedPath) {
    const historical = gitBlob(evidence.path)
    const historicalParsed = parse(evidence.path, historical.text)
    const currentParsed = parse(evidence.path, current.text)
    const originalCall = findCall(historicalParsed.sourceFile, evidence)
    const currentCall = testCalls(currentParsed.sourceFile).find(call => {
      const name = call.arguments[0]
      return ts.isStringLiteralLike(name) && name.text === evidence.testName
    })
    const originalCallback = callbackFor(originalCall)
    const currentCallback = callbackFor(currentCall)
    const sameCallText = Boolean(originalCall && currentCall && originalCall.getText(historicalParsed.sourceFile) === currentCall.getText(currentParsed.sourceFile))
    const sameCallbackText = Boolean(originalCallback && currentCallback && originalCallback.getText(historicalParsed.sourceFile) === currentCallback.getText(currentParsed.sourceFile))
    const originalCallLine = originalCall ? lineOf(historicalParsed.sourceFile, originalCall) : null
    const currentCallLine = currentCall ? lineOf(currentParsed.sourceFile, currentCall) : null
    const lineOffset = 56
    const rows = assertions.map(assertion => {
      const proposedLine = assertion.line + lineOffset
      const sameText = lineAt(historicalParsed.sourceFile, assertion.line) === assertion.code.trim()
        && lineAt(currentParsed.sourceFile, proposedLine) === assertion.code.trim()
      const inOriginalCallback = callbackContains(historicalParsed.sourceFile, originalCallback, assertion.line)
      const inCurrentCallback = callbackContains(currentParsed.sourceFile, currentCallback, proposedLine)
      const resolved = historical.sha256 === evidence.sha256 && currentCall?.arguments[0] && ts.isStringLiteralLike(currentCall.arguments[0])
        && currentCall.arguments[0].text === evidence.testName && sameCallText && sameCallbackText
        && originalCallLine === evidence.line && currentCallLine === evidence.line + lineOffset
        && sameText && inOriginalCallback && inCurrentCallback
      return {
        savedLine: assertion.line,
        currentLine: resolved ? proposedLine : null,
        proposedLine,
        code: assertion.code,
        status: resolved ? 'resolved-exact-line-shift' : 'unresolved',
        method: 'historical-git-blob-sha+unchanged-test-call-and-callback-AST+saved-line-plus-56+exact-trimmed-code+callback-containment',
        reason: resolved ? undefined : 'Historical blob, AST statement, +56 line shift, exact trimmed source line, or callback containment did not match.',
      }
    })
    ambiguousResults.push({
      id: evidence.id,
      path: evidence.path,
      savedFileSha256: evidence.sha256,
      historicalFileSha256: historical.sha256,
      currentFileSha256: current.sha256,
      currentPinMatched: current.sha256 === evidence.sha256,
      historicalCommit: gitCommit,
      savedTestName: evidence.testName,
      savedTestLine: evidence.line,
      historicalTestLine: originalCallLine,
      currentTestLine: currentCallLine,
      historicalCallback: originalCallback ? lineRange(historicalParsed.sourceFile, originalCallback) : null,
      currentCallback: currentCallback ? lineRange(currentParsed.sourceFile, currentCallback) : null,
      testCallAstUnchanged: sameCallText,
      callbackAstUnchanged: sameCallbackText,
      assertions: rows,
      parseDiagnostics: [...historicalParsed.diagnostics, ...currentParsed.diagnostics],
      semanticProof: false,
    })
  } else {
    const parsed = parse(evidence.path, current.text)
    const call = findCall(parsed.sourceFile, evidence)
    const callback = callbackFor(call)
    const rows = assertions.map(assertion => {
      const resolved = current.sha256 === evidence.sha256 && locateExactLine(parsed.sourceFile, callback, assertion.line, assertion.code)
      return {
        savedLine: assertion.line,
        currentLine: resolved ? assertion.line : null,
        code: assertion.code,
        status: resolved ? 'resolved-exact-saved-line' : 'unresolved',
        method: 'unchanged-file-sha+exact-static-test-call+exact-trimmed-saved-line+callback-containment',
        reason: resolved ? undefined : 'Current file SHA, named test callback, or exact saved source line did not match.',
      }
    })
    ambiguousResults.push({
      id: evidence.id,
      path: evidence.path,
      savedFileSha256: evidence.sha256,
      currentFileSha256: current.sha256,
      currentPinMatched: current.sha256 === evidence.sha256,
      savedTestName: evidence.testName,
      savedTestLine: evidence.line,
      currentTestLine: call ? lineOf(parsed.sourceFile, call) : null,
      callback: callback ? lineRange(parsed.sourceFile, callback) : null,
      assertions: rows,
      parseDiagnostics: parsed.diagnostics,
      semanticProof: false,
    })
  }
}
const dynamicAssertionCount = dynamicResults.reduce((sum, item) => sum + item.assertions.length, 0)
const ambiguousAssertionCount = ambiguousResults.reduce((sum, item) => sum + item.assertions.length, 0)
const result = {
  input: { path: inputPath, sha256: inputSha, analysisHead: report.analysisHead, analysisHeadMeaning: report.analysisHeadMeaning },
  scope: { dynamicTestEvidenceIds: dynamicIds, ambiguousAssertionEvidenceIds: ambiguousIds },
  counts: {
    dynamicTests: dynamicResults.length,
    dynamicAssertions: dynamicAssertionCount,
    dynamicTestsResolved: dynamicResults.filter(item => item.testCallStatus !== 'unresolved' && item.assertions.every(assertion => assertion.status !== 'unresolved')).length,
    ambiguousAssertionEntries: ambiguousAssertionCount,
    ambiguousAssertionsResolved: ambiguousResults.reduce((sum, item) => sum + item.assertions.filter(assertion => assertion.status !== 'unresolved').length, 0),
    ambiguousAssertionsUnresolved: ambiguousResults.reduce((sum, item) => sum + item.assertions.filter(assertion => assertion.status === 'unresolved').length, 0),
  },
  dynamicTests: dynamicResults,
  ambiguousAssertions: ambiguousResults,
  limitations: { semanticProof: false, fullAcceptance: false, templateExpansion: false, testExecution: false },
}
assert.equal(dynamicResults.length, 6)
assert.equal(dynamicAssertionCount, 17)
assert.equal(ambiguousAssertionCount, 13)
writeFileSync(outputPath, JSON.stringify(result, null, 2) + '\n', { flag: 'wx', mode: 0o600 })
process.stdout.write(JSON.stringify({ output: outputPath, ...result.counts, allSemanticProofFalse: true, fullAcceptance: false }) + '\n')
