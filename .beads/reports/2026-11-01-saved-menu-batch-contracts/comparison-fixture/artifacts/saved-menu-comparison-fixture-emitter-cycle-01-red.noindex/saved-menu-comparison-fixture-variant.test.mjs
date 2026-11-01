import assert from 'node:assert/strict'
import { createHash, randomUUID } from 'node:crypto'
import { chmodSync, lstatSync, mkdirSync, readFileSync, readdirSync, realpathSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'
import { test } from 'node:test'
import { emitFixtureVariant } from './saved-menu-comparison-fixture-variant.mjs'
import { captureRosterFixture, removeRosterFixture } from '/Users/taowang/projects/tockteam/scripts/user-raycast-roster-saved-state.mjs'

const repoRoot = '/Users/taowang/projects/tockteam'
const workBase = fileURLToPath(new URL('.', import.meta.url))
const benchmarkPath = join(repoRoot, 'scripts/user-raycast-roster-benchmark.mjs')
const helperPath = join(repoRoot, 'scripts/user-raycast-roster-saved-state.mjs')
const nodePath = '/Users/taowang/projects/tockteam/.stage/node-runtime/bin/node'
const benchmarkSha = '0c7ebecc74938d83bd8f530bfb1b795fab3f11eed5b50439265272510a272bd9'
const helperSha = '0a8a3c904d841ad5e42266d2984c520648fdf60ee4f1411bc8854ed32a702fa0'
const selectors = [
  ['constants', '  const MAX_BUNDLE_BYTES = ', '  const createdRoot = '],
  ['generator', '  const manifestBytes = ', '  const scanOwnedTree = '],
  ['recipe', '    const smoke = mode.startsWith(', '    const search = createUserRaycastLauncherSearch('],
]
const hash = bytes => createHash('sha256').update(bytes).digest('hex')
const count = (text, needle) => text.split(needle).length - 1

function sourceBlock(source, start, end) {
  assert.equal(count(source, start), 1, `unique source start marker: ${start}`)
  assert.equal(count(source, end), 1, `unique source end marker: ${end}`)
  const from = source.indexOf(start)
  const to = source.indexOf(end, from)
  assert.ok(to > from)
  return source.slice(from, to)
}

function makeFixture(t) {
  const root = join(workBase, `tockteam-user-raycast-roster-${randomUUID()}.noindex`)
  t.diagnostic(JSON.stringify({ event: 'fixture-variant-root-planned', root }))
  return { root, attempted: false, acknowledged: false, identity: null }
}

function createFixture(t, state) {
  state.attempted = true
  mkdirSync(state.root, { mode: 0o700 })
  state.acknowledged = true
  chmodSync(state.root, 0o700)
  const stat = lstatSync(state.root)
  assert.ok(stat.isDirectory() && !stat.isSymbolicLink() && stat.uid === process.getuid() && (stat.mode & 0o777) === 0o700)
  assert.equal(realpathSync(state.root), state.root)
  state.identity = { path: state.root, dev: stat.dev, ino: stat.ino, uid: stat.uid, mode: stat.mode }
  t.diagnostic(JSON.stringify({ event: 'fixture-variant-root-created', identity: state.identity }))
}

function sealFixture(root) {
  const receipt = captureRosterFixture(root)
  assert.ok(receipt.totals.bytes <= 1024 * 1024)
  return receipt
}

function cleanupFixture(t, state, receipt) {
  if (receipt) {
    assert.deepEqual(captureRosterFixture(state.root), receipt, 'The complete pre-fault fixture receipt still matches')
    const cleanup = removeRosterFixture(state.root, receipt)
    assert.equal(cleanup.removed, true)
    t.diagnostic(JSON.stringify({ event: 'fixture-variant-root-cleanup', removed: true, bytes: receipt.totals.bytes }))
  } else if (state.attempted) {
    t.diagnostic(JSON.stringify({ event: 'fixture-variant-root-preserved', root: state.root, acknowledged: state.acknowledged, identity: state.identity ?? null, completeReceipt: false }))
  }
}

test('the emitter reproduces the pinned source blocks as a deterministic parseable module', t => {
  const fixture = makeFixture(t)
  let receipt
  try {
    createFixture(t, fixture)
    const firstDir = join(fixture.root, 'first-output')
    const secondDir = join(fixture.root, 'second-output')
    for (const directory of [firstDir, secondDir]) { mkdirSync(directory, { mode: 0o700 }); chmodSync(directory, 0o700) }
    const first = emitFixtureVariant({ directory: firstDir })
    const second = emitFixtureVariant({ directory: secondDir })
    receipt = sealFixture(fixture.root)

    const benchmarkBytes = readFileSync(benchmarkPath)
    const helperBytes = readFileSync(helperPath)
    const benchmark = benchmarkBytes.toString('utf8')
    assert.equal(hash(benchmarkBytes), benchmarkSha)
    assert.equal(hash(helperBytes), helperSha)
    assert.equal(Buffer.from(benchmark, 'utf8').equals(benchmarkBytes), true)
    const expectedBlocks = Object.fromEntries(selectors.map(([name, start, end]) => [name, sourceBlock(benchmark, start, end)]))

    for (const variant of [first, second]) {
      assert.ok(variant && typeof variant === 'object')
      assert.equal(variant.directory, variant === first ? firstDir : secondDir)
      assert.equal(variant.modulePath, join(variant.directory, 'saved-menu-full-fixture.mjs'))
      assert.deepEqual(variant.blocks, expectedBlocks)
      assert.ok(variant.transformation)
      assert.deepEqual(readdirSync(variant.directory), ['saved-menu-full-fixture.mjs'])
      const moduleBytes = readFileSync(variant.modulePath)
      const moduleSource = moduleBytes.toString('utf8')
      assert.ok(moduleBytes.length <= 65536)
      assert.equal(hash(moduleBytes), variant.modulePin.sha256)
      assert.deepEqual(variant.modulePin, { path: variant.modulePath, bytes: moduleBytes.length, sha256: hash(moduleBytes) })
      assert.deepEqual(variant.sourcePin, { path: benchmarkPath, bytes: benchmarkBytes.length, sha256: benchmarkSha })
      assert.deepEqual(variant.helperPin, { path: helperPath, bytes: helperBytes.length, sha256: helperSha })
      for (const [name, block] of Object.entries(expectedBlocks)) assert.equal(count(moduleSource, block), 1, `${name} source block appears once`)
      assert.match(moduleSource, /export\s+async\s+function\s+createFullSavedMenuFixture\b/u)
      assert.match(moduleSource, /const mode = '--max-capacity-saved-menus'/u)
      assert.equal(count(moduleSource, 'createFullSavedMenuFixture'), 1, 'The builder is declared without an automatic invocation')
      assert.match(moduleSource, /\bfrom\s+['"][^'"]*user-raycast-roster-saved-state\.mjs['"]/u)
      assert.doesNotMatch(moduleSource, /process\.argv/u)
      assert.doesNotMatch(moduleSource, /\bfrom\s+['"][^'"]*user-raycast-roster-benchmark\.mjs['"]/u)

      const home = process.env.HOME
      assert.equal(typeof home, 'string')
      const result = spawnSync(nodePath, ['--check', variant.modulePath], {
        cwd: workBase,
        encoding: 'utf8',
        timeout: 5000,
        maxBuffer: 65536,
        env: { PATH: '/usr/bin:/bin', HOME: home, TMPDIR: variant.directory, TMP: variant.directory, TEMP: variant.directory,
          NODE_DISABLE_COMPILE_CACHE: '1', LANG: 'C', LC_ALL: 'C' },
      })
      assert.equal(result.error, undefined)
      assert.equal(result.status, 0, result.stderr)
      assert.equal(result.signal, null)
      assert.equal(result.stdout, '')
      assert.equal(result.stderr, '')
    }
    assert.deepEqual(readFileSync(first.modulePath), readFileSync(second.modulePath), 'Independent output directories emit identical bytes')
    assert.equal(first.modulePin.sha256, second.modulePin.sha256)
    t.diagnostic(JSON.stringify({ event: 'fixture-variant-emitter-contract', moduleBytes: first.modulePin.bytes,
      moduleSha256: first.modulePin.sha256, sourceSha256: first.sourcePin.sha256, helperSha256: first.helperPin.sha256,
      parseOnlyChecks: 2, fullFixtureCreated: false }))
  } finally { cleanupFixture(t, fixture, receipt) }
})

test('a nonempty output directory is rejected without changing its receipt-pinned marker', t => {
  const fixture = makeFixture(t)
  let receipt
  try {
    createFixture(t, fixture)
    const directory = join(fixture.root, 'nonempty-output')
    mkdirSync(directory, { mode: 0o700 }); chmodSync(directory, 0o700)
    const markerPath = join(directory, 'known-marker.txt')
    const marker = Buffer.from('existing private marker\n')
    writeFileSync(markerPath, marker, { flag: 'wx', mode: 0o600 })
    receipt = sealFixture(fixture.root)
    assert.throws(() => emitFixtureVariant({ directory }), Error)
    assert.deepEqual(captureRosterFixture(fixture.root), receipt)
    assert.deepEqual(readFileSync(markerPath), marker)
    assert.deepEqual(readdirSync(directory), ['known-marker.txt'])
  } finally { cleanupFixture(t, fixture, receipt) }
})

test('a directory outside the chat work base is rejected without repo writes', t => {
  const fixture = makeFixture(t)
  let receipt
  try {
    createFixture(t, fixture)
    receipt = sealFixture(fixture.root)
    assert.throws(() => emitFixtureVariant({ directory: repoRoot }), Error)
    assert.deepEqual(captureRosterFixture(fixture.root), receipt)
    assert.equal(realpathSync(repoRoot), repoRoot)
  } finally { cleanupFixture(t, fixture, receipt) }
})
