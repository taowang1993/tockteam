import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { lstatSync, readFileSync, realpathSync, writeFileSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import ts from '/Users/taowang/projects/tockteam/node_modules/.pnpm/typescript@6.0.3/node_modules/typescript/lib/typescript.js'
const repo = '/Users/taowang/projects/tockteam', root = '/Users/taowang/Documents/Codex/2026-10-31/read/work'
const build = readFileSync(join(repo, 'scripts/build.mjs'), 'utf8')
const array = build.match(/const launcherTailwindCss = await buildTailwindCss\(root, (\[[\s\S]*?\n\])\)/)?.[1]
assert.ok(array)
const paths = [...new Set(['scripts/build.mjs', 'scripts/tailwind.mjs', 'tests/launcher-control-styles.test.ts', 'tests/tailwind.test.ts', 'tests/tailwind-observer.test.ts',
  'plugins/skins/src/client/tailwind.css', '.stage/node-runtime/bin/node', 'node_modules/.pnpm/typescript@6.0.3/node_modules/typescript/lib/typescript.js',
  'node_modules/.pnpm/typescript@6.0.3/node_modules/typescript/lib/tsc.js', 'node_modules/.pnpm/typescript@6.0.3/node_modules/typescript/lib/_tsc.js',
  ...[...array.matchAll(/pattern: '([^']+)'/g)].map(match => { assert.match(match[1], /^src\/[a-z0-9-]+\.(?:ts|html)$/); return match[1] })])].sort()
const discovered = new Set(paths)
const visited = new Set()
function walk(path) {
  if (visited.has(path)) return
  visited.add(path)
  const source = ts.createSourceFile(path, readFileSync(join(repo, path), 'utf8'), ts.ScriptTarget.Latest, true)
  for (const node of source.statements) {
    if ((!ts.isImportDeclaration(node) && !ts.isExportDeclaration(node)) || !node.moduleSpecifier || !ts.isStringLiteral(node.moduleSpecifier)) continue
    const specifier = node.moduleSpecifier.text
    if (!specifier.startsWith('.')) continue
    const next = relative(repo, resolve(repo, dirname(path), specifier))
    assert.ok(!next.startsWith('../') && /^(?:src|tests|scripts|plugins)\//u.test(next), next)
    discovered.add(next); walk(next)
  }
}
for (const path of ['tests/launcher-control-styles.test.ts','tests/tailwind.test.ts','tests/tailwind-observer.test.ts']) walk(path)
paths.splice(0, paths.length, ...[...discovered].sort())
const rows = paths.map(path => {
  const full = join(repo, path), stat = lstatSync(full, { bigint: true }), bytes = readFileSync(full)
  assert.ok(stat.isFile() && !stat.isSymbolicLink()); assert.equal(realpathSync(full), full)
  return { path, sha256: createHash('sha256').update(bytes).digest('hex'), bytes: bytes.length, mode: String(stat.mode), dev: String(stat.dev), ino: String(stat.ino), uid: String(stat.uid), mtimeNs: String(stat.mtimeNs), ctimeNs: String(stat.ctimeNs) }
})
const phase = process.argv[2]; assert.ok(phase === 'before' || phase === 'after')
if (phase === 'after') assert.deepEqual(rows, JSON.parse(readFileSync(join(root, 'launcher-hidden-panels-final-v3-before.json'), 'utf8')))
writeFileSync(join(root, `launcher-hidden-panels-final-v3-${phase}.json`), JSON.stringify(rows, null, 2) + '\n', { flag: 'wx' })
console.log(JSON.stringify({ phase, files: rows.length, stable: true }))
