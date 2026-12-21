import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { basename, dirname, join, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'

function packageInfo(name, entry) {
  for (let folder = dirname(entry); ; folder = dirname(folder)) {
    const path = join(folder, 'package.json')
    if (existsSync(path)) {
      const metadata = JSON.parse(readFileSync(path, 'utf8'))
      if (metadata.name === name) return { folder, metadata }
    }
    if (dirname(folder) === folder) throw new Error(`Missing first-party runtime dependency metadata: ${name}`)
  }
}
function retainNotices(output, entries, retainedOnly = []) {
  const directory = join(output, 'third-party-notices'); mkdirSync(directory, { recursive: true })
  const parser = packageInfo('fast-xml-parser', entries['fast-xml-parser'])
  const terms = readFileSync(join(parser.folder, 'LICENSE'), 'utf8').split('Permission is hereby granted')[1]
  if (!terms) throw new Error('Missing MIT permission text')
  const inventory = []
  const noticeSources = new Map()
  const retained = new Set()
  const allEntries = [...Object.entries(entries).map(([name, entry]) => ({ name, entry })), ...retainedOnly]
  for (const { name, entry, versioned = false } of allEntries) {
    const { folder, metadata } = packageInfo(name, entry), key = `${name}@${metadata.version}`
    if (retained.has(key)) continue
    retained.add(key)
    const source = ['LICENSE', 'license', 'LICENSE.md', 'license.md'].map(name => join(folder, name)).find(existsSync) ?? join(folder, 'LICENSE')
    const file = `${name.replace(/[^\w.-]/g, '_')}${versioned ? `@${metadata.version}` : ''}.LICENSE`
    const supplemental = !existsSync(source)
    if (supplemental) {
      if (name !== '@nodable/entities' || metadata.license !== 'MIT') throw new Error(`Missing dependency notice: ${name}`)
      writeFileSync(join(directory, file), `Supplemental Notice — Not an Upstream License File\n\nPackage: ${name}@${metadata.version}\nDeclared License: MIT\nDeclared Author: ${typeof metadata.author === 'string' ? metadata.author : JSON.stringify(metadata.author)}\n\nThe published package has no standalone license text. The following MIT permission text is supplemental, based on its declared license; no copyright year or ownership is invented.\n\nMIT License\n\nPermission is hereby granted${terms}`)
    } else {
      copyFileSync(source, join(directory, file))
      // Keep local paths in memory for byte comparisons. Ship only the package-relative filename.
      noticeSources.set(file, source)
    }
    inventory.push({ name, version: metadata.version, file, supplemental, ...(supplemental ? {} : { source: basename(source) }) })
  }
  copyFileSync(fileURLToPath(new URL('../assets/raycast/builtin-image-provenance.json', import.meta.url)), join(directory, 'raycast-builtin-image-provenance.json'))
  writeFileSync(join(directory, 'inventory.json'), JSON.stringify(inventory, null, 2) + '\n')
  return noticeSources
}
function bundledRuntimePackages(root, metafile) {
  const packages = new Map()
  for (const input of Object.keys(metafile.inputs)) {
    const entry = resolve(root, input)
    if (!entry.includes(`${sep}node_modules${sep}`)) continue
    const metadata = JSON.parse(readFileSync(packageInfoFromEntry(entry), 'utf8'))
    packages.set(`${metadata.name}@${metadata.version}`, { name: metadata.name, entry, versioned: true })
  }
  return [...packages.values()]
}
function installedRuntimePackages(rootEntry) {
  const pending = [rootEntry], found = new Map()
  while (pending.length) {
    const entry = pending.shift(), name = JSON.parse(readFileSync(packageInfoFromEntry(entry), 'utf8')).name
    const { folder, metadata } = packageInfo(name, entry), key = `${name}@${metadata.version}`
    if (found.has(key)) continue
    found.set(key, { name, entry, versioned: true })
    const require = createRequire(join(folder, 'package.json'))
    for (const dependency of Object.keys(metadata.dependencies ?? {})) pending.push(require.resolve(dependency))
  }
  return [...found.values()]
}
function packageInfoFromEntry(entry) {
  for (let folder = dirname(entry); ; folder = dirname(folder)) {
    const path = join(folder, 'package.json')
    if (existsSync(path)) return path
    if (dirname(folder) === folder) throw new Error(`Missing installed package metadata: ${entry}`)
  }
}
/** Build first-party host code, never a selected extension, during product packaging. */
export async function buildUserRaycast(output) {
  const root = fileURLToPath(new URL('../', import.meta.url))
  mkdirSync(output, { recursive: true })
  // Bundle the installed source closure, not the publisher's opaque prebundle or any extension's packages.
  const xml = fileURLToPath(import.meta.resolve('fast-xml-parser')), require = createRequire(xml)
  const { metadata } = packageInfo('fast-xml-parser', xml)
  const dependencies = Object.fromEntries(Object.keys(metadata.dependencies).map(name => [name, require.resolve(name)]))
  const aliases = { 'fast-xml-parser': xml, ...dependencies }
  const [child] = await Promise.all([
    build({ absWorkingDir: root, entryPoints: [join(root, 'src/user-raycast-child.ts')], outfile: join(output, 'child.mjs'), bundle: true, packages: 'bundle', external: ['react', 'react-reconciler', './api.mjs'], alias: aliases, format: 'esm', platform: 'node', target: 'node24', metafile: true, logLevel: 'silent' }),
    build({ entryPoints: [join(root, 'src/trusted-raycast-compat-api.ts')], outfile: join(output, 'api.mjs'), bundle: true, packages: 'external', format: 'esm', platform: 'node', target: 'node24', logLevel: 'silent' }),
    build({ entryPoints: [join(root, 'src/user-raycast-build-storage-worker.ts')], outfile: join(output, 'build-storage-worker.mjs'), bundle: true, packages: 'bundle', format: 'esm', platform: 'node', target: 'node24', logLevel: 'silent' }),
    build({ entryPoints: [join(root, 'src/user-raycast-build-recovery-worker.ts')], outfile: join(output, 'build-recovery-worker.mjs'), bundle: true, packages: 'bundle', format: 'esm', platform: 'node', target: 'node24', logLevel: 'silent' }),
  ])
  // Retain the exact source license for generated Lucide vectors without adding Lucide to the runtime bundle.
  return retainNotices(output, aliases, [
    { name: 'lucide', entry: fileURLToPath(import.meta.resolve('lucide')) },
    ...installedRuntimePackages(fileURLToPath(import.meta.resolve('color'))),
    ...bundledRuntimePackages(root, child.metafile),
  ])
}
