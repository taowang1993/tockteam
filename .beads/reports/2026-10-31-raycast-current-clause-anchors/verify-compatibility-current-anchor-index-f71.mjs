import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { lstatSync, readFileSync, realpathSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join, resolve } from 'node:path'

const DEFAULT_REPO = '/Users/taowang/projects/tockteam'
const DEFAULT_INDEX = '/Users/taowang/Documents/Codex/2026-10-31/read/work/compatibility-current-anchor-index-f71.json'
const DEFAULT_MEMBER = '.beads/reports/2026-10-30-raycast-menu-snapshot-progress/member-evidence.json'
const HEAD = 'f71f447db6f397723c7f97917be4acb942a5b53f'
const PRIOR = '10f9eeaac05c921fa4e1175f01fb3e432209303b'
const MEMBER_SHA = 'eacfac9f20ebee0b72fc8cf237b227290e1a687954a5fde9808a024c4a35d2fa'
const INDEX_SHA = '0e12ba2f46114a26a349039da76cf3ceaeadae57e158a1fc22c3466289a73b39'
const DIAGNOSTIC_SHA = '0c87f4a0683f89e934b951e171a250e60766dfff11400eb33b505304dfd46c83'
const RESOLUTION_SHA = 'a190f6a08cf654b117845ae48ac59786083a21aa3c70d59bec6349d1fa570fe3'
const GENERATOR_SHA = 'a809358bc86ce062ea39d85775c28f9423cae473d630b0f6ca82b653f216f7d3'
const RESOLVER_SCRIPT_SHA = '751a8d7b94d49b2793bee2b0b825caf5bb9d3550ee49bdc990778b4b4d76ef7f'
const CHANGED_TEST = 'tests/launcher-command-inputs.test.ts'
const OLD_TEST_SHA = 'cf543115bd2fded1ae2e67cce2e42bf598d8b806b7432b5b2506a0d6a80d5f3c'
const MAX = 128 * 1024 * 1024
const [repoArg, indexArg, sourceRootArg, referenceDirArg, memberArg, historicalSourceArg] = process.argv.slice(2)
const repo = resolve(repoArg || DEFAULT_REPO)
const indexPath = resolve(indexArg || DEFAULT_INDEX)
const sourceRoot = resolve(sourceRootArg || repo)
const referenceDir = resolve(referenceDirArg || dirname(indexPath))
const memberPath = resolve(memberArg || join(repo, DEFAULT_MEMBER))
const historicalSourcePath = historicalSourceArg ? resolve(historicalSourceArg) : undefined
const sha = bytes => createHash('sha256').update(bytes).digest('hex')

function readRegular(path, max = MAX) {
  const stat = lstatSync(path)
  assert.ok(stat.isFile() && !stat.isSymbolicLink(), `Expected regular file: ${path}`)
  assert.ok(stat.size <= max, `File exceeds bound: ${path}`)
  return readFileSync(path)
}
function readJson(path, expectedSha) {
  const bytes = readRegular(path)
  if (expectedSha) assert.equal(sha(bytes), expectedSha, `Pinned JSON changed: ${path}`)
  return JSON.parse(bytes.toString('utf8'))
}
function gitShow(commit, path) {
  assert.ok(path && !path.startsWith('/') && path.split('/').every(part => part && part !== '.' && part !== '..'))
  return execFileSync('git', ['show', `${commit}:${path}`], { cwd: repo, maxBuffer: 16 * 1024 * 1024 })
}
function sourceCopy(path) {
  assert.ok(path && !path.startsWith('/') && path.split('/').every(part => part && part !== '.' && part !== '..'))
  let current = sourceRoot
  for (const part of path.split('/')) {
    current = join(current, part)
    const stat = lstatSync(current)
    assert.equal(stat.isSymbolicLink(), false, path)
  }
  return readRegular(current, 16 * 1024 * 1024)
}

