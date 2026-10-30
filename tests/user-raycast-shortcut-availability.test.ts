import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { crc32, deflateSync } from 'node:zlib'
import { test, type TestContext } from 'node:test'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import { UserRaycastInstallCatalog } from '../src/user-raycast-catalog.ts'
import { createUserRaycastLauncherSearch } from '../src/user-raycast-launcher-search.ts'
import type { LauncherInternalResultItem } from '../src/launcher-actions.ts'

function tinyPng(): Buffer {
  const header = Buffer.alloc(13); header.writeUInt32BE(1, 0); header.writeUInt32BE(1, 4); header[8] = 8; header[9] = 6
  const chunk = (type: string, data: Buffer) => {
    const name = Buffer.from(type), body = Buffer.concat([name, data]), length = Buffer.alloc(4), checksum = Buffer.alloc(4)
    length.writeUInt32BE(data.length); checksum.writeUInt32BE(crc32(body))
    return Buffer.concat([length, body, checksum])
  }
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', header), chunk('IDAT', deflateSync(Buffer.from([0, 1, 2, 3, 255]))), chunk('IEND', Buffer.alloc(0))])
}

function fixture(t: TestContext) {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-shortcut-availability-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const catalog = new UserRaycastInstallCatalog({ root: join(root, 'catalog'), legacyRoot: join(root, 'legacy') })
  const marker = join(root, 'command-imported')
  const source = (name: string, commands: readonly Readonly<{ name: string; mode: string }>[], missing: readonly string[] = []) => {
    const folder = join(root, `source-${name}`); mkdirSync(join(folder, 'assets'), { recursive: true })
    writeFileSync(join(folder, 'package.json'), JSON.stringify({ name, title: name, icon: 'fixture.png', commands }))
    writeFileSync(join(folder, 'assets', 'fixture.png'), tinyPng())
    writeFileSync(join(folder, 'icon.png'), tinyPng())
    for (const command of commands) if (!missing.includes(command.name)) writeFileSync(join(folder, `${command.name}.js`), `require('node:fs').writeFileSync(${JSON.stringify(marker)}, 'executed')`)
    return folder
  }
  const install = async (folder: string, command: string, enable = true) => {
    const candidate = await catalog.prepare(folder, command), approved = await catalog.approve(candidate.digest)
    if (enable) approved.install.enable()
    return approved
  }
  return { root, marker, catalog, source, install }
}

type SearchOptions = NonNullable<Parameters<typeof createUserRaycastLauncherSearch>[1]>

function provider(catalog: UserRaycastInstallCatalog | undefined, onIndexedItems: (items: readonly LauncherInternalResultItem[]) => void, extra: Partial<SearchOptions> = {}) {
  return createUserRaycastLauncherSearch(() => catalog, {
    readFallbacks: () => [{ installationId: 'legacy', command: 'preserved-fallback' }],
    writeFallbacks: () => { throw Error('Searching must not write fallback settings') },
    onIndexedItems,
    ...extra,
  })
}

test('publishes one frozen complete enabled-command inventory before caller filters it', async t => {
  const f = fixture(t)
  const enabled = await f.install(f.source('enabled', [
    { name: 'view', mode: 'view' }, { name: 'background', mode: 'no-view' }, { name: 'menu', mode: 'menu-bar' },
    { name: 'unsupported', mode: 'unknown' }, { name: 'missing', mode: 'view' },
  ], ['missing']), 'view')
  const disabled = await f.install(f.source('disabled', [{ name: 'off', mode: 'view' }]), 'off', false)
  const unapproved = new UserRaycastInstall(join(f.root, 'legacy'))
  const pendingFolder = f.source('pending', [{ name: 'pending', mode: 'view' }])
  unapproved.prepare(pendingFolder, 'pending')
  const selectedBefore = f.catalog.selected().id
  const fallbackChoices = [{ installationId: 'legacy', command: 'preserved-fallback' }]
  let observed: readonly LauncherInternalResultItem[] | undefined, calls = 0
  const search = provider(f.catalog, items => { calls++; observed = items }, { readFallbacks: () => fallbackChoices })
  const rows = await search.loadIndexedItems()
  assert.equal(calls, 1)
  assert.equal(observed, rows)
  assert.ok(Object.isFrozen(rows) && rows.every(Object.isFrozen))
  assert.deepEqual(rows.map(row => row.id), [
    `user-raycast:${enabled.id}:view`, `user-raycast:${enabled.id}:background`, `user-raycast:${enabled.id}:menu`,
  ])
  assert.equal(search.lastError, 'Some extension commands are unavailable. Review Extensions.')
  assert.equal(f.catalog.selected().id, selectedBefore)
  assert.deepEqual(fallbackChoices, [{ installationId: 'legacy', command: 'preserved-fallback' }])
  assert.equal(f.catalog.installation(disabled.id).status().enabled, false)
  assert.equal(existsSync(f.marker), false)
})

