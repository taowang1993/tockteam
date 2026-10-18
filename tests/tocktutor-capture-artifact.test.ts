import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
const capture = await import('../scripts/tocktutor-capture-artifact.mjs')
const { inspectCaptureTree } = capture

function fixture(t: { after: (fn: () => void) => void }) {
  const ownedRoot = fs.realpathSync(fs.mkdtempSync(join(tmpdir(), 'capture-artifact-test-')))
  t.after(() => fs.rmSync(ownedRoot, { recursive: true, force: true }))
  const source = join(ownedRoot, 'source')
  fs.mkdirSync(source, { mode: 0o700 })
  fs.mkdirSync(join(source, 'package'), { mode: 0o700 })
  fs.writeFileSync(join(source, 'package/index.js'), 'export const current = true\n', { mode: 0o600 })
  fs.symlinkSync('package', join(source, 'alias'))
  return { ownedRoot, source }
}

test('capture preparation inventories a runtime larger than the old 150000-entry limit', t => {
  const root = '/synthetic-capture-runtime'
  const uid = BigInt(process.getuid!())
  const metadata = { dev: 1n, ino: 1n, uid, gid: 20n, mode: 0o100600n, nlink: 1n, size: 0n, mtimeNs: 1n, ctimeNs: 1n }
  t.mock.method(fs.realpathSync, 'native', (path: string) => path)
  t.mock.method(fs, 'lstatSync', (path: string) => ({ ...metadata, isSymbolicLink: () => false, isDirectory: () => path === root, isFile: () => path !== root }))
  t.mock.method(fs, 'readdirSync', () => Array.from({ length: 150000 }, (_, i) => String(i)))
  const inventory = inspectCaptureTree(root)
  assert.equal(inventory.entries.length, 150001)
  assert.equal(inventory.files, 150000)
  assert.equal(inventory.bytes, 0)
  assert.ok(inventory.limits.maxEntries > 150000)
})

test('capture inventory still enforces finite entry, byte, file and time limits', t => {
  const { source } = fixture(t)
  assert.throws(() => inspectCaptureTree(source, { maxEntries: 2 }), /INVENTORY_ENTRY_CAP/)
  assert.throws(() => inspectCaptureTree(source, { maxBytes: 1 }), /INVENTORY_BYTE_CAP/)
  assert.throws(() => inspectCaptureTree(source, { maxFileBytes: 1 }), /FILE_BYTE_CAP/)
  assert.throws(() => inspectCaptureTree(source, { maxEntries: Infinity }), /Finite positive/)
  let clock = 0
  t.mock.method(Date, 'now', () => clock++)
  assert.throws(() => inspectCaptureTree(source, { timeoutMs: 1 }), /INVENTORY_DEADLINE/)
})

test('capture inventory refuses leaf aliases, escaping aliases and hard-linked source files', t => {
  const { ownedRoot, source } = fixture(t)
  fs.symlinkSync('package/index.js', join(source, 'leaf'))
  assert.throws(() => inspectCaptureTree(source), /Content-leaf alias refused/)
  fs.unlinkSync(join(source, 'leaf'))
  const outside = join(ownedRoot, 'outside')
  fs.mkdirSync(outside)
  fs.symlinkSync(outside, join(source, 'escape'))
  assert.throws(() => inspectCaptureTree(source), /Alias escapes source/)
  fs.unlinkSync(join(source, 'escape'))
  fs.linkSync(join(source, 'package/index.js'), join(source, 'hard-link'))
  assert.throws(() => inspectCaptureTree(source), /Regular singleton input required/)
})