assert.equal(realpathSync(repo), repo)
assert.equal(realpathSync(sourceRoot), sourceRoot)
const indexBytes = readRegular(indexPath)
assert.equal(sha(indexBytes), INDEX_SHA)
const index = JSON.parse(indexBytes.toString('utf8'))
const saved = readJson(memberPath, MEMBER_SHA)
const diagnosticsPath = join(referenceDir, 'current-compatibility-anchor-check-f71.json')
const resolutionPath = join(referenceDir, 'compatibility-test-anchor-resolutions-f71.json')
const diagnostics = readJson(diagnosticsPath, DIAGNOSTIC_SHA)
const resolutions = readJson(resolutionPath, RESOLUTION_SHA)
const generatorBytes = readRegular(join(referenceDir, 'build-compatibility-anchor-index-f71.mjs'))
const resolverBytes = readRegular(join(referenceDir, 'compatibility-test-anchor-resolutions-f71.mjs'))
assert.equal(sha(generatorBytes), GENERATOR_SHA)
assert.equal(sha(resolverBytes), RESOLVER_SCRIPT_SHA)
assert.equal(diagnostics.analysisHead, HEAD)
assert.equal(resolutions.input.analysisHead, HEAD)
assert.equal(resolutions.input.sha256, DIAGNOSTIC_SHA)

assert.equal(index.schemaVersion, 1)
assert.equal(index.sourceHead, HEAD)
assert.match(index.sourceHeadVerification, /byte-compared with this exact Git commit/u)
assert.deepEqual(index.historicalMemberIndex, { path: DEFAULT_MEMBER, sha256: MEMBER_SHA })
assert.deepEqual(index.counts, {
  groups: 37, clauses: 131, explicitExclusions: 3, evidence: 510, sourceAnchors: 270,
  testAnchors: 240, assertionEntries: 809, primaryFiles: 215, supplementalFiles: 1,
  historicalFilePinsUnchanged: 189, historicalFilePinsChanged: 26,
})
assert.deepEqual(index.requirementEnvelope, { groups: 37, clauses: 131, exclusions: 3, approvedLauncherControls: true })
assert.equal(index.anchorLocationsComplete, true)
for (const key of ['semanticReconciliationComplete', 'sourceIndexComplete', 'requirementAuditComplete', 'fullAcceptance', 'goalComplete', 'currentRootSelectionMembershipEstablished']) assert.equal(index[key], false, key)
assert.equal(index.evidence.length, 510)
assert.equal(saved.evidence.length, 510)
assert.deepEqual(index.evidence.map(row => row.historical), saved.evidence, 'All historical evidence objects must be byte-structure equivalent')
assert.equal(index.records.length, 131)
assert.equal(saved.records.length, 131)
assert.equal(new Set(saved.records.map(row => row.group)).size, 37)
assert.equal(saved.records.filter(row => row.disposition === 'explicit-exclusion').length, 3)
assert.deepEqual(index.records, saved.records.map(historical => ({
  group: historical.group, clause: historical.clause, historical,
  anchorLocationsResolved: true, semanticReconciliationComplete: false,
})))

const fileByPath = new Map()
const sourceBytesByPath = new Map()
for (const row of index.files) {
  assert.ok(!fileByPath.has(row.path), `Duplicate source pin: ${row.path}`)
  fileByPath.set(row.path, row)
}
assert.equal(fileByPath.size, 216)
assert.deepEqual([...fileByPath.values()].map(row => row.path), [...fileByPath.keys()].sort((a, b) => a.localeCompare(b)))
const primaryPaths = new Set(saved.evidence.map(row => row.path))
assert.equal(primaryPaths.size, 215)
const supplementalPaths = new Set(index.evidence.flatMap(row => row.current.supplemental ?? []).map(row => row.path))
const newSupplemental = [...supplementalPaths].filter(path => !primaryPaths.has(path)).sort()
assert.deepEqual(newSupplemental, ['src/user-raycast-build-tools.ts'])
assert.deepEqual(new Set([...primaryPaths, ...supplementalPaths]), new Set(fileByPath.keys()))

