import assert from 'node:assert/strict'
import { lstatSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test, type TestContext } from 'node:test'
import { assertTrustedRaycastTracerWorkspaceRetired as assertRetired } from './fixtures/trusted-raycast-tracer-custody.ts'

function fixture(t: TestContext) {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-tracer-custody-')), metadata = join(root, 'child.json')
  const workspace = mkdtempSync(join(root, 'tockteam-trusted-raycast-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const record = (value: unknown) => writeFileSync(metadata, JSON.stringify(value))
  return { root, metadata, workspace, record }
}

test('tracer custody requires its recorded metadata even when a workspace has disappeared', t => {
  const f = fixture(t); rmSync(f.workspace, { recursive: true })
  assert.throws(() => assertRetired(f.metadata, f.root), { code: 'ENOENT' })
})

test('tracer custody accepts actual workspace absence without consuming PID metadata or changing the record', t => {
  const f = fixture(t); f.record({ pid: 99999, workspace: f.workspace }); rmSync(f.workspace, { recursive: true })
  const original = readFileSync(f.metadata)
  assertRetired(f.metadata, f.root)
  assert.deepEqual(readFileSync(f.metadata), original)
})

test('tracer custody rejects a surviving workspace and preserves its contents', t => {
  const f = fixture(t); f.record({ pid: 99999, workspace: f.workspace })
  const file = join(f.workspace, 'private.txt'); writeFileSync(file, 'Private fixture bytes')
  assert.throws(() => assertRetired(f.metadata, f.root))
  assert.equal(readFileSync(file, 'utf8'), 'Private fixture bytes')
})

test('tracer custody checks the path itself and refuses a dangling replacement symlink', t => {
  const f = fixture(t); f.record({ workspace: f.workspace }); rmSync(f.workspace, { recursive: true })
  symlinkSync(join(f.root, 'missing-target'), f.workspace)
  assert.throws(() => assertRetired(f.metadata, f.root))
  assert.equal(lstatSync(f.workspace).isSymbolicLink(), true)
})

test('tracer custody rejects foreign parents and prefixes without removing their files', t => {
  const f = fixture(t), other = join(f.root, 'foreign'); mkdirSync(other)
  const file = join(other, 'private.txt'); writeFileSync(file, 'Foreign fixture bytes')
  for (const workspace of [other, join(other, 'tockteam-trusted-raycast-abcdef'), 'relative']) {
    f.record({ workspace }); assert.throws(() => assertRetired(f.metadata, f.root))
  }
  assert.equal(readFileSync(file, 'utf8'), 'Foreign fixture bytes')
})

test('tracer custody rejects malformed records without treating missing metadata as retirement', t => {
  const f = fixture(t)
  for (const record of [null, [], {}, { workspace: 123 }, { workspace: null }]) {
    f.record(record); assert.throws(() => assertRetired(f.metadata, f.root))
  }
  writeFileSync(f.metadata, 'not JSON')
  assert.throws(() => assertRetired(f.metadata, f.root))
})
