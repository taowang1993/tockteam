import assert from 'node:assert/strict'
import fs, { mkdir, mkdtemp, readdir, realpath, rm, symlink, writeFile } from 'node:fs/promises'
import { syncBuiltinESMExports } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { Context } from '@deepseek-ai/cordis'
import NoteVaultRuntime, { Config } from '../src/index.ts'

async function fixture() {
  const root = await realpath(await mkdtemp(join(tmpdir(), 'note-create-folder-')))
  const context = new Context()
  await mkdir(join(root, 'Notes'))
  await context.plugin(NoteVaultRuntime, { ...Config(), vaultRoot: root, stateRoot: null })
  const runtime = context.noteVault
  const vault = runtime.state
  assert.ok(vault.active)
  return { root, runtime, vault, close: async () => { await context.fiber.dispose(); await rm(root, { recursive: true, force: true }) } }
}

test('creates a real empty folder in the active vault and makes it discoverable', async () => {
  const { root, runtime, vault, close } = await fixture()
  const signal = new AbortController().signal
  try {
    const result = await runtime.createFolder({ path: 'Notes/Research', expectedVault: vault }, signal)
    assert.deepEqual(result, { path: 'Notes/Research', generation: vault.generation, status: 'created' })
    assert.deepEqual(await readdir(join(root, 'Notes/Research')), [])
    const tree = await runtime.listTree({ expectedVault: vault }, signal)
    assert.ok(tree.entries.some(entry => entry.kind === 'directory' && entry.path === 'Notes/Research'))
  } finally { await close() }
})

for (const path of ['../Outside', '/Outside', 'Notes\\Outside', 'Notes//Outside', '.obsidian/New', 'Notes/.hidden', 'x'.repeat(4_097)]) {
  test(`rejects a noncanonical or hidden folder path (${path.slice(0, 30)})`, async () => {
    const { root, runtime, vault, close } = await fixture()
    try {
      await assert.rejects(runtime.createFolder({ path, expectedVault: vault }, new AbortController().signal), { code: 'invalid-path' })
      assert.deepEqual(await readdir(root), ['Notes'])
    } finally { await close() }
  })
}

for (const kind of ['file', 'directory', 'symlink'] as const) {
  test(`does not overwrite an existing ${kind}`, async () => {
    const { root, runtime, vault, close } = await fixture()
    try {
      const target = join(root, 'Existing')
      if (kind === 'file') await writeFile(target, 'Keep these bytes.')
      else if (kind === 'directory') await mkdir(target)
      else await symlink(join(root, 'Notes'), target)
      await assert.rejects(runtime.createFolder({ path: 'Existing', expectedVault: vault }, new AbortController().signal), { code: 'exists' })
      assert.equal((await readdir(root)).includes('Existing'), true)
    } finally { await close() }
  })
}

test('rejects symlinked or missing parents without creating folders outside the vault', async () => {
  const { root, runtime, vault, close } = await fixture()
  const outside = await mkdtemp(join(tmpdir(), 'note-folder-outside-'))
  try {
    await symlink(outside, join(root, 'Alias'))
    for (const path of ['Alias/Escape', 'Missing/New']) {
      await assert.rejects(runtime.createFolder({ path, expectedVault: vault }, new AbortController().signal), { code: 'unsafe-target' })
    }
    assert.deepEqual(await readdir(outside), [])
  } finally { await close(); await rm(outside, { recursive: true, force: true }) }
})

test('rejects stale vaults and pre-cancelled creation without a mutation', async () => {
  const { root, runtime, vault, close } = await fixture()
  try {
    await assert.rejects(runtime.createFolder({ path: 'Stale', expectedVault: { ...vault, generation: vault.generation + 1 } }, new AbortController().signal), { code: 'stale-vault' })
    const abort = new AbortController(); abort.abort()
    await assert.rejects(runtime.createFolder({ path: 'Cancelled', expectedVault: vault }, abort.signal), { name: 'AbortError' })
    assert.deepEqual(await readdir(root), ['Notes'])
  } finally { await close() }
})

test('cancellation during final parent validation prevents folder creation', async t => {
  const { root, runtime, vault, close } = await fixture()
  const abort = new AbortController(), nativeRealpath = fs.realpath
  let checks = 0
  try {
    t.mock.method(fs, 'realpath', async (...args: Parameters<typeof nativeRealpath>) => {
      const result = await nativeRealpath(...args)
      if (String(args[0]) === join(root, 'Notes') && ++checks === 3) abort.abort()
      return result
    })
    syncBuiltinESMExports()
    await assert.rejects(runtime.createFolder({ path: 'Notes/Cancelled', expectedVault: vault }, abort.signal), { name: 'AbortError' })
    assert.ok(checks >= 3)
    assert.deepEqual(await readdir(join(root, 'Notes')), [])
  } finally { t.mock.restoreAll(); syncBuiltinESMExports(); await close() }
})
