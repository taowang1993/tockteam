import { proofCliOptions } from './fixtures/raycast-proof-cli.ts'
import assert from 'node:assert/strict'
import test from 'node:test'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { appendFileSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
// @ts-expect-error Reusable first-party packaged proof runner.
import { packagedProofScene } from '../scripts/raycast-packaged-desktop-proof.mjs'
// @ts-expect-error First-party offline installed scene.
import { prepareCollectionChoicesProof, verifyCollectionChoicesFixture } from '../scripts/raycast-collection-choices-proof-scene.mjs'

test('installed collection choices select an exclusive fixed scene', () => {
  assert.equal(packagedProofScene({ collectionChoicesOnly: true }), 'collection-choices')
  for (const other of ['submenuFormOnly', 'collectionGridOnly', 'collectionViewportOnly', 'nativeOnly', 'reviewedInstalledOnly']) {
    assert.throws(() => packagedProofScene({ collectionChoicesOnly: true, [other]: true }), /exclusive proof scene/u)
  }
})

test('collection choices fixture uses normal approval and rejects changed source', t => {
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'tockteam-collection-choices-proof.noindex-')))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const fixture = join(root, 'fixture'), userData = join(root, 'user-data')
  mkdirSync(fixture, { mode: 0o700 }); mkdirSync(userData, { mode: 0o700 })
  const prepared = prepareCollectionChoicesProof(fixture, userData)
  const install = new UserRaycastInstall(join(userData, 'launcher/user-raycast-install'))
  assert.equal(install.status().enabled, true)
  assert.equal(prepared.identity.digest, 'be6a2466b62636d549846d787697c116c708403a36726650caa80959e81bb5a3')
  assert.deepEqual(readdirSync(fixture).sort(), ['package.json', 'show.js'])
  const sha = (name: string) => createHash('sha256').update(readFileSync(join(fixture, name))).digest('hex')
  assert.equal(sha('package.json'), '0c70b0e8ab7bc833b8c5d370e81851ee4f2c5305bd4c5d03795d7443bc798df9')
  assert.equal(sha('show.js'), 'ccf49b7e2b4e67dd5227258204356a40d636115687ed1467d58c599909bc5255')
  verifyCollectionChoicesFixture(prepared)
  appendFileSync(join(fixture, 'show.js'), '\n// Changed fixture.\n')
  assert.throws(() => verifyCollectionChoicesFixture(prepared), /fixture source changed/u)
})

test('installed collection choices require both installation guards before reading a package', t => {
  for (const flags of [[], ['--disposable-installed'], ['--single-install']]) {
    const result = spawnSync(process.execPath, [
      resolve(import.meta.dirname, '../scripts/raycast-packaged-desktop-proof.mjs'),
      '--main-display-authorized', '--collection-choices-only', '--package-proof=/absent/result.json', ...flags,
    ], proofCliOptions)
    t.diagnostic(JSON.stringify({ pid: result.pid, status: result.status, signal: result.signal, flags }))
    assert.equal(result.status, 1)
    assert.match(result.stderr, flags.includes('--single-install')
      ? /Single-install mode requires --disposable-installed/u
      : /Collection Choices verification requires --disposable-installed and --single-install/u)
    assert.doesNotMatch(result.stderr, /ENOENT|Require a private package proof/u)
  }
})
