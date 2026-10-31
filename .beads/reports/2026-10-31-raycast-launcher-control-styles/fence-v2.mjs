import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { lstatSync, readFileSync, realpathSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
const repo = '/Users/taowang/projects/tockteam', root = '/Users/taowang/Documents/Codex/2026-10-31/read/work'
const build = readFileSync(join(repo, 'scripts/build.mjs'), 'utf8')
const array = build.match(/const launcherTailwindCss = await buildTailwindCss\(root, (\[[\s\S]*?\n\])\)/)?.[1]
assert.ok(array)
const paths = [...new Set(['scripts/build.mjs', 'scripts/tailwind.mjs', 'tests/launcher-control-styles.test.ts', 'tests/tailwind.test.ts', 'tests/tailwind-observer.test.ts',
  'plugins/skins/src/client/tailwind.css', '.stage/node-runtime/bin/node', 'node_modules/.pnpm/typescript@6.0.3/node_modules/typescript/lib/typescript.js',
  'node_modules/.pnpm/typescript@6.0.3/node_modules/typescript/lib/tsc.js', 'node_modules/.pnpm/typescript@6.0.3/node_modules/typescript/lib/_tsc.js',
  ...[...array.matchAll(/pattern: '([^']+)'/g)].map(match => { assert.match(match[1], /^src\/[a-z0-9-]+\.(?:ts|html)$/); return match[1] })])].sort()
const rows = paths.map(path => {
  const full = join(repo, path), stat = lstatSync(full, { bigint: true }), bytes = readFileSync(full)
  assert.ok(stat.isFile() && !stat.isSymbolicLink()); assert.equal(realpathSync(full), full)
  return { path, sha256: createHash('sha256').update(bytes).digest('hex'), bytes: bytes.length, mode: String(stat.mode), dev: String(stat.dev), ino: String(stat.ino), uid: String(stat.uid), mtimeNs: String(stat.mtimeNs), ctimeNs: String(stat.ctimeNs) }
})
const phase = process.argv[2]; assert.ok(phase === 'before' || phase === 'after')
if (phase === 'after') assert.deepEqual(rows, JSON.parse(readFileSync(join(root, 'launcher-control-styles-final-before.json'), 'utf8')))
writeFileSync(join(root, `launcher-control-styles-final-${phase}.json`), JSON.stringify(rows, null, 2) + '\n', { flag: 'wx' })
console.log(JSON.stringify({ phase, files: rows.length, stable: true }))
