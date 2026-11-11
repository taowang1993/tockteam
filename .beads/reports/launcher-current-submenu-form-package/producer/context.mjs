import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { lstatSync, readFileSync, realpathSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join, resolve } from 'node:path'
import { fingerprintMacBundleFile } from '/Users/taowang/projects/tockteam/scripts/raycast-private-bundle.mjs'
import { spawnOwnedChild, watchTrackedChild, hasOwnedChildRetired } from '/Users/taowang/projects/tockteam/scripts/trusted-raycast-process.mjs'

export const stage = import.meta.dirname
export const sha = bytes => createHash('sha256').update(bytes).digest('hex')
export const pin = path => ({ path, ...fingerprintMacBundleFile(path) })
export function directory(path) {
  const value = lstatSync(path)
  assert.ok(value.isDirectory() && !value.isSymbolicLink() && value.uid === process.getuid() && !(value.mode & 0o022), path)
  assert.equal(realpathSync(path), path)
  return { dev: value.dev, ino: value.ino, uid: value.uid, mode: value.mode }
}
export function absent(path) { assert.throws(() => lstatSync(path), { code: 'ENOENT' }, path) }
export function save(path, value) {
  writeFileSync(path, JSON.stringify(value, null, 2) + '\n', { flag: 'wx', mode: 0o600, flush: true })
  return pin(path)
}
export function loadSpec(path, digest) {
  assert.equal(path, join(stage, 'spec.json'))
  assert.match(digest ?? '', /^[a-f0-9]{64}$/u)
  assert.equal(pin(path).sha256, digest)
  const spec = JSON.parse(readFileSync(path, 'utf8'))
  assert.deepEqual(directory(stage), spec.stageIdentity)
  assert.equal(directory(stage).mode & 0o777, 0o700)
  assert.equal(process.execPath, spec.node.path)
  assert.equal(process.cwd(), spec.repo)
  assert.equal(process.env.HOME, spec.home)
  assert.deepEqual([process.platform, process.arch], ['darwin', 'arm64'])
  assert.deepEqual(pin(spec.node.path), spec.node)
  for (const input of spec.inputs) assert.deepEqual(pin(input.path), input)
  return spec
}
export const git = (spec, ...args) => execFileSync('/usr/bin/git', ['--no-optional-locks', '-C', spec.repo, ...args], {
  cwd: spec.repo, timeout: 15000, maxBuffer: 16 * 1024 ** 2,
}).toString().trim()
export const gitFile = (spec, revision, path) => execFileSync('/usr/bin/git', ['--no-optional-locks', '-C', spec.repo, 'show', revision + ':' + path], {
  cwd: spec.repo, timeout: 15000, maxBuffer: 16 * 1024 ** 2,
})
export function checkSource(spec) {
  assert.equal(git(spec, 'rev-parse', 'HEAD'), spec.revision)
  assert.equal(git(spec, 'status', '--porcelain=v1', '--untracked-files=all'), '')
  const changed = git(spec, 'diff', '--name-only', spec.baseRevision, spec.revision, '--', 'src', 'plugins', 'assets', 'vendor', 'package.json', 'pnpm-lock.yaml').split('\n').filter(Boolean)
  assert.deepEqual(changed, spec.productChanges)
  for (const input of spec.inputs) assert.deepEqual(pin(input.path), input)
}
export function security() {
  const rows = execFileSync('/bin/ps', ['-axo', 'comm='], { timeout: 10000, maxBuffer: 4 * 1024 ** 2, encoding: 'utf8' })
  assert.ok(!rows.split('\n').some(row => /(?:^|\/)SecurityAgent$/u.test(row.trim())), 'Stop and investigate SecurityAgent')
}
export async function owned(command, args, work, label, guard, timeout = 120000) {
  guard()
  const child = spawnOwnedChild(command, args, { cwd: work, detached: true, shell: false, stdio: ['ignore', 'pipe', 'pipe'] })
  const retire = watchTrackedChild(child), output = { stdout: '', stderr: '' }
  let timer, tick, status, bytes = 0
  const closed = new Promise((resolveClose, reject) => {
    child.once('close', (code, signal) => resolveClose({ code, signal }))
    child.once('error', reject)
  })
  const hazard = new Promise((_, reject) => {
    timer = setTimeout(() => reject(Error(label + ' timed out')), timeout)
    tick = setInterval(() => { try { guard() } catch (error) { reject(error) } }, 750)
    for (const key of ['stdout', 'stderr']) child[key].on('data', chunk => {
      bytes += chunk.length
      if (bytes > 65536) reject(Error(label + ' output exceeded 64 KiB'))
      else output[key] += chunk.toString()
    })
  })
  try { status = await Promise.race([closed, hazard]) }
  finally { clearTimeout(timer); clearInterval(tick); await retire() }
  assert.equal(hasOwnedChildRetired(child, { group: true }), true, label)
  assert.deepEqual(status, { code: 0, signal: null }, output.stderr)
  guard()
  return { command, args, label, pid: child.pid, ...status, ...output, groupRetired: true }
}
export function archiveReader(spec, app, expectedArchive) {
  const path = join(app, 'Contents/Resources/app.asar')
  assert.deepEqual(fingerprintMacBundleFile(path), expectedArchive)
  const bytes = readFileSync(path), headerSize = bytes.readUInt32LE(4), jsonSize = bytes.readUInt32LE(12), dataStart = 8 + headerSize
  assert.ok(headerSize >= 8 && jsonSize <= headerSize - 8 && dataStart <= bytes.length)
  const headerString = bytes.subarray(16, 16 + jsonSize).toString('utf8')
  const header = JSON.parse(headerString), members = new Map()
  const walk = (tree, prefix = '') => {
    for (const [name, entry] of Object.entries(tree)) {
      assert.ok(name && !name.includes('/') && !name.includes('\\') && name !== '.' && name !== '..' && !Object.hasOwn(entry, 'link'))
      const member = prefix + name
      if (entry.files) { const { files, ...attributes } = entry; members.set(member, { directory: true, ...attributes }); walk(files, member + '/') }
      else members.set(member, entry)
    }
  }
  walk(header.files)
  const read = member => {
    const entry = members.get(member)
    assert.ok(entry && !entry.directory, member)
    let result
    if (entry.unpacked) {
      const sidecar = path + '.unpacked/' + member
      assert.deepEqual(fingerprintMacBundleFile(sidecar), { bytes: entry.size, sha256: entry.integrity.hash })
      result = readFileSync(sidecar)
    } else {
      const offset = dataStart + Number(entry.offset)
      assert.ok(Number.isSafeInteger(offset) && offset >= dataStart && offset + entry.size <= bytes.length, member)
      result = bytes.subarray(offset, offset + entry.size)
    }
    assert.equal(result.length, entry.size)
    assert.deepEqual(integrity(result), entry.integrity, member)
    return result
  }
  return { path, bytes, header, headerString, headerSize, dataStart, members, read }
}
export function integrity(bytes) {
  const blockSize = 4 * 1024 ** 2, blocks = []
  for (let index = 0; index <= bytes.length; index += blockSize) blocks.push(sha(bytes.subarray(index, index + blockSize)))
  return { algorithm: 'SHA256', hash: sha(bytes), blockSize, blocks }
}
export function baseReceipt(spec) {
  assert.deepEqual(pin(spec.base.path), spec.base)
  const base = JSON.parse(readFileSync(spec.base.path, 'utf8'))
  assert.deepEqual([base.sourceRevision, base.signatureVerified, base.adHoc, base.installed, base.launched], [spec.baseRevision, true, true, false, false])
  return base
}
export function asarTools(spec) {
  const require = createRequire(import.meta.url), lib = join(spec.repo, 'node_modules/.pnpm/@electron+asar@3.4.1/node_modules/@electron/asar/lib')
  return { asar: require(join(lib, 'asar.js')), Pickle: require(join(lib, 'pickle.js')).Pickle }
}
