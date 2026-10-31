import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { lstatSync, readFileSync, realpathSync, writeFileSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import ts from '/Users/taowang/projects/tockteam/node_modules/.pnpm/typescript@6.0.3/node_modules/typescript/lib/typescript.js'
const repo = '/Users/taowang/projects/tockteam', root = '/Users/taowang/Documents/Codex/2026-10-31/read/work'
const selectors = ['tests/launcher-ipc-cleanup.test.ts', 'tests/launcher-window-ipc.test.ts', 'tests/launcher-ipc.test.ts', 'tests/user-raycast-ipc.test.ts',
  'tests/launcher-command-shortcut-ipc.test.ts', 'tests/launcher-ipc-owned-frame.test.ts', 'tests/launcher-ipc-owned-frame-lifecycle.test.ts']
const paths = new Set(), external = new Set()
function walk(path) {
  if (paths.has(path)) return
  assert.ok(/^(?:src|tests|plugins)\//.test(path) && !path.split('/').includes('..'))
  paths.add(path)
  const file = ts.createSourceFile(path, readFileSync(join(repo, path), 'utf8'), ts.ScriptTarget.Latest, true)
  assert.equal(file.parseDiagnostics.length, 0, path)
  for (const node of file.statements) {
    if (!ts.isImportDeclaration(node) && !ts.isExportDeclaration(node) || node.isTypeOnly || !node.moduleSpecifier) continue
    if (ts.isImportDeclaration(node) && (node.importClause?.isTypeOnly || !node.importClause?.name && node.importClause?.namedBindings
      && ts.isNamedImports(node.importClause.namedBindings) && node.importClause.namedBindings.elements.every(item => item.isTypeOnly))) continue
    assert.ok(ts.isStringLiteral(node.moduleSpecifier))
    const specifier = node.moduleSpecifier.text
    if (!specifier.startsWith('.')) { external.add(specifier); continue }
    const full = resolve(repo, dirname(path), specifier), next = relative(repo, full)
    assert.ok(!next.startsWith('../') && !next.startsWith('/'))
    walk(next)
  }
}
selectors.forEach(walk)
for (const name of external) assert.ok(['node:assert/strict', 'node:test', 'node:crypto', 'node:util'].includes(name), name)
for (const path of ['.stage/node-runtime/bin/node', 'node_modules/.pnpm/typescript@6.0.3/node_modules/typescript/lib/typescript.js',
  'node_modules/.pnpm/typescript@6.0.3/node_modules/typescript/lib/tsc.js', 'node_modules/.pnpm/typescript@6.0.3/node_modules/typescript/lib/_tsc.js']) paths.add(path)
const rows = [...paths].sort().map(path => {
  const full = join(repo, path), stat = lstatSync(full, { bigint: true }), bytes = readFileSync(full)
  assert.ok(stat.isFile() && !stat.isSymbolicLink()); assert.equal(realpathSync(full), full)
  return { path, sha256: createHash('sha256').update(bytes).digest('hex'), bytes: bytes.length, mode: String(stat.mode), dev: String(stat.dev), ino: String(stat.ino), uid: String(stat.uid), mtimeNs: String(stat.mtimeNs), ctimeNs: String(stat.ctimeNs) }
})
assert.equal(rows.find(row => row.path === '.stage/node-runtime/bin/node').sha256, '9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a')
const value = { selectors, external: [...external].sort(), rows, dependenciesSealed: false, fullAcceptance: false }
const phase = process.argv[2]; assert.ok(phase === 'before' || phase === 'after')
if (phase === 'after') assert.deepEqual(value, JSON.parse(readFileSync(join(root, 'launcher-ipc-revocation-before.json'), 'utf8')))
writeFileSync(join(root, `launcher-ipc-revocation-${phase}.json`), JSON.stringify(value, null, 2) + '\n', { flag: 'wx' })
console.log(JSON.stringify({ phase, files: rows.length, external: value.external, stable: true }))
