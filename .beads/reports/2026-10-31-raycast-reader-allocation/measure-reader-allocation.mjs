import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { closeSync, constants, fchmodSync, fsyncSync, lstatSync, mkdirSync, mkdtempSync, openSync, readFileSync, readdirSync, rmdirSync, unlinkSync, writeFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { performance } from 'node:perf_hooks'
import { fileURLToPath } from 'node:url'

// Pure first-party Node reader experiment: no product edit, extension load, addon, process probe or GUI.
const source = '/Users/taowang/projects/tockteam/src/trusted-raycast-artifact-admission.ts'
const output = '/Users/taowang/Documents/Codex/2026-10-31/read/work/reader-allocation-result.json'
const sha = bytes => createHash('sha256').update(bytes).digest('hex')
const sourceBefore = readFileSync(source), sourceSha = sha(sourceBefore)
assert.equal(sourceSha, '7138044ad8a726ded76601351169caac1ab246c7986ea012ac586dce95b504b5')
const scriptSha = sha(readFileSync(fileURLToPath(import.meta.url)))
const variants = ['zeroed', 'uninitialized'], needle = 'Buffer.alloc(Number(stat.size))'
assert.equal(sourceBefore.toString('utf8').split(needle).length, 2)
const retireHook = registerHooks({ load(url, context, nextLoad) {
  const result = nextLoad(url, context)
  if (url === 'file://' + source + '?allocation=uninitialized') {
    const text = result.source.toString()
    assert.equal(text.split(needle).length, 2)
    return { ...result, source: text.replace(needle, 'Buffer.allocUnsafe(Number(stat.size))') }
  }
  return result
} })
const readers = {}
for (const variant of variants) readers[variant] = (await import('file://' + source + '?allocation=' + variant)).readTrustedRaycastFileSnapshot
const root = mkdtempSync(join(tmpdir(), 'tockteam-reader-allocation-'))
const rootIdentity = lstatSync(root, { bigint: true }), file = join(root, 'fixture.bin')
const payload = Buffer.alloc(16 * 1024 * 1024)
for (let offset = 0; offset < payload.length; offset++) payload[offset] = (offset * 17 + 31) & 255
const fd = openSync(file, constants.O_WRONLY | constants.O_CREAT | constants.O_EXCL | constants.O_NOFOLLOW, 0o600)
try { fchmodSync(fd, 0o600); writeFileSync(fd, payload); fsyncSync(fd) } finally { closeSync(fd) }
const fileIdentity = lstatSync(file, { bigint: true }), rows = []
const errors = []
let cleanupPassed = false
try {
  for (const variant of variants) {
    const result = readers[variant](file)
    assert.ok(result.bytes.equals(payload)); assert.equal(result.mode, 0o600)
  }
  for (let sample = 0; sample < 6; sample++) {
    for (const variant of sample % 2 ? [...variants].reverse() : variants) {
      let readerMs = 0
      for (let iteration = 0; iteration < 8; iteration++) {
        const start = performance.now(), result = readers[variant](file)
        readerMs += performance.now() - start
        assert.ok(result.bytes.equals(payload), 'Every returned byte must come from the checked file')
        assert.equal(result.mode, 0o600)
      }
      rows.push({ sample: sample + 1, variant, reads: 8, bytesRead: payload.length * 8, readerMs })
    }
  }
} catch (error) { errors.push(String(error)) }
finally {
  retireHook.deregister()
  try {
    assert.ok(readFileSync(source).equals(sourceBefore)); assert.equal(sha(readFileSync(fileURLToPath(import.meta.url))), scriptSha)
    const currentRoot = lstatSync(root, { bigint: true }), currentFile = lstatSync(file, { bigint: true })
    assert.ok(currentRoot.isDirectory() && currentRoot.dev === rootIdentity.dev && currentRoot.ino === rootIdentity.ino)
    assert.ok(currentFile.isFile() && currentFile.dev === fileIdentity.dev && currentFile.ino === fileIdentity.ino && currentFile.mode === fileIdentity.mode)
    assert.deepEqual(readdirSync(root), ['fixture.bin']); assert.ok(readFileSync(file).equals(payload))
    unlinkSync(file); rmdirSync(root); cleanupPassed = true
  } catch (error) { errors.push(String(error)) }
}
const median = values => { const sorted = [...values].sort((a, b) => a - b); return (sorted[2] + sorted[3]) / 2 }
const medians = Object.fromEntries(variants.map(variant => [variant, median(rows.filter(row => row.variant === variant).map(row => row.readerMs))]))
const result = { source, sourceSha, scriptSha, node: process.version, fixtureBytes: payload.length, fixtureSha256: sha(payload),
  samples: 6, readsPerSample: 8, rows, medians, checksPassed: errors.length === 0, cleanupPassed, errors,
  scope: 'one repeatedly read16MiB private file; same public checked reader with only allocation changed in memory; not full restoration or a distinct1GiB working set' }
writeFileSync(output, JSON.stringify(result, null, 2) + '\n', { flag: 'wx' })
console.log(JSON.stringify({ medians, checksPassed: result.checksPassed, cleanupPassed, errors, output }))
if (errors.length) process.exitCode = 1
