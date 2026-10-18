// Data-only preparation. Source files and frozen scenario helpers stay unchanged.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path'
import { pathToFileURL } from 'node:url'
import { readCaptureFile, inspectCaptureTree, rebaseCaptureAliases, verifyCaptureCopies } from './tocktutor-capture-artifact.mjs'

const inside = (root, path) => { const part = relative(root, path); return part && part !== '..' && !part.startsWith(`..${sep}`) && !isAbsolute(part) }

export function copyGraphProofInputs({ sourceRoot, privateRoot, entries }) {
  assert.equal(fs.realpathSync.native(sourceRoot), sourceRoot, 'Canonical source required')
  assert.equal(fs.realpathSync.native(privateRoot), privateRoot, 'Canonical private root required')
  const owned = fs.lstatSync(privateRoot)
  assert.ok(inside(fs.realpathSync.native(tmpdir()), privateRoot) && owned.isDirectory() && owned.uid === process.getuid() && (owned.mode & 0o777) === 0o700, 'Owned 0700 temporary root required')
  assert.ok(sourceRoot !== privateRoot && !inside(sourceRoot, privateRoot) && !inside(privateRoot, sourceRoot), 'Source and private roots must be disjoint')
  assert.ok(Array.isArray(entries) && entries.length > 0 && entries.length <= 100000, 'Bounded admitted input list required')
  assert.ok(entries.every(entry => ['directory', 'file'].includes(entry.kind)), 'Source snapshot cannot contain aliases or excluded entries')
  const inputs = entries.filter(entry => entry.kind === 'file'), seen = new Set()
  assert.ok(inputs.length > 0)
  for (const input of inputs) {
    assert.ok(inside(sourceRoot, input.path) && resolve(input.path) === input.path && !seen.has(input.path), 'Unique source-relative leaf required')
    seen.add(input.path)
    assert.ok(input.identity && [1, 2, 3].includes(Number(input.identity.nlink)), 'Exact named link identity required')
    assert.ok(BigInt(input.identity.size) >= 0n && BigInt(input.identity.size) <= 32n * 1024n ** 2n, 'SNAPSHOT_FILE_BYTE_CAP: stock copy witnesses accept at most 32 MiB')
  }
  const destination = join(privateRoot, 'source'), copied = [], started = performance.now()
  fs.mkdirSync(destination, { mode: 0o700 })
  let bytes = 0
  for (const input of inputs) {
    assert.ok(performance.now() - started < 60000, 'SOURCE_COPY_DEADLINE')
    const file = readCaptureFile(input.path, { links: Number(input.identity.nlink), expectedIdentity: input.identity, maxBytes: 32 * 1024 ** 2 })
    bytes += file.bytes.length; assert.ok(bytes <= 16 * 1024 ** 3, 'SOURCE_COPY_BYTE_CAP')
    const target = join(destination, relative(sourceRoot, input.path))
    fs.mkdirSync(dirname(target), { recursive: true, mode: 0o700 })
    fs.writeFileSync(target, file.bytes, { flag: 'wx', mode: Number(file.identity.mode) & 0o111 ? 0o700 : 0o600 })
    copied.push({ path: file.path, identity: file.identity, sha256: file.sha256 })
  }
  verifyCaptureCopies(copied, sourceRoot, destination, { ownedRoot: privateRoot })
  for (const input of copied) assert.equal(readCaptureFile(input.path, { links: Number(input.identity.nlink), expectedIdentity: input.identity, maxBytes: 32 * 1024 ** 2 }).sha256, input.sha256, 'Original changed during source snapshot')
  return { destination, inputs: copied, bytes }
}

export async function prepareCurrentGraphCopy({ privateRoot, resources, playwrightModule, inventory, sourceRoot }) {
  assert.equal(inventory.complete, true, 'Complete fresh metadata admission required')
  const snapshot = copyGraphProofInputs({ sourceRoot, privateRoot, entries: inventory.entries })
  const { prepareGraphQueryProof, graphQueryScreenshots } = await import(pathToFileURL(join(snapshot.destination, 'scripts/tocktutor-graph-queries-proof.mjs')).href)
  const result = prepareGraphQueryProof({ privateRoot, resources, playwrightModule, screenshots: graphQueryScreenshots })
  const artifact = join(privateRoot, 'artifact/resources/dsh-runtime'), inputRuntime = join(resources, 'dsh-runtime')
  const aliases = inspectCaptureTree(inputRuntime)
  rebaseCaptureAliases(aliases, inputRuntime, artifact, { ownedRoot: privateRoot })
  // Frozen cpSync aliases initially point to the input copy. Replay only owned
  // overlays after rebasing so physical artifact packages have the current bytes.
  const overlay = (source, target) => {
    const physical = fs.realpathSync.native(target)
    assert.ok(inside(artifact, physical) && fs.lstatSync(physical).uid === process.getuid(), 'Overlay must stay in the owned artifact')
    inspectCaptureTree(physical)
    fs.cpSync(source, physical, { recursive: true })
  }
  const modules = join(artifact, 'node_modules')
  for (const [source, id, output] of [[snapshot.destination, '@tockteam/desktop', 'dist'],
    [join(snapshot.destination, 'plugins/tocktutor/packages/tockteam-tocktutor-workbench'), '@tockteam/tocktutor-workbench', 'dist'],
    [join(snapshot.destination, 'plugins/tocktutor/packages/tockbot-note-runtime'), 'tockbot-note-runtime', 'lib']]) {
    const target = join(modules, id)
    assert.ok(inside(artifact, fs.realpathSync.native(target)), 'Owned package required')
    fs.copyFileSync(join(source, 'package.json'), join(target, 'package.json'))
    overlay(join(source, output), join(target, output))
  }
  for (const name of ['skins', 'sidebar', 'panel-controls', 'pinned-summary', 'save-as-image', 'plugin-marketplace', 'better-sidebar-runtime', 'tui', 'trusted-raycast']) {
    const source = join(snapshot.destination, 'dist/plugins', name), target = join(modules, '@tockteam', name, 'dist')
    if (fs.existsSync(source) && fs.existsSync(target)) overlay(source, target)
  }
  const validated = inspectCaptureTree(artifact)
  for (const [path, id, output] of [['plugins/tocktutor/packages/tockteam-tocktutor-workbench/dist', '@tockteam/tocktutor-workbench', 'dist'],
    ['plugins/tocktutor/packages/tockbot-note-runtime/lib', 'tockbot-note-runtime', 'lib']]) {
    const prefix = join(sourceRoot, path)
    verifyCaptureCopies(snapshot.inputs.filter(input => inside(prefix, input.path)), prefix, fs.realpathSync.native(join(modules, id, output)), { ownedRoot: privateRoot })
  }
  return { ...result, snapshotFiles: snapshot.inputs.length, snapshotBytes: snapshot.bytes, sourceSnapshot: snapshot.destination,
    rebasedAliases: validated.entries.filter(entry => entry.kind === 'alias').length, appStarted: false, publication: false }
}
