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

export const actionOrderingMatrixPackage = Object.freeze({
  target: '0a3fbf121eb3af7aad7cc82e6cde9d4a11dd7815',
  proofSha256: '2c623f3e9929d8cd24e071b5597f1da4a3e5541a0361fcd5356087d184a489a4',
  asarSha256: '24da1724e81412da9fb1ad2109c77482c8369794266fd842a8ed0e74f43228f5',
  bundleSha256: 'ba8967d701f716c627b061ec146e73aaec22569ce1565ca3f650c304b2ead063',
})

export const formNotificationMatrixPackage = Object.freeze({
  target: '78aa9a81a82e644946560b46608b9bedd05f32be',
  proofSha256: 'f4824fbf04d9c1567d5fc7b20192aa15a86fe1e52c041d38a95991fab9cfa71d',
  asarSha256: '97f809a868698d740495b9bf8902ba9730cfc6698d348c4540418ef5ac12ab17',
  bundleSha256: '36dafb4eb140ae3d6b0122fb31de2e6b99d4911757e93b637ba780e7a35daa51',
})

const reviewedPackages = new Map([
  [navigationMatrixPackage.proofSha256, { binding: navigationMatrixPackage, bytes: 51_806 }],
  [actionOrderingMatrixPackage.proofSha256, { binding: actionOrderingMatrixPackage, bytes: 20_614 }],
  [formNotificationMatrixPackage.proofSha256, { binding: formNotificationMatrixPackage, bytes: 74_622 }],
])

export function readArchivedMatrixPackage(path, expectedSha256) {
  const root = dirname(path)
  const reviewed = reviewedPackages.get(expectedSha256)
  assert.ok(reviewed, 'Require the reviewed archived matrix receipt')
  assert.equal(path, join(root, 'package-result.json'), 'Require the original archived package result')
  const entry = lstatSync(path)
  assert.ok(entry.isFile() && realpathSync(path) === path, 'Require a canonical archived package result')
  assert.equal(entry.size, reviewed.bytes, 'Private package proof changed')
  const bytes = readFileSync(path)
  assert.equal(createHash('sha256').update(bytes).digest('hex'), expectedSha256, 'Private package proof changed')
  const record = JSON.parse(bytes)
  assert.equal(record.schema, 'private-archived-source-mac-package/v1')
  assert.equal(record.target, reviewed.binding.target)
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
  assert.equal(pkg.bundle.sha256, reviewed.binding.bundleSha256)
  return { ...pkg, built: record.built, installed: record.installed, launched: record.launched }
}
