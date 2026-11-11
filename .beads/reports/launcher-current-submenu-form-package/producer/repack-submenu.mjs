import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { chmodSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, readlinkSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fingerprintMacBundle } from '/Users/taowang/projects/tockteam/scripts/raycast-private-bundle.mjs'
import { readPrivateMacProof } from '/Users/taowang/projects/tockteam/scripts/raycast-packaged-desktop-proof.mjs'
import { inspectPackage, currentTarget } from '/Users/taowang/projects/tockteam/scripts/launcher-packaged-smoke.mjs'
import { stage, sha, pin, directory, absent, save, loadSpec, checkSource, security, owned, baseReceipt, archiveReader, integrity, asarTools } from './context.mjs'

const [specPath, specSHA, inputPath, inputSHA, ...extra] = process.argv.slice(2)
assert.deepEqual(extra, [])
const spec = loadSpec(specPath, specSHA)
assert.equal(inputPath, join(stage, 'package-input.json'))
assert.match(inputSHA ?? '', /^[a-f0-9]{64}$/u)
assert.equal(pin(inputPath).sha256, inputSHA)
checkSource(spec)
const input = JSON.parse(readFileSync(inputPath, 'utf8')), baseline = baseReceipt(spec)
assert.equal(input.revision, spec.revision); assert.equal(input.baseRevision, spec.baseRevision)
assert.deepEqual(input.spec, pin(specPath)); assert.deepEqual(input.base, spec.base)
assert.equal(input.baselineReproduced, true)
assert.deepEqual(input.tailwindCustody.inputs, spec.tailwind)
assert.deepEqual(input.tailwindCustody.observations.map(row => row.phase), ['baseline', 'candidate'])
for (const file of [...spec.tailwind.packages.flatMap(item => item.files), ...spec.tailwind.css, ...spec.tailwind.fonts]) {
  assert.deepEqual(pin(file.path), { path: file.path, bytes: file.bytes, sha256: file.sha256 })
}
assert.deepEqual([input.compilerCustody.version, input.compilerCustody.code, input.compilerCustody.signal, input.compilerCustody.handleRetired], ['0.25.12', 0, null, true])
assert.ok(Number.isSafeInteger(input.compilerCustody.pid) && input.compilerCustody.pid > 1)
assert.deepEqual(input.compilerCustody.input, spec.compiler); assert.deepEqual(input.compilerCustody.node, spec.node); assert.deepEqual(input.compilerCustody.esbuild, spec.esbuild)
for (const value of input.dependencyPins) assert.deepEqual(pin(value.path), value)
assert.deepEqual(input.packaging, { mainMapIncluded: false, launcherMapIncluded: true, launcherPreloadMapIncluded: true, workersReproducedAndUnchanged: true, noticesRetained: true, noNewDependencies: true })
const changedMembers = input.replacements.map(row => row.member).sort()
assert.deepEqual(changedMembers, input.actualChangedMembers)
assert.equal(new Set(changedMembers).size, changedMembers.length)
assert.ok(changedMembers.every(member => spec.allowedMembers.includes(member)))
for (const member of spec.requiredMembers) assert.ok(changedMembers.includes(member))
const replacements = new Map()
for (const value of input.replacements) {
  assert.equal(value.path, join(stage, 'compiled', value.member))
  assert.deepEqual(pin(value.path), { path: value.path, bytes: value.bytes, sha256: value.sha256 })
  replacements.set(value.member, readFileSync(value.path))
}
// The existing verifier checks the producer's complete signed bundle seal before any copy.
const base = readPrivateMacProof(spec.base.path, spec.base.sha256, { requireSigned: true })
assert.deepEqual(base, baseline)
const sourceArchive = archiveReader(spec, base.privateApp, base.inspection.archive)
assert.deepEqual(input.graphs.map(row => row.member), [
  'dist/main.js', 'dist/launcher.js', 'dist/launcher-preload.cjs', 'dist/user-raycast/api.mjs', 'dist/user-raycast/child.mjs',
  'dist/user-raycast/build-storage-worker.mjs', 'dist/user-raycast/build-recovery-worker.mjs',
])
for (const graph of input.graphs) {
  const bytes = sourceArchive.read(graph.member)
  assert.deepEqual(graph.before, { bytes: bytes.length, sha256: sha(bytes) })
  if (graph.unchangedRequired) assert.deepEqual(graph.after, graph.before)
}
for (const row of input.comparisons) {
  const bytes = sourceArchive.read(row.member)
  assert.deepEqual({ bytes: bytes.length, sha256: sha(bytes) }, row.baseline)
  assert.equal(row.changed, changedMembers.includes(row.member))
}
const work = mkdtempSync(join(spec.repo, '.cache/raycast-private-mac-package.noindex-'))
const identity = directory(work)
assert.equal(identity.mode & 0o777, 0o700)
mkdirSync(join(work, 'tmp'), { mode: 0o700 })
// Preserve HOME; only owned command actors receive the private temporary directory.
const priorTMPDIR = process.env.TMPDIR
process.env.TMPDIR = join(work, 'tmp')
const guard = () => { assert.deepEqual(directory(work), identity); assert.equal(process.env.HOME, spec.home); security() }
const actors = []
const run = async (command, args, label, timeout) => { const result = await owned(command, args, work, label, guard, timeout); actors.push(result); return result }
guard()
save(join(work, 'invocation.json'), { spec: pin(specPath), input: pin(inputPath), revision: spec.revision, baseline: spec.base, changedMembers })
await run('/usr/bin/codesign', ['--verify', '--deep', '--strict', base.privateApp], 'verify-signed-f25-base')
const output = join(work, 'output'), platform = join(output, 'mac-arm64'), app = join(platform, 'TockTeam Desktop.app')
mkdirSync(output, { mode: 0o700 }); mkdirSync(platform, { mode: 0o700 }); absent(app)
assert.equal(lstatSync(base.privateApp).dev, lstatSync(platform).dev)
await run('/bin/cp', ['-cRpPn', base.privateApp, app], 'clone-signed-base', 360000)
const appIdentity = directory(app)
const appGuard = () => { guard(); assert.deepEqual(directory(app), appIdentity) }
const archiveRel = 'Contents/Resources/app.asar', plistRel = 'Contents/Info.plist'
const archive = join(app, archiveRel), plist = join(app, plistRel)
assert.deepEqual(pin(archive).sha256, base.inspection.archive.sha256)
const { asar, Pickle } = asarTools(spec)
const header = JSON.parse(JSON.stringify(sourceArchive.header))
const entryAt = member => member.split('/').reduce((tree, segment) => tree.files[segment], header)
const packed = [...sourceArchive.members].filter(([, entry]) => entry.offset !== undefined).sort(([, a], [, b]) => Number(a.offset) - Number(b.offset))
const chunks = []
let beforeOffset = 0, afterOffset = 0
for (const [member, original] of packed) {
  assert.equal(original.offset, String(beforeOffset))
  assert.ok(Number.isSafeInteger(original.size) && original.size >= 0 && !original.unpacked)
  const bytes = replacements.get(member) ?? sourceArchive.bytes.subarray(sourceArchive.dataStart + beforeOffset, sourceArchive.dataStart + beforeOffset + original.size)
  beforeOffset += original.size
  const entry = entryAt(member)
  entry.offset = String(afterOffset); entry.size = bytes.length
  if (replacements.has(member)) entry.integrity = integrity(bytes)
  chunks.push(bytes); afterOffset += bytes.length
}
assert.equal(sourceArchive.dataStart + beforeOffset, sourceArchive.bytes.length)
const physicalChanges = new Set([archiveRel, plistRel])
for (const row of input.replacements) {
  const prior = sourceArchive.members.get(row.member), entry = entryAt(row.member), bytes = replacements.get(row.member)
  assert.ok(prior && !prior.directory)
  assert.equal(Boolean(prior.unpacked), row.unpacked)
  assert.ok(!bytes.equals(sourceArchive.read(row.member)), row.member)
  if (!prior.unpacked) continue
  const rel = archiveRel + '.unpacked/' + row.member, destination = join(app, rel)
  const before = lstatSync(destination)
  assert.ok(before.isFile() && !before.isSymbolicLink() && before.nlink === 1 && before.uid === process.getuid())
  assert.deepEqual(pin(destination).sha256, prior.integrity.hash)
  const temporary = join(work, row.member.replaceAll('/', '_') + '.new')
  absent(temporary); writeFileSync(temporary, bytes, { flag: 'wx', mode: before.mode & 0o777, flush: true })
  chmodSync(temporary, before.mode & 0o777)
  appGuard(); renameSync(temporary, destination)
  entry.size = bytes.length; entry.integrity = integrity(bytes)
  assert.equal(entry.unpacked, true); assert.equal(entry.offset, undefined)
  physicalChanges.add(rel)
}
const json = Pickle.createEmpty(); json.writeString(JSON.stringify(header))
const headerBytes = json.toBuffer(), size = Pickle.createEmpty(); size.writeUInt32(headerBytes.length)
const replacementArchive = Buffer.concat([size.toBuffer(), headerBytes, ...chunks]), temporaryArchive = join(work, 'app.asar.new')
absent(temporaryArchive)
writeFileSync(temporaryArchive, replacementArchive, { flag: 'wx', mode: lstatSync(archive).mode & 0o777, flush: true })
chmodSync(temporaryArchive, lstatSync(archive).mode & 0o777)
appGuard(); renameSync(temporaryArchive, archive)
const readPlist = path => JSON.parse(execFileSync('/usr/bin/plutil', ['-convert', 'json', '-o', '-', path], { cwd: work, timeout: 10000, maxBuffer: 1024 ** 2, encoding: 'utf8' }))
const oldPlist = readPlist(plist), key = 'Resources/app.asar'
assert.deepEqual(oldPlist.ElectronAsarIntegrity[key], { algorithm: 'SHA256', hash: sha(sourceArchive.headerString) })
const raw = asar.getRawHeader(archive)
assert.deepEqual(raw.header, header)
const asarIntegrity = { ...oldPlist.ElectronAsarIntegrity, [key]: { algorithm: 'SHA256', hash: sha(raw.headerString) } }
await run('/usr/bin/plutil', ['-replace', 'ElectronAsarIntegrity', '-json', JSON.stringify(asarIntegrity), plist], 'update-only-asar-integrity')
assert.deepEqual(readPlist(plist), { ...oldPlist, ElectronAsarIntegrity: asarIntegrity })
const nextArchive = archiveReader(spec, app, { bytes: replacementArchive.length, sha256: sha(replacementArchive) })
assert.deepEqual([...nextArchive.members.keys()], [...sourceArchive.members.keys()])
const withoutOffset = ({ offset, ...rest }) => rest
const archiveDelta = []
for (const [member, before] of sourceArchive.members) {
  const after = nextArchive.members.get(member)
  if (replacements.has(member)) {
    const bytes = replacements.get(member)
    assert.deepEqual(withoutOffset(after), { ...withoutOffset(before), size: bytes.length, integrity: integrity(bytes) })
    assert.ok(nextArchive.read(member).equals(bytes), member)
    archiveDelta.push({ member, unpacked: Boolean(after.unpacked), bytes: bytes.length, sha256: sha(bytes) })
  } else {
    assert.deepEqual(withoutOffset(after), withoutOffset(before), member)
    if (!before.directory) assert.ok(nextArchive.read(member).equals(sourceArchive.read(member)), member)
  }
}
assert.deepEqual(archiveDelta.map(row => row.member).sort(), changedMembers)
assert.equal(nextArchive.members.has('dist/main.js.map'), false)
assert.equal(nextArchive.members.has('dist/launcher.js.map'), true)
assert.equal(nextArchive.members.has('dist/launcher-preload.cjs.map'), true)
// Every sidecar, native helper, notice, existing command payload and runtime stays byte-identical outside this exact set.
function compareBundles(source, candidate, allowed, rel = '') {
  const aPath = join(source, rel), bPath = join(candidate, rel), a = lstatSync(aPath), b = lstatSync(bPath)
  assert.deepEqual([b.mode, b.uid], [a.mode, a.uid], rel)
  if (a.isSymbolicLink()) { assert.ok(b.isSymbolicLink()); assert.equal(readlinkSync(bPath), readlinkSync(aPath), rel) }
  else if (a.isDirectory()) {
    assert.ok(b.isDirectory()); assert.deepEqual(readdirSync(bPath).sort(), readdirSync(aPath).sort(), rel)
    for (const name of readdirSync(aPath)) compareBundles(source, candidate, allowed, join(rel, name))
  } else {
    assert.ok(a.isFile() && b.isFile() && b.nlink === 1, rel)
    if (!allowed.has(rel)) assert.deepEqual(pin(bPath).sha256, pin(aPath).sha256, rel)
  }
}
compareBundles(base.privateApp, app, physicalChanges)
const stablePayload = { archive: pin(archive), plist: pin(plist), replacements: input.replacements.map(row => ({ member: row.member, ...pin(row.path) })) }
const staticInventory = await inspectPackage(output, currentTarget(), { staticOnly: true })
assert.equal(staticInventory.appPath, archive)
appGuard(); checkSource(spec)
await run('/usr/bin/codesign', ['--force', '--sign', '-', '--timestamp=none', app], 'sign-outer-private-copy')
await run('/usr/bin/codesign', ['--verify', '--deep', '--strict', app], 'verify-private-signature')
const signature = await run('/usr/bin/codesign', ['--display', '--verbose=4', app], 'inspect-ad-hoc-signature')
assert.match(signature.stderr, /^Signature=adhoc$/mu); assert.match(signature.stderr, /^Identifier=ai\.deepseek\.tockteam-desktop$/mu)
assert.deepEqual({ archive: pin(archive), plist: pin(plist), replacements: input.replacements.map(row => ({ member: row.member, ...pin(row.path) })) }, stablePayload)
compareBundles(base.privateApp, app, new Set([...physicalChanges, 'Contents/MacOS/TockTeam Desktop', 'Contents/_CodeSignature/CodeResources']))
assert.deepEqual(fingerprintMacBundle(base.privateApp), base.bundle)
const bundle = fingerprintMacBundle(app)
checkSource(spec); appGuard()
const receipt = save(join(work, 'repack-receipt.json'), {
  sourceRevision: spec.revision, baseline: spec.base, baselineRevision: spec.baseRevision, compiledInput: pin(inputPath), spec: pin(specPath),
  actualChangedMembers: changedMembers, archiveDelta, physicalChanges: [...physicalChanges].sort(), actors,
  compilerCustody: input.compilerCustody, tailwindCustody: input.tailwindCustody, graphs: input.graphs, packaging: input.packaging,
  staticInventory, homePreserved: true, unchangedBaseline: true, bundle, app, installed: false, appLaunched: false,
})
const result = save(join(work, 'result.json'), {
  built: true, work, privateApp: app, executable: join(app, 'Contents/MacOS/TockTeam Desktop'), sourceRevision: spec.revision,
  inspection: { ...staticInventory, archive: { bytes: pin(archive).bytes, sha256: pin(archive).sha256 }, main: { path: 'dist/main.js', bytes: replacements.get('dist/main.js').length, sha256: sha(replacements.get('dist/main.js')) },
    native: pin(join(app, archiveRel + '.unpacked/dist/user-raycast/menu-native.node')), fileDialogNative: pin(join(app, archiveRel + '.unpacked/dist/user-raycast/file-dialog-native.node')) },
  bundle, homePreserved: true, adHoc: true, notarized: false, launched: false, installed: false, signatureVerified: true,
  sourceStaticInspection: receipt, packagingMethod: 'Private incremental first-party Main, launcher/CSS/maps/preload and user API/child repack; exact measured changed-member allowlist; retained native and existing command payloads',
  wholeGoalComplete: false,
})
guard()
assert.deepEqual(pin(spec.base.path), spec.base)
if (priorTMPDIR === undefined) delete process.env.TMPDIR
else process.env.TMPDIR = priorTMPDIR
console.log(JSON.stringify({ result, receipt, actualChangedMembers: changedMembers, app, installed: false, launched: false }))