test('capture accepts only individually pinned shared originals and creates singleton private copies', t => {
  const { ownedRoot, source } = fixture(t), file = join(source, 'package/index.js')
  fs.linkSync(file, join(ownedRoot, 'second-name'))
  fs.linkSync(file, join(ownedRoot, 'third-name'))
  const stat = fs.lstatSync(file, { bigint: true })
  const expected = Object.fromEntries(['dev', 'ino', 'uid', 'gid', 'mode', 'nlink', 'size', 'mtimeNs', 'ctimeNs'].map(key => [key, String(stat[key as keyof typeof stat])]))
  assert.throws(() => inspectCaptureTree(source), /Regular singleton input required/)
  const inventory = inspectCaptureTree(source, { originalInputs: { [file]: expected } })
  capture.copyCaptureTree(inventory, join(ownedRoot, 'copy'), { ownedRoot })
  assert.equal(fs.statSync(join(ownedRoot, 'copy/package/index.js')).nlink, 1)
  assert.equal(fs.statSync(file).nlink, 3)
  assert.throws(() => inspectCaptureTree(source, { originalInputs: { [file]: { ...expected, ino: 'wrong' } } }), /Pinned original changed/)
  assert.throws(() => inspectCaptureTree(source, { originalInputs: { [file]: { ...expected, nlink: '4' } } }), /Pinned original changed/)
})

test('capture copies have independent files and only internal relative package aliases', t => {
  assert.equal(typeof capture.copyCaptureTree, 'function')
  const { ownedRoot, source } = fixture(t), inventory = inspectCaptureTree(source)
  const destination = join(ownedRoot, 'copy')
  capture.copyCaptureTree(inventory, destination, { ownedRoot })
  assert.equal(fs.readFileSync(join(destination, 'alias/index.js'), 'utf8'), 'export const current = true\n')
  assert.equal(fs.readlinkSync(join(destination, 'alias')), 'package')
  const original = fs.statSync(join(source, 'package/index.js'))
  const copied = fs.statSync(join(destination, 'package/index.js'))
  assert.equal(copied.nlink, 1)
  assert.notEqual(copied.ino, original.ino)
  fs.writeFileSync(join(destination, 'package/index.js'), 'private change')
  assert.equal(fs.readFileSync(join(source, 'package/index.js'), 'utf8'), 'export const current = true\n')
  assert.throws(() => capture.copyCaptureTree(inventory, destination, { ownedRoot }), /exists|EEXIST/)
  assert.throws(() => capture.copyCaptureTree(inventory, join(dirname(ownedRoot), 'outside'), { ownedRoot }), /outside owned root/)
})

test('capture normalizes the destination before creating anything through a directory alias', t => {
  const { ownedRoot, source } = fixture(t)
  const outside = fs.realpathSync(fs.mkdtempSync(join(tmpdir(), 'capture-outside-test-')))
  t.after(() => fs.rmSync(outside, { recursive: true, force: true }))
  fs.mkdirSync(join(outside, 'child'))
  fs.symlinkSync(join(outside, 'child'), join(ownedRoot, 'link'))
  assert.doesNotThrow(() => capture.copyCaptureTree(inspectCaptureTree(source), ownedRoot + '/link/../copy', { ownedRoot }))
  assert.equal(fs.existsSync(join(outside, 'copy')), false)
  assert.equal(fs.readFileSync(join(ownedRoot, 'copy/package/index.js'), 'utf8'), 'export const current = true\n')
})

test('capture refuses success when its final source verification exhausts the deadline', t => {
  const { ownedRoot, source } = fixture(t), inventory = inspectCaptureTree(source)
  const lstat = fs.lstatSync
  let rootsChecked = 0, expired = false
  t.mock.method(fs, 'lstatSync', (path: string, options: unknown) => {
    const stat = lstat(path, options as never)
    if (path === source && ++rootsChecked === 2) expired = true
    return stat
  })
  t.mock.method(Date, 'now', () => expired ? 1000 : 0)
  assert.throws(() => capture.copyCaptureTree(inventory, join(ownedRoot, 'copy'), { ownedRoot, timeoutMs: 10 }), /CAPTURE_COPY_DEADLINE/)
})

