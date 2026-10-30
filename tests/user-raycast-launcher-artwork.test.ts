import assert from 'node:assert/strict'
import fs, { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { syncBuiltinESMExports } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { crc32, deflateSync } from 'node:zlib'
import { test, type TestContext } from 'node:test'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import { UserRaycastInstallCatalog } from '../src/user-raycast-catalog.ts'

function chunk(type: string, data: Buffer): Buffer {
  const name = Buffer.from(type), size = Buffer.alloc(4), checksum = Buffer.alloc(4)
  size.writeUInt32BE(data.length); checksum.writeUInt32BE(crc32(Buffer.concat([name, data])))
  return Buffer.concat([size, name, data, checksum])
}

function png(red: number, green: number, blue: number, width = 1, height = 1): Buffer {
  const header = Buffer.alloc(13)
  header.writeUInt32BE(width, 0); header.writeUInt32BE(height, 4); header[8] = 8; header[9] = 6
  const rows = Buffer.alloc(height * (1 + width * 4))
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const offset = y * (1 + width * 4) + 1 + x * 4
    rows[offset] = red; rows[offset + 1] = green; rows[offset + 2] = blue; rows[offset + 3] = 255
  }
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', header), chunk('IDAT', deflateSync(rows)), chunk('IEND', Buffer.alloc(0))])
}

const extensionPng = png(230, 20, 30), commandPng = png(15, 200, 90), nestedPng = png(25, 40, 220)
const names = ['inherit', 'own', 'null-icon', 'missing-icon', 'nested', 'unbuilt'] as const
type IconOverrides = Readonly<Record<string, unknown>>

function fixture(t: TestContext, overrides: IconOverrides = {}, files: Readonly<Record<string, Buffer>> = {}) {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-launcher-artwork-'))
  const source = join(root, 'source'), installed = join(root, 'installed'), marker = join(root, 'command-imported')
  mkdirSync(source); mkdirSync(join(source, 'assets', 'nested'), { recursive: true })
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const commands = [
    { name: 'inherit', mode: 'view' },
    { name: 'own', mode: 'view', icon: 'command.png' },
    { name: 'null-icon', mode: 'view', icon: null },
    { name: 'missing-icon', mode: 'view', icon: 'missing.png' },
    { name: 'nested', mode: 'view', icon: 'nested/nested.png' },
    { name: 'unbuilt', mode: 'view' },
  ].map(command => Object.hasOwn(overrides, command.name) ? { ...command, icon: overrides[command.name] } : command)
  writeFileSync(join(source, 'package.json'), JSON.stringify({ name: 'artwork-fixture', title: 'Artwork Fixture', author: 'Fixture Author', icon: 'extension.png', commands }))
  for (const name of names.filter(name => name !== 'unbuilt')) writeFileSync(join(source, `${name}.js`), `require('node:fs').writeFileSync(${JSON.stringify(marker)}, 'must not execute')`)
  const admittedFiles: Record<string, Buffer> = {
    'extension.png': extensionPng, 'command.png': commandPng, 'nested/nested.png': nestedPng,
    ...files,
  }
  for (const [name, bytes] of Object.entries(admittedFiles)) {
    const path = join(source, 'assets', name); mkdirSync(join(path, '..'), { recursive: true }); writeFileSync(path, bytes)
  }
  const install = new UserRaycastInstall(installed)
  const approve = (from = source) => { const selected = install.prepare(from, 'inherit'); install.approve(selected.digest); return selected }
  const selected = approve()
  return { root, source, installed, marker, install, selected, approve, admittedFiles }
}

function inventoryArtwork(install: UserRaycastInstall) { return install.inventory({ launcherArtwork: true }) }

