import assert from 'node:assert/strict'
import { existsSync, mkdirSync, realpathSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

import { captureRosterFixture, removeRosterFixture } from '../scripts/user-raycast-roster-saved-state.mjs'

function createOwnedRosterRoot() {
  const root = join(realpathSync(tmpdir()), `tockteam-user-raycast-roster-${randomUUID()}.noindex`)
  mkdirSync(root, { mode: 0o700 })
  return root
}

test('standalone saved-menu fixture retains current and previous bundles and a sealed inventory', async () => {
  const { prepareRosterFixture } = await import('../scripts/user-raycast-roster-fixture.mjs')
  const root = createOwnedRosterRoot()
  const fixture = await prepareRosterFixture(root, {
    keyedCount: 2, largeTarget: true, savedMenus: true, existingState: true,
    ensureCurrent: () => {},
  })
  try {
    assert.deepEqual(fixture.privateMetadata, {
      subtitleRecords: 375, subtitleBytesPerRecord: 510, preferenceNamespaces: 3,
      savedMenuRecords: 2, valuesVerified: true,
    })
    assert.equal(fixture.seededPrivateStateFolders, 3)
    assert.deepEqual(fixture.keyed.map(({ extensionId }) => extensionId), ['benchmark-000', 'benchmark-001'])
    for (const target of fixture.keyed) {
      assert.equal(target.install.status().hasPrevious, true)
      assert.equal(target.install.menuRecords()[0]?.button?.title, `Saved ${target.extensionId}`)
    }
    assert.deepEqual(captureRosterFixture(root), fixture.fixtureSnapshot)
  } finally {
    assert.equal(removeRosterFixture(root, fixture.fixtureSnapshot).removed, true)
  }
})

test('standalone saved-menu fixture refuses a nonempty owned root', async () => {
  const { prepareRosterFixture } = await import('../scripts/user-raycast-roster-fixture.mjs')
  const root = createOwnedRosterRoot()
  writeFileSync(join(root, 'existing.txt'), 'Existing fixture evidence', { flag: 'wx', mode: 0o600 })
  const initial = captureRosterFixture(root)
  try {
    await assert.rejects(prepareRosterFixture(root, {
      keyedCount: 2, largeTarget: false, savedMenus: true, existingState: true,
      ensureCurrent: () => {},
    }), /empty roster fixture/u)
    assert.deepEqual(captureRosterFixture(root), initial)
  } finally {
    assert.equal(removeRosterFixture(root, initial).removed, true)
  }
})

function runBenchmark(mode: string) {
  const script = fileURLToPath(new URL('../scripts/user-raycast-roster-benchmark.mjs', import.meta.url))
  const result = spawnSync(process.execPath, [script, mode], { encoding: 'utf8', timeout: 120_000 })
  assert.equal(result.status, 0, result.stderr || result.stdout)
  const report = JSON.parse(result.stdout.trim().split('\n').at(-1)!)
  return { report, output: result.stdout }
}

test('existing-state smoke benchmark seeds empty canonical private namespaces', () => {
  const { report } = runBenchmark('--smoke-existing-state')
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

test('saved-menu smoke benchmark measures persisted buttons and private metadata without running extension code', () => {
  const { report } = runBenchmark('--smoke-saved-menus')
  assert.equal(report.scenario, 'saved-menu-buttons-and-private-metadata')
  assert.equal(report.fixture.savedMenuButtons, 2, 'The two keyed installs have saved buttons; legacy remains unactivated')
  assert.match(report.fixture.privateStatePayload, /subtitle|preference|menu|launch/iu)
  assert.ok(report.fixture.privateMetadata.subtitleRecords > 0)
  assert.equal(report.fixture.privateMetadata.preferenceNamespaces, 3)

  const restored = report.measurements.savedDesktopMenuRestore[0]
  assert.equal(restored.restoredButtons, 2)
  assert.equal(restored.simulatedNativeControllers, 2)
  assert.equal(restored.simulatedNativeClosed, 2)
  assert.equal(restored.runtimeCalls, 0)
  assert.equal(restored.errors, 0)

  const refresh = report.measurements.mainSavedMenuRefreshSync[0]
  assert.equal(refresh.sourceMenuRecords, 2)
  assert.equal(refresh.timerArms, 1)
  assert.equal(refresh.timerCallbacks, 0)
  assert.equal(refresh.refreshCalls, 0)
  assert.equal(refresh.loggedErrors, 0)

  assert.ok(report.sourceSha256['scripts/user-raycast-roster-benchmark.mjs'])
  assert.ok(report.sourceSha256['scripts/user-raycast-roster-saved-state.mjs'], 'Source hashes include the new saved-state helper')
  assert.equal(report.ownedRootReceipt.cleanup.removed, true)
  assert.equal(report.ownedRootReceipt.cleanup.verifiedIdentity, true)
  assert.equal(existsSync(report.ownedRootReceipt.path), false)
  assert.match(report.limitations.join('\n'), /simulated native/iu)
  assert.match(report.limitations.join('\n'), /no runtime|runtime.*not (?:run|executed)/iu)
  assert.match(report.limitations.join('\n'), /no OS|OS menus were not opened|AppKit was not invoked/iu)
})

test('near-capacity saved-menu smoke reports the bounded 128-command private fixture', () => {
  const { report } = runBenchmark('--smoke-near-capacity-saved-menus')
  assert.equal(report.scenario, 'saved-menu-buttons-and-private-metadata')
  assert.equal(report.samples, 1)
  assert.equal(report.fixture.keyedInstallations, 2)
  assert.equal(report.fixture.legacyInstallations, 1)
  assert.equal(report.fixture.rootLoadRows, 375)
  assert.equal(report.fixture.maxDeclaredCommands, 128)
  assert.equal(report.fixture.maxBuiltCommands, 125)
  assert.equal(report.fixture.maxUnbuiltCommands, 3)
  assert.equal(report.fixture.maxSourceFilesIncludingPackage, 127)
  assert.equal(report.fixture.savedSelectionAddsOneFile, true)
  assert.equal(report.fixture.maxCurrentAndPreviousEachNearCapacity, true)
  assert.equal(report.fixture.maxManifestBytes, 131_072)
  assert.equal(report.fixture.maxCandidateInputBytes, 16 * 1024 * 1024 - 4096)
  assert.equal(report.fixture.privateMetadata.subtitleRecords, 375)
  assert.equal(report.fixture.privateMetadata.subtitleBytesPerRecord, 510)
  assert.equal(report.fixture.privateMetadata.preferenceNamespaces, 3)
  assert.equal(report.fixture.savedMenuButtons, 2)

  const restored = report.measurements.savedDesktopMenuRestore[0]
  assert.equal(restored.restoredButtons, 2)
  assert.equal(restored.simulatedNativeControllers, 2)
  assert.equal(restored.simulatedNativeClosed, 2)
  assert.equal(restored.runtimeCalls, 0)
  assert.equal(restored.errors, 0)
  const refresh = report.measurements.mainSavedMenuRefreshSync[0]
  assert.equal(refresh.sourceMenuRecords, 2)
  assert.equal(refresh.timerArms, 1)
  assert.equal(refresh.timerCallbacks, 0)
  assert.equal(refresh.refreshCalls, 0)
  assert.equal(refresh.loggedErrors, 0)

  assert.ok(report.sourceSha256['scripts/user-raycast-roster-benchmark.mjs'])
  assert.ok(report.sourceSha256['scripts/user-raycast-roster-saved-state.mjs'])
  assert.equal(report.ownedRootReceipt.cleanup.removed, true)
  assert.equal(report.ownedRootReceipt.cleanup.verifiedIdentity, true)
  assert.equal(existsSync(report.ownedRootReceipt.path), false)
  assert.match(report.limitations.join('\n'), /simulated native/iu)
  assert.match(report.limitations.join('\n'), /no runtime|runtime.*not (?:run|executed)/iu)
  assert.match(report.limitations.join('\n'), /no OS|OS menus were not opened|AppKit was not invoked/iu)
})
