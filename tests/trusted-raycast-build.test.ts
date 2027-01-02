import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, writeFileSync, existsSync, readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { TRUSTED_RAYCAST_ARTIFACT_SHA256 } from '../src/trusted-raycast-artifact-admission.ts'
import { trustedRaycastDescriptors } from '../src/trusted-raycast-descriptors.ts'
// @ts-expect-error Build helper is JavaScript.

import { buildTrustedRaycast, trustedRaycastTarPath } from '../scripts/trusted-raycast-build.mjs'

test('trusted Translate child runtime pins Node 24: the unchanged playTTS download stalls on Node 26', () => {
  const stagingSource = readFileSync(join(resolve('.'), 'scripts', 'stage-dsh.mjs'), 'utf8')
  assert.match(stagingSource, /process\.env\.DSH_DESKTOP_NODE_VERSION \?\? '24\.20\.0'/, 'the packaged default must remain on the proven Node 24 runtime')
  const staged = join(resolve('.'), '.stage', 'node-runtime', 'bin', process.platform === 'win32' ? 'node.exe' : 'node')
  if (!existsSync(staged)) return
  const version = execFileSync(staged, ['--version'], { encoding: 'utf8', timeout: 10000 }).trim()
  assert.match(version, /^v24\./, `staged child runtime ${version} reproduces the upstream playTTS https.get stall; stage with DSH_DESKTOP_NODE_VERSION=24.20.0`)
})

