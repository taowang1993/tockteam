import assert from 'node:assert/strict'
import { createHash, randomUUID } from 'node:crypto'
import { closeSync, constants, fstatSync, lstatSync, mkdirSync, openSync, readFileSync, readSync, realpathSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { basename, dirname, isAbsolute, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { runInNewContext } from 'node:vm'
import { digestFiles, readSavedMenuBundles } from '/Users/taowang/projects/tockteam/src/user-raycast-bundle-files.ts'
import { captureRosterFixture, removeRosterFixture } from '/Users/taowang/projects/tockteam/scripts/user-raycast-roster-saved-state.mjs'

const repo = '/Users/taowang/projects/tockteam', buildRoot = dirname(fileURLToPath(import.meta.url))
const sha = bytes => createHash('sha256').update(bytes).digest('hex')
const directory = path => {
  const stat = lstatSync(path, { bigint: true })
  assert.ok(stat.isDirectory() && stat.uid === BigInt(process.getuid()))
  return [stat.dev, stat.ino, stat.uid, stat.mode].map(String)
}
assert.equal(process.cwd(), repo)
assert.equal(process.version, 'v24.20.0')
assert.equal(process.platform, 'darwin')
assert.equal(process.arch, 'arm64')
assert.equal(process.type, undefined)
assert.equal(process.argv.length, 3)
const role = process.argv[2]
assert.ok(role === 'legacy' || role === 'current')
assert.equal(process.env.TMPDIR, buildRoot)
const assertBuildRoot = () => assert.deepEqual(directory(buildRoot), ['16777234', '540754872', '501', '16832'])
assertBuildRoot()
assert.equal(realpathSync(buildRoot), buildRoot)
const main = join(buildRoot, 'main.js')
const old = join(repo, '.cache/raycast-private-mac-package.noindex-D4C1d0/output/mac-arm64/TockTeam Desktop.app/Contents/Resources/app.asar.unpacked/dist/user-raycast/menu-native.node')
const addon = '/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-saved-menu-overlap-native.noindex-x1o0a7/dist/menu-native.node'
const pins = new Map([
  [main, '6376b30f608e82f6263c0cbc2460a8df999abccbfde864ca870a6518f81ea1e6'],
  [old, 'd1029e2eab3fce28770d88a53be8b8dc63289caaaa31436496ceb5b69ad4fc2f'],
  [addon, '52313c56c766fd3904d9b777b0989779273ec5841ac34a488d512f561ff7479d'],
  [join(repo, 'src/user-raycast-bundle-files.ts'), '0f139b3b8b169b44bced687e210ae3ed0f7e8afc7d8b424a8bc79c9d8c2caf93'],
])
const checkPins = () => {
  for (const [path, expected] of pins) {
    assert.equal(realpathSync(path), path)
    const stat = lstatSync(path)
    assert.ok(stat.isFile() && stat.nlink === 1 && stat.size <= 8 * 1024 * 1024)
    assert.equal(sha(readFileSync(path)), expected)
  }
}
checkPins()
const require = createRequire(join(repo, 'package.json')), ts = require('typescript')
const compiled = readFileSync(main, 'utf8')
const parsed = ts.createSourceFile(main, compiled, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS)
assert.ok(compiled.includes('readSavedMenuBatch: (jobs) => process.platform === "darwin" ? readUserRaycastMacMenuBatch(menuNativePath, jobs) : void 0'))
const functions = ['assertMacMenuPath', 'loadMacMenu', 'readUserRaycastMacMenuBatch'].map(name => {
  const matches = parsed.statements.filter(node => ts.isFunctionDeclaration(node) && node.name?.text === name)
  assert.equal(matches.length, 1)
  return matches[0].getText(parsed)
})
const code = functions.join('\n')
assert.equal(code.split('import.meta.url').length, 2)
function binding(path, processType = 'browser', substitute) {
  const loads = []
  const mainUrl = pathToFileURL(main).href
  const reader = runInNewContext(code.replace('import.meta.url', 'compiledMainUrl') + '\nreadUserRaycastMacMenuBatch', {
    process: Object.freeze({ platform: 'darwin', type: processType }), Error, compiledMainUrl: mainUrl,
    lstatSync24: lstatSync, isAbsolute27: isAbsolute, basename11: basename,
    createRequire2(url) {
      assert.equal(url, mainUrl)
      return requested => {
        assert.equal(requested, path)
        loads.push(requested)
        return substitute ?? createRequire(url)(requested)
      }
    },
  }, { timeout: 1000, filename: 'saved-menu-main-binding.js' })
  return { loads, read: jobs => reader(path, jobs) }
}
const refused = binding(addon, 'renderer')
assert.throws(() => refused.read([]), /require macOS Desktop Main/u)
assert.equal(refused.loads.length, 0)
let getterInvoked = false, fallbackInvoked = false
const unsafeBridge = { abiVersion: 6, create() {}, readSavedMenuBatch() { fallbackInvoked = true } }
Object.defineProperty(unsafeBridge, 'startSavedMenuBatch', { get() { getterInvoked = true } })
assert.throws(() => binding(addon, 'browser', unsafeBridge).read([]), /reader is unavailable/u)
assert.deepEqual([getterInvoked, fallbackInvoked], [false, false])
const fixture = join(buildRoot, 'tockteam-user-raycast-roster-' + randomUUID() + '.noindex')
mkdirSync(fixture, { mode: 0o700 })
const owner = directory(fixture), knownDirs = new Map([['', owner]]), knownFiles = new Map()
const key = path => path.slice(fixture.length + 1)
const identity = stat => [stat.dev, stat.ino, stat.uid, stat.mode].map(String)
function writeFixture(path, bytes, expected) {
  assertBuildRoot()
  assert.deepEqual(directory(fixture), owner)
  assert.deepEqual(directory(dirname(path)), knownDirs.get(key(dirname(path))))
  const fd = openSync(path, expected ? constants.O_RDWR | constants.O_NOFOLLOW : 'wx', 0o600)
  try {
    const before = fstatSync(fd, { bigint: true })
    assert.ok(before.isFile() && before.nlink === 1n)
    if (expected) {
      assert.deepEqual(identity(before), expected.identity)
      assert.equal(before.size, BigInt(bytes.length))
      const previous = Buffer.alloc(bytes.length)
      assert.equal(readSync(fd, previous, 0, previous.length, 0), previous.length)
      assert.equal(sha(previous), expected.sha256)
      assert.deepEqual(identity(lstatSync(path, { bigint: true })), expected.identity)
    } else {
      assert.equal(before.size, 0n)
      knownFiles.set(key(path), { identity: identity(before), sha256: sha('') })
    }
    try { writeFileSync(fd, bytes) }
    finally {
      const after = fstatSync(fd, { bigint: true })
      assert.deepEqual(identity(after), identity(before))
      assert.ok(after.size <= BigInt(bytes.length))
      knownFiles.set(key(path), { identity: identity(after), sha256: sha(bytes.subarray(0, Number(after.size))) })
    }
  } finally { closeSync(fd) }
}
const rows = []
const icon = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+Xq9sAAAAASUVORK5CYII=', 'base64')
const inert = Buffer.from('throw Error("This Fixture Is Inert")')
let removed
try {
  const directories = [], digests = []
  for (let index = 0; index < 10; index++) {
    const folder = join(fixture, 'bundle-' + index)
    assert.deepEqual(directory(fixture), owner)
    mkdirSync(folder, { mode: 0o700 })
    knownDirs.set(key(folder), directory(folder))
    directories.push(folder)
    const files = new Map([['package.json', Buffer.from(JSON.stringify({ name: 'bundle-' + index }))], ['icon.png', icon], ['run.js', inert]])
    digests.push(digestFiles(files))
    files.set('selection.json', Buffer.from(JSON.stringify({ command: 'run', digest: digests.at(-1) })))
    for (const [name, bytes] of files) writeFixture(join(folder, name), bytes)
  }
  const scenarios = role === 'legacy' ? ['older-grouped'] : ['current-start', 'current-late-edit']
  for (const kind of scenarios) {
    const current = kind !== 'older-grouped', actual = binding(current ? addon : old)
    const groups = [], joins = [], revisions = []
    let earlier
    const outputs = readSavedMenuBundles(directories, jobs => {
      groups.push(jobs.length)
      const index = groups.length
      if (index === 1) earlier = jobs[0][1].find(([path]) => basename(path) === 'run.js')[0]
      const value = actual.read(jobs)
      assert.equal(typeof value === 'function', current)
      const checked = result => {
        const verify = Object.getOwnPropertyDescriptor(result, 'verifyRevisions').value
        assert.equal(typeof verify, 'function')
        Object.defineProperty(result, 'verifyRevisions', { value() {
          const verdicts = verify()
          revisions.push(...verdicts)
          return verdicts
        } })
        return result
      }
      if (!current) return checked(value)
      return () => {
        joins.push(index)
        const result = value()
        assert.throws(() => value(), /already finished/u)
        if (kind === 'current-late-edit' && index === 2) {
          assert.equal(earlier, join(directories[0], 'run.js'))
          const bytes = Buffer.from(inert); bytes[0] ^= 1
          writeFixture(earlier, bytes, knownFiles.get(key(earlier)))
        }
        return checked(result)
      }
    })
    assert.deepEqual(groups, [8, 2])
    assert.deepEqual(joins, current ? [1, 2] : [])
    assert.equal(actual.loads.length, 2)
    const edited = kind === 'current-late-edit'
    assert.deepEqual(revisions, digests.map((_, index) => index > 0 || !edited))
    assert.deepEqual(outputs.map(result => result?.digest), digests.map((digest, index) => !index && edited ? undefined : digest))
    rows.push({ kind, groups, joins, revisions, verifiedBundleCount: outputs.filter(Boolean).length, addonLoads: actual.loads.length })
  }
} finally {
  assertBuildRoot()
  const receipt = captureRosterFixture(fixture)
  assert.equal(receipt.entries.length, knownDirs.size + knownFiles.size)
  for (const entry of receipt.entries) {
    const actual = [entry.dev, entry.ino, entry.uid, String(entry.mode)]
    if (entry.kind === 'directory') assert.deepEqual(actual, knownDirs.get(entry.path))
    else {
      const expected = knownFiles.get(entry.path)
      assert.deepEqual(actual, expected.identity)
      assert.equal(entry.sha256, expected.sha256)
    }
  }
  removed = removeRosterFixture(fixture, receipt)
  assert.throws(() => lstatSync(fixture), { code: 'ENOENT' })
}
checkPins()
assertBuildRoot()
const result = { main, addon, role, pins: [...pins], fixture, rows, removed, rendererRefused: true, accessorRefused: true, appStarted: false }
writeFileSync(join(buildRoot, 'binding-' + role + '.json'), JSON.stringify(result, null, 2) + '\n', { flag: 'wx', mode: 0o600 })
console.log(JSON.stringify(result))
