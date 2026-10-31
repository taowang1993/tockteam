import assert from 'node:assert/strict'
import { createHash, randomUUID } from 'node:crypto'
import { chmodSync, mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { test } from 'node:test'
import { emitVariant } from './saved-menu-batch-variant.mjs'
import { captureRosterFixture, removeRosterFixture } from '/Users/taowang/projects/tockteam/scripts/user-raycast-roster-saved-state.mjs'

const repoRoot = '/Users/taowang/projects/tockteam'
const workBase = fileURLToPath(new URL('.', import.meta.url))
const button = title => ({ type: 'root', props: {}, children: [{ type: 'raycast-menu-bar', props: { title, tooltip: `Saved ${title}`, icon: 'Circle' }, children: [] }] })

function fakeMenus(createMenus, catalog, records) {
  const failIfActivated = () => { throw Error('Cold saved-menu restoration must not activate command code') }
  const menus = createMenus({
    catalog,
    createNative: () => {
      const record = { snapshots: [], closes: 0 }
      records.push(record)
      return {
        update: value => record.snapshots.push(JSON.parse(value)),
        close: () => { record.closes++ },
      }
    },
    icon: bytes => bytes,
    open: failIfActivated,
    send: failIfActivated,
    onTracking: failIfActivated,
    onError: error => { throw error },
  })
  return menus
}

test('a later batch hash failure rejects before any saved menu is published', async t => {
  const fixtureRoot = join(workBase, `tockteam-user-raycast-roster-${randomUUID()}.noindex`)
  mkdirSync(fixtureRoot, { mode: 0o700 })
  chmodSync(fixtureRoot, 0o700)
  const sourceRoot = join(fixtureRoot, 'private-src')
  mkdirSync(sourceRoot, { mode: 0o700 })

  let fixtureReceipt
  let baselineMenus
  let derivedMenus
  const baselinePorts = []
  const derivedPorts = []
  let baselineClosed = false
  let baselineRestoredButtons = 0
  try {
    const { UserRaycastInstallCatalog } = await import(pathToFileURL(join(repoRoot, 'src/user-raycast-catalog.ts')).href)
    const { createUserRaycastDesktopMenus } = await import(pathToFileURL(join(repoRoot, 'src/user-raycast-desktop-menus.ts')).href)
    const { fileIconPNG } = await import(pathToFileURL(join(repoRoot, 'tests/fixtures/user-raycast-file-icon.ts')).href)
    const icon = Buffer.from(fileIconPNG.slice(fileIconPNG.indexOf(',') + 1), 'base64')
    const catalogRoot = join(fixtureRoot, 'catalog'), legacyRoot = join(fixtureRoot, 'legacy')
    const OriginalCatalog = UserRaycastInstallCatalog
    const originalCatalog = new OriginalCatalog({ root: catalogRoot, legacyRoot })

    for (let index = 0; index < 9; index++) {
      const suffix = String(index).padStart(3, '0')
      const extensionId = `batch-fixture-${suffix}`
      const owner = `Batch Fixture Owner ${suffix}`
      const title = `Batch Fixture ${suffix}`
      const command = 'menu'
      const source = join(fixtureRoot, `source-${suffix}`)
      mkdirSync(source, { mode: 0o700 })
      const manifest = {
        name: extensionId,
        author: owner,
        title,
        version: '1.0.0',
        commands: [{ name: command, mode: 'menu-bar', arguments: [{ name: 'query', type: 'text', required: true }] }],
      }
      writeFileSync(join(source, 'package.json'), JSON.stringify(manifest), { flag: 'wx', mode: 0o600 })
      writeFileSync(join(source, `${command}.js`), "throw Error('Synthetic command body must never execute')", { flag: 'wx', mode: 0o600 })
      writeFileSync(join(source, 'icon.png'), icon, { flag: 'wx', mode: 0o600 })

      const candidate = await originalCatalog.prepare(source, command)
      const applied = await originalCatalog.approve(candidate.digest)
      applied.install.enable()
      const launch = { arguments: { query: `Saved query ${suffix}` } }
      applied.install.activateMenu(command, launch, candidate.digest)
      applied.install.updateMenuButton(extensionId, command, candidate.digest, launch, button(`Saved Button ${suffix}`))
    }

    const variant = await emitVariant({ repoRoot, directory: sourceRoot })
    assert.equal(variant.directory, sourceRoot)
    fixtureReceipt = captureRosterFixture(fixtureRoot)
    assert.ok(fixtureReceipt.totals.bytes <= 1024 * 1024, 'The inert contract fixture must remain below 1 MiB')

    baselineMenus = fakeMenus(createUserRaycastDesktopMenus, originalCatalog, baselinePorts)
    assert.equal(await baselineMenus.restore(), true)
    assert.equal(baselinePorts.length, 9)
    baselineRestoredButtons = baselinePorts.length
    assert.deepEqual(baselinePorts.map(port => port.snapshots.at(-1)?.title).sort(),
      Array.from({ length: 9 }, (_, index) => `Saved Button ${String(index).padStart(3, '0')}`).sort())
    baselineMenus.close()
    baselineClosed = true
    assert.ok(baselinePorts.every(port => port.closes === 1))
    baselinePorts.length = 0

    const { UserRaycastInstallCatalog: DerivedCatalog } = await import(pathToFileURL(join(variant.directory, 'user-raycast-catalog.ts')).href)
    const { createUserRaycastDesktopMenus: createDerivedMenus } = await import(pathToFileURL(join(variant.directory, 'user-raycast-desktop-menus.ts')).href)
    const batchSizes = []
    const firstBatchDigests = []
    const hashBatch = jobSpans => {
      batchSizes.push(jobSpans.length)
      if (batchSizes.length === 2) throw Error('Injected batch hash failure')
      assert.ok(Array.isArray(jobSpans) && jobSpans.length === 8)
      const digests = jobSpans.map(spans => {
        assert.ok(Array.isArray(spans) && spans.length > 0)
        const hash = createHash('sha256')
        for (const span of spans) hash.update(span)
        return hash.digest('hex')
      })
      firstBatchDigests.push(...digests)
      return digests
    }
    const derivedCatalog = new DerivedCatalog({ root: catalogRoot, legacyRoot, hashBatch })
    derivedMenus = fakeMenus(createDerivedMenus, derivedCatalog, derivedPorts)

    let restoreError
    try { await derivedMenus.restore() } catch (error) { restoreError = error }
    assert.equal(derivedPorts.length, 0, 'A later batch failure must not publish buttons from the first batch')
    assert.equal(restoreError?.message, 'Injected batch hash failure', 'Restore must reject with the later batch error')
    assert.deepEqual(batchSizes, [8, 1])
    assert.equal(firstBatchDigests.length, 8)
    assert.ok(firstBatchDigests.every(digest => /^[a-f0-9]{64}$/u.test(digest)))
  } finally {
    if (derivedMenus) derivedMenus.close()
    if (baselineMenus && !baselineClosed) baselineMenus.close()
    assert.ok(baselinePorts.every(port => port.closes === 1), 'Every baseline fake controller must close exactly once')
    assert.ok(derivedPorts.every(port => port.closes === 1), 'Every derived fake controller must close exactly once')
    if (fixtureReceipt) {
      assert.deepEqual(captureRosterFixture(fixtureRoot), fixtureReceipt, 'Fixture bytes or identities changed during restore')
      const cleanup = removeRosterFixture(fixtureRoot, fixtureReceipt)
      assert.equal(cleanup.removed, true)
      t.diagnostic(JSON.stringify({ event:'small-fixture-cleanup',removed:cleanup.removed,bytes:fixtureReceipt.totals.bytes,baselineRestoredButtons,derivedPublishedButtons:derivedPorts.length,derivedClosed:derivedPorts.filter(port=>port.closes===1).length }))
    } else {
      console.error(`Fixture has no complete cleanup receipt and was preserved: ${fixtureRoot}`)
    }
  }
})

