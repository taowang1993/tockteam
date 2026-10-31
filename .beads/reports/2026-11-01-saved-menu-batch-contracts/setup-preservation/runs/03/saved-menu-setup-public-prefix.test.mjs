import assert from 'node:assert/strict'
import { createHash, randomUUID } from 'node:crypto'
import { chmodSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync, lstatSync, realpathSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { test } from 'node:test'
import { captureRosterFixture, removeRosterFixture } from '/Users/taowang/projects/tockteam/scripts/user-raycast-roster-saved-state.mjs'
import { fileIconPNG } from '/Users/taowang/projects/tockteam/tests/fixtures/user-raycast-file-icon.ts'
import { emitSetupCleanupVariant } from './saved-menu-setup-cleanup-variant.mjs'

const workBase = fileURLToPath(new URL('.', import.meta.url))
const emitterPath = join(workBase, 'saved-menu-setup-cleanup-variant.mjs')
const emitterSha256 = '034460231acf26b4abb4645ca817091081b60338ff5dfeda5d3d5372db89edaf'
const adapterSha256 = '6a7b173e2c991b509da05a1ba46fdc15d2d3410e0cb974b8d01787cbe9d8a6a1'

async function preservePublicPrefix(t, phase) {
  assert.equal(createHash('sha256').update(readFileSync(emitterPath)).digest('hex'), emitterSha256)
  const createdRoot = join(workBase, `tockteam-user-raycast-roster-${randomUUID()}.noindex`)
  const adapterDirectory = join(createdRoot, 'adapter')
  let harnessReceipt
  let harnessRemoved = false
  let rootIdentity
  let rootRealPath

  try {
    mkdirSync(createdRoot, { mode: 0o700 })
    chmodSync(createdRoot, 0o700)
    const rootStat = lstatSync(createdRoot)
    rootIdentity = Object.freeze({ dev: rootStat.dev, ino: rootStat.ino })
    rootRealPath = realpathSync(createdRoot)

    mkdirSync(adapterDirectory, { mode: 0o700 })
    chmodSync(adapterDirectory, 0o700)
    const emitted = emitSetupCleanupVariant({ directory: adapterDirectory })
    assert.equal(emitted.modulePin.sha256, adapterSha256)
    const { finalizeFixture } = await import(pathToFileURL(emitted.modulePath).href)

    const source = join(createdRoot, 'source-000')
    mkdirSync(source, { mode: 0o700 })
    const extensionId = 'setup-prefix-fixture'
    const owner = 'Setup Prefix Owner'
    const command = 'menu'
    const manifestBytes = Buffer.from(JSON.stringify({
      name: extensionId,
      author: owner,
      title: 'Setup Prefix Fixture',
      version: '1.0.0',
      commands: [{ name: command, mode: 'menu-bar' }],
    }))
    const commandBytes = Buffer.from("throw Error('Synthetic menu command must not execute')")
    const iconBytes = Buffer.from(fileIconPNG.slice(fileIconPNG.indexOf(',') + 1), 'base64')
    writeFileSync(join(source, 'package.json'), manifestBytes, { flag: 'wx', mode: 0o600 })
    writeFileSync(join(source, 'menu.js'), commandBytes, { flag: 'wx', mode: 0o600 })
    writeFileSync(join(source, 'icon.png'), iconBytes, { flag: 'wx', mode: 0o600 })
    const sourceBytesBefore = new Map([
      ['package.json', manifestBytes], ['menu.js', commandBytes], ['icon.png', iconBytes],
    ])

    const { UserRaycastInstallCatalog } = await import(pathToFileURL('/Users/taowang/projects/tockteam/src/user-raycast-catalog.ts').href)
    const catalogRoot = join(createdRoot, 'catalog')
    const legacyRoot = join(createdRoot, 'legacy')
    const catalog = new UserRaycastInstallCatalog({ root: catalogRoot, legacyRoot })
    const candidate = await catalog.prepare(source, command)
    assert.equal(candidate.extensionId, extensionId)
    const applied = await catalog.approve(candidate.digest)

    if (phase === 'state-seeding') {
      applied.install.enable()
      assert.equal(applied.install.updateCommandMetadata(extensionId, command, candidate.digest,
        { subtitle: 'Saved prefix before interruption' }), 'Saved prefix before interruption')
    }

    const entry = catalog.entry(applied.id)
    assert.equal(entry.id, applied.id)
    assert.ok(entry.inventory)
    assert.equal(entry.inventory.candidate.digest, candidate.digest)
    assert.equal(entry.inventory.candidate.extensionId, extensionId)
    assert.equal(entry.inventory.ownerOrAuthorName, owner)
    assert.equal(entry.inventory.enabled, phase === 'state-seeding')
    if (phase === 'state-seeding') {
      assert.equal(entry.inventory.commands.find(item => item.command === command)?.launch?.subtitle, 'Saved prefix before interruption')
    }

    assert.deepEqual(readdirSync(createdRoot).sort(), ['adapter', 'catalog', 'source-000'])
    assert.deepEqual(readdirSync(adapterDirectory), ['fixture-cleanup.mjs'])
    assert.deepEqual(readdirSync(source).sort(), ['icon.png', 'menu.js', 'package.json'])
    for (const [name, bytes] of sourceBytesBefore) assert.ok(readFileSync(join(source, name)).equals(bytes), `${name} source bytes changed`)
    assert.equal(existsSync(legacyRoot), false, 'The unused legacy root must not be created')

    const candidateReceipt = captureRosterFixture(createdRoot)
    assert.equal(candidateReceipt.totals.symlinks, 0)
    assert.ok(candidateReceipt.entries.every(item => item.kind === 'file' || item.kind === 'directory'))
    assert.deepEqual(candidateReceipt.entries.filter(item => item.path.split('/')[0] !== '').map(item => item.path.split('/')[0]).filter((name, index, values) => values.indexOf(name) === index).sort(),
      ['adapter', 'catalog', 'source-000'])
    const adapterEntry = candidateReceipt.entries.find(item => item.path === 'adapter/fixture-cleanup.mjs')
    assert.equal(adapterEntry.sha256, adapterSha256)
    assert.equal(adapterEntry.dev, String(emitted.modulePin.dev))
    assert.equal(adapterEntry.ino, String(emitted.modulePin.ino))
    for (const [name, bytes] of sourceBytesBefore) {
      const item = candidateReceipt.entries.find(row => row.path === `source-000/${name}`)
      assert.ok(item)
      assert.equal(item.bytes, bytes.length)
      assert.equal(item.sha256, createHash('sha256').update(bytes).digest('hex'))
    }
    assert.ok(candidateReceipt.totals.bytes < 1024 * 1024)
    // Cleanup authority is assigned only after public output, tree shape, and source bytes validate.
    harnessReceipt = candidateReceipt

    let sourceFailure
    try { throw new Error(`Injected ${phase} interruption`) } catch (error) {
      sourceFailure = error instanceof Error ? error.message : String(error)
    }
    const finalized = finalizeFixture({
      createdRoot,
      rootIdentity,
      rootRealPath,
      fixtureSnapshot: undefined,
      report: { phase },
      failure: sourceFailure,
    })
    assert.equal(finalized.exitCode, 1)
    assert.equal(finalized.output.phase, phase)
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
    for (const [name, bytes] of sourceBytesBefore) assert.ok(readFileSync(join(source, name)).equals(bytes), `${name} bytes changed after interruption`)
    assert.deepEqual(captureRosterFixture(createdRoot), harnessReceipt, 'All bytes and identities must match the complete pre-fault receipt')
    const preservedAtAssertion = true

    const cleanup = removeRosterFixture(createdRoot, harnessReceipt)
    harnessRemoved = cleanup.removed
    assert.equal(harnessRemoved, true)
    assert.equal(existsSync(createdRoot), false)
    const diagnostic = {
      event: 'setup-preservation-contract',
      phase,
      sutRemoved: finalized.output.ownedRootReceipt.cleanup.removed,
      preservedAtAssertion,
      harnessRemoved,
      bytes: harnessReceipt.totals.bytes,
      under1MiB: harnessReceipt.totals.bytes < 1024 * 1024,
    }
    assert.deepEqual(diagnostic, {
      event: 'setup-preservation-contract', phase, sutRemoved: false, preservedAtAssertion: true,
      harnessRemoved: true, bytes: harnessReceipt.totals.bytes, under1MiB: true,
    })
    t.diagnostic(JSON.stringify(diagnostic))
  } finally {
    if (harnessReceipt && !harnessRemoved && existsSync(createdRoot)) {
      assert.deepEqual(captureRosterFixture(createdRoot), harnessReceipt, 'Only the known pre-fault receipt may authorize harness cleanup')
      const cleanup = removeRosterFixture(createdRoot, harnessReceipt)
      harnessRemoved = cleanup.removed
      assert.equal(harnessRemoved, true)
    } else if (!harnessReceipt) {
      console.error(`Fixture has no complete validated receipt and was preserved: ${createdRoot}`)
    }
  }
}

test('catalog approval prefix preserves an owned install after setup interruption', async t => {
  await preservePublicPrefix(t, 'catalog-approval')
})

test('first saved command metadata write prefix preserves state after setup interruption', async t => {
  await preservePublicPrefix(t, 'state-seeding')
})

