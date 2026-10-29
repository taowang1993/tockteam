import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

test('existing-state smoke benchmark seeds empty canonical private namespaces', () => {
  const script = fileURLToPath(new URL('../scripts/user-raycast-roster-benchmark.mjs', import.meta.url))
  const result = spawnSync(process.execPath, [script, '--smoke-existing-state'], { encoding: 'utf8', timeout: 120_000 })
  assert.equal(result.status, 0, result.stderr || result.stdout)
  const report = JSON.parse(result.stdout.trim().split('\n').at(-1)!)
  assert.equal(report.scenario, 'existing-state-without-menus')
  assert.equal(report.fixture.seededPrivateStateFolders, 3)
  assert.match(report.fixture.privateStatePayload, /empty canonical namespace/u)
  for (const name of ['createNative', 'icon', 'open', 'send', 'onTracking', 'onError']) assert.equal(report.measurements.inertDesktopMenuRestore[0].nativeBoundaryCalls[name], 0)
  assert.equal(report.measurements.mainMenuRefreshSync[0].refreshCalls, 0)
  assert.equal(report.measurements.mainMenuRefreshSync[0].loggedErrors, 0)
  assert.ok(report.sourceSha256 && Object.keys(report.sourceSha256).length)
  assert.ok(report.sourceSha256['scripts/user-raycast-roster-benchmark.mjs'])
  assert.equal(report.ownedRootReceipt.cleanup.removed, true)
  assert.equal(report.ownedRootReceipt.cleanup.verifiedIdentity, true)
  assert.equal(report.ownedRootReceipt.cleanup.bytes >= 0, true)
  assert.equal(existsSync(report.ownedRootReceipt.path), false)
})
