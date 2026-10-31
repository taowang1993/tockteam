import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { lstatSync, readFileSync, realpathSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { readTrustedRaycastBuildIdentity, readTrustedRaycastFile } from '/Users/taowang/projects/tockteam/src/trusted-raycast-artifact-admission.ts'
import { TRUSTED_RAYCAST_EXTENSION_IDS, getTrustedRaycastDescriptor } from '/Users/taowang/projects/tockteam/src/trusted-raycast-descriptors.ts'
import { inspectBundleDirectory, selectBundledInventory } from '/Users/taowang/projects/tockteam/.beads/reports/2026-10-31-raycast-controls-mac-build/controls-build-bundled-inventory.mjs'

const repo = '/Users/taowang/projects/tockteam'
const root = '/Users/taowang/projects/tockteam/.cache/raycast-controls-build.noindex-WcwAH4'
const head = 'f71f447db6f397723c7f97917be4acb942a5b53f'
const hash = bytes => createHash('sha256').update(bytes).digest('hex')
const readJson = (path, max = 128 * 1024 * 1024) => JSON.parse(readTrustedRaycastFile(path, max))
const ownerPath = join(root, 'owner.json'), ownerBytes = readTrustedRaycastFile(ownerPath, 1024 * 1024), owner = JSON.parse(ownerBytes)
const ownerStat = lstatSync(ownerPath)
const guard = () => {
  const stat = lstatSync(root), currentOwner = lstatSync(ownerPath)
  assert.ok(stat.isDirectory() && !stat.isSymbolicLink() && (stat.mode & 0o777) === 0o700)
  assert.equal(realpathSync(root), root)
  assert.deepEqual({ dev: stat.dev, ino: stat.ino, uid: stat.uid }, { dev: owner.dev, ino: owner.ino, uid: owner.uid })
  assert.equal(stat.uid, process.getuid())
  assert.ok(currentOwner.isFile() && !currentOwner.isSymbolicLink() && (currentOwner.mode & 0o777) === 0o600)
  assert.deepEqual({ dev: currentOwner.dev, ino: currentOwner.ino, uid: currentOwner.uid }, { dev: ownerStat.dev, ino: ownerStat.ino, uid: process.getuid() })
  assert.deepEqual(readTrustedRaycastFile(ownerPath, 1024 * 1024), ownerBytes)
  assert.equal(owner.head, head)
  assert.equal(execFileSync('git', ['rev-parse', 'HEAD'], { cwd: repo, encoding: 'utf8' }).trim(), head)
  assert.equal(hash(readFileSync(fileURLToPath(import.meta.url))), process.env.TOCKTEAM_STATIC_ADMISSION_SHA)
}
guard()
const before = readJson(join(root, 'before.json')), after = readJson(join(root, 'after.json'))
assert.equal(before.head, head); assert.equal(after.head, head)
const priorDirectory = '.beads/reports/2026-10-31-raycast-controls-mac-build'
const priorBytes = readTrustedRaycastFile(join(repo, priorDirectory, 'static-admission.json'), 16 * 1024 * 1024)
assert.deepEqual(priorBytes, execFileSync('git', ['show', `1ebf7cb3a344e3cc28bf6d1e110b8d470622cf4e:${priorDirectory}/static-admission.json`], { cwd: repo, maxBuffer: 16 * 1024 * 1024 }))
const prior = JSON.parse(priorBytes)
assert.equal(prior.head, '39545c7a5fa0a2851e38d406a67412a398f9b65d')
assert.equal(prior.allPassed, true)
const oldOutputs = new Map(before.dist.map(row => [row.path, row]))
const directories = { 'google-translate': 'trusted-raycast', 'kaomoji-search': 'trusted-raycast-kaomoji', 'can-i-use': 'trusted-raycast-can-i-use' }
const admitted = []
for (const id of TRUSTED_RAYCAST_EXTENSION_IDS) {
  const directory = `dist/${directories[id]}`, files = selectBundledInventory(after, directory, id)
  const old = prior.admitted.find(row => row.extensionId === id)
  assert.ok(old && old.staticAdmissionPassed && old.extensionCodeExecuted === false)
  const namespace = inspectBundleDirectory(repo, directory, after.dist.find(row => row.path === directory))
  const identity = readTrustedRaycastBuildIdentity(join(repo, directory), getTrustedRaycastDescriptor(id))
  const pins = files.map(row => {
    const bytes = readTrustedRaycastFile(join(repo, row.path), 16 * 1024 * 1024)
    assert.equal(bytes.length, row.bytes); assert.equal(hash(bytes), row.sha256)
    const previous = old.pins.find(pin => pin.path === row.path), expectedBefore = oldOutputs.get(row.path)
    assert.ok(previous && expectedBefore)
    assert.equal(previous.bytes, expectedBefore.bytes); assert.equal(previous.sha256, expectedBefore.sha256)
    assert.equal(row.bytes, expectedBefore.bytes); assert.equal(row.sha256, expectedBefore.sha256)
    return { path: row.path, bytes: bytes.length, sha256: hash(bytes) }
  })
  assert.deepEqual(identity, old.identity)
  assert.deepEqual(inspectBundleDirectory(repo, directory, after.dist.find(row => row.path === directory)), namespace)
  admitted.push({ extensionId: id, identity, pins, unchangedSincePriorBuild: true, staticAdmissionPassed: true, extensionCodeExecuted: false })
}
guard()
const result = { head, priorStaticAdmissionHead: prior.head, scope: 'Post-build public static admission; all fifteen fixed file pins match prior admitted output and exact before/after inventories. No extension or application code executed.', admitted, allPassed: true }
writeFileSync(join(root, 'static-admission.json'), `${JSON.stringify(result, null, 2)}\n`, { flag: 'wx', mode: 0o600 })
guard()
console.log(JSON.stringify({ staticArtifactsAdmitted: admitted.length, fixedFilePins: admitted.reduce((n, row) => n + row.pins.length, 0), allUnchanged: true, extensionCodeExecuted: false }))
