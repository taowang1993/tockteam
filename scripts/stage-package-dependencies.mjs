import { createRequire } from 'node:module'
import { chmodSync, cpSync, lstatSync, mkdirSync, readFileSync, readdirSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { basename, dirname, join, relative, resolve, sep } from 'node:path'

// pnpm deploy writes the installer's absolute paths into POSIX .bin wrappers.
// Keep its interpreter selection and inherited NODE_PATH, including in nested dependencies.
function relocatePnpmCommand(path, runtime) {
  const source = readFileSync(path, 'utf8')
  const prefix = `${runtime}/`
  const marker = '# cmd-shim-target='
  if (!source.startsWith('#!/bin/sh\n') || !source.includes(`\n${marker}${prefix}`)) return

  const base = relative(dirname(path), runtime)
  const portable = source.split('\n').map(line => {
    if (line.startsWith(marker)) return marker + relative(dirname(path), line.slice(marker.length))
    if (line.trimStart().startsWith('export NODE_PATH="')) return line.replaceAll(prefix, `$basedir/${base}/`)
    return line
  }).join('\n')
  // Replace the staged file without writing through a possible hard link to a store.
  const mode = lstatSync(path).mode & 0o777
  rmSync(path)
  writeFileSync(path, portable, { flag: 'wx', mode })
}

export function preparePortableDeployment(runtime) {
  const modules = join(runtime, 'node_modules')
  if (!lstatSync(modules).isDirectory()) throw new Error('Expected a private deployment directory')
  // The installer records the source assembly, store path and pruning time here.
  for (const name of ['.modules.yaml', '.package-map.json']) rmSync(join(modules, name), { force: true })

  function visit(directory) {
    const bin = basename(directory) === '.bin' && basename(dirname(directory)) === 'node_modules'
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      if (entry.isDirectory()) visit(join(directory, entry.name))
      else if (bin && entry.isFile()) relocatePnpmCommand(join(directory, entry.name), runtime)
    }
  }
  visit(modules)
}

export function dependencyNames(manifest) {
  return new Map([
    ...Object.keys(manifest.peerDependencies ?? {}).map(name => [name, true]),
    ...Object.keys(manifest.optionalDependencies ?? {}).map(name => [name, true]),
    ...Object.keys(manifest.dependencies ?? {}).map(name => [name, false]),
  ])
}

function readManifest(manifestPath) {
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'))
  if (typeof manifest.name !== 'string' || typeof manifest.version !== 'string') {
    throw new Error(`invalid runtime dependency manifest: ${manifestPath}`)
  }
  return manifest
}

function linkDependency(parent, dependency, target) {
  const link = join(parent, 'node_modules', ...dependency.split('/'))
  mkdirSync(dirname(link), { recursive: true })
  rmSync(link, { recursive: true, force: true })
  if (process.platform === 'win32') symlinkSync(target, link, 'junction')
  else symlinkSync(relative(dirname(link), target), link)
}

export function restoreExecutableHelpers(directory) {
  if (process.platform === 'win32') return
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name)
    if (entry.isDirectory()) restoreExecutableHelpers(path)
    else if (entry.name === 'spawn-helper' && !entry.isSymbolicLink()) chmodSync(path, 0o755)
  }
}

/**
 * Build the existing package-local dependency store. Every link remains inside
 * the staged package, so archive/copy tooling can dereference it without the
 * source checkout or repository node_modules.
 */
export function installCompiledPackageDependencies(
  sourceManifestPath,
  packageDir,
  { resolveDependencyManifest } = {},
) {
  if (typeof resolveDependencyManifest !== 'function') {
    throw new TypeError('resolveDependencyManifest is required')
  }
  const installRoot = join(packageDir, 'node_modules')
  const storeRoot = join(installRoot, '.tockteam-store')
  const installed = new Map()

  const instanceName = (manifestPath, manifest) => {
    const parts = resolve(manifestPath).split(sep)
    const storeIndex = parts.lastIndexOf('.pnpm')
    const identity =
      storeIndex >= 0 && parts[storeIndex + 1] !== undefined
        ? parts[storeIndex + 1]
        : `${manifest.name}@${manifest.version}`
    return identity.replace(/[^A-Za-z0-9._-]/g, '_')
  }

  const installManifest = manifestPath => {
    const canonicalManifest = realpathSync(manifestPath)
    const existing = installed.get(canonicalManifest)
    if (existing !== undefined) return existing
    const source = dirname(canonicalManifest)
    const manifest = readManifest(canonicalManifest)
    const target = join(
      storeRoot,
      instanceName(canonicalManifest, manifest),
      'node_modules',
      ...manifest.name.split('/'),
    )
    installed.set(canonicalManifest, target)
    rmSync(target, { recursive: true, force: true })
    mkdirSync(dirname(target), { recursive: true })
    cpSync(source, target, {
      dereference: true,
      preserveTimestamps: true,
      recursive: true,
      filter: candidate => {
        const rel = relative(source, candidate)
        return rel === '' || rel.split(sep)[0] !== 'node_modules'
      },
    })
    // Both full staging and quick refresh replace this private dependency
    // copy. Published helper bytes can lack their executable mode.
    restoreExecutableHelpers(target)

    const requireFromPackage = createRequire(canonicalManifest)
    for (const [dependency, optional] of dependencyNames(manifest)) {
      if (optional && dependency === '@tockteam/desktop') continue
      try {
        linkDependency(
          target,
          dependency,
          installManifest(resolveDependencyManifest(requireFromPackage, dependency)),
        )
      } catch (error) {
        if (optional) continue
        throw new Error(`${manifest.name} is missing runtime dependency ${dependency}`, {
          cause: error,
        })
      }
    }
    return target
  }

  const sourceManifest = readManifest(sourceManifestPath)
  const requireFromSource = createRequire(sourceManifestPath)
  for (const [dependency, optional] of dependencyNames(sourceManifest)) {
    if (optional && dependency === '@tockteam/desktop') continue
    try {
      linkDependency(
        packageDir,
        dependency,
        installManifest(resolveDependencyManifest(requireFromSource, dependency)),
      )
    } catch (error) {
      if (optional) continue
      throw new Error(`${sourceManifest.name} is missing runtime dependency ${dependency}`, {
        cause: error,
      })
    }
  }
}
