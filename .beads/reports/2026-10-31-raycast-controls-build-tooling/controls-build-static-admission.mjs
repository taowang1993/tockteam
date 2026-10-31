import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { lstatSync, realpathSync, writeFileSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { gzipSync, gunzipSync } from 'node:zlib'
import { readTrustedRaycastBuildIdentity, readTrustedRaycastFile } from '/Users/taowang/projects/tockteam/src/trusted-raycast-artifact-admission.ts'
import { TRUSTED_RAYCAST_EXTENSION_IDS, getTrustedRaycastDescriptor } from '/Users/taowang/projects/tockteam/src/trusted-raycast-descriptors.ts'
import { inspectBundleDirectory, selectBundledInventory } from './controls-build-bundled-inventory.mjs'

const repo = '/Users/taowang/projects/tockteam'
const root = process.env.TOCKTEAM_CONTROLS_BUILD_ROOT
const phase = process.argv[2]
assert.ok(['capture', 'admit'].includes(phase))
assert.equal(typeof root, 'string')
assert.equal(dirname(root), join(repo, '.cache'))
assert.match(basename(root), /^raycast-controls-build\.noindex-[A-Za-z0-9][A-Za-z0-9-]{0,63}$/u)
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex')
const readJson = (path, maxBytes) => JSON.parse(readTrustedRaycastFile(path, maxBytes).toString('utf8'))
const ownerPath = join(root, 'owner.json')
const ownerBytes = readTrustedRaycastFile(ownerPath, 1024 * 1024)
const owner = JSON.parse(ownerBytes.toString('utf8'))
const ownerStat = lstatSync(ownerPath)
const ownerIdentity = { dev: ownerStat.dev, ino: ownerStat.ino, uid: ownerStat.uid }
const guard = () => {
  const stat = lstatSync(root)
  assert.ok(stat.isDirectory() && !stat.isSymbolicLink() && (stat.mode & 0o777) === 0o700)
  assert.equal(realpathSync(root), root)
  assert.deepEqual({ dev: stat.dev, ino: stat.ino, uid: stat.uid }, { dev: owner.dev, ino: owner.ino, uid: owner.uid })
  assert.equal(stat.uid, process.getuid())
  const currentOwner = lstatSync(ownerPath)
  assert.ok(currentOwner.isFile() && !currentOwner.isSymbolicLink() && (currentOwner.mode & 0o777) === 0o600)
  assert.deepEqual({ dev: currentOwner.dev, ino: currentOwner.ino, uid: currentOwner.uid }, ownerIdentity)
  assert.equal(currentOwner.uid, process.getuid())
  assert.equal(sha256(readTrustedRaycastFile(ownerPath, 1024 * 1024)), sha256(ownerBytes))
  assert.equal(execFileSync('git', ['rev-parse', 'HEAD'], { cwd: repo, encoding: 'utf8' }).trim(), owner.head)
  assert.equal(sha256(readTrustedRaycastFile(fileURLToPath(import.meta.url), 64 * 1024)), owner.staticAdmissionSha256)
  assert.equal(sha256(readTrustedRaycastFile(fileURLToPath(new URL('./controls-build-bundled-inventory.mjs', import.meta.url)), 64 * 1024)), owner.staticInventorySha256)
}
const save = (name, bytes) => {
  guard()
  writeFileSync(join(root, name), bytes, { flag: 'wx', mode: 0o600 })
  guard()
}
guard()
const inventory = readJson(join(root, phase === 'capture' ? 'before.json' : 'after.json'), 128 * 1024 * 1024)
assert.equal(inventory.head, owner.head)
const outputs = new Map(inventory.dist.map(entry => [entry.path, entry]))
const directories = { 'google-translate': 'trusted-raycast', 'kaomoji-search': 'trusted-raycast-kaomoji', 'can-i-use': 'trusted-raycast-can-i-use' }
const admitted = []
for (const id of TRUSTED_RAYCAST_EXTENSION_IDS) {
  const directory = `dist/${directories[id]}`
  const files = selectBundledInventory(inventory, directory, id)
  const directoryEntry = inventory.dist.find(entry => entry.path === directory)
  const namespace = inspectBundleDirectory(repo, directory, directoryEntry)
  const identity = readTrustedRaycastBuildIdentity(join(repo, directory), getTrustedRaycastDescriptor(id))
  const pins = []
  let childBase64
  for (const entry of files) {
    const bytes = readTrustedRaycastFile(join(repo, entry.path), 16 * 1024 * 1024)
    assert.equal(bytes.length, entry.bytes)
    assert.equal(sha256(bytes), outputs.get(entry.path).sha256)
    pins.push({ path: entry.path, bytes: bytes.length, sha256: sha256(bytes) })
    if (entry.path === `${directory}/child.mjs`) childBase64 = bytes.toString('base64')
  }
  assert.deepEqual(inspectBundleDirectory(repo, directory, directoryEntry), namespace)
  assert.equal(typeof childBase64, 'string')
  admitted.push({ extensionId: id, identity, pins, ...(phase === 'capture' ? { childBase64 } : {}), staticAdmissionPassed: true, extensionCodeExecuted: false })
}
if (phase === 'capture') {
  save('before-bundled.json.gz', gzipSync(JSON.stringify({ head: owner.head, admitted }), { level: 9 }))
} else {
  const previous = JSON.parse(gunzipSync(readTrustedRaycastFile(join(root, 'before-bundled.json.gz'), 64 * 1024 * 1024), { maxOutputLength: 128 * 1024 * 1024 }).toString('utf8'))
  assert.equal(previous.head, owner.head)
  for (const row of admitted) {
    const prior = previous.admitted.find(saved => saved.extensionId === row.extensionId)
    assert.ok(prior)
    row.changedIdentityFields = Object.keys(row.identity).filter(key => row.identity[key] !== prior.identity[key])
    row.previousIdentity = prior.identity
  }
  save('static-admission.json', JSON.stringify({ head: owner.head, scope: 'Static public artifact admission and output bytes only; no extension or app executed.', admitted, allPassed: true }, null, 2) + '\n')
}
console.log(JSON.stringify({ phase, staticArtifactsAdmitted: admitted.length, extensionCodeExecuted: false }))
