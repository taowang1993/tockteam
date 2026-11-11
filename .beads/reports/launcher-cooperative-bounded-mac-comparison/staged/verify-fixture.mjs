import assert from 'node:assert/strict'
import fs from 'node:fs'
import { hash } from 'node:crypto'
import { syncBuiltinESMExports } from 'node:module'
import { basename, dirname, join, sep } from 'node:path'
import { freemem } from 'node:os'
import { performance } from 'node:perf_hooks'

const repo = '/Users/taowang/projects/tockteam', cache = join(repo, '.cache')
const stage = dirname(process.argv[1]), work = dirname(stage)
const [expectedHash, ...extra] = process.argv.slice(2)
assert.match(expectedHash ?? '', /^[0-9a-f]{64}$/u)
assert.equal(extra.length, 0)
assert.equal(process.cwd(), repo)
assert.equal(process.execPath, join(repo, '.stage/node-runtime/bin/node'))
assert.equal(process.version, 'v24.20.0')
assert.equal(process.platform, 'darwin')
assert.equal(process.env.TMPDIR, stage)
const identity = stat => [String(stat.dev), String(stat.ino), String(stat.uid), Number(stat.mode)]
const ownDirectory = path => {
  const stat = fs.lstatSync(path, { bigint: true })
  assert.ok(stat.isDirectory() && stat.uid === BigInt(process.getuid()) && fs.realpathSync(path) === path)
  return stat
}
const stageStat = ownDirectory(stage), cacheStat = ownDirectory(cache)
assert.equal(Number(stageStat.mode) & 0o7777, 0o700)
assert.equal(cacheStat.ino, 2089500n)
const pin = (path, sha, maximum = 65536) => {
  const selected = fs.lstatSync(path, { bigint: true })
  assert.ok(selected.isFile() && selected.nlink === 1n && selected.size <= BigInt(maximum) && fs.realpathSync(path) === path)
  const body = fs.readFileSync(path, { flag: fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW | fs.constants.O_NONBLOCK })
  assert.equal(BigInt(body.length), selected.size)
  assert.equal(hash('sha256', body), sha, path)
  const after = fs.lstatSync(path, { bigint: true })
  assert.deepEqual(identity(after), identity(selected))
  assert.equal(after.ctimeNs, selected.ctimeNs)
  return body
}
const expected = JSON.parse(pin(join(stage, 'roster-inventory.json'), expectedHash, 16 * 1024 * 1024))
const root = expected.root
assert.match(basename(root), /^tockteam-user-raycast-roster-[0-9a-f-]{36}\.noindex$/u)
assert.equal(dirname(root), cache)
assert.deepEqual(identity(ownDirectory(root)), [expected.owner.dev, expected.owner.ino, expected.owner.uid, expected.owner.mode])
const files = new Map(expected.entries.filter(entry => entry.kind === 'file').map(entry => [entry.path, entry]))
assert.equal(files.size, expected.totals.files)

const roster = join(repo, 'scripts/user-raycast-roster-saved-state.mjs')
pin(roster, '0a8a3c904d841ad5e42266d2984c520648fdf60ee4f1411bc8854ed32a702fa0')
const { captureRosterFixture } = await import(roster)
const { binaries } = JSON.parse(pin(join(repo, '.beads/reports/launcher-bulk-policy-full-profile/scope/scope.json'),
  'd1b726c20692952327adc2a64b01c9dd3ecfbffe122ec0aa65afb5f777092db6'))
const gatePath = join(work, 'saved-menu-bulk-policy-profile-addon-gate.mjs')
pin(gatePath, '71178f854340259159522146bf6b5828afaec81a2148a475eb34409b94b97ac9')
pin(join(work, 'saved-menu-snapshot-custody-prepare.mjs'), 'ad7f9a096e7fef4aa9c1aed86ddfbf6794ad9e846bb6c5ff86f077592d784e3b')
assert.equal(binaries.cache.path, join(work, 'descriptor-cache-adapter-runtime-01/adapter.node'))
assert.equal(binaries.cache.sha256, 'ed4457ed0e82d10a511e2a751c1f8bb9aa3d25e3056de62d2c688405b0d56cc4')
const { installBulkPolicyProfileAddonGate } = await import(gatePath)
const gate = installBulkPolicyProfileAddonGate(binaries), applyNoCache = gate.loadCache()
const original = Object.getOwnPropertyDescriptor(fs, 'openSync')
const readFlags = fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW | fs.constants.O_NONBLOCK
let hintedFiles = 0, openedFiles = 0
const before = { free: freemem(), rss: process.memoryUsage.rss() }, started = performance.now()
let observed
try {
  fs.openSync = (path, flags, ...args) => {
    assert.ok(typeof path === 'string' && path.startsWith(root + sep) && flags === readFlags)
    const entry = files.get(path.slice(root.length + 1))
    assert.ok(entry, 'Fixture path is outside the sealed inventory')
    const fd = original.value(path, flags, ...args)
    try {
      const stat = fs.fstatSync(fd, { bigint: true })
      assert.ok(stat.isFile() && stat.nlink === 1n)
      assert.deepEqual(identity(stat), [entry.dev, entry.ino, entry.uid, entry.mode])
      assert.equal(String(stat.ctimeNs), entry.ctimeNs)
      assert.equal(stat.size, BigInt(entry.bytes))
      openedFiles++
      if (entry.bytes >= 1024 ** 2) {
        assert.ok(freemem() >= 512 * 1024 ** 2, 'Host below 512 MiB during fixture verification')
        assert.equal(applyNoCache(fd, stat.dev, stat.ino), undefined)
        hintedFiles++
      }
      return fd
    } catch (error) { fs.closeSync(fd); throw error }
  }
  syncBuiltinESMExports()
  observed = captureRosterFixture(root)
} finally {
  Object.defineProperty(fs, 'openSync', original)
  syncBuiltinESMExports()
}
const after = { free: freemem(), rss: process.memoryUsage.rss() }, elapsedMs = performance.now() - started
assert.deepEqual(observed, expected)
assert.equal(openedFiles, files.size)
assert.equal(hintedFiles, [...files.values()].filter(entry => entry.bytes >= 1024 ** 2).length)
assert.deepEqual(identity(ownDirectory(stage)), identity(stageStat))
gate.ensureCurrent()
assert.deepEqual(gate.snapshot(), { cacheLoads: 1, cacheOpened: true, hashLoads: 0, hashOpened: false, refused: 0 })
console.log(JSON.stringify({ root, inventorySha256: observed.sha256, receiptSha256: expectedHash, totals: observed.totals,
  openedFiles, hintedFiles, before, after, elapsedMs, hooksRestored: true }))
