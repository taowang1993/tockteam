import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, statSync, symlinkSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { canonicalSupportRoot } from '../src/user-raycast-owned-directory.ts'
import { canRegisterMacCommandShortcut, createUserRaycastMacMenu, getMacSavedMenuDirectoryWalk } from '../src/user-raycast-mac-menu.ts'
const { buildUserRaycastMacMenu, MAC_MENU_COMPILE_TIMEOUT_MS } = await import(new URL('../scripts/user-raycast-menu-build.mjs', import.meta.url).href)

test('the native menu loader refuses a plain Node caller before reading any module or opening a menu', () => {
  assert.throws(() => getMacSavedMenuDirectoryWalk('/private/not-a-menu/menu-native.node'), /Desktop Main/)
  assert.throws(() => canRegisterMacCommandShortcut('/private/not-a-menu/menu-native.node', 'Control+Shift+J'), /Desktop Main/)
  assert.throws(() => createUserRaycastMacMenu('/private/not-a-menu/menu-native.node', () => { throw Error('Unexpected native callback') }, () => { throw Error('Unexpected tracking') }), /Desktop Main/)
})

test('the first-party universal bridge compiles in isolation and refuses to create an application in plain Node', { skip: process.platform !== 'darwin', timeout: MAC_MENU_COMPILE_TIMEOUT_MS + 30_000 }, async t => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-menu-build.noindex-')), identity = statSync(root)
  try {
    await assert.rejects(buildUserRaycastMacMenu('relative'), /absolute/)
    await buildUserRaycastMacMenu(root)
    assert.deepEqual(readdirSync(root), ['menu-native.node'])
    const path = join(root, 'menu-native.node'), binary = readFileSync(path)
    assert.equal(binary.readUInt32BE(0), 0xcafebabe); assert.equal(binary.readUInt32BE(4), 2)
    assert.deepEqual([binary.readUInt32BE(8), binary.readUInt32BE(28)].sort(), [0x1000007, 0x100000c])
    execFileSync('/usr/bin/codesign', ['--verify', '--strict', '--all-architectures', path])
    const bridge = createRequire(import.meta.url)(path) as {
      abiVersion: number
      walkSavedMenuDirectory: (path: string) => Float64Array
      create: (callback: () => void) => unknown
      canRegisterCommandShortcut: (accelerator: string) => boolean
    }
    assert.equal(bridge.abiVersion, 6)
    const state = join(realpathSync(root), 'Café 資料', 'state')
    mkdirSync(state, { recursive: true })
    const expected = canonicalSupportRoot(state).ancestors.flatMap(({ dev, ino }) => [dev, ino])
    assert.equal(typeof bridge.walkSavedMenuDirectory, 'function')
    const walk = bridge.walkSavedMenuDirectory
    assert.deepEqual(walk(state), Float64Array.from(expected))
    assert.deepEqual(canonicalSupportRoot(state, walk), canonicalSupportRoot(state))
    const link = join(realpathSync(root), 'alias')
    symlinkSync(realpathSync(root), link, 'dir')
    for (const invalid of [link, join(link, 'Café 資料', 'state'), path, 'relative', state + '/..', state + '/.',
      state + '/', state + '//foo', state + '\0unexpected', '/' + 'x'.repeat(1023)]) {
      assert.throws(() => walk(invalid), Error)
    }
    assert.equal(typeof bridge.canRegisterCommandShortcut, 'function')
    assert.throws(() => bridge.canRegisterCommandShortcut('Control+Shift+J'), /existing Desktop application/)
    assert.throws(() => bridge.create(() => { throw Error('No native interaction is permitted') }), /existing Desktop application/)
  } finally {
    rmSync(root, { recursive: true, force: true }); assert.equal(existsSync(root), false)
    t.diagnostic(`Removed owned menu-build fixture root: ${root} dev=${identity.dev} ino=${identity.ino}`)
  }
})
