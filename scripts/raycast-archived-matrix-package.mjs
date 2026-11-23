import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { lstatSync, readFileSync, realpathSync } from 'node:fs'
import { dirname, join } from 'node:path'

export const navigationMatrixPackage = Object.freeze({
  target: 'c0dd8e5fa5bea89ac863302f17ee3a8aeeacb3d4',
  proofSha256: 'cff561ddd931bb407bc96cdfe94467f9478c0f0eaddfe6cc52deccd68e5a0119',
  asarSha256: '04052767354940929efd54d352dda33b2ef7175b50e04b61134a44abdbc41862',
  bundleSha256: 'ed2ef308c3d454625436a5cc888182d09862af2f3d6b65d08e55e0e92d74aaad',
})

export function readArchivedMatrixPackage(path, expectedSha256) {
  const root = dirname(path)
  assert.equal(expectedSha256, navigationMatrixPackage.proofSha256, 'Require the reviewed archived matrix receipt')
  assert.equal(path, join(root, 'package-result.json'), 'Require the original archived package result')
  const entry = lstatSync(path)
  assert.ok(entry.isFile() && realpathSync(path) === path, 'Require a canonical archived package result')
  assert.equal(entry.size, 51_806, 'Private package proof changed')
  const bytes = readFileSync(path)
  assert.equal(createHash('sha256').update(bytes).digest('hex'), expectedSha256, 'Private package proof changed')
  const record = JSON.parse(bytes)
  assert.equal(record.schema, 'private-archived-source-mac-package/v1')
  assert.equal(record.target, navigationMatrixPackage.target)
  assert.ok(record.built === true && record.homePreserved === true)
  for (const flag of ['launched', 'installed', 'published', 'notarized', 'keychainAccessRequested']) {
    assert.equal(record[flag], false, flag)
  }
  const pkg = record.package
  assert.equal(pkg.work, root, 'Require the producer directory')
  assert.equal(pkg.privateApp, join(root, 'output', 'mac-arm64', 'TockTeam Desktop.app'))
  assert.equal(pkg.asarPath, join(pkg.privateApp, 'Contents', 'Resources', 'app.asar'))
  assert.equal(pkg.inspection.appPath, pkg.asarPath)
  assert.ok(pkg.signatureVerified === true && pkg.adHoc === true)
  assert.equal(pkg.bundle.sha256, navigationMatrixPackage.bundleSha256)
  return { ...pkg, built: record.built, installed: record.installed, launched: record.launched }
}
