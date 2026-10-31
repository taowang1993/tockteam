import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
const work = '/Users/taowang/Documents/Codex/2026-10-31/read/work'
let text = readFileSync(`${work}/ownership-build-supervisor-v2.test.mjs`, 'utf8')
const labels = [
  'a same-second root PID/birth reuse with changed UID, group, session and parent is fenced',
  'a same-birth descendant with changed ancestry and session is fenced and preserved',
  'an observed PID with unknown birth identity is fenced and never signaled',
  'a live same-group descendant orphaned after root close is not adopted or signaled',
  'root close during a descendant signal batch prevents later numeric signals',
]
for (const label of labels) {
  const from = text.indexOf(`test('${label}'`), next = text.indexOf('\ntest(', from + 1)
  assert.ok(from >= 0 && next > from)
  const before = text.slice(from, next)
  assert.equal(before.split(', unknownTemp: true').length, 2)
  assert.equal(before.split("h.files.has(join(h.result.tmp, 'foreign.keep'))").length, 2)
  const after = before.replace(', unknownTemp: true', '').replace("h.files.has(join(h.result.tmp, 'foreign.keep'))", 'h.directories.has(h.result.tmp)')
  text = text.slice(0, from) + after + text.slice(next)
}
writeFileSync(`${work}/ownership-build-supervisor-v3.test.mjs`, text, { flag: 'wx', mode: 0o600 })