test('ordinary builds and shipped notices identify all three reviewed archives', () => {
  const vendor = join(resolve('.'), 'plugins', 'trusted-raycast', 'vendor')
  const build = readFileSync(join(resolve('.'), 'scripts', 'build.mjs'), 'utf8')
  const notices = readFileSync('THIRD_PARTY_NOTICES.md', 'utf8').split(/^## /mu)
  const pkg = JSON.parse(readFileSync('package.json', 'utf8'))
  assert.doesNotMatch(build, /TRUSTED_RAYCAST_ARTIFACT_TAR/)
  const archives = [
    ['google-translate', 'trusted-raycast', TRUSTED_RAYCAST_ARTIFACT_SHA256],
    ['kaomoji-search', 'trusted-raycast-kaomoji', '9b611940dc90e7ece19c370068d2eb087ea8d125613a034a70fbbb35390bc31f'],
    ['can-i-use', 'trusted-raycast-can-i-use', '0e23b06703ad85e91f9c6793c5de689204e9fe3bdb0fed3106a1324406bf3858'],
  ] as const
  for (const [id, dir, digest] of archives) {
    const descriptor = trustedRaycastDescriptors[id]
    assert.equal(descriptor.artifactSha256, digest)
    assert.equal(createHash('sha256').update(readFileSync(join(vendor, descriptor.vendorFile))).digest('hex'), digest)
    assert.ok(build.includes(`'${descriptor.vendorFile}'), '${id}'`), id)
    for (const files of [pkg.files, pkg.build.files]) {
      assert.ok(files.includes('THIRD_PARTY_NOTICES.md') && files.includes(`dist/${dir}/**`), dir)
    }
    assert.ok(pkg.build.asarUnpack.includes(`dist/${dir}/**`), dir)
    const section = notices.find(text => text.includes(`dist/${dir}/artifact.tar`))
    assert.ok(section, `Missing notice for ${id}`)
    assert.ok(section.includes(digest) && section.includes(descriptor.sourceRevision), `Missing provenance for ${id}`)
    if (id === 'can-i-use') assert.ok(section.includes('CAN_I_USE_ATTRIBUTION.md'))
  }
})

test('trusted Raycast build selects the pinned Unix tar or validated Windows System32 tar', () => {
  assert.equal(trustedRaycastTarPath('darwin', {}), '/usr/bin/tar')
  assert.equal(trustedRaycastTarPath('linux', {}), '/usr/bin/tar')
  assert.equal(trustedRaycastTarPath('win32', { SystemRoot: 'C:\\Windows' }), 'C:\\Windows\\System32\\tar.exe')
  assert.throws(() => trustedRaycastTarPath('win32', { SystemRoot: 'relative' }), /SystemRoot.*absolute/)
  const source = readFileSync(join(resolve('.'), 'scripts', 'trusted-raycast-build.mjs'), 'utf8')
  assert.match(source, /execFileSync\(tar, \['xf', '-', '-C', work\]/)
  assert.match(source, /win32\.isAbsolute\(systemRoot\)[\s\S]+win32\.join\(systemRoot, 'System32', 'tar\.exe'\)/)
})

test('build omits absent candidate and rejects unapproved bytes before compilation', async () => {
  const root = mkdtempSync(join(tmpdir(), 'raycast-build-test-'))
  try {
    await buildTrustedRaycast(root, undefined)
    assert.equal(existsSync(join(root, 'trusted-raycast')), false)
    const bad = join(root, 'bad.tar'); writeFileSync(bad, 'not reviewed')
    await assert.rejects(buildTrustedRaycast(root, bad), /digest mismatch/)
    assert.equal(existsSync(join(root, 'trusted-raycast')), false)
  } finally { rmSync(root, { recursive: true, force: true }) }
})
test('reviewed build preserves quoted paths and replacement tokens in the temporary directory', () => {
  const root = mkdtempSync(join(tmpdir(), "raycast-'$&-"))
  try {
    const artifact = join(resolve('.'), 'plugins', 'trusted-raycast', 'vendor', 'google-translate.tar')
    const script = `import { buildTrustedRaycast } from ${JSON.stringify(new URL('../scripts/trusted-raycast-build.mjs', import.meta.url).href)}; await buildTrustedRaycast(${JSON.stringify(root)}, ${JSON.stringify(artifact)});`
    execFileSync(process.execPath, ['--input-type=module', '--eval', script], {
      env: { ...process.env, TMPDIR: root, TEMP: root, TMP: root }, timeout: 45_000, stdio: 'pipe',
    })
    assert.deepEqual(readFileSync(join(root, 'trusted-raycast', 'artifact.tar')), readFileSync(artifact))
    assert.equal(existsSync(join(root, 'trusted-raycast', 'child.mjs')), true)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('reviewed build records exact original archive identity', async () => {
  const artifact = process.env.TRUSTED_RAYCAST_ARTIFACT_TAR ?? join(resolve('.'), 'plugins', 'trusted-raycast', 'vendor', 'google-translate.tar')
  const root = mkdtempSync(join(tmpdir(), 'raycast-build-test-'))
  try {
    await buildTrustedRaycast(root, artifact)
    assert.deepEqual(readFileSync(join(root, 'trusted-raycast', 'artifact.tar')), readFileSync(artifact))
    const metadata = JSON.parse(readFileSync(join(root, 'trusted-raycast', 'build.json'), 'utf8'))
    assert.equal(metadata.artifactSha256, '5445d02e4a45c2e9d196445e7d3adadb6db499b9ea2182a64c1022d495e71c54')
    assert.equal(existsSync(join(root, 'trusted-raycast', 'child.mjs')), true)
    assert.equal(existsSync(join(root, 'trusted-raycast', 'google-translate.png')), true)
  } finally { rmSync(root, { recursive: true, force: true }) }
})
test('Kaomoji build is descriptor-bound and compiles without loading the candidate', async () => {
  const artifact = join(resolve('.'), 'plugins', 'trusted-raycast', 'vendor', 'kaomoji-search.tar')
  const root = mkdtempSync(join(tmpdir(), 'raycast-kaomoji-build-test-'))
  try {
    await buildTrustedRaycast(root, artifact, 'kaomoji-search')
    const output = join(root, 'trusted-raycast-kaomoji')
    const metadata = JSON.parse(readFileSync(join(output, 'build.json'), 'utf8'))
    assert.equal(metadata.extensionId, 'kaomoji-search')
    assert.equal(metadata.command, 'index')
    assert.equal(metadata.artifactSha256, '9b611940dc90e7ece19c370068d2eb087ea8d125613a034a70fbbb35390bc31f')
    assert.equal(metadata.projectionSha256, createHash('sha256').update(readFileSync(join(resolve('.'), 'src', 'trusted-raycast-projection.ts'))).digest('hex'))
    assert.deepEqual(readFileSync(join(output, 'artifact.tar')), readFileSync(artifact))
    assert.equal(existsSync(join(output, 'google-translate.png')), false)
    assert.equal(existsSync(join(output, 'kaomoji-search.png')), true)
    const child = readFileSync(join(output, 'child.mjs'), 'utf8')
    assert.doesNotMatch(child, /tockteam-raycast-artifact\/source\/src\/translate/)
    assert.match(child, /projectTrustedRaycastRoot/)
    assert.doesNotMatch(child, /@tockteam\/trusted-raycast-projection|\.\/trusted-raycast-projection\.ts/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('overlapping extension builds use separate working directories', async () => {
  const vendor = join(resolve('.'), 'plugins', 'trusted-raycast', 'vendor')
  const root = mkdtempSync(join(tmpdir(), 'raycast-overlap-'))
  try {
    const results = await Promise.allSettled([
      buildTrustedRaycast(root, join(vendor, 'google-translate.tar')),
      buildTrustedRaycast(root, join(vendor, 'kaomoji-search.tar'), 'kaomoji-search'),
    ])
    for (const result of results) if (result.status === 'rejected') throw result.reason
    for (const [dir, id] of [['trusted-raycast', 'google-translate'], ['trusted-raycast-kaomoji', 'kaomoji-search']] as const) {
      const bundle = readFileSync(join(root, dir, 'child.mjs'), 'utf8')
      assert.equal(bundle.includes('source/src/translate'), id === 'google-translate')
      assert.deepEqual(readFileSync(join(root, dir, 'artifact.tar')), readFileSync(join(vendor, id + '.tar')))
    }
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('reviewed rebuilds are byte-identical across working directories', async () => {
  const artifact = process.env.TRUSTED_RAYCAST_ARTIFACT_TAR ?? join(resolve('.'), 'plugins', 'trusted-raycast', 'vendor', 'google-translate.tar')
  const root = mkdtempSync(join(tmpdir(), 'raycast-repro-test-'))
  const digestOf = (dir: string): string => {
    const hash = createHash('sha256')
    for (const file of ['artifact.tar', 'child.mjs', 'resolution.mjs', 'build.json']) hash.update(readFileSync(join(dir, 'trusted-raycast', file)))
    return hash.digest('hex')
  }
  try {
    const first = join(root, 'first'); const second = join(root, 'second')
    await buildTrustedRaycast(first, artifact)
    await buildTrustedRaycast(second, artifact)
    const firstDigest = digestOf(first)
    const secondDigest = digestOf(second)
    assert.equal(firstDigest, secondDigest, 'rebuild must produce the identical digest')
    assert.ok(readFileSync(join(first, 'trusted-raycast', 'artifact.tar')).equals(readFileSync(artifact)))
    assert.equal(readFileSync(join(first, 'trusted-raycast', 'child.mjs'), 'utf8'), readFileSync(join(second, 'trusted-raycast', 'child.mjs'), 'utf8'))
    // No machine-local paths leak into the emitted bundle.
    assert.doesNotMatch(readFileSync(join(first, 'trusted-raycast', 'child.mjs'), 'utf8'), /(?:\/private\/var|\/var\/folders)/)
    const metadata = JSON.parse(readFileSync(join(second, 'trusted-raycast', 'build.json'), 'utf8'))
    assert.equal(metadata.artifactSha256, '5445d02e4a45c2e9d196445e7d3adadb6db499b9ea2182a64c1022d495e71c54')
    assert.equal(metadata.command, 'translate')
    assert.equal(metadata.react, '19.0.0')
    assert.equal(metadata.reconciler, '0.31.0')
  } finally { rmSync(root, { recursive: true, force: true }) }
})
