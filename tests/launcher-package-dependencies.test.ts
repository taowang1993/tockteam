import assert from 'node:assert/strict'
import { type ChildProcess } from 'node:child_process'
import { mkdtemp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { prepareSmokeEnvironmentRoots, smokeEnvironment, withSmokeEnvironment } from '../scripts/launcher-packaged-smoke.mjs'
// @ts-expect-error The proof-runner observation helpers are implemented in JavaScript.
import { hasOwnedChildRetired, spawnOwnedChild, watchTrackedChild } from '../scripts/trusted-raycast-process.mjs'

test('Mac package discovery leaves existing dependencies untouched despite automatic-install settings', { skip: process.platform !== 'darwin', timeout: 30_000 }, async t => {
  const temporary = await mkdtemp(join(tmpdir(), 'tockteam-package-dependencies-'))
  let child: ChildProcess | undefined
  let retire: ((graceMs?: number) => Promise<void>) | undefined
  t.after(async () => {
    if (child !== undefined) {
      assert.ok(retire)
      await retire(500)
      assert.ok(hasOwnedChildRetired(child, { group: true }))
    }
    await rm(temporary, { recursive: true, force: true })
  })
  const project = join(temporary, 'project')
  const app = join(project, 'app-input')
  const dependency = join(project, 'fixture-tool')
  const profile = join(temporary, 'profile')
  await mkdir(project)
  await Promise.all([mkdir(app), mkdir(dependency), mkdir(join(project, 'node_modules'))])
  await writeFile(join(project, 'package.json'), JSON.stringify({
    name: 'owned-package-fixture', version: '1.0.0', private: true, packageManager: 'pnpm@11.21.0',
    dependencies: { 'owned-fixture-tool': 'file:./fixture-tool' },
    scripts: { postinstall: `node -e "require('node:fs').writeFileSync('unexpected-install-script', 'ran')"` },
  }))
  await writeFile(join(project, 'pnpm-workspace.yaml'), 'packages:\n  - .\n')
  await writeFile(join(dependency, 'package.json'), JSON.stringify({ name: 'owned-fixture-tool', version: '1.0.0' }))
  await writeFile(join(app, 'package.json'), JSON.stringify({ name: 'private-app-input', version: '1.0.0', packageManager: 'pnpm@11.21.0' }))
  await writeFile(join(project, 'node_modules', 'owner.txt'), 'preserve existing dependencies\n')
  await prepareSmokeEnvironmentRoots(profile)
  const environment = smokeEnvironment({
    CI: 'false',
    PNPM_CONFIG_VERIFY_DEPS_BEFORE_RUN: 'install',
    pnpm_config_verify_deps_before_run: 'install',
    PNPM_CONFIG_IGNORE_SCRIPTS: 'true',
    PNPM_CONFIG_IGNORE_PNPMFILE: 'true',
    PNPM_CONFIG_OFFLINE: 'true',
    PNPM_CONFIG_FROZEN_LOCKFILE: 'false',
  }, profile)
  delete environment.NODE_TEST_CONTEXT
  const cli = join(import.meta.dirname, '../node_modules/pnpm/bin/pnpm.mjs')
  child = spawnOwnedChild(process.execPath, [cli, '--workspace-root', 'exec', '/bin/pwd'], {
    cwd: app, env: environment, detached: true, shell: false, stdio: ['ignore', 'pipe', 'pipe'],
  }) as ChildProcess
  const cleanup = watchTrackedChild(child)
  retire = cleanup
  let output = ''
  child.stdout?.on('data', bytes => { output += String(bytes) })
  child.stderr?.on('data', bytes => { output += String(bytes) })
  const terminal = await new Promise<{ code: number | null; signal: NodeJS.Signals | null }>((resolve, reject) => {
    child!.once('error', reject)
    child!.once('close', (code, signal) => resolve({ code, signal }))
  })
  await cleanup(500)
  assert.ok(hasOwnedChildRetired(child, { group: true }))
  child = undefined
  retire = undefined
  assert.equal(terminal.code, 0, output)
  assert.ok(output.trim().endsWith(project), output)
  assert.deepEqual(await readdir(join(project, 'node_modules')), ['owner.txt'], 'A folder lookup must not install or replace dependencies')
  assert.equal(await readFile(join(project, 'node_modules', 'owner.txt'), 'utf8'), 'preserve existing dependencies\n')
  await assert.rejects(readFile(join(project, 'pnpm-lock.yaml')), { code: 'ENOENT' })
  await assert.rejects(readFile(join(project, 'unexpected-install-script')), { code: 'ENOENT' })
})

test('packaging restores caller package-manager settings after an operation fails', async () => {
  const keys = ['pnpm_config_verify_deps_before_run', 'PNPM_CONFIG_VERIFY_DEPS_BEFORE_RUN'] as const
  const previous = keys.map(key => process.env[key])
  process.env[keys[0]] = 'install'
  process.env[keys[1]] = 'error'
  const caller = keys.map(key => process.env[key])
  const failure = new Error('owned packaging failure')
  try {
    await assert.rejects(withSmokeEnvironment(async () => {
      for (const key of keys) assert.equal(process.env[key], 'false')
      throw failure
    }), error => error === failure)
    keys.forEach((key, index) => assert.equal(process.env[key], caller[index]))
  } finally {
    keys.forEach((key, index) => {
      if (previous[index] === undefined) delete process.env[key]
      else process.env[key] = previous[index]
    })
  }
})
