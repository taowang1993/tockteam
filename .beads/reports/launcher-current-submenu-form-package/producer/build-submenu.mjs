import assert from 'node:assert/strict'
import { existsSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { basename, dirname, join, relative, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { trackOwnedChild, stopOwnedChild, hasOwnedChildRetired } from '/Users/taowang/projects/tockteam/scripts/trusted-raycast-process.mjs'
import { resolveProductVersion } from '/Users/taowang/projects/tockteam/src/version.ts'
import { buildTailwindCss } from '/Users/taowang/projects/tockteam/scripts/tailwind.mjs'
import { stage, sha, pin, absent, save, loadSpec, checkSource, gitFile, baseReceipt, archiveReader } from './context.mjs'
import { collectTailwindInputs, cssObserver } from './tailwind-custody.mjs'

const [specPath, specSHA, ...extra] = process.argv.slice(2)
assert.deepEqual(extra, [])
const spec = loadSpec(specPath, specSHA)
checkSource(spec)
const output = join(stage, 'compiled'), diagnostics = join(stage, 'diagnostics'), baselineSources = join(stage, 'baseline-css')
for (const path of [output, diagnostics, baselineSources, join(stage, 'package-input.json')]) absent(path)
const base = baseReceipt(spec), archive = archiveReader(spec, base.privateApp, base.inspection.archive)
assert.equal(archive.members.has('dist/main.js.map'), false)
assert.equal(archive.members.get('dist/launcher.js.map')?.unpacked, undefined)
const oldSources = new Map(spec.productChanges.map(path => [join(spec.repo, path), gitFile(spec, spec.baseRevision, path)]))
const baselinePlugin = { name: 'signed-f25-source-closure', setup(build) {
  build.onLoad({ filter: /\.ts$/ }, args => {
    const contents = oldSources.get(resolve(args.path))
    if (contents) return { contents, loader: 'ts', resolveDir: dirname(args.path) }
  })
} }
const require = createRequire(join(spec.repo, 'scripts/user-raycast-build.mjs'))
const parserEntry = require.resolve('fast-xml-parser')
let parserDirectory = dirname(parserEntry)
while (!existsSync(join(parserDirectory, 'package.json')) || JSON.parse(readFileSync(join(parserDirectory, 'package.json'), 'utf8')).name !== 'fast-xml-parser') {
  assert.notEqual(dirname(parserDirectory), parserDirectory)
  parserDirectory = dirname(parserDirectory)
}
const parserMetadata = JSON.parse(readFileSync(join(parserDirectory, 'package.json'), 'utf8'))
// Production import.meta.resolve selects the source ESM export, whereas require.resolve selects its opaque CJS prebundle.
assert.equal(parserMetadata.exports['.'].import.default, './src/fxp.js')
const xml = join(parserDirectory, parserMetadata.exports['.'].import.default), parserRequire = createRequire(xml)
const aliases = { 'fast-xml-parser': xml, ...Object.fromEntries(Object.keys(parserMetadata.dependencies).map(name => [name, parserRequire.resolve(name)])) }
const jobs = [
  { member: 'dist/main.js', entry: 'src/main.ts', map: 'linked', options: { platform: 'node', target: 'node24', format: 'esm', external: ['electron'], define: { __TOCKTEAM_BUILD_VERSION__: JSON.stringify(resolveProductVersion(spec.repo)) } } },
  { member: 'dist/launcher.js', entry: 'src/launcher.ts', map: 'linked', options: { platform: 'browser', target: 'es2022', format: 'esm' } },
  { member: 'dist/launcher-preload.cjs', entry: 'src/launcher-preload.ts', map: 'linked', options: { platform: 'node', target: 'node24', format: 'cjs', external: ['electron'], define: { __TOCKTEAM_BUILD_VERSION__: JSON.stringify(resolveProductVersion(spec.repo)) } } },
  { member: 'dist/user-raycast/api.mjs', entry: 'src/trusted-raycast-compat-api.ts', map: 'external', options: { platform: 'node', target: 'node24', format: 'esm', packages: 'external' } },
  { member: 'dist/user-raycast/child.mjs', entry: 'src/user-raycast-child.ts', map: 'external', options: { platform: 'node', target: 'node24', format: 'esm', packages: 'bundle', external: ['react', 'react-reconciler', './api.mjs'], alias: aliases } },
  { member: 'dist/user-raycast/build-storage-worker.mjs', entry: 'src/user-raycast-build-storage-worker.ts', map: 'external', options: { platform: 'node', target: 'node24', format: 'esm', packages: 'bundle' }, unchanged: true },
  { member: 'dist/user-raycast/build-recovery-worker.mjs', entry: 'src/user-raycast-build-recovery-worker.ts', map: 'external', options: { platform: 'node', target: 'node24', format: 'esm', packages: 'bundle' }, unchanged: true },
]
const childProcess = require('node:child_process'), originalSpawn = childProcess.spawn
let compiler, compilerClosed, compilerStatus, esbuild, failure, diagnosticsCreated = false
childProcess.spawn = function (...args) {
  assert.equal(compiler, undefined, 'Only the pinned esbuild service may start')
  assert.equal(realpathSync(args[0]), spec.compiler.path)
  compiler = trackOwnedChild(Reflect.apply(originalSpawn, this, args))
  compilerClosed = new Promise((done, reject) => {
    compiler.once('close', (code, signal) => { compilerStatus = { code, signal }; done(compilerStatus) })
    compiler.once('error', reject)
  })
  return compiler
}
const generated = new Map(), graphs = [], dependencies = new Map(), cssCustody = []
const checkTailwind = () => assert.deepEqual(collectTailwindInputs(spec.repo, pin, path => gitFile(spec, spec.baseRevision, path)), spec.tailwind)
let css
try {
  esbuild = await import(pathToFileURL(spec.esbuild.path).href)
  assert.equal(esbuild.version, '0.25.12')
  for (const job of jobs) {
    // Virtual production outfile preserves source-map paths. write:false forbids any dist mutation.
    const options = { absWorkingDir: spec.repo, entryPoints: [join(spec.repo, job.entry)], outfile: join(spec.repo, job.member),
      bundle: true, sourcemap: job.map === 'linked' ? true : 'external', metafile: true, write: false, logLevel: 'silent', ...job.options }
    const before = await esbuild.build({ ...options, plugins: [baselinePlugin] }), after = await esbuild.build(options)
    const outputs = result => new Map(result.outputFiles.map(file => [basename(file.path), file]))
    const old = outputs(before), next = outputs(after), name = basename(job.member), mapName = name + '.map'
    assert.deepEqual([...old.keys()].sort(), [name, mapName].sort())
    assert.deepEqual([...next.keys()].sort(), [name, mapName].sort())
    assert.ok(Buffer.from(old.get(name).contents).equals(archive.read(job.member)), 'Signed f25 reproduction failed: ' + job.member)
    const oldMap = JSON.parse(old.get(mapName).text), newMap = JSON.parse(next.get(mapName).text)
    assert.deepEqual(newMap.sources, oldMap.sources, 'Source graph changed: ' + job.member)
    assert.deepEqual(Object.keys(after.metafile.inputs).sort(), Object.keys(before.metafile.inputs).sort())
    const externals = result => Object.values(result.metafile.outputs).flatMap(value => value.imports.filter(item => item.external).map(item => ({ path: item.path, kind: item.kind }))).sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)))
    assert.deepEqual(externals(after), externals(before), 'External dependency surface changed')
    const changed = []
    for (let index = 0; index < newMap.sources.length; index++) {
      const path = resolve(dirname(options.outfile), newMap.sources[index])
      if (oldMap.sourcesContent[index] !== newMap.sourcesContent[index]) {
        assert.ok(oldSources.has(path), 'Unexpected changed input: ' + path)
        assert.equal(oldMap.sourcesContent[index], oldSources.get(path).toString())
        assert.equal(newMap.sourcesContent[index], readFileSync(path, 'utf8'))
        changed.push(relative(spec.repo, path))
      }
    }
    for (const input of Object.keys(after.metafile.inputs)) { const path = resolve(spec.repo, input); dependencies.set(path, pin(path)) }
    if (job.unchanged) assert.ok(Buffer.from(next.get(name).contents).equals(archive.read(job.member)), 'Worker changed; stop for review: ' + job.member)
    else generated.set(job.member, Buffer.from(next.get(name).contents))
    if (job.member === 'dist/launcher.js' || job.member === 'dist/launcher-preload.cjs') {
      const baselineMap = archive.read(job.member + '.map'), archivedMap = JSON.parse(baselineMap)
      assert.equal(archivedMap.sources.length, oldMap.sources.length)
      for (let index = 0; index < oldMap.sources.length; index++) {
        const sourcePath = relative(spec.repo, resolve(dirname(options.outfile), oldMap.sources[index]))
        assert.ok(!sourcePath.startsWith('../') && archivedMap.sources[index].endsWith(sourcePath), 'Archived source labels do not identify the same module')
      }
      // Older incremental launcher builds retained private output-relative source labels.
      // Change only the sources array; prove the complete old map reproduces the signed bytes.
      const labels = '[' + archivedMap.sources.map(source => JSON.stringify(source)).join(', ') + ']'
      const normalizeMap = file => Buffer.from(file.text.replace(/"sources": \[[^\n]*\]/u, '"sources": ' + labels))
      assert.ok(normalizeMap(old.get(mapName)).equals(baselineMap), 'Signed source map was not reproduced: ' + job.member)
      generated.set(job.member + '.map', normalizeMap(next.get(mapName)))
    }
    graphs.push({ member: job.member, unchangedRequired: Boolean(job.unchanged), changed: changed.sort(), moduleCount: newMap.sources.length,
      before: { bytes: old.get(name).contents.length, sha256: sha(old.get(name).contents) }, after: { bytes: next.get(name).contents.length, sha256: sha(next.get(name).contents) },
      diagnosticMap: { bytes: next.get(mapName).contents.length, sha256: sha(next.get(mapName).contents) } })
    if (!diagnosticsCreated) { mkdirSync(diagnostics, { mode: 0o700 }); diagnosticsCreated = true }
    writeFileSync(join(diagnostics, job.member.replaceAll('/', '_') + '.map'), next.get(mapName).contents, { flag: 'wx', mode: 0o600 })
  }
  checkTailwind()
  const patterns = spec.tailwind.scan.map(file => file.path)
  mkdirSync(baselineSources, { mode: 0o700 })
  for (const path of patterns) {
    assert.ok(path.startsWith('src/') && !path.includes('..') && !path.includes('*') && !path.includes('?') && !path.includes('['))
    mkdirSync(dirname(join(baselineSources, path)), { recursive: true, mode: 0o700 })
    writeFileSync(join(baselineSources, path), gitFile(spec, spec.baseRevision, path), { flag: 'wx', mode: 0o600 })
  }
  const oldObserver = cssObserver(spec.tailwind, spec.repo, pin, baselineSources, 'baseline')
  const oldCSS = await buildTailwindCss(spec.repo, oldObserver.sources, oldObserver.observe)
  cssCustody.push(oldObserver.finish())
  checkTailwind()
  assert.ok(Buffer.from(oldCSS).equals(archive.read('dist/launcher.css')), 'Signed production launcher CSS was not reproduced')
  const newObserver = cssObserver(spec.tailwind, spec.repo, pin, spec.repo, 'candidate')
  css = await buildTailwindCss(spec.repo, newObserver.sources, newObserver.observe)
  cssCustody.push(newObserver.finish())
  checkTailwind()
  generated.set('dist/launcher.css', Buffer.from(css))
} catch (error) { failure = error }
finally {
  try { await esbuild?.stop() } catch (error) { failure ??= error }
  childProcess.spawn = originalSpawn
  if (compiler) {
    let timer
    try { assert.ok(await Promise.race([compilerClosed, new Promise(resolveWait => { timer = setTimeout(() => resolveWait(undefined), 5000) })]), 'Compiler close deadline expired') }
    catch (error) { failure ??= error }
    finally {
      clearTimeout(timer)
      try { await stopOwnedChild(compiler, 250, false); assert.equal(hasOwnedChildRetired(compiler), true) } catch (error) { failure ??= error }
    }
  }
}
if (failure) throw failure
assert.ok(compiler && compilerStatus)
assert.deepEqual(compilerStatus, { code: 0, signal: null })
checkSource(spec)
for (const input of dependencies.values()) assert.deepEqual(pin(input.path), input)
mkdirSync(output, { mode: 0o700 })
const replacements = [], comparisons = []
for (const [member, bytes] of [...generated].sort(([a], [b]) => a.localeCompare(b))) {
  const baseline = archive.read(member), changed = !bytes.equals(baseline)
  comparisons.push({ member, changed, baseline: { bytes: baseline.length, sha256: sha(baseline) }, candidate: { bytes: bytes.length, sha256: sha(bytes) } })
  const path = join(output, member); mkdirSync(dirname(path), { recursive: true, mode: 0o700 })
  writeFileSync(path, bytes, { flag: 'wx', mode: 0o600, flush: true })
  if (changed) replacements.push({ member, unpacked: Boolean(archive.members.get(member).unpacked), ...pin(path) })
}
const actual = replacements.map(row => row.member).sort()
for (const member of spec.requiredMembers) assert.ok(actual.includes(member), 'Required output unexpectedly unchanged: ' + member)
assert.ok(actual.every(member => spec.allowedMembers.includes(member)), 'Output change exceeds the reviewed scope')
assert.ok(Buffer.from(readFileSync(join(spec.repo, 'THIRD_PARTY_NOTICES.md'))).equals(archive.read('THIRD_PARTY_NOTICES.md')))
const receipt = {
  revision: spec.revision, baseRevision: spec.baseRevision, spec: pin(specPath), base: spec.base, baselineReproduced: true,
  replacements, actualChangedMembers: actual, comparisons, graphs, dependencyPins: [...dependencies.values()].sort((a, b) => a.path.localeCompare(b.path)),
  tailwindCustody: { inputs: spec.tailwind, observations: cssCustody },
  compilerCustody: { input: pin(spec.compiler.path), node: pin(spec.node.path), esbuild: pin(spec.esbuild.path), version: esbuild.version, pid: compiler.pid, ...compilerStatus, handleRetired: hasOwnedChildRetired(compiler) },
  packaging: { mainMapIncluded: false, launcherMapIncluded: true, launcherPreloadMapIncluded: true, workersReproducedAndUnchanged: true, noticesRetained: true, noNewDependencies: true },
}
const input = save(join(stage, 'package-input.json'), receipt)
checkSource(spec)
console.log(JSON.stringify({ input, actualChangedMembers: actual, replacements, executed: 'First-party compiler and CSS only; no packaging, signing, app or install' }))
