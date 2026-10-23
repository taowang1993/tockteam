import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import test from 'node:test'

test('installed TockTutor proof refuses app preparation before direct main-display authorization', () => {
  const result = spawnSync(process.execPath, ['scripts/tocktutor-installed-proof.mjs'], { encoding: 'utf8' })
  assert.notEqual(result.status, 0)
  assert.match(result.stderr, /direct human main-display authorization/u)
})

test('installed TockTutor proof rejects network/account scenes before app preparation', async () => {
  const { selectInstalledTockTutorSurfaces } = await import(new URL('../scripts/tocktutor-installed-proof.mjs', import.meta.url).href)
  assert.deepEqual(selectInstalledTockTutorSurfaces('reading,source').map((surface: { id: string }) => surface.id), ['reading','source'])
  for (const selection of ['marketplace','web-viewer','all']) assert.throws(() => selectInstalledTockTutorSurfaces(selection), /offline/u)
})
