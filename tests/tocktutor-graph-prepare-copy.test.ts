import assert from 'node:assert/strict'
import fs from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
const { copyGraphProofInputs } = await import('../scripts/tocktutor-graph-prepare-copy.mjs')

function fixture(t: { after: (fn: () => void) => void }) {
  const root = fs.realpathSync(fs.mkdtempSync(join(tmpdir(), 'graph-proof-copy-test.noindex-')))
  t.after(() => fs.rmSync(root, { recursive: true, force: true }))
  const sourceRoot = join(root, 'original'), privateRoot = join(root, 'private')
  for (const dir of [sourceRoot, privateRoot]) fs.mkdirSync(dir, { mode: 0o700 })
  const path = join(sourceRoot, 'package.json')
  fs.writeFileSync(path, '{"type":"module"}\n')
  fs.linkSync(path, join(root, 'shared-name'))
  const stat = fs.lstatSync(path, { bigint: true })
  const identity = Object.fromEntries(['dev', 'ino', 'uid', 'gid', 'mode', 'nlink', 'size', 'mtimeNs', 'ctimeNs'].map(key => [key, String(stat[key as keyof typeof stat])]))
  return { sourceRoot, privateRoot, entries: [{ path, kind: 'file', identity }] as const, path }
}

test('Graph source snapshot preserves named original identity and creates a singleton byte-equal copy', t => {
  const { sourceRoot, privateRoot, entries, path } = fixture(t), before = fs.lstatSync(path, { bigint: true })
  const result = copyGraphProofInputs({ sourceRoot, privateRoot, entries })
  const copied = join(result.destination, 'package.json')
  assert.deepEqual(fs.readFileSync(copied), fs.readFileSync(path))
  assert.equal(fs.statSync(copied).nlink, 1)
  assert.notEqual(fs.statSync(copied).ino, Number(before.ino))
  const after = fs.lstatSync(path, { bigint: true })
  for (const key of ['dev', 'ino', 'uid', 'gid', 'mode', 'nlink', 'size', 'mtimeNs', 'ctimeNs'] as const) assert.equal(after[key], before[key])
  assert.throws(() => copyGraphProofInputs({ sourceRoot, privateRoot, entries }), /EEXIST|exists/)
})

test('Graph source snapshot stops on stale identities and refuses aliases or foreign paths', t => {
  const { sourceRoot, privateRoot, entries, path } = fixture(t)
  fs.writeFileSync(path, 'unapproved replacement')
  assert.throws(() => copyGraphProofInputs({ sourceRoot, privateRoot, entries }), /Pinned original changed/)
  fs.rmSync(join(privateRoot, 'source'), { recursive: true })
  assert.throws(() => copyGraphProofInputs({ sourceRoot, privateRoot, entries: [{ ...entries[0], kind: 'alias' }] }), /cannot contain aliases/)
  assert.throws(() => copyGraphProofInputs({ sourceRoot, privateRoot, entries: [{ ...entries[0], path: join(privateRoot, 'foreign') }] }), /source-relative/)
  assert.equal(fs.existsSync(join(privateRoot, 'source')), false)
})

test('Graph source snapshot rejects leaves above the stock witness cap before creating a copy', t => {
  const { sourceRoot, privateRoot, entries, path } = fixture(t)
  fs.truncateSync(path, 40 * 1024 ** 2)
  const stat = fs.lstatSync(path, { bigint: true })
  const identity = Object.fromEntries(['dev', 'ino', 'uid', 'gid', 'mode', 'nlink', 'size', 'mtimeNs', 'ctimeNs'].map(key => [key, String(stat[key as keyof typeof stat])]))
  assert.throws(() => copyGraphProofInputs({ sourceRoot, privateRoot, entries: [{ ...entries[0], identity }] }), /BYTE_CAP/)
  assert.equal(fs.existsSync(join(privateRoot, 'source')), false)
})

test('Graph source snapshot rejects overlapping roots before creating any directory', t => {
  const { sourceRoot, entries } = fixture(t), before = fs.readdirSync(sourceRoot)
  assert.throws(() => copyGraphProofInputs({ sourceRoot, privateRoot: sourceRoot, entries }), /disjoint/)
  assert.deepEqual(fs.readdirSync(sourceRoot), before)
})