test('missing catalog reports a successful frozen empty inventory; a current iteration failure clears the observer', async t => {
  let received: readonly LauncherInternalResultItem[] | undefined
  const absent = provider(undefined, items => { received = items })
  const absentRows = await absent.loadIndexedItems()
  assert.deepEqual(absentRows, [])
  assert.equal(received, absentRows)
  assert.equal(absent.lastError, undefined)

  const f = fixture(t)
  const brokenCatalog = f.catalog
  brokenCatalog.iterateEntries = () => { throw Error('private catalog path') }
  received = undefined
  const broken = provider(brokenCatalog, items => { received = items })
  const brokenRows = await broken.loadIndexedItems()
  assert.deepEqual(brokenRows, [])
  assert.equal(received, brokenRows)
  assert.equal(broken.lastError, 'Installed commands could not be read. Review Extensions.')
})

test('an obsolete canceled scan cannot publish or clear a newer complete inventory', async t => {
  const f = fixture(t), approved = await f.install(f.source('scan', [{ name: 'run', mode: 'view' }]), 'run')
  const imageGate = Promise.withResolvers<string>(), imageEntered = Promise.withResolvers<void>()
  let scanCount = 0
  const observed: Array<readonly LauncherInternalResultItem[]> = []
  const search = provider(f.catalog, rows => { observed.push(rows) }, {
    createIconScan: () => {
      const defer = ++scanCount === 1
      return { image: async (_png: Buffer | undefined) => {
        if (!defer) return 'data:image/png;base64,AAAA'
        imageEntered.resolve(); return await imageGate.promise
      } }
    },
  })
  const oldOwner = new AbortController()
  const obsolete = search.loadIndexedItems(oldOwner.signal)
  await imageEntered.promise
  const current = await search.loadIndexedItems(new AbortController().signal)
  assert.deepEqual(current.map(row => row.id), [`user-raycast:${approved.id}:run`])
  assert.equal(observed.length, 1)
  assert.equal(observed[0], current)
  oldOwner.abort()
  imageGate.resolve('data:image/png;base64,AAAA')
  await assert.rejects(obsolete, /canceled/i)
  assert.equal(observed.length, 1)
  assert.equal(observed[0], current)
})

test('callback failures do not corrupt provider results, while callback cancellation is rechecked before return', async t => {
  const f = fixture(t), approved = await f.install(f.source('callback', [{ name: 'run', mode: 'view' }]), 'run')
  const failedCallback = provider(f.catalog, () => { throw Error('observer failed') })
  const rows = await failedCallback.loadIndexedItems()
  assert.deepEqual(rows.map(row => row.id), [`user-raycast:${approved.id}:run`])
  assert.equal(failedCallback.lastError, undefined)

  const controller = new AbortController()
  const cancelFromObserver = provider(f.catalog, items => { assert.ok(items.length > 0); controller.abort() })
  await assert.rejects(cancelFromObserver.loadIndexedItems(controller.signal), /canceled/i)
  assert.equal(existsSync(f.marker), false)
})
