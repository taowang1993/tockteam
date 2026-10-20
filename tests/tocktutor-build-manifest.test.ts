import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import {
  assertNoAppleDoubleEntries,
  packagingEnvironment,
} from '../scripts/desktop-pack-environment.mjs'
import {
  createTockTutorBuildManifest,
  verifyTockTutorBuildManifest,
} from '../scripts/tocktutor-build-manifest.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')

test('TockTutor tracked package outputs match their source workspace', () => {
  verifyTockTutorBuildManifest()
})

test('packaged TockTutor manifest includes the search intelligence payload', () => {
  const manifest = JSON.parse(readFileSync(join(root, 'plugins/tocktutor/build-manifest.json'), 'utf8')) as {
    files: Array<{ path: string }>
  }
  assert.equal(
    manifest.files.some(({ path }) => path === 'packages/tockteam-tocktutor-assistant/lib/search-intelligence.js'),
    true,
  )
})

test('TockTutor build manifest ignores local analysis caches', () => {
  assert.equal(
    createTockTutorBuildManifest().files.some(({ path }) => path.startsWith('.fallow/')),
    false,
  )
})

test('TockTutor staging rejects changed shared UI build inputs and outputs', t => {
  const fixture = realpathSync(mkdtempSync(join(tmpdir(), 'tocktutor-shared-ui-manifest.noindex-')))
  t.after(() => rmSync(fixture, { recursive: true, force: true }))
  const script = join(fixture, 'scripts/tocktutor-build-manifest.mjs')
  mkdirSync(dirname(script), { recursive: true })
  copyFileSync(join(root, 'scripts/tocktutor-build-manifest.mjs'), script)
  const inputs = new Map([
    ['plugins/tocktutor/package.json', '{"name":"fixture"}\n'],
    ['plugins/ui/package.json', '{"name":"@tockteam/ui","version":"0.1.0"}\n'],
    ['plugins/ui/tsconfig.json', '{"compilerOptions":{"strict":true}}\n'],
    ['plugins/ui/scripts/build.mjs', 'export const target = "browser"\n'],
    ['plugins/ui/src/button.tsx', 'export const label = "Before"\n'],
    ['plugins/ui/lib/index.js', 'export const label = "Before"\n'],
  ])
  for (const [path, content] of inputs) {
    mkdirSync(dirname(join(fixture, path)), { recursive: true })
    writeFileSync(join(fixture, path), content, { flag: 'wx' })
  }
  const run = (...args: string[]) => spawnSync(process.execPath, [script, ...args], {
    cwd: fixture, encoding: 'utf8', timeout: 10000, maxBuffer: 65536,
  })
  const written = run('--write')
  assert.equal(written.status, 0, written.stderr)
  assert.equal(run().status, 0)
  for (const [path, original] of inputs) {
    if (!path.startsWith('plugins/ui/')) continue
    writeFileSync(join(fixture, path), `${original}\n`)
    const stale = run()
    assert.notEqual(stale.status, 0, `${path} must withdraw the previous build proof`)
    assert.match(stale.stderr, /source or outputs changed without a successful build/u)
    writeFileSync(join(fixture, path), original)
    assert.equal(run().status, 0, `${path} restored to its recorded bytes`)
  }
})

test('Desktop packaging disables AppleDouble only in child environments', () => {
  const parent = { COPYFILE_DISABLE: '0', TOCKTEAM_PACK_TEST: 'present' }
  const child = packagingEnvironment(parent)
  assert.equal(child.COPYFILE_DISABLE, '1')
  assert.equal(child.TOCKTEAM_PACK_TEST, 'present')
  assert.equal(parent.COPYFILE_DISABLE, '0')
  assert.doesNotThrow(() => assertNoAppleDoubleEntries(['package/client.js']))
  assert.throws(
    () => assertNoAppleDoubleEntries(['package/client.js', 'package/._package']),
    /AppleDouble/u,
  )
})

test('TockTutor workspace setup uses local pnpm and ignores an ambient DSH checkout', t => {
  const fixture = realpathSync(mkdtempSync(join(tmpdir(), 'tocktutor-install-test.noindex-')))
  t.after(() => rmSync(fixture, { recursive: true, force: true }))
  const scripts = join(fixture, 'scripts'), pnpm = join(fixture, 'node_modules/pnpm')
  mkdirSync(scripts)
  mkdirSync(join(pnpm, 'bin'), { recursive: true })
  copyFileSync(join(root, 'scripts/install-tocktutor.mjs'), join(scripts, 'install-tocktutor.mjs'))
  writeFileSync(join(fixture, 'package.json'), '{"type":"module"}\n', { flag: 'wx' })
  writeFileSync(join(pnpm, 'package.json'), '{"name":"pnpm","type":"module","exports":"./index.js"}\n', { flag: 'wx' })
  writeFileSync(join(pnpm, 'index.js'), '', { flag: 'wx' })
  const entry = join(pnpm, 'bin/pnpm.mjs')
  writeFileSync(entry, `import{writeFileSync}from'node:fs';writeFileSync(process.env.TOCKTEAM_INSTALL_FIXTURE_RECORD,JSON.stringify({args:process.argv.slice(2),entry:process.argv[1],cwd:process.cwd(),node:process.execPath}),{flag:'wx'});process.exitCode=Number(process.env.TOCKTEAM_INSTALL_FIXTURE_EXIT_CODE)`, { flag: 'wx' })
  const env = Object.fromEntries(Object.entries(process.env).filter(([name]) => name.toLowerCase() !== 'path'))
  for (const exitCode of [0, 17]) {
    const record = join(fixture, `invocation-${exitCode}.json`)
    const result = spawnSync(process.execPath, ['scripts/install-tocktutor.mjs'], {
      cwd: fixture,
      encoding: 'utf8', timeout: 10000, maxBuffer: 65536,
      env: { ...env, DSH_SOURCE: '/tmp/dsh-override', PATH: dirname(process.execPath), TOCKTEAM_INSTALL_FIXTURE_RECORD: record, TOCKTEAM_INSTALL_FIXTURE_EXIT_CODE: String(exitCode) },
    })
    assert.equal(result.status, exitCode === 0 ? 0 : 1, result.stderr)
    assert.deepEqual(JSON.parse(readFileSync(record, 'utf8')), {
      args: ['-C', 'plugins/tocktutor', 'install', '--frozen-lockfile'], entry, cwd: fixture, node: process.execPath,
    })
    assert.doesNotMatch(`${result.stdout}\n${result.stderr}`, /build:dsh|DSH_SOURCE/u)
  }
})
