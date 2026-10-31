import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
const work = '/Users/taowang/Documents/Codex/2026-10-31/read/work'
const authored = readFileSync(`${work}/ownership-build-supervisor.test.mjs`, 'utf8')
assert.equal(createHash('sha256').update(authored).digest('hex'), 'c5729db1ae35eb77086d82b2ad4a60caec738c5fd07812b1db9f6505bb3d9715')
const original = readFileSync(`${work}/controls-build-supervisor.test.mjs`, 'utf8')
const begin = '    collectMainDisplayProcesses(rows, observed) {'
const end = '    async superviseMainDisplayCapture('
const method = text => text.slice(text.indexOf(begin), text.indexOf(end))
let text = authored.replace(method(authored), method(original))
const replace = (from, to) => { assert.equal(text.split(from).length, 2, from); text = text.replace(from, to) }
text = text.replaceAll('0xabc123', 'abc123').replaceAll('0xdef456', 'def456')
replace("'Unknown Birth Unknown At Unknown'", "'-'")
replace('if (scenario.reuseDescendant || scenario.reuseDescendantAfterSnapshot)', 'if (scenario.reuseDescendant)')
replace("    if (censusCount === timeoutCensusAt) throw Error('fake census failure')", `    if (censusCount === timeoutCensusAt) throw Error('fake census failure')
    if (scenario.reuseDescendantAfterSnapshot && censusCount === 4) {
      processRows.splice(0, processRows.length, ...processRows.filter(value => value.pid !== 42001))
      processRows.push(row(42001, 9001, 9001, 'Tue Nov 01 17:00:01 2026', '/fake/unrelated --reused-after-snapshot'))
    }`)
replace("const cleanupSource = readFileSync(`${repo}/scripts/process-cleanup.mjs`, 'utf8')", "const cleanupSource = readFileSync(`${repo}/scripts/process-cleanup.mjs`, 'utf8')\nconst custodyModule = join(work, 'ownership-build-process-custody.mjs')\nconst custodySource = readFileSync(custodyModule, 'utf8')")
replace('const source = identifier === cleanupModule ? cleanupSource : identifier === originalPath ? supervisorSource : undefined', 'const source = identifier === custodyModule ? custodySource : identifier === cleanupModule ? cleanupSource : identifier === originalPath ? supervisorSource : undefined')
replace('    if (specifier === proofModule || specifier === cleanupModule) return loadModule(specifier)', "    if (specifier === './ownership-build-process-custody.mjs') return loadModule(custodyModule)\n    if (specifier === proofModule || specifier === cleanupModule) return loadModule(specifier)")
writeFileSync(`${work}/ownership-build-supervisor-v2.test.mjs`, text, { flag: 'wx', mode: 0o600 })
console.log(JSON.stringify({ sha256: createHash('sha256').update(text).digest('hex'), scope: 'Restore actual inherited collector; correct metadata markers and replacement timing; whitelist only the new pure custody module.' }))
