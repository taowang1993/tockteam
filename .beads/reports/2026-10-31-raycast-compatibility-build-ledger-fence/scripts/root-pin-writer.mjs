import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { lstatSync, readFileSync, realpathSync, writeFileSync } from 'node:fs'
import ts from '/Users/taowang/projects/tockteam/node_modules/typescript/lib/typescript.js'
const work = '/Users/taowang/Documents/Codex/2026-10-31/read/work/'
const repo = '/Users/taowang/projects/tockteam/'
const sha = bytes => createHash('sha256').update(bytes).digest('hex')
const prepBytes = readFileSync(work + 'current-compatibility-build-ledger-fence-preparation.json')
assert.equal(sha(prepBytes), '64b2c0949448e90095876599efd18c16685ab4237349a6e359435c3353302d12')
const prep = JSON.parse(prepBytes)
for (const row of Object.values(prep.artifactPins)) { const bytes = readFileSync(row.path); assert.equal(bytes.length, row.bytes); assert.equal(sha(bytes), row.sha256) }
const functionText = source => {
  const parsed = ts.createSourceFile('driver.mjs', source, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS)
  const functions = parsed.statements.filter(node => ts.isFunctionDeclaration(node) && node.name?.text === 'sourceInputs')
  assert.equal(functions.length, 1); return functions[0].getText(parsed)
}
const oldDriver = readFileSync(prep.artifactPins.oldDriver.path, 'utf8')
const driver = readFileSync(prep.artifactPins.driver.path, 'utf8')
let projected = oldDriver
for (const item of prep.exactPathSubstitutions.filter(row => row.file === 'driver')) { assert.equal(projected.split(item.from).length, 2); projected = projected.replace(item.from, item.to) }
assert.equal(projected.split(functionText(oldDriver)).length, 2)
assert.equal(projected.replace(functionText(oldDriver), functionText(driver)), driver)
const oldSupervisor = readFileSync(prep.artifactPins.oldSupervisor.path, 'utf8'), supervisor = readFileSync(prep.artifactPins.supervisor.path, 'utf8')
const substitution = prep.exactPathSubstitutions.find(row => row.file === 'supervisor')
assert.equal(oldSupervisor.split(substitution.from).length, 2); assert.equal(oldSupervisor.replace(substitution.from, substitution.to), supervisor)
const paths = [...new Set([...Object.values(prep.artifactPins).map(row => row.path), work + 'current-compatibility-build-ledger-fence-preparation.json', work + 'current-compatibility-build-v2-pre-owner-check.mjs', repo + '.stage/node-runtime/bin/node', repo + 'node_modules/typescript/lib/typescript.js'])].sort()
const rows = paths.map(path => { const stat = lstatSync(path, { bigint: true }), bytes = readFileSync(path); assert.ok(stat.isFile() && !stat.isSymbolicLink()); return { path, canonical: realpathSync(path), bytes: bytes.length, sha256: sha(bytes), mode: String(stat.mode), dev: String(stat.dev), ino: String(stat.ino), uid: String(stat.uid), mtimeNs: String(stat.mtimeNs), ctimeNs: String(stat.ctimeNs) } })
assert.equal(rows.find(row => row.path === repo + '.stage/node-runtime/bin/node').sha256, '9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a')
const phase = process.argv[2]; assert.ok(['before','after'].includes(phase))
if (phase === 'after') assert.deepEqual(rows, JSON.parse(readFileSync(work + 'current-compatibility-build-ledger-fence-root-before.json')))
writeFileSync(work + `current-compatibility-build-ledger-fence-root-${phase}.json`, JSON.stringify(rows, null, 2) + '\n', { flag: 'wx' })
console.log(JSON.stringify({ phase, files: rows.length, exactNarrowPatch: true, stable: true, buildExecuted: false }))
