import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import test from 'node:test'
import vm from 'node:vm'

const require = createRequire('/Users/taowang/projects/tockteam/package.json')
const ts = require('typescript')
const path = '/Users/taowang/Documents/Codex/2026-10-31/read/work/current-compatibility-package-driver.mjs'
const text = readFileSync(path, 'utf8')
const source = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS)
assert.equal(source.parseDiagnostics.length, 0)
const expressions = [], patterns = []
function visit(node) {
  if (ts.isVariableDeclaration(node) && node.name.getText(source) === 'events') expressions.push(node.initializer.getText(source))
  if (ts.isCallExpression(node) && node.expression.getText(source) === 'assert.match'
    && node.arguments[0]?.getText(source) === 'basename(packageRoot)') patterns.push(node.arguments[1].getText(source))
  ts.forEachChild(node, visit)
}
visit(source)
assert.equal(expressions.length, 1); assert.equal(patterns.length, 1)
const events = text => vm.runInNewContext(expressions[0], { raw: { text } })
const accepted = name => vm.runInNewContext(`(${patterns[0]}).test(name)`, { name })
const ready = { phase: 'package-ready', work: '/owned', result: '/owned/result.json' }
for (const separator of ['\n', '\r\n']) test('Reads the actual package JSON lines with ' + JSON.stringify(separator), () => {
  const output = 'tool progress' + separator + JSON.stringify({ phase: 'copying-private-runtime' }) + separator + JSON.stringify(ready) + separator
  assert.equal(events(output).filter(row => row.phase === 'package-ready').length, 1)
})
test('Retains both ready rows so duplicate publication is refused by the caller', () => {
  assert.equal(events(JSON.stringify(ready) + '\n' + JSON.stringify(ready) + '\n').filter(row => row.phase === 'package-ready').length, 2)
})
test('Accepts the exact creator-owned package basename', () => {
  assert.equal(accepted('raycast-private-mac-package.noindex-Ab12Cd'), true)
})
for (const name of ['raycast-private-mac-packageXnoindex-Ab12Cd', 'raycast-private-mac-package\\.noindex-Ab12Cd', '../raycast-private-mac-package.noindex-Ab12Cd']) test('Refuses a different package basename ' + JSON.stringify(name), () => {
  assert.equal(accepted(name), false)
})
