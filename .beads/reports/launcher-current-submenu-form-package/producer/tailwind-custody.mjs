import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, lstatSync, readFileSync, readdirSync, realpathSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join, relative, resolve } from 'node:path'

const sha = bytes => createHash('sha256').update(bytes).digest('hex')
const inside = (root, path) => path === root || path.startsWith(root + '/')
const compilerPackagePins = {
  '@jridgewell/gen-mapping@0.3.13': 'c479d34f11fa4b599b3cc76a620344e83c521ad8be1f47ca05ef8614219a759c',
  '@jridgewell/remapping@2.3.5': 'a09b41bc36da5f7d21be25fe4b63efcbffc24474d2daadf2c0873b667e298b4a',
  '@jridgewell/resolve-uri@3.1.2': '66b7dbfd0905805244399bebd74c04a1ac54e2e959354b67f300eae03393507e',
  '@jridgewell/sourcemap-codec@1.5.5': 'c570abd624605b128be432c2ffa9e5069f040568dfc6b6c8bec38b3971e0fd71',
  '@jridgewell/trace-mapping@0.3.31': '5c27711073ab713fdba6148d7fe0d57ef8edb618073543098c7366b5455b4753',
  '@tailwindcss/node@4.3.3': '6e11f55cb23d70cbc2262737a75407412a8a3f3ae564643e8d047130678f3944',
  '@tailwindcss/oxide-darwin-arm64@4.3.3': 'c7f9d8c60eed5fd1d8970afeb9cdf72c964fb44087594850be4063aead475ef7',
  '@tailwindcss/oxide@4.3.3': '7d7daa2ee35f63d42125660609813852acb8ec229072784f2cc99eea39998c2f',
  'detect-libc@2.1.2': 'bd14d7c790d1ae07461d5311218c1b5025fd594a66ca269c042ba78af7738471',
  'enhanced-resolve@5.24.5': '17c79b13d0990b275f5a9e308b155eeade95bcee786dcd824ed46ef82e88557a',
  'graceful-fs@4.2.11': '8367f3956151a611121f448b71f39cd0504f545819803af4ac698059bb9b7ccb',
  'jiti@2.7.0': '37e49821f509f0ad5e69b8e2dbf7ccb9d38aa24428a5de157efb58aa92954946',
  'lightningcss-darwin-arm64@1.32.0': '3068bff8bc2c13889a6ff3f0ebc0b1a0b6105f314b19605bb9c2cd8ae54ad1c4',
  'lightningcss@1.32.0': '462df093efa42a1d0466ca5bf71896acaa78b97c1c09a1428d24e58b7ad189b0',
  'magic-string@0.30.21': '71064d04cf512db1ccc44f2d83326bc377c121eb9a25874209708e976508ff2b',
  'source-map-js@1.2.1': '5d8f9e88028ccddbecc4a037ef74054320df5dfc2dd4fce06622bcfdc3fad05c',
  'tailwindcss@4.3.3': 'f45f2ae6001690ab3f1c72c4e6970ee48fd76f70bf40afead91c0150451574c5',
  'tapable@2.3.3': '38ec1d6562f8f61df86bf41b76850f254bf62e45362ac89cf90ff4f7ef733ee2',
}
function packageFor(name, entry) {
  let root = dirname(realpathSync(entry))
  for (;;) {
    const path = join(root, 'package.json')
    if (existsSync(path)) {
      const metadata = JSON.parse(readFileSync(path, 'utf8'))
      if (metadata.name === name) return { root, metadata }
    }
    assert.notEqual(dirname(root), root, 'Missing package metadata: ' + name)
    root = dirname(root)
  }
}
function packageSeal(root, pin) {
  const files = []
  let entries = 0
  const visit = (directory, depth = 0) => {
    assert.ok(depth <= 16)
    for (const name of readdirSync(directory).sort()) {
      if (name === 'node_modules') continue // Resolved dependency packages are sealed separately.
      assert.ok(++entries <= 8192, 'Unexpected package inventory growth')
      const path = join(directory, name), stat = lstatSync(path)
      assert.ok(!stat.isSymbolicLink(), 'Unexpected link inside a compiler package: ' + path)
      if (stat.isDirectory()) visit(path, depth + 1)
      else { assert.ok(stat.isFile()); files.push({ ...pin(path), mode: stat.mode & 0o777 }) }
    }
  }
  visit(root)
  return { files, sha256: sha(JSON.stringify(files.map(file => ({ ...file, path: relative(root, file.path) })))) }
}
export function collectTailwindInputs(repo, pin, oldSource) {
  assert.equal(process.env.NAPI_RS_NATIVE_LIBRARY_PATH, undefined, 'An external Oxide binding is outside this producer')
  assert.ok(!['true', 'error'].includes(process.env.NAPI_RS_FORCE_WASI), 'This producer requires the pinned Darwin native binding')
  const require = createRequire(join(repo, 'plugins/skins/package.json'))
  const resolvedEntries = ['@tailwindcss/node', '@tailwindcss/oxide'].map(name => ({ name, path: realpathSync(require.resolve(name)) }))
  const pending = [...resolvedEntries], packages = new Map()
  const nativeNames = ['@tailwindcss/oxide-darwin-arm64', 'lightningcss-darwin-arm64']
  while (pending.length) {
    const item = pending.shift(), { root, metadata } = packageFor(item.name, item.path)
    assert.ok(inside(join(repo, 'node_modules/.pnpm'), root), 'Compiler package escaped the installed package root: ' + root)
    const key = metadata.name + '@' + metadata.version
    if (packages.has(key)) { assert.equal(packages.get(key).root, root); continue }
    assert.ok(packages.size < 64)
    packages.set(key, { name: metadata.name, version: metadata.version, root, ...packageSeal(root, pin) })
    const resolver = createRequire(join(root, 'package.json'))
    const names = [...Object.keys(metadata.dependencies ?? {}), ...Object.keys(metadata.optionalDependencies ?? {}).filter(name => nativeNames.includes(name))]
    for (const name of names) pending.push({ name, path: realpathSync(resolver.resolve(name)) })
  }
  assert.deepEqual([...packages.keys()].sort(), Object.keys(compilerPackagePins).sort(), 'Compiler package closure changed')
  for (const [key, value] of packages) assert.equal(value.sha256, compilerPackagePins[key], 'Compiler package bytes changed: ' + key)
  for (const name of nativeNames) assert.ok([...packages.values()].some(value => value.name === name), 'Missing platform compiler binding: ' + name)
  const node = [...packages.values()].find(value => value.name === '@tailwindcss/node')
  const oxide = [...packages.values()].find(value => value.name === '@tailwindcss/oxide')
  assert.deepEqual([node.version, oxide.version], ['4.3.3', '4.3.3'])
  const oxideBinding = [...packages.values()].find(value => value.name === nativeNames[0])
  assert.equal(oxideBinding.version, oxide.version)
  assert.ok(oxideBinding.files.some(file => file.path.endsWith('.node')))
  const tailwind = [...packages.values()].find(value => value.name === 'tailwindcss')
  const workbenchRequire = createRequire(join(repo, 'plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json'))
  const crepeEntry = workbenchRequire.resolve('@milkdown/crepe')
  const crepe = packageFor('@milkdown/crepe', crepeEntry)
  const editorPackages = join(repo, 'plugins/tocktutor/node_modules/.pnpm')
  assert.ok(inside(editorPackages, crepe.root))
  const fontManifest = realpathSync(createRequire(crepeEntry).resolve('katex/package.json'))
  const fontRoot = join(dirname(fontManifest), 'dist/fonts')
  assert.ok(inside(editorPackages, fontRoot))
  const cssRoots = [join(repo, 'plugins/skins/src/client'), tailwind.root, crepe.root]
  const cssManifests = new Map()
  const cssPackageNames = ['@milkdown/kit', '@milkdown/prose', 'katex', 'prosemirror-view', 'prosemirror-tables', 'prosemirror-gapcursor', 'prosemirror-virtual-cursor']
  const css = new Map()
  const readCSS = path => {
    path = realpathSync(path)
    if (!cssRoots.some(root => inside(root, path)) && inside(editorPackages, path)) {
      let root = dirname(path)
      while (!existsSync(join(root, 'package.json'))) { assert.notEqual(dirname(root), root); root = dirname(root) }
      const manifest = join(root, 'package.json'), metadata = JSON.parse(readFileSync(manifest, 'utf8'))
      assert.ok(cssPackageNames.includes(metadata.name), 'Unexpected editor CSS package: ' + metadata.name)
      cssRoots.push(root); cssManifests.set(manifest, pin(manifest))
    }
    assert.ok(path.endsWith('.css') && cssRoots.some(root => inside(root, path)), 'CSS dependency escaped its reviewed roots: ' + path)
    if (css.has(path)) return
    assert.ok(css.size < 64)
    const content = readFileSync(path, 'utf8')
    assert.ok(!/@(?:plugin|config)\b/u.test(content), 'Executable Tailwind configuration is outside this producer')
    css.set(path, pin(path))
    const imports = [...content.matchAll(/@import\s+['"]([^'"]+)['"]/gu)]
    assert.equal(imports.length, (content.match(/@import\b/gu) ?? []).length, 'Unrecognized CSS import syntax')
    const resolver = createRequire(path)
    for (const [, imported] of imports) {
      assert.ok(imported.startsWith('.') || ['tailwindcss', ...cssPackageNames].some(name => imported.startsWith(name + '/')), 'Unexpected CSS import: ' + imported)
      readCSS(imported.startsWith('.') ? resolve(dirname(path), imported) : resolver.resolve(imported))
    }
  }
  readCSS(join(repo, 'plugins/skins/src/client/tailwind.css'))
  const fonts = new Map()
  for (const path of css.keys()) for (const [, name] of readFileSync(path, 'utf8').matchAll(/url\(\s*["']?(?:\.\/)?fonts\/(KaTeX_[\w-]+\.(?:woff2?|ttf))["']?\s*\)/gu)) {
    const font = join(fontRoot, name)
    assert.equal(realpathSync(font), font)
    fonts.set(font, pin(font))
  }
  const config = readFileSync(join(repo, 'scripts/build.mjs'), 'utf8')
  const declaration = config.match(/const launcherTailwindCss = await buildTailwindCss\(root, (\[[\s\S]*?\])/u)?.[1]
  assert.ok(declaration)
  const patterns = [...declaration.matchAll(/pattern: '([^']+)'/gu)].map(match => match[1])
  assert.equal(patterns.length, 22)
  const scan = patterns.map(path => {
    assert.ok(path.startsWith('src/') && !path.includes('..') && !/[*?\[]/u.test(path))
    const before = oldSource(path)
    return { path, current: pin(join(repo, path)), baseline: { bytes: before.length, sha256: sha(before) } }
  })
  return {
    resolvedEntries, packages: [...packages.values()].sort((a, b) => a.root.localeCompare(b.root)),
    cssRoots, cssManifests: [...cssManifests.values()].sort((a, b) => a.path.localeCompare(b.path)), css: [...css.values()].sort((a, b) => a.path.localeCompare(b.path)), fontRoot, fontManifest: pin(fontManifest),
    crepeManifest: pin(join(crepe.root, 'package.json')), fonts: [...fonts.values()].sort((a, b) => a.path.localeCompare(b.path)), scan,
  }
}
export function cssObserver(plan, repo, pin, scanRoot, phase) {
  const require = createRequire(join(repo, 'scripts/tailwind.mjs')), priorCache = new Set(Object.keys(require.cache))
  const css = new Map(plan.css.map(file => [file.path, file])), fonts = new Map(plan.fonts.map(file => [file.path, file]))
  const scanner = new Map(plan.scan.map(file => [join(scanRoot, file.path), phase === 'baseline' ? file.baseline : { bytes: file.current.bytes, sha256: file.current.sha256 }]))
  const expectedSources = plan.scan.map(file => ({ base: scanRoot, negated: false, pattern: file.path }))
  for (const [path, expected] of scanner) { const actual = pin(path); assert.deepEqual({ bytes: actual.bytes, sha256: actual.sha256 }, expected) }
  for (const file of [...css.values(), ...fonts.values(), ...plan.cssManifests, plan.fontManifest, plan.crepeManifest]) assert.deepEqual(pin(file.path), file)
  const events = [], seenCSS = new Set(), seenFonts = new Set()
  let scans = 0
  const observe = event => {
    if (event.kind === 'scanner') {
      assert.deepEqual(event.sources, expectedSources)
      const files = event.files.map(path => realpathSync(path)).sort()
      assert.deepEqual(files, [...scanner.keys()].sort(), 'Scanner admitted new or missing inputs')
      scans++
      events.push({ kind: event.kind, sources: event.sources, inputs: files.map(pin) })
    } else {
      assert.ok(['css', 'dependency', 'font'].includes(event.kind))
      const path = realpathSync(event.path), expected = (event.kind === 'font' ? fonts : css).get(path)
      assert.ok(expected, 'Unreviewed CSS/font dependency: ' + path)
      assert.deepEqual(pin(path), expected)
      ;(event.kind === 'font' ? seenFonts : seenCSS).add(path)
      events.push({ kind: event.kind, input: expected })
    }
  }
  const finish = () => {
    assert.equal(scans, 1)
    assert.deepEqual([...seenCSS].sort(), [...css.keys()].sort(), 'CSS dependency observation was incomplete')
    for (const [path, expected] of scanner) { const actual = pin(path); assert.deepEqual({ bytes: actual.bytes, sha256: actual.sha256 }, expected) }
    for (const file of [...css.values(), ...fonts.values(), ...plan.cssManifests, plan.fontManifest, plan.crepeManifest]) assert.deepEqual(pin(file.path), file)
    const packageFiles = new Map(plan.packages.flatMap(item => item.files.map(file => [file.path, file])))
    const loadedCommonJSInputs = Object.keys(require.cache).filter(path => !priorCache.has(path)).map(path => {
      const canonical = realpathSync(path), expected = packageFiles.get(canonical)
      assert.ok(expected, 'Tailwind loaded code outside the sealed compiler closure: ' + canonical)
      const actual = pin(canonical); assert.deepEqual(actual, { path: expected.path, bytes: expected.bytes, sha256: expected.sha256 })
      return actual
    }).sort((a, b) => a.path.localeCompare(b.path))
    return { phase, events, observedFontInputs: [...seenFonts].sort(), loadedCommonJSInputs }
  }
  return { observe, finish, sources: expectedSources }
}
