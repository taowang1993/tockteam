import assert from 'node:assert/strict'
import {
  chmodSync,
  copyFileSync,
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { spawnSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { dirname, join, relative, resolve, sep } from 'node:path'
import { test } from 'node:test'
import { installCompiledPackageDependencies, preparePortableDeployment, restoreExecutableHelpers } from '../scripts/stage-package-dependencies.mjs'

function writeManifest(directory: string, manifest: object): void {
  mkdirSync(directory, { recursive: true })
  writeFileSync(join(directory, 'package.json'), `${JSON.stringify(manifest)}\n`)
}

function collectLinks(directory: string, links: string[] = []): string[] {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name)
    if (entry.isSymbolicLink()) links.push(path)
    else if (entry.isDirectory()) collectLinks(path, links)
  }
  return links
}

function copyMaterialized(source: string, destination: string): void {
  const canonical = lstatSync(source).isSymbolicLink() ? realpathSync(source) : source
  const stat = lstatSync(canonical)
  if (stat.isDirectory()) {
    mkdirSync(destination, { recursive: true })
    for (const entry of readdirSync(canonical)) {
      copyMaterialized(join(canonical, entry), join(destination, entry))
    }
    return
  }
  copyFileSync(canonical, destination)
}

test('pnpm commands find their modules after the deployed runtime moves', { skip: process.platform === 'win32' }, () => {
  const fixture = mkdtempSync(join(tmpdir(), 'tockteam-deploy-'))
  try {
    const runtime = join(fixture, 'build folder'), moved = join(fixture, 'installed app')
    const modules = join(runtime, 'node_modules'), shared = join(modules, '.pnpm', 'node_modules')
    const dependency = join(modules, '.pnpm', 'tool@1', 'node_modules', 'tool')
    const bin = join(dependency, 'node_modules', '.bin')
    mkdirSync(bin, { recursive: true })
    mkdirSync(shared, { recursive: true })
    writeFileSync(join(shared, 'sample.js'), 'module.exports = "found"')
    writeFileSync(join(dependency, 'cli.js'), 'console.log(require("sample"), process.env.NODE_PATH.split(":").at(-1))')
    for (const name of ['.modules.yaml', '.package-map.json']) writeFileSync(join(modules, name), 'local installer state')
    const command = join(bin, 'example')
    const shim = [
      '#!/bin/sh',
      'basedir=$(dirname "$0")',
      `export NODE_PATH="${shared}:$NODE_PATH"`,
      'exec node "$basedir/../../cli.js"',
      `# cmd-shim-target=${join(dependency, 'cli.js')}`,
      '',
    ].join('\n')
    writeFileSync(command, shim, { mode: 0o755 })
    const outside = join(fixture, 'outside')
    writeFileSync(outside, shim)
    symlinkSync(outside, join(bin, 'external'))
    writeFileSync(join(bin, 'custom'), 'not a pnpm shim')

    preparePortableDeployment(runtime)
    const script = readFileSync(command, 'utf8')
    assert.ok(!script.includes(runtime))
    const target = script.match(/^# cmd-shim-target=(.+)$/m)?.[1]
    assert.ok(target)
    assert.equal(resolve(bin, target), join(dependency, 'cli.js'))
    assert.equal(readFileSync(outside, 'utf8'), shim)
    assert.equal(readFileSync(join(bin, 'custom'), 'utf8'), 'not a pnpm shim')
    for (const name of ['.modules.yaml', '.package-map.json']) assert.ok(!existsSync(join(modules, name)))
    renameSync(runtime, moved)
    const result = spawnSync(join(moved, relative(runtime, command)), [], {
      cwd: fixture, encoding: 'utf8', env: { PATH: `${dirname(process.execPath)}:/usr/bin:/bin`, NODE_PATH: 'inherited' },
    })
    assert.equal(result.status, 0, result.stderr)
    assert.equal(result.stdout.trim(), 'found inherited')
  } finally { rmSync(fixture, { recursive: true, force: true }) }
})

test('a copied Windows-oriented package keeps its non-workspace dependency closure offline', () => {
  const fixture = mkdtempSync(join(tmpdir(), 'tockteam-stage-deps-'))
  const sourcePackage = join(fixture, 'outside-workspace', 'fixture-package')
  const dependencyStore = join(fixture, 'pnpm-store')
  const dependencyPackage = join(dependencyStore, 'fixture-dependency')
  const stage = join(fixture, 'stage')
  const outputPackage = join(stage, 'node_modules', 'fixture-package')
  const copied = join(fixture, 'copied')
  try {
    writeManifest(sourcePackage, {
      name: 'fixture-package',
      version: '1.0.0',
      main: 'index.cjs',
      dependencies: { 'fixture-dependency': '1.0.0' },
    })
    writeFileSync(
      join(sourcePackage, 'index.cjs'),
      "module.exports = require('fixture-dependency').value\n",
    )
    writeManifest(dependencyPackage, {
      name: 'fixture-dependency',
      version: '1.0.0',
      main: 'index.cjs',
      dependencies: { 'fixture-transitive': '1.0.0' },
    })
    writeFileSync(
      join(dependencyPackage, 'index.cjs'),
      "module.exports = { value: require('fixture-transitive').value }\n",
    )
    writeManifest(join(dependencyPackage, 'node_modules', 'fixture-transitive'), {
      name: 'fixture-transitive',
      version: '1.0.0',
      main: 'index.cjs',
    })
    writeFileSync(
      join(dependencyPackage, 'node_modules', 'fixture-transitive', 'index.cjs'),
      "module.exports = { value: 'staged dependency' }\n",
    )

    mkdirSync(join(sourcePackage, 'node_modules'), { recursive: true })
    symlinkSync(
      process.platform === 'win32'
        ? dependencyPackage
        : relative(join(sourcePackage, 'node_modules'), dependencyPackage),
      join(sourcePackage, 'node_modules', 'fixture-dependency'),
      process.platform === 'win32' ? 'junction' : 'dir',
    )

    writeManifest(outputPackage, {
      name: 'fixture-package',
      version: '1.0.0',
      main: 'index.cjs',
    })
    writeFileSync(join(outputPackage, 'index.cjs'), readFileSync(join(sourcePackage, 'index.cjs')))
    installCompiledPackageDependencies(join(sourcePackage, 'package.json'), outputPackage, {
      resolveDependencyManifest: (requireFromPackage, dependency) =>
        requireFromPackage.resolve(`${dependency}/package.json`),
    })

    const stageRoot = `${realpathSync(stage)}${sep}`
    const links = collectLinks(stage)
    assert.ok(links.length > 0)
    for (const link of links) {
      assert.ok(`${realpathSync(link)}${sep}`.startsWith(stageRoot), `${link} escapes the stage`)
    }

    copyMaterialized(stage, copied)
    const copiedPackage = join(copied, 'node_modules', 'fixture-package')
    assert.equal(existsSync(join(copiedPackage, 'node_modules', 'fixture-dependency', 'package.json')), true)
    assert.equal(lstatSync(join(copiedPackage, 'node_modules', 'fixture-dependency')).isSymbolicLink(), false)
    rmSync(sourcePackage, { recursive: true, force: true })
    rmSync(dependencyStore, { recursive: true, force: true })
    rmSync(stage, { recursive: true, force: true })
    const result = spawnSync(process.execPath, ['-e', 'process.stdout.write(require("."))'], {
      cwd: copiedPackage,
      encoding: 'utf8',
      env: { PATH: process.env.PATH ?? '' },
    })
    assert.equal(result.status, 0, result.stderr)
    assert.equal(result.stdout, 'staged dependency')
    assert.equal(
      existsSync(
        join(
          copiedPackage,
          'node_modules',
          'fixture-dependency',
          'node_modules',
          'fixture-transitive',
          'index.cjs',
        ),
      ),
      true,
    )
    assert.deepEqual(collectLinks(copied), [])
    assert.equal(lstatSync(copiedPackage).isDirectory(), true)
    assert.equal(resolve(copiedPackage).startsWith(resolve(copied)), true)
  } finally {
    rmSync(fixture, { recursive: true, force: true })
  }
})

test('refreshing a compiled package keeps copied Mac terminal helpers executable', { skip: process.platform === 'win32' }, () => {
  const fixture = mkdtempSync(join(tmpdir(), 'tockteam-stage-helper-'))
  const sourcePackage = join(fixture, 'source'), dependencyPackage = join(fixture, 'node-pty'), output = join(fixture, 'stage')
  try {
    writeManifest(sourcePackage, { name: 'owned-source', version: '1.0.0', dependencies: { 'node-pty': '1.0.0' } })
    writeManifest(dependencyPackage, { name: 'node-pty', version: '1.0.0' })
    const payload = Buffer.from('First-party fixture helper bytes; never executed.\n')
    const sources = ['darwin-arm64', 'darwin-x64'].map(arch => join(dependencyPackage, 'prebuilds', arch, 'spawn-helper'))
    for (const path of sources) { mkdirSync(dirname(path), { recursive: true }); writeFileSync(path, payload); chmodSync(path, 0o644) }
    const ordinary = join(dependencyPackage, 'ordinary.txt')
    writeFileSync(ordinary, 'ordinary data'); chmodSync(ordinary, 0o644)
    const stagedPackage = join(output, 'node_modules', '.tockteam-store', 'node-pty_1.0.0', 'node_modules', 'node-pty')
    // Repeat the copy: a refresh replaces the previously repaired helper.
    for (let pass = 0; pass < 2; pass++) {
      installCompiledPackageDependencies(join(sourcePackage, 'package.json'), output, {
        resolveDependencyManifest: () => join(dependencyPackage, 'package.json'),
      })
      for (const source of sources) {
        const target = join(stagedPackage, relative(dependencyPackage, source))
        assert.equal(lstatSync(target).mode & 0o777, 0o755, `copy ${pass} preserves executable terminal helper mode`)
        assert.deepEqual(readFileSync(target), payload, 'permission repair preserves exact helper bytes')
        assert.equal(lstatSync(source).mode & 0o777, 0o644, 'the source dependency stays untouched')
      }
      assert.equal(lstatSync(join(stagedPackage, 'ordinary.txt')).mode & 0o777, 0o644, 'ordinary data stays non-executable')
    }
  } finally { rmSync(fixture, { recursive: true, force: true }) }
})

test('helper mode repair stays inside the staged tree without following links', { skip: process.platform === 'win32' }, () => {
  const fixture = mkdtempSync(join(tmpdir(), 'tockteam-stage-helper-links-'))
  try {
    const stage = join(fixture, 'stage'), outside = join(fixture, 'outside'), ownHelper = join(stage, 'nested', 'spawn-helper'), outsideHelper = join(outside, 'spawn-helper')
    mkdirSync(dirname(ownHelper), { recursive: true }); mkdirSync(outside)
    for (const path of [ownHelper, outsideHelper]) { writeFileSync(path, 'First-party inert helper'); chmodSync(path, 0o644) }
    symlinkSync(outsideHelper, join(stage, 'spawn-helper'))
    symlinkSync(outside, join(stage, 'linked-directory'))
    restoreExecutableHelpers(stage)
    assert.equal(lstatSync(ownHelper).mode & 0o777, 0o755)
    assert.equal(lstatSync(outsideHelper).mode & 0o777, 0o644, 'external linked data must remain untouched')
    assert.equal(lstatSync(join(stage, 'spawn-helper')).isSymbolicLink(), true)
  } finally { rmSync(fixture, { recursive: true, force: true }) }
})
