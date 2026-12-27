import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, mkdtempSync, readdirSync, rmSync, existsSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { tmpdir } from 'node:os'
import { join, relative, sep } from 'node:path'
import { admitTrustedRaycastArtifact, assertTrustedRaycastBuildIdentity } from '../src/trusted-raycast-artifact-admission.ts'
import { trustedRaycastDescriptors } from '../src/trusted-raycast-descriptors.ts'
import { extractTestArchive } from './fixtures/trusted-raycast-archive.ts'

const PINNED_SHA256 = '5445d02e4a45c2e9d196445e7d3adadb6db499b9ea2182a64c1022d495e71c54'

test('owning package, build, staging and notices admit Desktop capability without browser injection', () => {
  const manifest = JSON.parse(readFileSync('plugins/trusted-raycast/package.json', 'utf8'))
  assert.deepEqual(Object.keys(manifest.exports), ['.', './host', './contract', './runtime', './renderer', './package.json'])
  assert.equal(manifest.dsh?.client, undefined)
  const pkg = JSON.parse(readFileSync('package.json', 'utf8'))
  assert.ok(pkg.files.includes('dist/trusted-raycast/**'))
  assert.ok(pkg.build.files.includes('dist/trusted-raycast/**'))
  assert.match(readFileSync('scripts/stage-dsh.mjs', 'utf8'), /plugins\/trusted-raycast/)
  assert.ok(readFileSync('THIRD_PARTY_NOTICES.md', 'utf8').includes(PINNED_SHA256))
  // The distribution ships the reviewed archive plus its build identity; the install/trust surface adds no new third-party code.
  const distIdentity = join('dist', 'trusted-raycast', 'build.json')
  if (existsSync(distIdentity)) {
    const metadata = JSON.parse(readFileSync(distIdentity, 'utf8'))
    assertTrustedRaycastBuildIdentity(metadata, trustedRaycastDescriptors['google-translate'])
    assert.equal(metadata.artifactSha256, PINNED_SHA256)
    const archive = readFileSync(join('dist', 'trusted-raycast', 'artifact.tar'))
    assert.equal(createHash('sha256').update(archive).digest('hex'), PINNED_SHA256)
    for (const file of ['child.mjs', 'resolution.mjs']) assert.ok(readFileSync(join('dist', 'trusted-raycast', file)).length > 0, file)
  }
})

test('Google Translate ships the extension and vendored source notices alongside its dependency licenses', () => {
  const descriptor = trustedRaycastDescriptors['google-translate']
  const section = readFileSync('THIRD_PARTY_NOTICES.md', 'utf8').replaceAll('\r\n', '\n')
    .split(/^## /mu).find(text => text.includes('dist/trusted-raycast/artifact.tar'))
  assert.ok(section, 'Missing Google Translate notice')
  assert.ok(section.includes('source/vendor/@iamtraction-translate'))
  assert.match(section, /^MIT License$/mu)
  const terms = section.match(/Permission is hereby granted,[\s\S]*?DEALINGS IN THE\s+SOFTWARE\./u)?.[0]
  assert.ok(terms, 'The full MIT terms must accompany the source attributions')

  // Both upstream licenses have the same terms. Reconstruct each notice and compare with its pinned file.
  for (const [url, holder, sha256] of [
    [`raycast/extensions/blob/${descriptor.sourceRevision}/LICENSE`, '2021 Raycast', '7f727f8b20cdd0e65f84e70b9cac2fce337dcecee4dc88955eb012ea27f02755'],
    ['iamtraction/google-translate/blob/217407f982f0e2422612b7b3e71cb46e483af153/LICENSE', '2020 TRACTION', '1cfea171529ce7dab5f928ddd39fca23f01faa800cb7f87a82851748f06bcc89'],
  ] as const) {
    const copyright = `Copyright (c) ${holder}`
    assert.ok(section.includes(`https://github.com/${url}`) && section.includes(copyright), holder)
    assert.equal(createHash('sha256').update(`MIT License\n\n${copyright}\n\n${terms}\n`).digest('hex'), sha256, holder)
  }
})

test('Google Translate checksums cover every packaged file and preserve the reviewed sources and dependencies', () => {
  const descriptor = trustedRaycastDescriptors['google-translate']
  const path = process.env.TRUSTED_RAYCAST_ARTIFACT_TAR || join('plugins', 'trusted-raycast', 'vendor', descriptor.vendorFile)
  const bytes = admitTrustedRaycastArtifact(descriptor, path)
  const work = mkdtempSync(join(tmpdir(), 'raycast-source-check-'))
  try {
    extractTestArchive(bytes, work, { timeout: 15000 })
    const root = join(work, descriptor.artifactRoot)
    const files = readdirSync(root, { recursive: true, withFileTypes: true })
      .filter(entry => entry.isFile())
      .map(entry => relative(root, join(entry.parentPath, entry.name)).split(sep).join('/'))
      .filter(name => name !== 'SHA256SUMS')
      .sort()
    const sums = readFileSync(join(root, 'SHA256SUMS'), 'utf8').trimEnd().split('\n')
    assert.equal(sums.length, files.length, 'SHA256SUMS must list every other file exactly once')
    for (const [index, name] of files.entries()) {
      const digest = createHash('sha256').update(readFileSync(join(root, name))).digest('hex')
      assert.equal(sums[index], digest + '  ' + name, name)
    }

    const checks = readFileSync(join(root, 'SOURCE-CHECKS.sha256'), 'utf8').trim().split('\n')
    assert.equal(checks.length, 35)
    for (const check of checks) {
      const [, hash, path] = /^([a-f0-9]{64})  (.+)$/.exec(check)!
      assert.equal(createHash('sha256').update(readFileSync(join(root, 'source', path!))).digest('hex'), hash)
    }
    const inventory = JSON.parse(readFileSync(join(root, 'LICENSE-INVENTORY.json'), 'utf8'))
    assert.ok(inventory.some((item: { name: string; version: string }) => item.name === 'axios' && item.version === '0.31.1'))
    for (const [name, expected] of [['react', '19.0.0'], ['react-reconciler', '0.31.0'], ['scheduler', '0.25.0']]) assert.equal(JSON.parse(readFileSync(join(root, 'runtime/node_modules', name!, 'package.json'), 'utf8')).version, expected)
  } finally { rmSync(work, { recursive: true, force: true }) }
})