const historicShaByPath = new Map()
for (const row of saved.evidence) {
  const set = historicShaByPath.get(row.path) ?? new Set()
  set.add(row.sha256); historicShaByPath.set(row.path, set)
}
let unchangedHistoricalPins = 0, changedHistoricalPins = 0
for (const [path, pin] of fileByPath) {
  const gitBytes = gitShow(HEAD, path)
  assert.equal(gitBytes.length, pin.bytes, `Git ${HEAD} byte count: ${path}`)
  assert.equal(sha(gitBytes), pin.sha256, `Git ${HEAD} hash: ${path}`)
  const copiedBytes = sourceCopy(path)
  assert.deepEqual(copiedBytes, gitBytes, `Source copy differs from Git ${HEAD}: ${path}`)
  assert.equal(pin.sha256, sha(copiedBytes))
  sourceBytesByPath.set(path, gitBytes)
  if (primaryPaths.has(path)) {
    const historical = historicShaByPath.get(path)
    assert.ok(historical?.size === 1, `Inconsistent historical file pin: ${path}`)
    if (historical.has(pin.sha256)) unchangedHistoricalPins++
    else changedHistoricalPins++
  }
}
assert.equal(unchangedHistoricalPins, 189)
assert.equal(changedHistoricalPins, 26)

const ts = createRequire(join(repo, 'package.json'))('typescript')
const parsedFiles = new Map()
const sourceLines = new Map()
function linesFor(path) {
  if (!sourceLines.has(path)) sourceLines.set(path, sourceBytesByPath.get(path).toString('utf8').split(/\r?\n/u))
  return sourceLines.get(path)
}
function parsedSource(path) {
  if (parsedFiles.has(path)) return parsedFiles.get(path)
  const text = sourceBytesByPath.get(path).toString('utf8')
  const ast = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true, path.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS)
  assert.equal(ast.parseDiagnostics.length, 0, path)
  const lines = linesFor(path)
  const value = { ast, lines }
  parsedFiles.set(path, value); return value
}
const lineAt = (path, line) => linesFor(path)[line - 1]?.trim() ?? null
const lineNumber = (source, node) => source.ast.getLineAndCharacterOfPosition(node.getStart(source.ast)).line + 1
const lineRange = (source, node) => ({
  startLine: source.ast.getLineAndCharacterOfPosition(node.getStart(source.ast)).line + 1,
  endLine: source.ast.getLineAndCharacterOfPosition(node.getEnd()).line + 1,
})
const isFunction = node => ts.isArrowFunction(node) || ts.isFunctionExpression(node)
function walk(node, fn) { fn(node); ts.forEachChild(node, child => walk(child, fn)) }
function testCalls(source) {
  const rows = []
  walk(source.ast, node => {
    if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && ['test', 'it'].includes(node.expression.text)) rows.push(node)
  })
  return rows
}
function testName(call, source) {
  const arg = call.arguments[0]
  if (!arg) return null
  if (ts.isTemplateExpression(arg)) return arg.getText(source.ast).slice(1, -1)
  if (ts.isNoSubstitutionTemplateLiteral(arg)) return arg.text
  if (ts.isStringLiteralLike(arg)) return arg.text
  return null
}
function findTest(path, line, expectedName, dynamic) {
  const source = parsedSource(path)
  const atLine = testCalls(source).filter(call => lineNumber(source, call) === line)
  assert.equal(atLine.length, 1, `Expected one test call at ${path}:${line}`)
  const call = atLine[0], arg = call.arguments[0]
  if (dynamic) {
    assert.ok(arg && ts.isTemplateExpression(arg), `${path}:${line} must remain a template test name`)
    assert.equal(testName(call, source), expectedName)
  } else {
    assert.ok(arg && (ts.isStringLiteralLike(arg) || ts.isNoSubstitutionTemplateLiteral(arg)))
    assert.equal(testName(call, source), expectedName)
  }
  const callback = call.arguments.find(isFunction)
  assert.ok(callback, `${path}:${line} has a callback`)
  return { source, call, callback, callbackRange: lineRange(source, callback) }
}
function matchingTestLines(path, expectedName, dynamic) {
  const source = parsedSource(path)
  return testCalls(source).filter(call => {
    const arg = call.arguments[0]
    return dynamic ? arg && ts.isTemplateExpression(arg) && testName(call, source) === expectedName
      : arg && (ts.isStringLiteralLike(arg) || ts.isNoSubstitutionTemplateLiteral(arg)) && testName(call, source) === expectedName
  }).map(call => lineNumber(source, call))
}

