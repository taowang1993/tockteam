import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { chmodSync, existsSync, lstatSync, mkdtempSync, readFileSync, realpathSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

const repo = '/Users/taowang/projects/tockteam'
const work = '/Users/taowang/Documents/Codex/2026-10-31/read/work'
const preflightPath = join(work, 'current-compatibility-package-v3-pre-owner-check.json')
const locatorPath = join(work, 'current-compatibility-package-v3-root.json')
const sha = bytes => createHash('sha256').update(bytes).digest('hex')
const pin = (path, label = path) => {
  const stat = lstatSync(path)
  assert.ok(stat.isFile() && !stat.isSymbolicLink())
  const bytes = readFileSync(path)
  return { path: label, bytes: bytes.length, sha256: sha(bytes), mode: stat.mode }
}
for (const key of ['NODE_OPTIONS', 'NODE_PATH', 'ELECTRON_RUN_AS_NODE']) assert.equal(process.env[key], undefined)
assert.equal(process.cwd(), repo)
assert.equal(process.version, 'v24.20.0'); assert.equal(process.platform, 'darwin'); assert.equal(process.arch, 'arm64')
const node = join(repo, '.stage/node-runtime/bin/node')
assert.equal(realpathSync(process.execPath), realpathSync(node))
assert.equal(pin(node).sha256, '9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a')
assert.equal(process.argv.length, 3); assert.match(process.argv[2], /^[0-9a-f]{64}$/u)
assert.equal(existsSync(locatorPath), false)
const preflightPin = pin(preflightPath)
assert.equal(preflightPin.sha256, process.argv[2], 'Root must supply the exact successful pre-owner receipt hash')
const preflightStat = lstatSync(preflightPath)
assert.equal(preflightStat.uid, process.getuid()); assert.equal(preflightStat.mode & 0o777, 0o600)
const preflight = JSON.parse(readFileSync(preflightPath))
assert.equal(preflight.baselineRawSha256, '31ff7d3dc38a4b2bd98d58fae2ce882e77bcbd1afcbe5ce618698dae6c8d6035')
assert.equal(preflight.distBaselineMatched, true); assert.equal(preflight.completeStageBaselineMatched, true)
assert.equal(preflight.declaredSourcePinsChecked, 1057)
assert.equal(preflight.ownerCreated, false); assert.equal(preflight.packageExecuted, false)
assert.ok(Array.isArray(preflight.proofPins) && preflight.proofPins.length >= 10)
for (const value of preflight.proofPins) assert.deepEqual(pin(value.path), value)
assert.deepEqual(pin(node, '.stage/node-runtime/bin/node'), preflight.node)
const creatorPin = pin(import.meta.filename)
const git = (...args) => execFileSync('git', args, { cwd: repo, encoding: 'utf8' }).trim()
const head = git('rev-parse', 'HEAD')
assert.equal(head, preflight.head)
assert.equal(git('status', '--porcelain', '--untracked-files=all'), '')
const cache = join(repo, '.cache'), cacheStat = lstatSync(cache)
assert.ok(cacheStat.isDirectory() && !cacheStat.isSymbolicLink() && cacheStat.uid === process.getuid())
assert.equal(realpathSync(cache), cache)
const root = mkdtempSync(join(cache, 'raycast-reconciled-package.noindex-'))
chmodSync(root, 0o700)
const stat = lstatSync(root)
assert.equal(realpathSync(root), root); assert.equal(dirname(root), cache)
assert.ok(stat.isDirectory() && !stat.isSymbolicLink() && stat.uid === process.getuid() && (stat.mode & 0o777) === 0o700)
console.log(JSON.stringify({ phase: 'fresh-owner-directory-created', work: root, dev: stat.dev, ino: stat.ino, uid: stat.uid }))
const owner = { head, sourceHead: 'e78fb59dd37f3c8fab007af59a57cff6dcfd633f', sourceBuildHead: preflight.sourceBuildHead,
  createdAt: new Date().toISOString(), dev: stat.dev, ino: stat.ino, uid: stat.uid,
  preflight: preflightPin, creator: creatorPin,
  tools: preflight.proofPins.filter(row => /(?:package-v3-(?:driver|supervisor)|build-process-custody|package-projection)\.mjs$/u.test(row.path)) }
assert.equal(owner.tools.length, 4)
const ownerPath = join(root, 'owner.json'), ownerBytes = Buffer.from(JSON.stringify(owner, null, 2) + '\n')
writeFileSync(ownerPath, ownerBytes, { flag: 'wx', mode: 0o600 })
assert.deepEqual(readFileSync(ownerPath), ownerBytes)
for (const value of preflight.proofPins) assert.deepEqual(pin(value.path), value)
assert.deepEqual(pin(preflightPath), preflightPin); assert.deepEqual(pin(import.meta.filename), creatorPin)
assert.equal(git('rev-parse', 'HEAD'), head); assert.equal(git('status', '--porcelain', '--untracked-files=all'), '')
const locator = { work: root, head, sourceHead: owner.sourceHead, sourceBuildHead: owner.sourceBuildHead,
  owner: pin(ownerPath), preflight: preflightPin, creator: creatorPin, dev: stat.dev, ino: stat.ino, uid: stat.uid,
  ownerCreated: true, processCensus: false, phaseStarted: false, packageExecuted: false, appLaunched: false }
writeFileSync(locatorPath, JSON.stringify(locator, null, 2) + '\n', { flag: 'wx', mode: 0o600 })
assert.deepEqual(JSON.parse(readFileSync(locatorPath)), locator)
console.log(JSON.stringify(locator, null, 2))