test('capture copying stops on changed source identity instead of accepting newer bytes', t => {
  assert.equal(typeof capture.copyCaptureTree, 'function')
  const { ownedRoot, source } = fixture(t), inventory = inspectCaptureTree(source)
  fs.writeFileSync(join(source, 'package/index.js'), 'changed')
  assert.throws(() => capture.copyCaptureTree(inventory, join(ownedRoot, 'copy'), { ownedRoot }), /Input changed/)
})

test('immutable preparer aliases are rebased from the owned input copy to the final artifact', t => {
  assert.equal(typeof capture.rebaseCaptureAliases, 'function')
  const { ownedRoot, source } = fixture(t), inventory = inspectCaptureTree(source)
  const input = join(ownedRoot, 'input'), artifact = join(ownedRoot, 'artifact')
  capture.copyCaptureTree(inventory, input, { ownedRoot })
  fs.cpSync(input, artifact, { recursive: true })
  assert.equal(fs.realpathSync(join(artifact, 'alias')), join(input, 'package'))
  capture.rebaseCaptureAliases(inventory, input, artifact, { ownedRoot })
  assert.equal(fs.realpathSync(join(artifact, 'alias')), join(artifact, 'package'))
  assert.equal(fs.readlinkSync(join(artifact, 'alias')), 'package')
  assert.equal(inspectCaptureTree(artifact).entries.filter(entry => entry.kind === 'alias').length, 1)
})

test('named read-only hard-link inputs require explicit link counts and stay unchanged', t => {
  assert.equal(typeof capture.readCaptureFile, 'function')
  const { source } = fixture(t), file = join(source, 'package/index.js')
  fs.linkSync(file, join(source, 'second-name'))
  assert.throws(() => capture.readCaptureFile(file), /Regular input fence/)
  const before = fs.statSync(file, { bigint: true })
  const input = capture.readCaptureFile(file, { links: 2, maxBytes: 1024 })
  assert.equal(input.bytes.toString(), 'export const current = true\n')
  assert.match(input.sha256, /^[a-f0-9]{64}$/)
  assert.equal(input.identity.nlink, '2')
  const after = fs.statSync(file, { bigint: true })
  for (const key of ['dev', 'ino', 'uid', 'gid', 'mode', 'nlink', 'size', 'mtimeNs', 'ctimeNs'] as const) assert.equal(after[key], before[key])
  assert.throws(() => capture.readCaptureFile(file, { links: 2, maxBytes: 1 }), /FILE_BYTE_CAP/)
  assert.throws(() => capture.readCaptureFile(join(source, 'alias/index.js'), { links: 2 }), /canonical regular input/)
})

test('generated-copy verification preserves the full relative filename with a trailing source separator', t => {
  assert.equal(typeof capture.verifyCaptureCopies, 'function')
  const { ownedRoot, source } = fixture(t)
  const destination = join(ownedRoot, 'copy')
  capture.copyCaptureTree(inspectCaptureTree(source), destination, { ownedRoot })
  const input = capture.readCaptureFile(join(source, 'package/index.js'))
  assert.deepEqual(capture.verifyCaptureCopies([input], source + '/', destination, { ownedRoot }), { files: 1 })
  fs.writeFileSync(join(destination, 'package/index.js'), 'wrong copied bytes')
  assert.throws(() => capture.verifyCaptureCopies([input], source + '/', destination, { ownedRoot }), /Copied bytes changed/)
})

test('named file reads reject a changed pinned tuple before reading any bytes', t => {
  const { source } = fixture(t), file = join(source, 'package/index.js')
  const stat = fs.lstatSync(file, { bigint: true })
  const expectedIdentity = Object.fromEntries(['dev', 'ino', 'uid', 'gid', 'mode', 'nlink', 'size', 'mtimeNs', 'ctimeNs'].map(key => [key, String(stat[key as keyof typeof stat])]))
  fs.writeFileSync(file, 'new unapproved bytes')
  let reads = 0
  t.mock.method(fs, 'readSync', () => { reads++; throw new Error('Unapproved bytes read') })
  assert.throws(() => capture.readCaptureFile(file, { expectedIdentity }), /Pinned original changed/)
  assert.equal(reads, 0)
})