const manual = new Map([
  ['e20', { path: 'src/trusted-raycast-compat-api.ts', historicalLine: 195, line: 195, method: 'unchanged-file-sha-and-original-line', excerpt: 'Dropdown: searchDropdown,' }],
  ['e401', { path: 'src/user-raycast-oauth-client.ts', historicalLine: 111, line: 111, method: 'unchanged-file-sha-and-original-line', excerpt: 'async removeTokens(): Promise<void> {' }],
  ['e612', { path: 'src/main.ts', historicalLine: 2829, line: 2923, method: 'reviewed-enclosing-refresh-scheduler', excerpt: 'const assertCurrent = () => {', context: { line: 2919, excerpt: 'userRaycastRefresh = new UserRaycastMenuRefreshScheduler({' } }],
  ['e359', { path: 'src/main.ts', historicalLine: 2567, line: 2646, method: 'reviewed-callback-replacement', excerpt: 'close: async reason => { if (reason === \'preferences\') syncCommandShortcuts(); else clearCommandShortcutAvailability(); await userRaycastRefresh?.stop(); await userRaycast?.close(); destroyUserRaycastMenu() }, blocked: () => quitting || userRaycastSourceBusy,' }],
  ['e390', { path: 'src/main.ts', historicalLine: 30, line: 2771, method: 'reviewed-stronger-behavior-anchor', excerpt: 'const oauthRegistration = (origin: UserRaycastCommandLaunchOrigin, query: UserRaycastOAuthRegistrationQuery, isCurrent: () => boolean) => {' }],
  ['e449', { path: 'src/user-raycast-source-build.ts', historicalLine: 36, line: 14, method: 'reviewed-signature-replacement', excerpt: 'export async function buildUserRaycastSource(options: Readonly<{ source: string; candidate: UserRaycastSourceCandidate; workspace: string; nodePath: string; npmPath?: string; signal?: AbortSignal; tools?: UserRaycastBuildToolOwner }>): Promise<string> {' }],
  ['e466', { path: 'src/user-raycast-source-build.ts', historicalLine: 67, line: 49, method: 'reviewed-owned-tool-replacement', excerpt: "await tools.run({ stage: 'install', file: npmPath, args: ['ci', '--ignore-scripts', '--no-audit', '--no-fund'], cwd: sourceCopy, env, timeout: 180_000, signal })" }],
  ['e469', { path: 'src/user-raycast-source-build.ts', historicalLine: 32, line: 65, method: 'reviewed-cleanup-owner-replacement', excerpt: '} finally { if (!options.tools) await tools.close() }', supplemental: [
    { path: 'src/user-raycast-build-tools.ts', line: 20, excerpt: 'const { lease, launch = spawn, stop = (child: ChildProcess) => stopOwnedChild(child, 250, true) } = options' },
    { path: 'src/user-raycast-build-tools.ts', line: 32, excerpt: 'await stop(entry.child)' },
    { path: 'src/user-raycast-build-tools.ts', line: 90, excerpt: 'if (entry) await cleanup(entry)' },
  ] }],
  ['e470', { path: 'scripts/trusted-raycast-process.mjs', historicalLine: 1, line: 152, method: 'reviewed-ownership-helper-replacement', excerpt: 'export function stopOwnedChild(child, graceMs = 500, group = false) {', supplemental: [
    { path: 'scripts/trusted-raycast-process.mjs', line: 7, excerpt: 'export function trackOwnedChild(child, { detached = false } = {}) {' },
    { path: 'scripts/trusted-raycast-process.mjs', line: 159, excerpt: 'if (state.stopped && (!group || state.groupStopped)) return Promise.resolve()' },
  ] }],
])
assert.equal(manual.size, 9)
const manualSummaries = []
const dynamicIds = new Set(['e179', 'e235', 'e237', 'e248', 'e344', 'e486'])
const ambiguousIds = new Set(['e253', 'e307', 'e311', 'e368', 'e452', 'e479', 'e482', 'e492'])
const dynamicById = new Map(resolutions.dynamicTests.map(row => [row.id, row]))
const ambiguousById = new Map(resolutions.ambiguousAssertions.map(row => [row.id, row]))
const diagnosticById = new Map(diagnostics.evidence.map(row => [row.id, row]))
assert.deepEqual(new Set(dynamicById.keys()), dynamicIds)
assert.deepEqual(new Set(ambiguousById.keys()), ambiguousIds)
assert.deepEqual(resolutions.counts, {
  dynamicTests: 6, dynamicAssertions: 17, dynamicTestsResolved: 6,
  ambiguousAssertionEntries: 13, ambiguousAssertionsResolved: 13, ambiguousAssertionsUnresolved: 0,
})
assert.deepEqual(resolutions.limitations, { semanticProof: false, fullAcceptance: false, templateExpansion: false, testExecution: false })
for (const row of resolutions.dynamicTests) {
  assert.equal(row.filePinMatched, true)
  assert.notEqual(row.testCallStatus, 'unresolved')
  assert.equal(row.parseDiagnostics.length, 0)
  assert.ok(row.assertions.every(assertion => assertion.status !== 'unresolved'))
}
for (const row of resolutions.ambiguousAssertions) {
  assert.equal(row.parseDiagnostics.length, 0)
  assert.ok(row.assertions.every(assertion => assertion.status !== 'unresolved'))
}

