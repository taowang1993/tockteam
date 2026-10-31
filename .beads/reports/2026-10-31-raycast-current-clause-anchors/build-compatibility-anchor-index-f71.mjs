import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { lstatSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'

const repo = '/Users/taowang/projects/tockteam', work = '/Users/taowang/Documents/Codex/2026-10-31/read/work'
const head = 'f71f447db6f397723c7f97917be4acb942a5b53f'
const savedPath = '.beads/reports/2026-10-30-raycast-menu-snapshot-progress/member-evidence.json'
const sha = bytes => createHash('sha256').update(bytes).digest('hex')
const pinned = (path, expected) => { const bytes = readFileSync(path); assert.equal(sha(bytes), expected, path); return JSON.parse(bytes) }
const saved = pinned(join(repo, savedPath), 'eacfac9f20ebee0b72fc8cf237b227290e1a687954a5fde9808a024c4a35d2fa')
const diagnostics = pinned(join(work, 'current-compatibility-anchor-check-f71.json'), '0c87f4a0683f89e934b951e171a250e60766dfff11400eb33b505304dfd46c83')
const resolved = pinned(join(work, 'compatibility-test-anchor-resolutions-f71.json'), 'a190f6a08cf654b117845ae48ac59786083a21aa3c70d59bec6349d1fa570fe3')
assert.equal(diagnostics.analysisHead, head)
const ts = createRequire(join(repo, 'package.json'))('typescript')
const diagnosticById = new Map(diagnostics.evidence.map(row => [row.id, row]))
const dynamicById = new Map(resolved.dynamicTests.map(row => [row.id, row]))
const ambiguousById = new Map(resolved.ambiguousAssertions.map(row => [row.id, row]))
const files = new Map()
function source(path) {
  if (files.has(path)) return files.get(path)
  assert.ok(path && !path.startsWith('/') && path.split('/').every(part => part && part !== '.' && part !== '..'))
  let current = repo
  for (const part of path.split('/')) { current = join(current, part); assert.equal(lstatSync(current).isSymbolicLink(), false) }
  const bytes = readFileSync(current)
  const gitBytes = execFileSync('git', ['show', `${head}:${path}`], { cwd: repo, maxBuffer: 16 * 1024 * 1024 })
  assert.deepEqual(bytes, gitBytes, `Source must be exact Git ${head}: ${path}`)
  const item = { path, bytes: bytes.length, sha256: sha(bytes), text: bytes.toString('utf8'), lines: bytes.toString('utf8').split(/\r?\n/u) }
  files.set(path, item); return item
}
const at = (file, line) => { assert.ok(Number.isSafeInteger(line) && line > 0); return file.lines[line - 1]?.trim() }
function parse(file) {
  const ast = ts.createSourceFile(file.path, file.text, ts.ScriptTarget.Latest, true, file.path.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS)
  assert.equal(ast.parseDiagnostics.length, 0, file.path)
  return ast
}
function locateCall(file, line, expectedName, dynamic) {
  const ast = parse(file), calls = []
  const visit = node => {
    if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && ['test', 'it'].includes(node.expression.text)
      && ast.getLineAndCharacterOfPosition(node.getStart(ast)).line + 1 === line) calls.push(node)
    ts.forEachChild(node, visit)
  }
  visit(ast); assert.equal(calls.length, 1, `${file.path}:${line}`)
  const call = calls[0], name = call.arguments[0]
  if (dynamic) {
    assert.ok(ts.isTemplateExpression(name)); assert.equal(name.getText(ast).slice(1, -1), expectedName)
  } else { assert.ok(ts.isStringLiteralLike(name)); assert.equal(name.text, expectedName) }
  const callback = call.arguments.find(node => ts.isArrowFunction(node) || ts.isFunctionExpression(node))
  assert.ok(callback)
  return { startLine: ast.getLineAndCharacterOfPosition(callback.getStart(ast)).line + 1, endLine: ast.getLineAndCharacterOfPosition(callback.getEnd()).line + 1 }
}
const manualSources = {
  e20: { line: 195, method: 'unchanged-file-sha-and-original-line', reason: 'The original List.Dropdown location is retained; Grid also deliberately shares the same function.' },
  e401: { line: 111, method: 'unchanged-file-sha-and-original-line', reason: 'This is the independent PKCE credential client removeTokens method, not the separate Linear cleanup implementation.' },
  e612: { line: 2923, method: 'reviewed-enclosing-refresh-scheduler', context: { line: 2919, excerpt: 'userRaycastRefresh = new UserRaycastMenuRefreshScheduler({' }, reason: 'Bind currentness checks to menu-refresh command enumeration. The other assertCurrent belongs to source-build coordination.' },
  e359: { line: 2646, method: 'reviewed-callback-replacement', reason: 'Shortcut availability synchronization was added before the existing refresh-stop, manager-close and menu destruction sequence. This locates the callback; it is not renewed native shutdown acceptance.' },
  e390: { line: 2771, method: 'reviewed-stronger-behavior-anchor', reason: 'Replace the old manager-import marker with the actual provider-registration resolver and adjacent catalog/currentness/installation guards. Import presence alone was weak evidence of OAuth ownership.' },
  e449: { line: 14, method: 'reviewed-signature-replacement', reason: 'The builder now accepts an optional retained tool owner; existing source/candidate/workspace/runtime/cancellation inputs remain explicit.' },
  e466: { line: 49, method: 'reviewed-owned-tool-replacement', reason: 'The owned install request retains ci, --ignore-scripts, --no-audit and --no-fund and the same private cwd/environment.' },
  e469: { line: 65, method: 'reviewed-cleanup-owner-replacement', reason: 'Direct per-tool cleanup moved to the retained build-tool owner. Locally created owners close in finally; externally supplied owners remain with the outer Main build transaction. The prior retired-group bug was repaired and verified before this checkpoint.', supplemental: [
    { path: 'src/user-raycast-build-tools.ts', line: 20 },
    { path: 'src/user-raycast-build-tools.ts', line: 32 },
    { path: 'src/user-raycast-build-tools.ts', line: 90 },
  ] },
  e470: { line: 152, method: 'reviewed-ownership-helper-replacement', reason: 'The Promise-returning helper is no longer declared async. It memoizes completed exact-child retirement and retains spawn ownership instead of signaling a saved numeric group.', supplemental: [
    { path: 'scripts/trusted-raycast-process.mjs', line: 7 },
    { path: 'scripts/trusted-raycast-process.mjs', line: 159 },
  ] },
}
const evidence = saved.evidence.map(historical => {
  const diagnostic = diagnosticById.get(historical.id); assert.ok(diagnostic)
  const { diagnostic: _ignored, ...copy } = diagnostic; assert.deepEqual(copy, historical)
  const file = source(historical.path)
  assert.equal(file.sha256, diagnostic.diagnostic.currentFileSha256)
  let current
  if (historical.kind === 'source') {
    const special = manualSources[historical.id]
    if (special) {
      if (special.method === 'unchanged-file-sha-and-original-line') assert.equal(file.sha256, historical.sha256)
      const excerpt = at(file, special.line); assert.ok(excerpt)
      if (special.context) assert.equal(at(file, special.context.line), special.context.excerpt)
      current = { ...special, excerpt, supplemental: special.supplemental?.map(row => ({ ...row, excerpt: at(source(row.path), row.line), sha256: source(row.path).sha256 })), semanticProof: false }
    } else {
      const marker = diagnostic.diagnostic.sourceMarker
      assert.ok(['exact-saved-line', 'unique-moved'].includes(marker.location)); assert.equal(marker.matchLines.length, 1)
      const line = marker.matchLines[0]
      assert.ok(file.lines[line - 1].includes(historical.sourceExcerpt))
      current = { line, excerpt: historical.sourceExcerpt, method: marker.location, semanticProof: false }
    }
  } else {
    const dynamic = dynamicById.get(historical.id), name = diagnostic.diagnostic.testName
    const line = dynamic?.currentTestLine ?? name.candidateRanges[0]?.startLine
    assert.ok(dynamic || ['exact-saved-line', 'unique-moved'].includes(name.classification))
    const callback = locateCall(file, line, historical.testName, !!dynamic)
    const assertions = (historical.assertions ?? []).map((assertion, index) => {
      const diagnosticAssertion = diagnostic.diagnostic.assertions[index]
      assert.equal(diagnosticAssertion.line, assertion.line); assert.equal(diagnosticAssertion.code, assertion.code)
      let currentLine, code = assertion.code, method
      if (diagnosticAssertion.classification === 'exact-trimmed-line-in-callback') {
        assert.equal(diagnosticAssertion.candidateLines.length, 1)
        currentLine = diagnosticAssertion.candidateLines[0]; method = 'unique-exact-line-in-callback'
      } else if (dynamic) {
        const selected = dynamic.assertions.find(row => row.savedLine === assertion.line && row.code === assertion.code)
        assert.ok(selected && selected.status !== 'unresolved'); currentLine = selected.currentLine; method = selected.method
      } else if (diagnosticAssertion.classification === 'ambiguous') {
        const selected = ambiguousById.get(historical.id)?.assertions.find(row => row.savedLine === assertion.line && row.code === assertion.code)
        assert.ok(selected && selected.status !== 'unresolved'); currentLine = selected.currentLine; method = selected.method
      } else {
        assert.equal(historical.id, 'e2'); assert.equal(assertion.line, 41)
        currentLine = 42; code = assertion.code.replace("f.document.querySelector('img')", "f.media.querySelector('img')")
        assert.notEqual(code, assertion.code); method = 'reviewed-exact-inert-preview-query-replacement'
      }
      assert.ok(currentLine >= callback.startLine && currentLine <= callback.endLine)
      assert.equal(at(file, currentLine), code.trim(), `${historical.id}:${currentLine}`)
      return { historicalLine: assertion.line, line: currentLine, code, method, semanticProof: false }
    })
    current = { line, testName: historical.testName, dynamicTemplate: !!dynamic, templateExpanded: false, callback, assertions, semanticProof: false }
  }
  return { id: historical.id, kind: historical.kind, path: historical.path, currentFileSha256: file.sha256, historical, current }
})
assert.equal(evidence.length, 510)
assert.equal(evidence.filter(row => row.kind === 'source').length, 270)
assert.equal(evidence.flatMap(row => row.current.assertions ?? []).length, 809)
for (const file of files.values()) assert.equal(sha(readFileSync(join(repo, file.path))), file.sha256, `Source changed during indexing: ${file.path}`)
const filePins = [...files.values()].map(({ path, bytes, sha256 }) => ({ path, bytes, sha256 })).sort((a, b) => a.path.localeCompare(b.path))
const index = {
  schemaVersion: 1, sourceHead: head,
  sourceHeadVerification: 'Every pinned source was byte-compared with this exact Git commit and reread after indexing.',
  historicalMemberIndex: { path: savedPath, sha256: 'eacfac9f20ebee0b72fc8cf237b227290e1a687954a5fde9808a024c4a35d2fa' },
  counts: { groups: 37, clauses: 131, explicitExclusions: 3, evidence: 510, sourceAnchors: 270, testAnchors: 240, assertionEntries: 809, primaryFiles: 215, supplementalFiles: files.size - 215, historicalFilePinsUnchanged: 189, historicalFilePinsChanged: 26 },
  files: filePins, evidence,
  records: saved.records.map(historical => ({ group: historical.group, clause: historical.clause, historical, anchorLocationsResolved: true, semanticReconciliationComplete: false })),
  anchorLocationsComplete: true, semanticReconciliationComplete: false, sourceIndexComplete: false,
  requirementAuditComplete: false, fullAcceptance: false, goalComplete: false, currentRootSelectionMembershipEstablished: false,
  requirementEnvelope: { groups: 37, clauses: 131, exclusions: 3, approvedLauncherControls: true },
  limitations: [
    'Locations, file identity and historical dispositions are preserved separately from semantic compatibility coverage.',
    'No test or product code was executed. Old process-number probes remain execution debt, including the located environment assertion e235.',
    'No new whole-root selection, native/GUI/image fidelity/provider/account/package/installed/release/human acceptance is established.',
    'The saved64 menu-restoration pause remains735.324ms and unresolved. Supplemental launcher controls retain their own finite reports and open acceptance gates.',
  ],
}
assert.equal(saved.records.length, 131); assert.equal(new Set(saved.records.map(row => row.group)).size, 37)
assert.equal(saved.records.filter(row => row.disposition === 'explicit-exclusion').length, 3)
const output = join(work, 'compatibility-current-anchor-index-f71.json')
writeFileSync(output, JSON.stringify(index, null, 2) + '\n', { flag: 'wx', mode: 0o600 })
console.log(JSON.stringify({ output, sha256: sha(readFileSync(output)), ...index.counts, anchorLocationsComplete: true, semanticReconciliationComplete: false, fullAcceptance: false }))
