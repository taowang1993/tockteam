import assert from 'node:assert/strict'
import test from 'node:test'
import { createHash } from 'node:crypto'
import { chmodSync, lstatSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { readSystemUrlDeliveryHelper } from '../scripts/raycast-system-url-delivery-host.mjs'

const repo = dirname(dirname(fileURLToPath(import.meta.url)))
const expectedSources = [
  { path: join(repo, 'scripts/raycast-system-url-delivery-helper.mm'), sha256: '2f575c7b3d64b73bbf019feacc1691d0f8f083bf40a9b95b40278b738d073e23' },
  { path: join(repo, 'scripts/raycast-system-url-delivery-native.h'), sha256: 'b77dd3e2b7f7a96f7abfc6ca7c788ab7c9ad37c0f032331d81b5ac6ad6709e7f' },
  { path: join(repo, 'src/user-raycast-process-target.h'), sha256: 'd11db822cbcabf25cc1409d439b6ae03b5213f839c122d2f1d60ac1cc5f9a7b6' },
]
const hash = bytes => createHash('sha256').update(bytes).digest('hex')
const directoryIdentity = stat => ['dev', 'ino', 'uid', 'mode'].map(key => String(stat[key]))

function makeFixture(sources = expectedSources) {
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'raycast-system-url-helper-reader-test-')))
  chmodSync(root, 0o700)
  const rootIdentity = directoryIdentity(lstatSync(root, { bigint: true }))
  assert.equal(realpathSync(root), root)
  assert.equal(Number(lstatSync(root, { bigint: true }).mode) & 0o7777, 0o700)
  const executable = join(root, 'system-url-helper')
  const helperBytes = Buffer.from('Test fixture only. Never execute this file.\n')
  writeFileSync(executable, helperBytes, { flag: 'wx', mode: 0o700 })
  chmodSync(executable, 0o700)
  const proof = {
    kind: 'tockteam-system-url-delivery-helper-v1',
    root,
    rootIdentity,
    executable: { path: executable, sha256: hash(helperBytes), bytes: helperBytes.length },
    sources: sources.map(source => ({ ...source })),
  }
  const proofPath = join(root, 'helper-proof.json')
  const fixture = { root, rootIdentity, executable, proofPath, proof, sha256: '' }
  writeManifest(fixture)
  return fixture
}

function writeManifest(fixture) {
  const bytes = Buffer.from(JSON.stringify(fixture.proof, null, 2) + '\n')
  writeFileSync(fixture.proofPath, bytes, { mode: 0o600, flag: fixture.sha256 ? 'w' : 'wx' })
  chmodSync(fixture.proofPath, 0o600)
  fixture.sha256 = hash(bytes)
}

function removeOwnedFixture(fixture) {
  const stat = lstatSync(fixture.root, { bigint: true })
  assert.ok(stat.isDirectory() && !stat.isSymbolicLink())
  assert.equal(realpathSync(fixture.root), fixture.root)
  assert.deepEqual(directoryIdentity(stat), fixture.rootIdentity, 'Remove only the original test-owned fixture root')
  rmSync(fixture.root, { recursive: true, force: false })
}

test('reads the canonical pinned helper manifest with exactly the three first-party source pins', () => {
  const fixture = makeFixture()
  try {
    const result = readSystemUrlDeliveryHelper(fixture.proofPath, fixture.sha256)
    assert.equal(result.proofPath, fixture.proofPath)
    assert.equal(result.sha256, fixture.sha256)
    assert.deepEqual(result.proof.sources, expectedSources)
    assert.equal(result.proof.executable.path, fixture.executable)
    assert.equal(result.proof.executable.bytes, Buffer.byteLength('Test fixture only. Never execute this file.\n'))
    assert.equal(Number(lstatSync(fixture.executable, { bigint: true }).mode) & 0o7777, 0o700)
    assert.equal(Number(lstatSync(fixture.proofPath, { bigint: true }).mode) & 0o7777, 0o600)
  } finally { removeOwnedFixture(fixture) }
})

test('rejects a nonexistent private source canary before trying to read that source', () => {
  const fixture = makeFixture()
  try {
    fixture.proof.sources[0].path = join(fixture.root, 'missing-private-source-canary')
    writeManifest(fixture)
    assert.throws(() => readSystemUrlDeliveryHelper(fixture.proofPath, fixture.sha256), /exact three first-party helper sources/u)
  } finally { removeOwnedFixture(fixture) }
})

test('rejects duplicate or missing source pins before reading any listed source', () => {
  const fixture = makeFixture()
  try {
    fixture.proof.sources = [expectedSources[0], expectedSources[1], expectedSources[1]]
    writeManifest(fixture)
    assert.throws(() => readSystemUrlDeliveryHelper(fixture.proofPath, fixture.sha256), /exact three first-party helper sources/u)
    fixture.proof.sources = expectedSources.slice(0, 2)
    writeManifest(fixture)
    assert.throws(() => readSystemUrlDeliveryHelper(fixture.proofPath, fixture.sha256), /exact three first-party helper sources/u)
  } finally { removeOwnedFixture(fixture) }
})

test('refuses helper bytes changed after the manifest pinned their digest', () => {
  const fixture = makeFixture()
  try {
    writeFileSync(fixture.executable, 'Changed after manifest. Still never execute.\n')
    assert.throws(() => readSystemUrlDeliveryHelper(fixture.proofPath, fixture.sha256), /Pinned helper file changed/u)
  } finally { removeOwnedFixture(fixture) }
})