test('library read admission includes every intermediate alias, not only the declared and final names', t => {
  assert.equal(typeof capture.inspectCaptureReadAliases, 'function')
  const { ownedRoot } = fixture(t), physical = join(ownedRoot, 'Cellar/libuv/v1/lib'), opt = join(ownedRoot, 'opt')
  fs.mkdirSync(physical, { recursive: true })
  fs.mkdirSync(opt)
  const final = join(physical, 'libuv.1.0.0.dylib'), intermediate = join(physical, 'libuv.1.dylib')
  fs.writeFileSync(final, 'fixture library', { mode: 0o600 })
  fs.symlinkSync('libuv.1.0.0.dylib', intermediate)
  fs.symlinkSync('../Cellar/libuv/v1', join(opt, 'libuv'))
  const declared = join(opt, 'libuv/lib/libuv.1.dylib'), before = capture.readCaptureFile(final)
  const result = capture.inspectCaptureReadAliases(declared)
  assert.equal(result.canonical, final)
  assert.ok(result.literalReadPaths.includes(declared))
  assert.ok(result.literalReadPaths.includes(intermediate), 'physical-parent alias is needed before reading final content')
  assert.ok(result.literalReadPaths.includes(final))
  assert.ok(result.literalReadPaths.includes(join(opt, 'libuv')))
  assert.deepEqual(capture.readCaptureFile(final), before, 'metadata inspection must not change or copy the library')
})

test('library alias inspection is metadata-only and refuses loops, directories and hardlinks', t => {
  const { source } = fixture(t), file = join(source, 'package/index.js')
  t.mock.method(fs, 'readSync', () => { throw new Error('Must not read runtime contents') })
  assert.equal(capture.inspectCaptureReadAliases(file).canonical, file)
  assert.throws(() => capture.inspectCaptureReadAliases(source), /runtime leaf required/i)
  fs.symlinkSync('loop', join(source, 'loop'))
  assert.throws(() => capture.inspectCaptureReadAliases(join(source, 'loop')), /alias bound exceeded/)
  fs.linkSync(file, join(source, 'second'))
  assert.throws(() => capture.inspectCaptureReadAliases(file), /singleton runtime leaf/)
})

test('library alias inspection refuses an alias changed during resolution', t => {
  const { source } = fixture(t), alias = join(source, 'alias'), original = fs.readlinkSync
  t.mock.method(fs, 'readlinkSync', (path: string) => {
    const target = original(path)
    if (path === alias) { fs.unlinkSync(alias); fs.symlinkSync('./package', alias) }
    return target
  })
  assert.throws(() => capture.inspectCaptureReadAliases(join(alias, 'index.js')), /resolution changed|identity changed/)
})

test('library alias inspection keeps its original finite deadline', t => {
  const { source } = fixture(t)
  let clock = 0
  t.mock.method(Date, 'now', () => clock++ * 5000)
  assert.throws(() => capture.inspectCaptureReadAliases(join(source, 'package/index.js')), /bound exceeded|deadline exceeded/)
})

test('alias rebasing refuses unexpected or foreign pointers without deleting them', t => {
  assert.equal(typeof capture.rebaseCaptureAliases, 'function')
  const { ownedRoot, source } = fixture(t), inventory = inspectCaptureTree(source)
  const input = join(ownedRoot, 'input'), artifact = join(ownedRoot, 'artifact')
  capture.copyCaptureTree(inventory, input, { ownedRoot })
  fs.cpSync(input, artifact, { recursive: true })
  fs.unlinkSync(join(artifact, 'alias'))
  fs.symlinkSync(source, join(artifact, 'alias'))
  assert.throws(() => capture.rebaseCaptureAliases(inventory, input, artifact, { ownedRoot }), /Unexpected alias target/)
  assert.equal(fs.readlinkSync(join(artifact, 'alias')), source)
})
