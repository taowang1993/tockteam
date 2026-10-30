import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { crc32, deflateSync } from 'node:zlib'
import { test, type TestContext } from 'node:test'
import type { LauncherActionRecord, LauncherInternalResultItem } from '../src/launcher-actions.ts'
import { UserRaycastInstallCatalog } from '../src/user-raycast-catalog.ts'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import { createUserRaycastLauncherSearch, USER_RAYCAST_SEARCH_HANDLER, USER_RAYCAST_SEARCH_SOURCE } from '../src/user-raycast-launcher-search.ts'
import type { LauncherCommandShortcut } from '../src/launcher-command-shortcuts.ts'

function png(): Buffer {
  const header = Buffer.alloc(13); header.writeUInt32BE(1, 0); header.writeUInt32BE(1, 4); header[8] = 8; header[9] = 6
  const row = Buffer.from([0, 80, 175, 208, 255])
  const chunk = (type: string, data: Buffer) => {
    const name = Buffer.from(type), body = Buffer.concat([name, data]), length = Buffer.alloc(4), checksum = Buffer.alloc(4)
    length.writeUInt32BE(data.length); checksum.writeUInt32BE(crc32(body))
    return Buffer.concat([length, body, checksum])
  }
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', header), chunk('IDAT', deflateSync(row)), chunk('IEND', Buffer.alloc(0))])
}

function fixture(t: TestContext) {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-shortcut-targets-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const source = join(root, 'source'), catalogRoot = join(root, 'catalog'), legacyRoot = join(root, 'legacy'), marker = join(root, 'command-imported')
  mkdirSync(join(source, 'assets'), { recursive: true })
  const writePackage = (version = '1') => writeFileSync(join(source, 'package.json'), JSON.stringify({ name: 'shortcut-target-fixture', title: 'Shortcut Target Fixture', version,
    icon: 'fixture.png', commands: [
      { name: 'view', title: 'View Command', mode: 'view' },
      { name: 'no-view', title: 'No View Command', mode: 'no-view' },
      { name: 'menu', title: 'Menu Command', mode: 'menu-bar' },
    ] }))
  writePackage()
  for (const command of ['view', 'no-view', 'menu']) writeFileSync(join(source, `${command}.js`), `require('node:fs').writeFileSync(${JSON.stringify(marker)}, 'must not execute')`)
  writeFileSync(join(source, 'icon.png'), png())
  writeFileSync(join(source, 'assets', 'fixture.png'), png())
  const catalog = new UserRaycastInstallCatalog({ root: catalogRoot, legacyRoot })
  return { root, source, catalogRoot, legacyRoot, marker, catalog, writePackage }
}

function record(row: LauncherInternalResultItem): LauncherActionRecord {
  return { actionId: 'launcher-action:shortcut-target-test', argument: row.defaultAction.argument, expiresAt: Date.now() + 60_000,
    isDefaultAction: true, handlerKey: row.defaultAction.handlerKey, hideWindowAfterInvocation: false,
    owner: { role: 'launcher', webContentsId: 81 }, requiresConfirmation: false, resultItemId: row.id,
    resultSetId: 'launcher-results:81', sourceExtension: row.sourceExtension, acceptsCommandInput: true }
}

function binding(installationId: string, command: string, accelerator = 'Command+Alt+T'): LauncherCommandShortcut {
  return { installationId, command, accelerator }
}

test('shortcut targets produce ordinary admitted rows for view, no-view, and input-saving menu commands', async t => {
  const f = fixture(t), candidate = await f.catalog.prepare(f.source, 'view'), approved = await f.catalog.approve(candidate.digest)
  approved.install.enable()
  const selectedBefore = f.catalog.selected().id, provider = createUserRaycastLauncherSearch(() => f.catalog)
  for (const command of ['view', 'no-view', 'menu']) {
    let row: LauncherInternalResultItem
    try { row = await provider.shortcutRow(binding(approved.id, command), () => true) }
    catch (error) { throw new Error(`shortcut target ${command} failed: ${String(error)}`) }
    assert.equal(row.id, `user-raycast:${approved.id}:${command}`)
    assert.equal(row.defaultAction.handlerKey, USER_RAYCAST_SEARCH_HANDLER)
    assert.equal(row.defaultAction.acceptsCommandInput, true)
    assert.equal(row.sourceExtension, USER_RAYCAST_SEARCH_SOURCE)
    assert.equal(provider.inspect(record(row)).fallback, false)
    if (command === 'menu') {
      assert.equal(row.defaultAction.description, 'Start Menu and Save Inputs')
      assert.equal(provider.inspect(record(row)).savesInputs, true)
    }
  }
  assert.equal(f.catalog.selected().id, selectedBefore, 'resolving shortcut rows does not select or rescan an installation')
  assert.equal(existsSync(f.marker), false)
})