let sourceAnchors = 0, testAnchors = 0, assertions = 0, nonFirstNamedAnchors = 0
const duplicateTestNameAnchors = []
for (let i = 0; i < index.evidence.length; i++) {
  const row = index.evidence[i], historical = saved.evidence[i]
  assert.equal(row.id, historical.id); assert.equal(row.kind, historical.kind); assert.equal(row.path, historical.path)
  assert.equal(row.currentFileSha256, fileByPath.get(row.path).sha256)
  assert.equal(row.current.semanticProof, false)
  if (row.kind === 'source') {
    sourceAnchors++
    assert.ok(Number.isSafeInteger(row.current.line) && row.current.line > 0)
    const spec = manual.get(row.id)
    if (spec) {
      assert.equal(row.path, spec.path); assert.equal(historical.line, spec.historicalLine)
      assert.equal(row.current.line, spec.line); assert.equal(row.current.method, spec.method)
      assert.equal(row.current.excerpt, spec.excerpt); assert.ok(row.current.reason)
      assert.equal(lineAt(row.path, spec.line), spec.excerpt)
      if (spec.method === 'unchanged-file-sha-and-original-line') assert.equal(fileByPath.get(row.path).sha256, historical.sha256)
      if (spec.context) {
        assert.deepEqual(row.current.context, spec.context)
        assert.equal(lineAt(row.path, spec.context.line), spec.context.excerpt)
      }
      const expectedSupplemental = spec.supplemental ?? []
      assert.deepEqual(row.current.supplemental ?? [], expectedSupplemental.map(supplement => ({
        ...supplement, sha256: fileByPath.get(supplement.path).sha256,
      })))
      for (const supplement of expectedSupplemental) assert.equal(lineAt(supplement.path, supplement.line), supplement.excerpt)
      const matches = linesFor(row.path).flatMap((line, at) => line.includes(spec.excerpt) ? [at + 1] : [])
      assert.ok(matches.includes(spec.line), `${row.id} exact chosen line`)
      const expectedDuplicates = {
        e20: [195, 225],
        e401: [111, 186],
        e612: [2923, 3775],
      }[row.id]
      if (expectedDuplicates) assert.deepEqual(matches, expectedDuplicates, `${row.id} duplicate source excerpt locations`)
      if (matches.length > 1 && matches[0] !== spec.line) nonFirstNamedAnchors++
      manualSummaries.push({
        id: row.id, path: row.path, line: spec.line, matchingLines: matches,
        disambiguator: spec.context ? `context:${spec.context.line}` : (matches.length > 1 ? 'original-line+unchanged-file-sha' : 'exact-line'),
      })
    } else {
      assert.ok(['exact-saved-line', 'unique-moved'].includes(row.current.method), row.id)
      assert.equal(row.current.excerpt, historical.sourceExcerpt)
      const matches = linesFor(row.path).flatMap((line, at) => line.includes(row.current.excerpt) ? [at + 1] : [])
      assert.deepEqual(matches, [row.current.line], `Source excerpt must uniquely identify ${row.id}`)
    }
  } else {
    testAnchors++
    const dynamic = dynamicById.get(row.id), ambiguous = ambiguousById.get(row.id)
    assert.equal(row.current.dynamicTemplate, Boolean(dynamic))
    assert.equal(row.current.templateExpanded, false)
    assert.equal(row.current.testName, historical.testName)
    const found = findTest(row.path, row.current.line, historical.testName, Boolean(dynamic))
    assert.deepEqual(row.current.callback, found.callbackRange, `Callback line range ${row.id}`)
    const names = matchingTestLines(row.path, historical.testName, Boolean(dynamic))
    assert.ok(names.includes(row.current.line), `Named test must be anchored at recorded line: ${row.id}`)
    if (names.length > 1) duplicateTestNameAnchors.push({ id: row.id, selectedLine: row.current.line, matchingLines: names })
    if (names.length > 1 && row.current.line !== names[0]) nonFirstNamedAnchors++
    const historicalAssertions = historical.assertions ?? []
    assert.equal(row.current.assertions.length, historicalAssertions.length)
    assertions += row.current.assertions.length
    if (dynamic || ambiguous) {
      const resolution = dynamic ?? ambiguous
      assert.equal(resolution.path, row.path)
      assert.equal(resolution.savedFileSha256, historical.sha256)
      assert.equal(resolution.currentFileSha256, fileByPath.get(row.path).sha256)
      assert.equal(row.current.line, resolution.currentTestLine)
      const expectedCallback = dynamic ? resolution.callback : (resolution.currentCallback ?? resolution.callback)
      assert.deepEqual(row.current.callback, expectedCallback)
    }
    for (let j = 0; j < row.current.assertions.length; j++) {
      const current = row.current.assertions[j], old = historicalAssertions[j]
      const diagnosticAssertion = diagnosticById.get(row.id)?.diagnostic.assertions[j]
      assert.ok(diagnosticAssertion)
      assert.equal(diagnosticAssertion.line, old.line)
      assert.equal(diagnosticAssertion.code, old.code)
      assert.equal(current.historicalLine, old.line)
      assert.ok(current.line >= found.callbackRange.startLine && current.line <= found.callbackRange.endLine)
      assert.equal(lineAt(row.path, current.line), current.code.trim(), `${row.id}:${current.line}`)
      assert.equal(current.semanticProof, false)
      if (diagnosticAssertion.classification === 'exact-trimmed-line-in-callback') {
        assert.deepEqual(diagnosticAssertion.candidateLines, [current.line])
        assert.equal(current.code, old.code)
        assert.equal(current.method, 'unique-exact-line-in-callback')
      } else if (dynamic || ambiguous) {
        const resolution = dynamic ?? ambiguous
        const resolved = [...resolution.assertions].find(item => item.savedLine === old.line && item.code === old.code)
        assert.ok(resolved && resolved.status !== 'unresolved', `${row.id}:${old.line} resolver result`)
        assert.equal(current.line, resolved.currentLine)
        assert.equal(current.code, resolved.code)
        assert.equal(current.method, resolved.method)
      } else if (row.id === 'e2' && old.line === 41) {
        const replacement = old.code.replace("f.document.querySelector('img')", "f.media.querySelector('img')")
        assert.notEqual(replacement, old.code)
        assert.equal(current.line, 42)
        assert.equal(current.code, replacement)
        assert.equal(current.method, 'reviewed-exact-inert-preview-query-replacement')
      } else {
        assert.equal(current.code, old.code, `${row.id}:${old.line} unchanged assertion text`)
        assert.equal(current.method, 'unique-exact-line-in-callback')
      }
    }
  }
}
assert.equal(sourceAnchors, 270)
assert.equal(testAnchors, 240)
assert.equal(assertions, 809)
assert.equal(manualSummaries.length, 9)

