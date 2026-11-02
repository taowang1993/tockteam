import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as fs from 'node:fs'
import { createHash } from 'node:crypto'
import { dirname, join, relative } from 'node:path'
import { refreshPinnedFiles } from './launcher-staged-file-refresh-01.mjs'

const work = '/Users/taowang/Documents/Codex/2026-10-31/read/work'
const full = stat => Object.fromEntries(['dev','ino','uid','mode','size','mtimeNs','ctimeNs'].map(k => [k, String(stat[k])]))
const fixed = id => Object.fromEntries(['dev','ino','uid','mode'].map(k => [k, id[k]]))
const sha = bytes => createHash('sha256').update(bytes).digest('hex')
const pin = path => { const content = fs.readFileSync(path); return { bytes: content.length, sha256: sha(content), identity: full(fs.lstatSync(path, { bigint: true })) } }

function fixture(t) {
  const base = fs.mkdtempSync(join(work, 'launcher-stage-refresh-fixture-'))
  const baseIdentity = fixed(full(fs.lstatSync(base, { bigint: true })))
  const ownerPath = join(base, 'owner')
  fs.mkdirSync(ownerPath, { mode: 0o700 })
  fs.writeFileSync(join(ownerPath, 'owner.json'), '{"fixture":true}\n', { flag: 'wx', mode: 0o600 })
  const old = [Buffer.from('old desktop'), Buffer.from('old map'), Buffer.from('old skins'), Buffer.from('old runtime')]
  const next = [Buffer.from('new desktop data'), Buffer.from('new map data'), Buffer.from('new skins data'), Buffer.from('new runtime data')]
  const targets = ['stage/desktop/client.js', 'stage/desktop/client.js.map', 'stage/skins/client.js', 'stage/trusted/runtime.js']
  const directories = new Set(['.'])
  const files = targets.map((target, i) => {
    const source = 'dist/file-' + i + '.js'
    for (const path of [source, target]) {
      fs.mkdirSync(dirname(join(base, path)), { recursive: true, mode: 0o755 })
      for (let dir = dirname(path); dir !== '.'; dir = dirname(dir)) directories.add(dir)
    }
    fs.writeFileSync(join(base, source), next[i], { flag: 'wx', mode: 0o644 })
    fs.writeFileSync(join(base, target), old[i], { flag: 'wx', mode: 0o644 })
    return { source, target, sourcePin: pin(join(base, source)), targetPin: pin(join(base, target)) }
  })
  const owner = { path: ownerPath, identity: fixed(full(fs.lstatSync(ownerPath, { bigint: true }))), marker: { path: join(ownerPath, 'owner.json'), ...pin(join(ownerPath, 'owner.json')) } }
  const options = { base, owner, files, directories: [...directories].map(path => ({ path, identity: full(fs.lstatSync(join(base, path), { bigint: true })) })) }
  t.after(() => {
    assert.equal(fs.realpathSync(base), base)
    assert.deepEqual(fixed(full(fs.lstatSync(base, { bigint: true }))), baseIdentity)
    assert.equal(sha(fs.readFileSync(owner.marker.path)), owner.marker.sha256)
    fs.rmSync(base, { recursive: true })
  })
  return { base, owner, options, old, next, targets }
}

test('refresh replaces the four requested files and preserves their old bytes', t => {
  const f = fixture(t)
  const result = refreshPinnedFiles(f.options)
  for (let i = 0; i < 4; i++) assert.deepEqual(fs.readFileSync(join(f.base, f.targets[i])), f.next[i])
  assert.equal(result.status, 'complete')
  assert.equal(result.replacements.length, 4)
  for (let i = 0; i < 4; i++) {
    assert.deepEqual(fs.readFileSync(result.replacements[i].backup.path), f.old[i])
    assert.equal(fs.lstatSync(join(f.base, f.targets[i])).mode & 0o777, 0o644)
  }
})
