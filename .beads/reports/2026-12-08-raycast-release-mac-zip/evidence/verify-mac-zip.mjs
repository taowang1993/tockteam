import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { hash } from 'node:crypto'
import { existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, realpathSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { basename, join } from 'node:path'
import { pathToFileURL } from 'node:url'

const work = import.meta.dirname
const scratch = process.env.TMPDIR
const repo = '/Users/taowang/projects/tockteam'
const release = '0c51f1c48164a5fabcadc0c58eea27fef9f71775'
const stagedRelease = 'f0703077e582d129c77b35f0fbeb70d73e4dbdd4'
const evidenceCommit = 'ce138e0c137d320f2c8d394f934a49c17fea4414'
const staged = '/private/var/tmp/tockteam-mac-replacement-proof.noindex-lppLh6'
const app = join(staged, 'candidate', 'TockTeam Desktop.app')
const sourceArchiveRelative = 'Contents/Resources/app.asar'
const selectedNativeHelper = 'Contents/Resources/app.asar.unpacked/dist/user-raycast/applications-helper'
const builderRoot = join(repo, 'node_modules/.pnpm/app-builder-lib@26.15.3_dmg-builder@26.15.3_electron-builder-squirrel-windows@26.15.3_supports-color@7.2.0/node_modules/app-builder-lib')
const reader = join(staged, 'source-modules/raycast-private-bundle.mjs')
const inputs = [
  [join(staged, 'mac-candidate.json'), '7007847f059e2b149f67805725f542c9b345d725e69df7944ee048d4ee5c14d0'],
  [reader, 'b8a5f4e6e8f897061863cb53c0e0fb06eb891160b5029c551b487c117f2c5f3b'],
  [join(builderRoot, 'package.json'), '3abe63010a62a67512f1dedaae48747081dfe22e22e4f197767bf2f4c51b60f9'],
  [join(builderRoot, 'out/targets/ArchiveTarget.js'), '13e856e38bc5d75a31a219c107f3cc75252bf0f88610cec6633b22851f50b956'],
  [join(builderRoot, 'out/targets/archive.js'), 'ba5047276b5847b3b19b8e4850fed564c659289af518c15866dc9fbbb5327590'],
  ['/usr/bin/zip', 'b3b76e1a55d6099f39f137637b92e8eef9dcaf337fb7dd1e90db0cb409f8ab98'],
  ['/usr/bin/ditto', '638df9b6d1454be2405dbc3c69c28ac75405bb5b21c9e878166be92f8b3a1c4d'],
  ['/usr/bin/codesign', '844d30a12929b59c9f2215e2a308c3e1db572831a478f35906e452a54025603e'],
]
const digest = bytes => hash('sha256', bytes)
const git = (...args) => execFileSync('/usr/bin/git', ['--no-optional-locks', '-C', repo, ...args], {timeout: 30000, stdio: ['ignore', 'pipe', 'pipe']})
const phase = (phase, props = {}) => console.log(JSON.stringify({phase, ...props}))
const identity = path => {
  assert.equal(realpathSync(path), path)
  const s = lstatSync(path, {bigint: true})
  assert.ok(s.isDirectory() && !s.isSymbolicLink() && s.uid === BigInt(process.getuid()))
  return {path, dev: String(s.dev), ino: String(s.ino), uid: String(s.uid), mode: Number(s.mode & 0o777n)}
}
function verifyAllInputs() {
  for (const [path, sha256] of inputs) {
    assert.equal(realpathSync(path), path)
    assert.ok(lstatSync(path).isFile())
    assert.equal(digest(readFileSync(path)), sha256, path)
  }
}
function signatureSummary(path) {
  const binary = '/usr/bin/codesign'
  const verified = execFileSync(binary, ['--verify', '--deep', '--strict', path], {timeout: 190000, stdio: ['ignore', 'pipe', 'pipe']})
  assert.equal(verified.length, 0)
  const display = execFileSync('/bin/sh', ['-c', 'exec /usr/bin/codesign --display --verbose=4 "$1" 2>&1', 'codesign-display', path], {timeout: 12000, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe']})
  const fields = {}
  for (const key of ['Identifier', 'Format', 'CDHash', 'Signature', 'TeamIdentifier']) {
    const matches = display.split('\n').filter(line => line.startsWith(key + '='))
    assert.equal(matches.length, 1, key)
    fields[key] = matches[0].slice(key.length + 1)
  }
  assert.match(fields.CDHash, /^[a-f0-9]{40}$/u)
  assert.equal(fields.Signature, 'adhoc')
  return fields
}
assert.deepEqual([process.platform, process.arch, process.env.HOME], ['darwin', 'arm64', '/Users/taowang'])
assert.equal(process.umask(), 0o022)
assert.ok(process.env.PATH.endsWith(':/usr/bin:/bin'))
assert.match(scratch, /^\/private\/var\/tmp\/tockteam-artwork-release-phase\.noindex-[A-Za-z0-9]{6}$/u)
const scratchIdentity = identity(scratch)
assert.equal(scratchIdentity.mode, 0o700)
assert.deepEqual(readdirSync(scratch), [])
assert.equal(git('rev-parse', 'refs/heads/codex/raycast-prior-deb-verification').toString().trim(), release)
assert.equal(git('rev-parse', 'refs/heads/codex/raycast-ime-search').toString().trim(), evidenceCommit)
assert.equal(git('status', '--porcelain=v1').length, 0)
verifyAllInputs()

const buildPath = '.beads/reports/2026-12-08-raycast-current-release-source/evidence/build-continuity.json'
const buildComparison = git('cat-file', 'blob', evidenceCommit + ':' + buildPath)
assert.equal(digest(buildComparison), 'ae9b6a38421fea210feab04d52d3e56bb2dccdc9f5525069520b87d27434ef51')
const comparison = JSON.parse(buildComparison)
assert.deepEqual([comparison.currentProduct, comparison.priorProduct, comparison.allOutputsMatchWithSourcePathNormalized], [release, stagedRelease, true])
const candidate = JSON.parse(readFileSync(inputs[0][0]))
assert.deepEqual([candidate.release, candidate.app, candidate.adHocSignatureVerified, candidate.launched], [stagedRelease, app, true, false])
const appIdentity = identity(app)
assert.deepEqual(appIdentity, candidate.appIdentity)
const config = JSON.parse(git('cat-file', 'blob', release + ':package.json')).build
assert.equal(config.extraDistFiles, undefined)
assert.equal(config.zip, undefined)
assert.equal(config.compression, undefined)
const lock = git('cat-file', 'blob', release + ':pnpm-lock.yaml').toString()
assert.match(lock, /^  app-builder-lib@26\.15\.3:/m)
assert.equal(JSON.parse(readFileSync(join(builderRoot, 'package.json'))).version, '26.15.3')
const { archive } = createRequire(join(builderRoot, 'package.json'))('./out/targets/archive.js')
const { fingerprintMacBundle, fingerprintMacBundleFile } = await import(pathToFileURL(reader))
assert.equal(typeof archive, 'function')

const bundleName = basename(app)
const output = join(scratch, 'TockTeam-Desktop-arm64.zip')
const unpacked = join(scratch, 'extracted')
const restored = join(unpacked, bundleName)
const packageFor = location => fingerprintMacBundleFile(join(location, sourceArchiveRelative))
const originalPackage = packageFor(app)
assert.deepEqual(originalPackage, {bytes: candidate.archive.bytes, sha256: candidate.archive.sha256})
const helper = path => signatureSummary(join(path, selectedNativeHelper))
const signature = signatureSummary(app)
const helperSignature = helper(app)
assert.equal(signature.Identifier, 'ai.deepseek.tockteam-desktop')
assert.equal(signature.CDHash, 'ee5845672ea8e21ce11806f5aed20fce1c12801e')
assert.equal(helperSignature.CDHash, 'ac6fca803ee9846cd2b681213e928e2be0167cbc')
phase('validating-retained-bundle')
const original = fingerprintMacBundle(app)
assert.deepEqual(original, candidate.bundle)
phase('archiving-signed-app', {bundleBytes: original.bytes})
assert.equal(existsSync(output), false)
const archiveOptions = {compression: 'normal', withoutDir: false, preserveSymlinks: true}
await archive('zip', output, app, archiveOptions)
const archiveFingerprint = fingerprintMacBundleFile(output)
assert.ok(archiveFingerprint.bytes > 0 && archiveFingerprint.bytes < original.bytes)
phase('extracting-zip', {archiveBytes: archiveFingerprint.bytes})
mkdirSync(unpacked, {mode: 0o700})
execFileSync('/usr/bin/ditto', ['-x', '-k', output, unpacked], {cwd: scratch, timeout: 250000, stdio: ['ignore', 'pipe', 'pipe']})
assert.deepEqual(readdirSync(unpacked), [bundleName])
assert.equal(identity(restored).mode, appIdentity.mode)
phase('verifying-extracted-bundle')
const restoredFingerprint = fingerprintMacBundle(restored)
assert.deepEqual(restoredFingerprint, original)
assert.deepEqual(packageFor(restored), originalPackage)
assert.deepEqual(signatureSummary(restored), signature)
assert.deepEqual(helper(restored), helperSignature)
assert.deepEqual(fingerprintMacBundleFile(output), archiveFingerprint)
assert.deepEqual(identity(app), appIdentity)
assert.deepEqual(fingerprintMacBundle(app), original)
assert.deepEqual(identity(scratch), scratchIdentity)
verifyAllInputs()

const receipt = {
  schema: 1,
  currentRelease: release,
  stagedRelease,
  currentBuildProof: {commit: evidenceCommit, path: buildPath, sha256: digest(buildComparison)},
  archiver: {package: 'app-builder-lib', version: '26.15.3', format: 'zip', worker: 'ArchiveTarget archive function', archiveOptions},
  extraction: '/usr/bin/ditto -x -k',
  actualArchive: archiveFingerprint,
  originalBundle: original,
  restoredBundle: restoredFingerprint,
  actualRestoredAsar: originalPackage,
  identicalBundleSeal: true,
  strictRestoredSignaturePassed: true,
  strictRestoredHelperSignaturePassed: true,
  signature,
  helperSignature,
  originalBundleSealVerifiedAfterArchive: true,
  privateScratch: scratchIdentity,
  stagedSourcePreserved: true,
  archiveLaunchedAnApplication: false,
  developerIdSigningVerified: false,
  notarizationVerified: false,
  hostedVerification: false,
  packagePins: Object.fromEntries(inputs),
}
const serialized = JSON.stringify(receipt, null, 2) + '\n'
const file = join(work, 'mac-zip-receipt.json')
writeFileSync(file, serialized, {flag: 'wx', mode: 0o600})
phase('mac-zip-round-trip-verified', {receipt: file, sha256: digest(serialized), files: original.files, symlinks: original.symlinks})