test('artwork is opt-in, frozen and bound to admitted bytes without executing command modules', t => {
  const f = fixture(t), ordinary = f.install.inventory()!
  assert.equal(ordinary.enabled, false)
  assert.ok(ordinary.commands.every(row => !Object.hasOwn(row, 'launcherArtwork')))
  const opted = inventoryArtwork(f.install)!
  assert.deepEqual(opted.commands.slice(0, 5).map(row => row.launcherArtwork?.inheritsExtensionIcon), [true, false, false, false, false])
  assert.equal(opted.commands[0]!.launcherArtwork!.png!.toString('hex'), extensionPng.toString('hex'))
  assert.equal(opted.commands[1]!.launcherArtwork!.png!.toString('hex'), commandPng.toString('hex'))
  assert.equal(opted.commands[4]!.launcherArtwork!.png!.toString('hex'), nestedPng.toString('hex'))
  assert.equal(opted.commands[2]!.launcherArtwork!.png, undefined, 'declared null does not inherit extension art')
  assert.equal(opted.commands[3]!.launcherArtwork!.png, undefined, 'a missing command icon remains a healthy row')
  assert.equal(opted.commands[5]!.launcherArtwork, undefined, 'unavailable commands omit artwork metadata')
  assert.ok(Object.isFrozen(opted.commands[0]!.launcherArtwork))

  writeFileSync(join(f.source, 'assets', 'extension.png'), png(0, 0, 0))
  assert.equal(inventoryArtwork(f.install)!.commands[0]!.launcherArtwork!.png!.toString('hex'), extensionPng.toString('hex'), 'live source edits do not change admitted artwork')
  assert.equal(readFileSync(join(f.installed, 'current', 'assets', 'extension.png')).toString('hex'), extensionPng.toString('hex'))
  assert.equal(existsSync(f.marker), false, 'command modules are never imported')
})

test('malformed PNG content, CRC, size and dimensions are omitted without damaging healthy rows', t => {
  const corruptCrc = Buffer.from(commandPng), lastByte = corruptCrc.length - 1
  corruptCrc.writeUInt8(corruptCrc.readUInt8(lastByte) ^ 1, lastByte)
  const f = fixture(t, { own: 'bad-crc.png', 'null-icon': 'oversized.png', 'missing-icon': 'wide.png', nested: 'bad-content.png' }, {
    'bad-crc.png': corruptCrc,
    'oversized.png': Buffer.alloc(65_537, 1),
    'wide.png': png(1, 2, 3, 1025, 1),
    'bad-content.png': Buffer.from('not a PNG'),
  })
  const rows = inventoryArtwork(f.install)!.commands
  assert.equal(rows[0]!.launcherArtwork!.png!.toString('hex'), extensionPng.toString('hex'))
  for (const index of [1, 2, 3, 4]) assert.equal(rows[index]!.launcherArtwork!.png, undefined)
  assert.equal(rows[1]!.launcherArtwork!.inheritsExtensionIcon, false)
  assert.equal(rows[4]!.launcherArtwork!.inheritsExtensionIcon, false)
  assert.equal(existsSync(f.marker), false)
})

test('artwork strips ancillary PNG metadata while preserving the admitted original file', t => {
  const annotated = Buffer.concat([commandPng.subarray(0, 33), chunk('tEXt', Buffer.from('Description\0Private fixture metadata')), commandPng.subarray(33)])
  const f = fixture(t, {}, { 'command.png': annotated })
  const image = inventoryArtwork(f.install)!.commands[1]!.launcherArtwork!.png!
  assert.equal(image.toString('hex'), commandPng.toString('hex'))
  assert.equal(readFileSync(join(f.installed, 'current/assets/command.png')).toString('hex'), annotated.toString('hex'))
  assert.equal(existsSync(f.marker), false)
})

test('opt-in artwork performs the same file reads as ordinary fresh inventory', t => {
  const f = fixture(t)
  const names = ['openSync', 'readSync', 'readFileSync', 'lstatSync', 'fstatSync', 'opendirSync', 'realpathSync'] as const
  const capture = (artwork: boolean) => {
    const descriptors = names.map(name => [name, Object.getOwnPropertyDescriptor(fs, name)!] as const)
    const calls: string[] = []
    try {
      for (const [name, descriptor] of descriptors) Object.defineProperty(fs, name, {
        ...descriptor,
        value: (...args: unknown[]) => {
          calls.push(name + (typeof args[0] === 'string' ? ':' + args[0] : ''))
          return Reflect.apply(descriptor.value, fs, args)
        },
      })
      syncBuiltinESMExports()
      const inventory = f.install.inventory(artwork ? { launcherArtwork: true } : undefined)
      return { calls, inventory }
    } finally {
      for (const [name, descriptor] of descriptors) Object.defineProperty(fs, name, descriptor)
      syncBuiltinESMExports()
    }
  }
  const plain = capture(false), withArtwork = capture(true)
  assert.ok(plain.inventory && withArtwork.inventory)
  assert.ok(plain.calls.some(call => call.startsWith('readSync')), 'measure actual file reading, not an empty hook')
  assert.deepEqual(withArtwork.calls, plain.calls)
  assert.ok(withArtwork.inventory.commands[0]!.launcherArtwork!.png)
  assert.equal(existsSync(join(f.installed, 'state')), false)
  assert.equal(existsSync(f.marker), false)
})

