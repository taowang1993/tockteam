// Verification-only resources. Never copies package-manager command shortcuts.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { tmpdir } from 'node:os'
import { isAbsolute, join, relative, resolve, sep } from 'node:path'
import { copyCaptureTree, inspectCaptureTree, readCaptureFile, verifyCaptureInventory } from './tocktutor-capture-artifact.mjs'

export function copyGraphRuntimeResources({ stageRoot, ownedRoot, originalInputs = {} }) {
  assert.ok(isAbsolute(stageRoot) && isAbsolute(ownedRoot), 'Absolute resource and private roots required')
  assert.equal(fs.realpathSync.native(stageRoot), resolve(stageRoot), 'Use a canonical staged runtime')
  assert.equal(fs.realpathSync.native(ownedRoot), resolve(ownedRoot), 'Use a canonical private root')
  const contains = (root, path) => { const part = relative(root, path); return !part || part !== '..' && !part.startsWith(`..${sep}`) && !isAbsolute(part) }
  assert.ok(!contains(stageRoot, ownedRoot) && !contains(ownedRoot, stageRoot), 'Source and private roots must be disjoint')
  const stat = fs.lstatSync(ownedRoot), temporary = relative(fs.realpathSync.native(tmpdir()), ownedRoot)
  assert.ok(temporary && temporary !== '..' && !temporary.startsWith(`..${sep}`) && !isAbsolute(temporary)
    && stat.isDirectory() && stat.uid === process.getuid() && (stat.mode & 0o777) === 0o700, 'Use an owned 0700 temporary root')
  // Graph startup consumes DSH and Node, not package installation commands.
  const inventory = inspectCaptureTree(join(stageRoot, 'dsh-runtime'), { originalInputs })
  const input = readCaptureFile(join(stageRoot, 'node-runtime/bin/node'), { maxBytes: 128 * 1024 ** 2 })
  const resourcesRoot = join(ownedRoot, 'resources')
  fs.mkdirSync(resourcesRoot, { mode: 0o700 })
  const dsh = copyCaptureTree(inventory, join(resourcesRoot, 'dsh-runtime'), { ownedRoot })
  fs.mkdirSync(join(resourcesRoot, 'node-runtime/bin'), { recursive: true, mode: 0o700 })
  const nodePath = join(resourcesRoot, 'node-runtime/bin/node')
  fs.writeFileSync(nodePath, input.bytes, { flag: 'wx', mode: 0o700 })
  assert.equal(readCaptureFile(nodePath, { maxBytes: 128 * 1024 ** 2 }).sha256, input.sha256, 'Copied Node bytes changed')
  assert.equal(readCaptureFile(input.path, { expectedIdentity: input.identity, maxBytes: 128 * 1024 ** 2 }).sha256, input.sha256, 'Original Node changed')
  verifyCaptureInventory(inventory)
  return { resourcesRoot, dsh, node: { source: input.path, path: nodePath, identity: input.identity, sha256: input.sha256 },
    scope: 'Graph verification only; package-manager commands and install workflows are not included.' }
}
