import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'
const repo = '/Users/taowang/projects/tockteam', work = '/Users/taowang/Documents/Codex/2026-10-31/read/work'
const path = 'tests/user-raycast-markdown-tables-child.test.ts'
const head = '677a573350709c3ad71b3e24f9f07ed1819edcc8'
const sha = bytes => createHash('sha256').update(bytes).digest('hex')
const before = execFileSync('git', ['show', `${head}:${path}`], { cwd: repo })
assert.equal(sha(before), 'a29fafd74751f0d324553193cea7aa76c623c9ef0b4941b56fcf85e31eaf5df1')
const after = readFileSync(join(repo, path))
const edits = [
  ["test('Host admits the closed legal Markdown-table link row and rejects an extra row for a surplus cell', { timeout: 20000 }, async t => {\n", "test('Host admits the closed legal Markdown-table link row and rejects an extra row for a surplus cell', { timeout: 20000 }, async t => {\n  const processes = observeSpawnedChildren(t)\n"],
  ['assert.throws(() => process.kill(-pid!, 0), /ESRCH/)', 'processes.capture(pid).assertRetired({ group: true })'],
]
let expected = before.toString('utf8')
for (const [from, to] of edits) { assert.equal(expected.split(from).length - 1, 1); expected = expected.replace(from, to) }
assert.equal(after.toString('utf8'), expected, 'Only the two prescribed cleanup-observation edits may differ')
const ts = createRequire(join(repo, 'package.json'))('typescript')
function inspect(bytes) {
  const source = ts.createSourceFile(path, bytes.toString('utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TS)
  assert.equal(source.parseDiagnostics.length, 0)
  const names = [], templates = [], numericProbes = []
  const visit = node => {
    if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === 'test') names.push(node.arguments[0].getText(source))
    if (ts.isTemplateExpression(node) || ts.isNoSubstitutionTemplateLiteral(node)) templates.push(node.getText(source))
    if (ts.isCallExpression(node) && node.expression.getText(source) === 'process.kill') numericProbes.push(node.getText(source))
    ts.forEachChild(node, visit)
  }
  visit(source); return { names, templates, numericProbes }
}
const old = inspect(before), current = inspect(after)
assert.deepEqual(current.names, old.names); assert.equal(current.names.length, 3)
assert.deepEqual(current.templates, old.templates)
assert.equal(old.numericProbes.length, 1); assert.equal(current.numericProbes.length, 0)
const frozen = [
  ['tests/fixtures/user-raycast-child-retirement.ts', '10426784542db48be2c5646c481248bd0e1f6742709551d973c219219335b1a5'],
  ['tests/user-raycast-child-retirement.test.ts', '60718695b7337f99e837cda51f4ca42c36249ae1921cc96a4ae2d698d472e321'],
  ['src/user-raycast-process.ts', '15d942c3676df64e8cd5505592b6b016affbb6de531c38e43819e5bd1b21d1a4'],
  ['scripts/trusted-raycast-process.mjs', '1b1bf3722d49a7d6d8c938061ecf9e6dbee7cee0a8abcf0fba0bdafd84631981'],
  ['scripts/user-raycast-build.mjs', '3ae3238c82eb6fa1cc72ea00f002422c51501e064abfb01f36119d5099bac212'],
  ['src/user-raycast-manager.ts', 'dcd0d53bd024e28eba454e9f2036fb01ddd6f61f91989ee50524bd587d704b86'],
  ['.stage/node-runtime/bin/node', '9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a'],
  ['dist/main.js', 'b46875e5c55c857d5f7e4f16eda0fa8acdb1f5a2099c957fadcc292eb37a7061'],
  ['dist/main.js.map', 'abe58fc65f3506543933e73c67891bf4891f6c33c3819964c1c62db6af257165'],
  ['dist/plugins/trusted-raycast/runtime.js', '64c411ba34bfa0cc0bca638c4b2056a300c6c490c07e1e86d19466ba21ccab1c'],
  ['dist/plugins/trusted-raycast/runtime.js.map', '1bb27ee3aecb629f834f36e331a3138a8df7f250a0b4e35a124155d747b7991b'],
].map(([path, expected]) => { const bytes = readFileSync(join(repo, path)); assert.equal(sha(bytes), expected, path); return { path, bytes: bytes.length, sha256: expected } })
const output = { baselineHead: head, path, beforeSha256: sha(before), afterSha256: sha(after), exactPrescribedEdits: true, originalTests: current.names, unchangedTemplateCount: current.templates.length, beforeNumericProbes: 1, afterNumericProbes: 0, frozen, actualSelectors: ['tests/user-raycast-child-retirement.test.ts', path], goalComplete: false }
writeFileSync(join(work, 'markdown-host-retirement-preservation.json'), JSON.stringify(output, null, 2) + '\n', { flag: 'wx', mode: 0o600 })
console.log(JSON.stringify({ passed: true, afterSha256: output.afterSha256, testsRetained: current.names.length, templatesUnchanged: current.templates.length, numericProbes: 0, frozenPins: frozen.length }))
