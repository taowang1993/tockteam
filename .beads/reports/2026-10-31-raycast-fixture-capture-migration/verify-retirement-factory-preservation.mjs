import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import ts from '/Users/taowang/projects/tockteam/node_modules/typescript/lib/typescript.js'
const work = '/Users/taowang/Documents/Codex/2026-10-31/read/work'
const plan = JSON.parse(readFileSync(`${work}/product-retirement-repeated-match-before/parent-adjustments.json`))
const baselineHead = '14cd331f32616bc175200d3525f98a806bb0cee3'
const hash = bytes => createHash('sha256').update(bytes).digest('hex')
function inspect(file, text) {
  const sf = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS)
  const containsTest = node => ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === 'test' || ts.forEachChild(node, containsTest) === true
  const statements = sf.statements.filter(containsTest).map(node => node.getText(sf))
  const templates = []
  function walk(node) {
    if (ts.isTemplateExpression(node) || ts.isNoSubstitutionTemplateLiteral(node)) templates.push(node.getText(sf))
    ts.forEachChild(node, walk)
  }
  walk(sf)
  return { statements, templates }
}
const files = plan.files.map(row => {
  const current = readFileSync(row.file, 'utf8')
  const saved = execFileSync('git', ['show', `${baselineHead}:${row.file}`], { encoding: 'utf8' })
  assert.equal(hash(current), row.sha256, row.file)
  const before = inspect(row.file, saved), after = inspect(row.file, current)
  assert.deepEqual(after.statements, before.statements, row.file)
  assert.deepEqual(after.templates, before.templates, row.file)
  assert.equal(current.includes('if (!retirements.has(pid))'), false, row.file)
  return { file: row.file, sha256: row.sha256, unchangedTestContainingStatements: before.statements.length, unchangedTemplateLiterals: before.templates.length, pass: true }
})
const result = { baselineHead, files, testContainingStatements: files.reduce((n, row) => n + row.unchangedTestContainingStatements, 0), templates: files.reduce((n, row) => n + row.unchangedTemplateLiterals, 0), scope: 'Every top-level statement containing a test call, including loops, plus all template literals is byte-identical. Statement counts are static evidence, not executed-test counts. Historical direct-call-only checker undercounted three loop statements.' }
assert.equal(result.testContainingStatements, 75)
assert.equal(result.templates, 147)
writeFileSync(`${work}/product-retirement-manager-migration-v2-parent-check-corrected.json`, `${JSON.stringify(result, null, 2)}\n`, { flag: 'wx' })
console.log(JSON.stringify({ files: files.length, testContainingStatements: result.testContainingStatements, templates: result.templates, passed: true }))
