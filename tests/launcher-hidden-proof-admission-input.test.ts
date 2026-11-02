import assert from 'node:assert/strict'
import { test } from 'node:test'
import { resolveLauncherProofMode, type LauncherProofModeOptions } from '../src/launcher-proof-mode.ts'

const ownedDevelopmentProof = () => ({
  argv: ['electron'],
  denyEffectsRequested: true,
  hiddenRequested: true,
  inactiveRequested: true,
  ipcConnected: true,
  isPackaged: false,
  nonce: 'c'.repeat(64),
  packagedSmokeEnabled: false,
})

for (const field of ['inactiveRequested', 'denyEffectsRequested', 'ipcConnected'] as const) {
  test('hidden admission requires a literal true ' + field, () => {
    const options = { ...ownedDevelopmentProof(), [field]: 'true' } as unknown as LauncherProofModeOptions
    assert.throws(() => resolveLauncherProofMode(options), /hidden/iu)
  })
}

test('hidden admission requires an explicitly identified development build', () => {
  for (const isPackaged of [undefined, null]) {
    const options = { ...ownedDevelopmentProof(), isPackaged } as unknown as LauncherProofModeOptions
    assert.throws(() => resolveLauncherProofMode(options), /hidden/iu)
  }
})