test('unsafe icon locations never escape assets or use root fallback', t => {
  const unsafe = ['../icon.png', './nested.png', '/tmp/icon.png', 'https://example.test/icon.png', 'nested\\icon.png', 'nested/../icon.png']
  for (const icon of unsafe) {
    const f = fixture(t, { own: icon })
    const row = inventoryArtwork(f.install)!.commands[1]!
    assert.equal(row.launcherArtwork!.inheritsExtensionIcon, false, icon)
    assert.equal(row.launcherArtwork!.png, undefined, icon)
    assert.equal(readFileSync(join(f.installed, 'current', 'assets', 'command.png')).toString('hex'), commandPng.toString('hex'))
    assert.equal(existsSync(f.marker), false)
  }
})

test('tampered or symlinked installed artwork rejects the authenticated inventory without mutation', t => {
  const f = fixture(t), path = join(f.installed, 'current', 'assets', 'extension.png')
  const original = readFileSync(path)
  writeFileSync(path, Buffer.from('tampered'))
  assert.equal(inventoryArtwork(f.install), undefined, 'changed installed bytes invalidate the whole authenticated snapshot')
  assert.equal(readFileSync(path, 'utf8'), 'tampered', 'inspection does not repair installed files')

  writeFileSync(path, original)
  const outside = join(f.root, 'outside.png'); writeFileSync(outside, extensionPng)
  rmSync(path); symlinkSync(outside, path)
  const before = readFileSync(outside)
  assert.equal(inventoryArtwork(f.install), undefined)
  assert.deepEqual(readFileSync(outside), before)
  assert.equal(existsSync(f.marker), false)
})

test('catalog keeps the default row shape and propagates artwork opt-in through owned discovery', async t => {
  const f = fixture(t), second = join(f.root, 'second-source'); mkdirSync(second)
  mkdirSync(join(second, 'assets'))
  const marker2 = join(f.root, 'second-command-imported')
  writeFileSync(join(second, 'package.json'), JSON.stringify({ name: 'catalog-art-fixture', title: 'Catalog Art', author: 'Fixture Author', icon: 'extension.png', commands: [{ name: 'run', mode: 'view' }] }))
  writeFileSync(join(second, 'run.js'), `require('node:fs').writeFileSync(${JSON.stringify(marker2)}, 'must not execute')`)
  writeFileSync(join(second, 'assets', 'extension.png'), nestedPng)
  const catalog = new UserRaycastInstallCatalog({ root: join(f.root, 'catalog'), legacyRoot: f.installed })
  const secondCandidate = await catalog.prepare(second, 'run')
  const owned = await catalog.approve(secondCandidate.digest)
  assert.notEqual(owned.id, 'legacy')
  const defaultEntry = catalog.entry(owned.id)
  assert.ok(defaultEntry.inventory!.commands.every(row => !Object.hasOwn(row, 'launcherArtwork')))
  const entry = catalog.entry(owned.id, { launcherArtwork: true })
  const listed = catalog.entries({ launcherArtwork: true }).find(row => row.id === owned.id)!
  const iterated = [...catalog.iterateEntries({ launcherArtwork: true })].find(row => row.id === owned.id)!
  assert.equal(entry.inventory!.commands[0]!.launcherArtwork!.png!.toString('hex'), nestedPng.toString('hex'))
  assert.equal(listed.inventory!.commands[0]!.launcherArtwork!.png!.toString('hex'), nestedPng.toString('hex'))
  assert.equal(iterated.inventory!.commands[0]!.launcherArtwork!.png!.toString('hex'), nestedPng.toString('hex'))
  assert.equal(existsSync(f.marker), false)
  assert.equal(existsSync(marker2), false)
})
