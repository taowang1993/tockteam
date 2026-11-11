import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash, randomUUID } from 'node:crypto'
import { lstatSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs'
import { createRequire, isBuiltin } from 'node:module'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { setTimeout as delay } from 'node:timers/promises'
import { fingerprintMacBundleFile } from '/Users/taowang/projects/tockteam/scripts/raycast-private-bundle.mjs'
import { captureRosterFixture } from '/Users/taowang/projects/tockteam/scripts/user-raycast-roster-saved-state.mjs'
import { trackOwnedChild, stopOwnedChild, hasOwnedChildRetired } from '/Users/taowang/projects/tockteam/scripts/trusted-raycast-process.mjs'

const repo = '/Users/taowang/projects/tockteam'
const stage = dirname(fileURLToPath(import.meta.url))
const work = dirname(stage)
const head = '9776c0522ff2ea61e8ea258a378a3add864c2d7a'
const before = 'd0375ab430a4c35fd2606fc76fad2de47a1b5063'
const candidate = 'f25c66a94cc73bd803dc31f2edf862e6cdeb0241'
const entry = join(stage, 'restore-entry.mjs')
const observation = join(stage, 'proof-observation.mjs')
const fixtureSetup = join(stage, 'fixture-setup.json')
const sourceBindingPath = join(stage, 'source-binding.json')
const memoryProof = {"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-direct-mac-memory.noindex-TLSH09/mac-memory.node","bytes":68736,"sha256":"aa3eba59685297a74e649f6c46e547af0294bd819cd65cc15cd849e626d158f0","identity":{"dev":"16777234","ino":"576859223","uid":"501","mode":"33152","size":"68736","mtimeNs":"1794373169255092014","ctimeNs":"1794373169263153992"}}

const expectedChanged = [
  'src/user-raycast-bundle-files.ts',
  'src/user-raycast-catalog.ts',
  'src/user-raycast-desktop-menus.ts',
  'src/user-raycast-install.ts',
].sort()
const require = createRequire(join(repo, 'package.json'))
const hash = bytes => createHash('sha256').update(bytes).digest('hex')
const full = stat => Object.fromEntries(['dev', 'ino', 'uid', 'mode', 'size', 'mtimeNs', 'ctimeNs'].map(key => [key, String(stat[key])]))
const pin = path => ({ path, ...fingerprintMacBundleFile(path), identity: full(lstatSync(path, { bigint: true })) })
const check = (path, digest) => {
  const observed = pin(path)
  assert.equal(observed.sha256, digest, path)
  return observed
}
const git = (...args) => execFileSync('/usr/bin/git', [
  '--no-optional-locks', '-C', repo, '-c', 'core.fsmonitor=false', ...args,
], { timeout: 15000, maxBuffer: 8 * 1024 ** 2 })

function checkout() {
  assert.equal(git('rev-parse', 'HEAD').toString().trim(), head)
  assert.equal(git('status', '--porcelain=v1', '--untracked-files=all').length, 0)
}

function guard() {
  assert.equal(realpathSync(stage), stage)
  const stat = lstatSync(stage, { bigint: true })
  assert.deepEqual([stat.dev, stat.ino, stat.uid, stat.mode], [16777234n, 577726521n, 501n, 0o40700n])
}

assert.equal(process.cwd(), repo)
assert.equal(process.execPath, join(repo, '.stage/node-runtime/bin/node'))
assert.equal(process.version, 'v24.20.0')
assert.equal(process.env.TMPDIR, stage)
const [setupSha, observationSha, sourceBindingSha, flag, ...extraArgs] = process.argv.slice(2)
assert.match(setupSha, /^[a-f0-9]{64}$/u)
assert.match(observationSha, /^[a-f0-9]{64}$/u)
assert.match(sourceBindingSha, /^[a-f0-9]{64}$/u)
assert.ok((flag === undefined || flag === '--verify-only') && extraArgs.length === 0)
const verifyOnly = flag === '--verify-only'
guard()
checkout()
assert.deepEqual(pin(memoryProof.path), memoryProof)

const setupPin = check(fixtureSetup, setupSha)
const setup = JSON.parse(readFileSync(fixtureSetup))
assert.equal(setup.head, head)
assert.equal(setup.totals.files, 25415)
assert.equal(setup.totals.directories, 329)
assert.equal(setup.totals.bytes, 3292041188)
assert.equal(setup.totals.symlinks, 0)
const entryPin = check(entry, '7ea670a36346837be6275c5b74ed31fdb6c851df9e35ae7d9ef67e9ce6843cc7')
const observationPin = check(observation, observationSha)
assert.equal(observationSha, observationPin.sha256)
const sourceBindingPin = check(sourceBindingPath, sourceBindingSha)
const sourceBinding = JSON.parse(readFileSync(sourceBindingPath))
assert.equal(sourceBinding.head, head)
assert.deepEqual(sourceBinding.changedClosure, expectedChanged)
assert.deepEqual(sourceBinding.modules.map(row => [row.role, row.revision]), [
  ['baseline', before], ['candidate', candidate],
])
assert.deepEqual(sourceBinding.modules.map(row => row.inputCount), [125, 125])
assert.deepEqual(sourceBinding.signedReceipts.map(row => [row.role, row.revision, row.receipt.sha256]), [
  ['baseline', before, 'efeb8e5e2fc23498448f2f9e255afe8f86e88bc919973db11f14c1d00ab3fc4f'],
  ['candidate', candidate, '37ff9a66ec63d480b80ece366e9292498a5d0c19cf7ff1d1d964396310856535'],
])
const sourceRows = new Map(sourceBinding.compiledSourceBindings.map(rows => [rows[0]?.roleRevision, rows]))
assert.deepEqual([...sourceRows.keys()].sort(), [before, candidate].sort())
const sourceByRole = new Map()
for (const role of [{ name: 'baseline', revision: before }, { name: 'candidate', revision: candidate }]) {
  const rows = sourceRows.get(role.revision)
  assert.equal(rows.length, 83)
  const map = new Map()
  for (const row of rows) {
    assert.equal(row.roleRevision, role.revision)
    assert.ok(!map.has(row.path), row.path)
    map.set(row.path, row.sha256)
  }
  sourceByRole.set(role.name, map)
}
const changedFromBinding = [...sourceByRole.get('baseline')].flatMap(([path, sha]) =>
  sourceByRole.get('candidate').get(path) === sha ? [] : [path]).sort()
assert.deepEqual(changedFromBinding, expectedChanged)

const bindingInputs = [
  check(join(repo, 'scripts/user-raycast-proof-mac-resources.mjs'), '3baf81377b7aab1b2c578555ab143c9362e6c2cf927888cb17f10651933b4bf6'),
  check('/Users/taowang/projects/tockteam/scripts/user-raycast-menu-comparison-observer.mjs', '1a8511a626b7c1c92777a20e14330429b95560336840a3d3be54b1274350983d'),
  check(join(work, 'saved-menu-fixed-live-window-01.mjs'), '92a33fb4c2f91b5b9a49ec45eb0c69e44be6fc495a8b3d20b6cdc3607685f939'),
  ...setup.helperPins.filter(row => /saved-menu-snapshot-(?:resources|system-sampler|port-promises)\.mjs$/u.test(row.path)),
  observationPin,
]
assert.equal(bindingInputs.filter(row => row.path === observation).length, 1)
for (const row of bindingInputs) assert.deepEqual(pin(row.path), row)
const permittedHelpers = new Set([entry, ...bindingInputs.map(row => row.path)])
const compiler = check(join(repo, 'node_modules/.pnpm/@esbuild+darwin-arm64@0.25.12/node_modules/@esbuild/darwin-arm64/bin/esbuild'),
  '3e030ee2aa86ad3c33e5e95ae0e53bb03de40e0da35c9b1180a67de4a497cae5')
const compilerBinding = check(realpathSync(require.resolve('esbuild')), '0d1241812c443111d39475dfc66836003e9ef8b87e54d990dd67df29d20010e1')
process.env.ESBUILD_BINARY_PATH = compiler.path
const childProcess = require('node:child_process'), originalSpawn = childProcess.spawn
let compilerChild, compilerClosed, compilerStatus
childProcess.spawn = function (...args) {
  assert.equal(compilerChild, undefined, 'Only the pinned esbuild service may start')
  assert.equal(realpathSync(args[0]), compiler.path)
  const child = Reflect.apply(originalSpawn, this, args)
  compilerChild = trackOwnedChild(child)
  compilerClosed = new Promise((resolve, reject) => {
    child.once('close', (code, signal) => { compilerStatus = { code, signal }; resolve(compilerStatus) })
    child.once('error', reject)
  })
  return child
}
const esbuild = require(compilerBinding.path)
assert.equal(esbuild.version, '0.25.12')

const modules = []
const sourceCache = new Map()
const getRoleSource = (revision, relativePath) => {
  const cacheKey = revision + ':' + relativePath
  if (!sourceCache.has(cacheKey)) sourceCache.set(cacheKey, git('show', cacheKey))
  return sourceCache.get(cacheKey)
}
try {
  for (const role of [{ name: 'baseline', revision: before }, { name: 'candidate', revision: candidate }]) {
    const sourceDigests = sourceByRole.get(role.name)
    const sources = new Map()
    for (const [relativePath, expectedSha] of sourceDigests) {
      const contents = getRoleSource(role.revision, relativePath)
      assert.equal(hash(contents), expectedSha, `Signed role source mismatch: ${role.name} ${relativePath}`)
      sources.set(join(repo, relativePath), contents)
    }
    const loaded = new Set()
    const root = join(stage, 'tockteam-user-raycast-roster-' + randomUUID() + '.noindex')
    if (!verifyOnly) mkdirSync(root, { mode: 0o700 })
    const outputPath = join(root, 'restore.mjs')
    const built = await esbuild.build({
      absWorkingDir: repo,
      entryPoints: [entry],
      outfile: outputPath,
      bundle: true,
      platform: 'node',
      format: 'esm',
      target: 'node24',
      metafile: true,
      write: false,
      logLevel: 'warning',
      banner: { js: "import { createRequire as requireForProof } from 'node:module'; const require = requireForProof(import.meta.url);" },
      define: { __FIXTURE_OWNER__: JSON.stringify(setup.owner), __EXPECT_PENDING__: 'true', __MAC_MEMORY_PROOF__: JSON.stringify(memoryProof) },
      plugins: [{ name: 'signed-role-source', setup(api) {
        api.onLoad({ filter: /\.(ts|tsx|js|jsx|mjs|cjs)$/ }, args => {
          const absolute = resolve(args.path)
          const contents = sources.get(absolute)
          if (contents) {
            assert.ok(!loaded.has(absolute), `Duplicate role source load: ${absolute}`)
            loaded.add(absolute)
            const extension = absolute.slice(absolute.lastIndexOf('.'))
            const loader = extension === '.ts' ? 'ts' : extension === '.tsx' ? 'tsx' : extension === '.jsx' ? 'jsx' : 'js'
            return { contents, loader, resolveDir: dirname(absolute) }
          }
          if (absolute.startsWith(repo + '/src/') || absolute.startsWith(repo + '/plugins/skins/src/')) {
            throw new Error(`Tracked source is outside source-binding manifest for ${role.name}: ${absolute}`)
          }
        })
      } }],
    })
    assert.deepEqual([...loaded].sort(), [...sources.keys()].sort(), `Source module closure drift for ${role.name}`)
    assert.equal(built.outputFiles.length, 1)
    const output = built.outputFiles[0]
    assert.equal(output.path, outputPath)
    assert.ok(output.contents.length <= 1024 * 1024)
    const graph = Object.values(built.metafile.outputs)
    assert.equal(graph.length, 1)
    assert.ok(graph[0].imports.every(row => row.external && isBuiltin(row.path)))
    const generated = built.metafile.inputs['<define:__FIXTURE_OWNER__>']
    assert.ok(generated && generated.bytes <= 1024 && generated.imports.length === 0)
    const generatedMemory = built.metafile.inputs['<define:__MAC_MEMORY_PROOF__>']
    assert.ok(generatedMemory && generatedMemory.bytes <= 2048 && generatedMemory.imports.length === 0)
    const inputs = Object.keys(built.metafile.inputs).filter(path => !['<define:__FIXTURE_OWNER__>', '<define:__MAC_MEMORY_PROOF__>'].includes(path)).map(path => {
      const absolute = resolve(repo, path)
      assert.equal(realpathSync(absolute), absolute)
      assert.ok(absolute.startsWith(repo + '/src/') || absolute.startsWith(repo + '/node_modules/.pnpm/') ||
        absolute.startsWith(repo + '/plugins/skins/src/') || permittedHelpers.has(absolute), absolute)
      const observed = pin(absolute)
      const relativePath = absolute.startsWith(repo + '/') ? absolute.slice(repo.length + 1) : undefined
      const compiledSource = relativePath ? sources.get(absolute) : undefined
      if (compiledSource) {
        assert.ok(loaded.has(absolute))
        return { ...observed, compiledSourceSha256: hash(compiledSource), compiledSourceBytes: compiledSource.length }
      }
      if (absolute.startsWith(repo + '/src/') || absolute.startsWith(repo + '/plugins/skins/src/')) {
        throw new Error(`Compiled tracked source did not match its signed role: ${role.name} ${absolute}`)
      }
      if (permittedHelpers.has(absolute)) assert.deepEqual(observed, bindingInputs.find(row => row.path === absolute) ?? entryPin)
      return { ...observed, compiledSourceSha256: observed.sha256, compiledSourceBytes: observed.bytes }
    }).sort((left, right) => left.path < right.path ? -1 : left.path > right.path ? 1 : 0)
    assert.equal(inputs.length, 125, `Expected 125 compiled inputs for ${role.name}`)
    if (verifyOnly) {
      modules.push({ role: role.name, revision: role.revision, inputs, module: { bytes: output.contents.length, sha256: hash(output.contents) } })
    } else {
      writeFileSync(outputPath, output.contents, { flag: 'wx', mode: 0o600 })
      writeFileSync(join(root, 'metafile.json'), JSON.stringify(built.metafile) + '\n', { flag: 'wx', mode: 0o600 })
      modules.push({ role: role.name, revision: role.revision, root, module: pin(outputPath), inputs,
        generatedFixtureOwner: generated, generatedMemoryProof: generatedMemory, tree: captureRosterFixture(root) })
    }
  }
} finally {
  try { await esbuild.stop() }
  finally {
    childProcess.spawn = originalSpawn
    if (compilerChild) {
      const timeout = new AbortController()
      try {
        assert.ok(await Promise.race([compilerClosed, delay(5000, undefined, { signal: timeout.signal })]), 'Compiler close deadline expired')
      } finally {
        timeout.abort()
        await stopOwnedChild(compilerChild, 250, false)
        assert.equal(hasOwnedChildRetired(compilerChild), true)
      }
    }
  }
}
assert.ok(compilerChild && compilerStatus)
assert.deepEqual(compilerStatus, { code: 0, signal: null })

assert.deepEqual(modules[0].inputs.map(row => row.path), modules[1].inputs.map(row => row.path))
const changed = modules[0].inputs.filter((row, index) => row.compiledSourceSha256 !== modules[1].inputs[index].compiledSourceSha256)
  .map(row => row.path).sort()
assert.deepEqual(changed, expectedChanged.map(path => join(repo, path)))
for (const row of [setupPin, entryPin, observationPin, sourceBindingPin, memoryProof, ...bindingInputs, compiler, compilerBinding]) {
  assert.deepEqual(pin(row.path), row)
}
checkout()
guard()
const manifest = { head, memoryProof, fixtureSetup: setupPin, entry: entryPin, compiler, compilerBinding,
  compilerCustody: { code: compilerStatus.code, signal: compilerStatus.signal, handleRetired: hasOwnedChildRetired(compilerChild) }, changed, modules }
const reportedModules = modules.map(({ role, root, module, inputs }) => ({ role, root, module, inputs: inputs.length }))
if (verifyOnly) console.log(JSON.stringify({ verifiedInMemory: true, modules: reportedModules, changed }))
else {
  const output = join(stage, 'restore-modules.json')
  writeFileSync(output, JSON.stringify(manifest, null, 2) + '\n', { flag: 'wx', mode: 0o600 })
  console.log(JSON.stringify({ manifest: pin(output), modules: reportedModules, changed }))
}