test('shortcut target admission rejects disabled, unapproved, missing, removed, and tampered targets; a new approved digest is re-admitted', async t => {
  const f = fixture(t), candidate = await f.catalog.prepare(f.source, 'view'), approved = await f.catalog.approve(candidate.digest)
  approved.install.enable()
  const provider = createUserRaycastLauncherSearch(() => f.catalog), target = binding(approved.id, 'view')
  const unapprovedLegacy = new UserRaycastInstall(f.legacyRoot)
  unapprovedLegacy.prepare(f.source, 'view')
  await assert.rejects(provider.shortcutRow(binding('legacy', 'view'), () => true), /unavailable/i)

  approved.install.disable()
  await assert.rejects(provider.shortcutRow(target, () => true), /unavailable/i)
  approved.install.enable()
  await assert.rejects(provider.shortcutRow(binding(approved.id, 'missing'), () => true), /unavailable/i)

  const oldRow = await provider.shortcutRow(target, () => true)
  writeFileSync(join(f.source, 'view.js'), 'exports.default = function ReviewedUpdate() {}')
  const nextCandidate = await f.catalog.prepare(f.source, 'view')
  assert.equal((await provider.shortcutRow(target, () => true)).defaultAction.argument, oldRow.defaultAction.argument, 'staged bytes do not replace the active approved digest')
  await f.catalog.approve(nextCandidate.digest)
  f.catalog.installation(approved.id).enable()
  const refreshed = await provider.shortcutRow(binding(approved.id, 'view'), () => true)
  assert.equal(JSON.parse(refreshed.defaultAction.argument).digest, nextCandidate.digest)
  const staleAction = { ...record(oldRow), argument: JSON.stringify({ installationId: approved.id, digest: candidate.digest, command: 'view' }) }
  assert.throws(() => provider.resolve(staleAction), /changed|unavailable/i)

  writeFileSync(join(f.catalogRoot, approved.id, 'trust.json'), JSON.stringify({ version: 1, digest: '0'.repeat(64), enabled: true }))
  await assert.rejects(provider.shortcutRow(binding(approved.id, 'view'), () => true), /unavailable/i)
  await f.catalog.remove(approved.id)
  await assert.rejects(provider.shortcutRow(binding(approved.id, 'view'), () => true), /unavailable|changed|unknown|ENOENT/i)
  assert.equal(existsSync(f.marker), false)
})

test('a stale owner is checked before catalog lookup', async () => {
  let lookups = 0
  const provider = createUserRaycastLauncherSearch(() => { lookups++; return undefined })
  await assert.rejects(provider.shortcutRow(binding('legacy', 'run'), () => false), /owner changed/i)
  assert.equal(lookups, 0)
})

test('owner retirement during optional artwork preparation does not cancel an ordinary index scan', async t => {
  const f = fixture(t), candidate = await f.catalog.prepare(f.source, 'view'), approved = await f.catalog.approve(candidate.digest)
  approved.install.enable()
  const imageGate = Promise.withResolvers<string | undefined>()
  const imageEntered = Promise.withResolvers<void>()
  let scans = 0, ownerCurrent = true
  const provider = createUserRaycastLauncherSearch(() => f.catalog, {
    readFallbacks: () => [], writeFallbacks: () => {},
    createIconScan: () => {
      scans++
      const deferThisScan = scans === 1
      return { image: async (_png, isCurrent) => {
        if (!deferThisScan) return 'data:image/png;base64,AAAA'
        imageEntered.resolve()
        await imageGate.promise
        if (!isCurrent()) throw Error('Icon owner retired')
        return 'data:image/png;base64,AAAA'
      } }
    },
  })
  const shortcut = provider.shortcutRow(binding(approved.id, 'view'), () => ownerCurrent)
  await imageEntered.promise
  const ordinaryScan = await provider.loadIndexedItems()
  assert.ok(ordinaryScan.some(row => row.id === `user-raycast:${approved.id}:view`))
  ownerCurrent = false
  imageGate.resolve('data:image/png;base64,AAAA')
  await assert.rejects(shortcut, /owner changed/i)
  assert.ok(ordinaryScan.some(row => row.id === `user-raycast:${approved.id}:no-view`), 'shortcut work leaves the ordinary search scan intact')
  assert.equal(existsSync(f.marker), false)
})