const e2 = index.evidence.find(row => row.id === 'e2')
assert.equal(e2.path, 'tests/user-raycast-collection-renderer.test.ts')
assert.equal(e2.current.assertions.filter(row => row.method === 'reviewed-exact-inert-preview-query-replacement').length, 1)

for (const id of ['e307', 'e311']) {
  const resolution = ambiguousById.get(id)
  assert.ok(resolution)
  assert.equal(resolution.historicalCommit, PRIOR)
  assert.equal(resolution.historicalFileSha256, OLD_TEST_SHA)
  assert.equal(resolution.currentFileSha256, fileByPath.get(CHANGED_TEST).sha256)
  assert.equal(resolution.testCallAstUnchanged, true)
  assert.equal(resolution.callbackAstUnchanged, true)
  assert.equal(resolution.currentTestLine, resolution.savedTestLine + 56)
  const oldBytes = historicalSourcePath ? readRegular(historicalSourcePath, 16 * 1024 * 1024) : gitShow(PRIOR, CHANGED_TEST)
  assert.equal(sha(oldBytes), OLD_TEST_SHA)
  const oldText = oldBytes.toString('utf8')
  const oldAst = ts.createSourceFile(CHANGED_TEST, oldText, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS)
  assert.equal(oldAst.parseDiagnostics.length, 0)
  const oldSource = { ast: oldAst, lines: oldText.split(/\r?\n/u) }
  const row = index.evidence.find(item => item.id === id)
  const oldCall = testCalls(oldSource).find(call => lineNumber(oldSource, call) === resolution.historicalTestLine && testName(call, oldSource) === row.historical.testName)
  const current = findTest(CHANGED_TEST, resolution.currentTestLine, row.historical.testName, false)
  assert.ok(oldCall); assert.equal(oldCall.getText(oldAst), current.call.getText(current.source.ast))
  const oldCallback = oldCall.arguments.find(isFunction)
  assert.ok(oldCallback)
  assert.equal(oldCallback.getText(oldAst), current.callback.getText(current.source.ast))
  for (const item of resolution.assertions) {
    assert.equal(item.currentLine, item.savedLine + 56)
    assert.equal(oldSource.lines[item.savedLine - 1]?.trim(), item.code.trim())
    assert.equal(current.source.lines[item.currentLine - 1]?.trim(), item.code.trim())
  }
}

const summary = {
  passed: true,
  indexSha256: sha(indexBytes),
  historicalObjects: index.evidence.length,
  preservedRecords: index.records.length,
  sourceFiles: fileByPath.size,
  primaryFiles: primaryPaths.size,
  supplementalFiles: newSupplemental,
  sourceAnchors, testAnchors, assertions,
  manualSourceMappings: manualSummaries,
  dynamicTests: resolutions.counts.dynamicTests,
  dynamicAssertions: resolutions.counts.dynamicAssertions,
  ambiguousAssertions: resolutions.counts.ambiguousAssertionEntries,
  movedCallbacks: ['e307', 'e311'],
  nonFirstNamedAnchors,
  duplicateTestNameAnchors,
  sourceHead: HEAD,
  semanticReconciliationComplete: false,
  requirementAuditComplete: false,
  fullAcceptance: false,
  sourceCopiesMatchedGit: true,
}
process.stdout.write(JSON.stringify(summary, null, 2) + '\n')
