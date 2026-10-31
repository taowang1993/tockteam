import assert from 'node:assert/strict'
import { createHash, randomUUID } from 'node:crypto'
import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync, lstatSync, realpathSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { test } from 'node:test'
import { captureRosterFixture, removeRosterFixture } from '/Users/taowang/projects/tockteam/scripts/user-raycast-roster-saved-state.mjs'
import { emitSetupCleanupVariant } from './saved-menu-setup-cleanup-variant.mjs'

const workBase = fileURLToPath(new URL('.', import.meta.url))
const emitterPath = join(workBase, 'saved-menu-setup-cleanup-variant.mjs')
const emitterSha256 = '034460231acf26b4abb4645ca817091081b60338ff5dfeda5d3d5372db89edaf'

test('source-creation failure preserves an unsealed fixture until the harness verifies cleanup', async t => {
  assert.equal(createHash('sha256').update(readFileSync(emitterPath)).digest('hex'), emitterSha256, 'Use the reviewed cleanup adapter')
  const createdRoot = join(workBase, `tockteam-user-raycast-roster-${randomUUID()}.noindex`)
  const adapterDirectory = join(createdRoot, 'adapter')
  let harnessReceipt
  let harnessRemoved = false
  let rootIdentity
  let rootRealPath
  let packagePath
  let packageBytes

  try {
    mkdirSync(createdRoot, { mode: 0o700 })
    chmodSync(createdRoot, 0o700)
    const rootStat = lstatSync(createdRoot)
    rootIdentity = Object.freeze({ dev: rootStat.dev, ino: rootStat.ino })
    rootRealPath = realpathSync(createdRoot)

    mkdirSync(adapterDirectory, { mode: 0o700 })
    chmodSync(adapterDirectory, 0o700)
    const emitted = emitSetupCleanupVariant({ directory: adapterDirectory })
    assert.equal(emitted.modulePin.path, emitted.modulePath)
    assert.equal(emitted.modulePin.sha256, '6a7b173e2c991b509da05a1ba46fdc15d2d3410e0cb974b8d01787cbe9d8a6a1')

    const source = join(createdRoot, 'source-000')
    mkdirSync(source, { mode: 0o700 })
    packagePath = join(source, 'package.json')
    packageBytes = Buffer.from(JSON.stringify({
      name: 'setup-preserve-fixture',
      author: 'Setup Preservation Fixture',
      title: 'Setup Preservation Fixture',
      version: '1.0.0',
      commands: [{ name: 'menu', mode: 'menu-bar' }],
    }))
    writeFileSync(packagePath, packageBytes, { flag: 'wx', mode: 0o600 })
    assert.equal(existsSync(join(source, 'menu.js')), false)
    assert.equal(existsSync(join(source, 'icon.png')), false)

    const candidateReceipt = captureRosterFixture(createdRoot)
    assert.deepEqual(candidateReceipt.entries.map(entry => entry.path).sort(), ['', 'adapter', 'adapter/fixture-cleanup.mjs', 'source-000', 'source-000/package.json'])
    const packageEntry = candidateReceipt.entries.find(entry => entry.path === 'source-000/package.json')
    assert.equal(packageEntry.bytes, packageBytes.length)
    assert.equal(packageEntry.sha256, createHash('sha256').update(packageBytes).digest('hex'))
    const adapterEntry = candidateReceipt.entries.find(entry => entry.path === 'adapter/fixture-cleanup.mjs')
    assert.equal(adapterEntry.sha256, emitted.modulePin.sha256)
    assert.equal(adapterEntry.dev, String(emitted.modulePin.dev))
    assert.equal(adapterEntry.ino, String(emitted.modulePin.ino))
    assert.ok(candidateReceipt.totals.bytes < 1024 * 1024, 'Known fixture bytes must remain below 1 MiB')
    // Unknown entries never become cleanup authority merely because a scan found them.
    harnessReceipt = candidateReceipt

    const { finalizeFixture } = await import(pathToFileURL(emitted.modulePath).href)
    let sourceFailure
    try {
      throw new Error('Injected source-creation failure')
    } catch (error) {
      sourceFailure = error instanceof Error ? error.message : String(error)
    }
    assert.equal(sourceFailure, 'Injected source-creation failure')

    const finalized = finalizeFixture({
      createdRoot,
      rootIdentity,
      rootRealPath,
      fixtureSnapshot: undefined,
      report: { phase: 'source-creation' },
      failure: sourceFailure,
    })
    assert.equal(finalized.exitCode, 1)
    assert.equal(finalized.output.phase, 'source-creation')
    assert.equal(finalized.output.error, sourceFailure)
    assert.equal(finalized.output.ownedRootReceipt.path, createdRoot)
    assert.deepEqual({ dev: finalized.output.ownedRootReceipt.dev, ino: finalized.output.ownedRootReceipt.ino }, rootIdentity)
    assert.deepEqual(finalized.output.ownedRootReceipt.cleanup, {
      removed: false,
      verifiedIdentity: false,
      error: 'Fixture setup did not seal its expected contents; preserving data for inspection',
    })

    const currentRoot = lstatSync(createdRoot)
    assert.ok(currentRoot.isDirectory() && !currentRoot.isSymbolicLink())
    assert.equal(currentRoot.dev, rootIdentity.dev)
    assert.equal(currentRoot.ino, rootIdentity.ino)
    assert.equal(realpathSync(createdRoot), rootRealPath)
    assert.ok(readFileSync(packagePath).equals(packageBytes), 'Partial source bytes must remain unchanged')
    assert.deepEqual(captureRosterFixture(createdRoot), harnessReceipt, 'Fixture must match the complete pre-fault harness receipt')
    const preservedAtAssertion = true

    const cleanup = removeRosterFixture(createdRoot, harnessReceipt)
    harnessRemoved = cleanup.removed
    assert.equal(harnessRemoved, true)
    assert.equal(existsSync(createdRoot), false)
    const diagnostic = {
      event: 'setup-preservation-contract',
      phase: 'source-creation',
      sutRemoved: finalized.output.ownedRootReceipt.cleanup.removed,
      preservedAtAssertion,
      harnessRemoved,
      bytes: harnessReceipt.totals.bytes,
      under1MiB: harnessReceipt.totals.bytes < 1024 * 1024,
    }
    assert.deepEqual(diagnostic, {
      event: 'setup-preservation-contract',
      phase: 'source-creation',
      sutRemoved: false,
      preservedAtAssertion: true,
      harnessRemoved: true,
      bytes: harnessReceipt.totals.bytes,
      under1MiB: true,
    })
    t.diagnostic(JSON.stringify(diagnostic))
  } finally {
    if (harnessReceipt && !harnessRemoved && existsSync(createdRoot)) {
      assert.deepEqual(captureRosterFixture(createdRoot), harnessReceipt, 'Only the exact pre-fault receipt may authorize harness cleanup')
      const cleanup = removeRosterFixture(createdRoot, harnessReceipt)
      harnessRemoved = cleanup.removed
      assert.equal(harnessRemoved, true)
    } else if (!harnessReceipt) {
      console.error(`Fixture has no complete receipt and was preserved: ${createdRoot}`)
    }
  }
})

