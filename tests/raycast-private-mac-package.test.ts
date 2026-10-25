import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync, symlinkSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import test from 'node:test'
// @ts-expect-error Reusable first-party package proof helper.
const { privateMacPackageConfig, assertPrivateRuntimeLinks } = await import('../scripts/raycast-private-mac-package.mjs')

test('private Mac packaging keeps rebuilds and publishing outside the shared runtime', { skip: process.platform !== 'darwin' }, () => {
  const repo = resolve(import.meta.dirname, '..'), work = join(repo, '.cache/raycast-private-mac-package.noindex-Example')
  const config = privateMacPackageConfig(work)
  assert.equal(config.extraResources.some((item: { from: string }) => item.from === join(repo, '.stage')), false)
  assert.equal(config.extraResources.some((item: { from: string }) => item.from === join(work, 'stage')), true)
  for (const key of ['npmRebuild', 'nodeGypRebuild', 'buildDependenciesFromSource', 'forceCodeSigning']) assert.equal(config[key], false)
  assert.equal(config.mac.identity, null); assert.equal(config.mac.notarize, false); assert.deepEqual(config.mac.target, ['dir'])
  assert.equal(config.electronDist, join(repo, 'node_modules/electron/dist'))
  for (const path of [repo, '/Applications/TockTeam.app', '/tmp/raycast-private-mac-package.noindex-Example']) assert.throws(() => privateMacPackageConfig(path), /owned private/)
})

test('copied runtime links cannot reach the source checkout or an outside file', t => {
  const root = mkdtempSync(join(tmpdir(), 'raycast-package-links-')), runtime = join(root, 'runtime')
  t.after(() => rmSync(root, { recursive: true, force: true }))
  mkdirSync(runtime); writeFileSync(join(runtime, 'inside'), 'owned'); writeFileSync(join(root, 'outside'), 'source')
  symlinkSync('inside', join(runtime, 'safe'))
  assert.deepEqual(assertPrivateRuntimeLinks(runtime), { allTargetsStayInsidePrivateRuntime: true, symlinks: 1 })
  symlinkSync('../outside', join(runtime, 'escape'))
  assert.throws(() => assertPrivateRuntimeLinks(runtime), /escapes/)
})
