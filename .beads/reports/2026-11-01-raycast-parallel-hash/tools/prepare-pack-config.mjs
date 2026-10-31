import assert from 'node:assert/strict'
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
const base = '/Users/taowang/Documents/Codex/2026-10-31/read/work'
const failed = ['compile-command.json', 'compile-driver.json', 'compile-launched.json', 'compile-result.json', 'compile.log', 'frozen', 'owner.json']
const third = [...failed, 'compiled.json', 'parallel-hash.node', 'small-checks.json', 'small-driver.json', 'small-launched.json', 'small-result.json', 'small.log', 'measure-driver.json', 'measure-launched.json', 'measure-result.json', 'measure.log']
const limited = ['owner.json', 'frozen', 'parallel-hash.node', 'measure-driver.json', 'measure-launched.json', 'measure-result.json', 'measure.log', 'measurement.json']
const definitions = [['attempt1', 'parallel-hash-root.json', failed], ['attempt2', 'parallel-hash-root-v2.json', failed], ['attempt3', 'parallel-hash-root-v3.json', third], ['limited', 'parallel-hash-limited-root.json', limited]]
const roots = definitions.map(([id, locatorName, topEntries]) => {
  const locator = JSON.parse(readFileSync(join(base, locatorName)))
  assert.deepEqual(readdirSync(locator.root).sort(), [...topEntries].sort())
  return { id, path: locator.root, ownerSha256: locator.ownerPin.sha256, topEntries: [...topEntries].sort() }
})
const names = [
  'parallel-hash-root.json', 'parallel-hash-root-v2.json', 'parallel-hash-root-v3.json', 'parallel-hash-limited-root.json',
  'parallel-hash-owner-create.log', 'parallel-hash-owner-create-v2.log', 'parallel-hash-owner-create-v3.log', 'parallel-hash-limited-owner-create.log',
  'parallel-hash-compile-supervisor.log', 'parallel-hash-compile-supervisor-v2.log', 'parallel-hash-compile-supervisor-v3.log', 'parallel-hash-small-supervisor-v3.log', 'parallel-hash-measure-supervisor-v3.log', 'parallel-hash-limited-measure-supervisor.log',
  'parallel-hash-attempt1-post-check.mjs', 'parallel-hash-attempt1-post-check.json', 'parallel-hash-attempt1-post-check.log', 'parallel-hash-attempt2-post-check.mjs', 'parallel-hash-attempt2-post-check.json', 'parallel-hash-attempt2-post-check.log',
  'parallel-hash-root-syntax.json', 'parallel-hash-root-syntax-v2.json', 'parallel-hash-root-sdk-preparation.json', 'parallel-hash-root-creator-v3-syntax.json', 'parallel-hash-limited-root-syntax.json', 'parallel-hash-limited-root-syntax-v2.json', 'parallel-hash-memory-inspection.json',
  'parallel-hash-analyze-saved.mjs', 'parallel-hash-analyze-saved.log', 'parallel-hash-summary.json', 'parallel-hash-post-review.md',
  'parallel-hash-pack-evidence.mjs', 'prepare-parallel-hash-pack-config.mjs', 'parallel-hash-pack-config.json',
]
assert.equal(new Set(names).size, names.length)
const config = { roots, extras: names.map(name => ({ name: `preparation/${name}`, path: join(base, name) })), outputGzip: join(base, 'parallel-hash-evidence.json.gz'), outputReceipt: join(base, 'parallel-hash-evidence-receipt.json') }
writeFileSync(join(base, 'parallel-hash-pack-config.json'), JSON.stringify(config, null, 2) + '\n', { flag: 'wx', mode: 0o600 })
console.log(JSON.stringify({ roots: roots.map(row => row.id), extras: names.length, outputGzip: config.outputGzip }))
