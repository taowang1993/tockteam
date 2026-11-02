import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  LAUNCHER_INSTALLED_FIRST_USE_FLAG,
  resolveLauncherProofMode,
  type LauncherProofModeOptions,
} from '../src/launcher-proof-mode.ts'

type HiddenOptions = LauncherProofModeOptions & { hiddenRequested: boolean }

const ownedDevelopmentProof = (): HiddenOptions => ({
  argv: ['electron'],
  denyEffectsRequested: true,
  hiddenRequested: true,
  inactiveRequested: true,
  ipcConnected: true,
  isPackaged: false,
  nonce: 'a'.repeat(64),
  packagedSmokeEnabled: false,
})

test('authenticated development proof can request hidden windows', () => {
  assert.deepEqual(resolveLauncherProofMode(ownedDevelopmentProof()), {
    hidden: true,
    inactive: true,
    installedFirstUse: false,
  })
})

const invalidRequests: readonly Readonly<{ name: string; patch: Partial<HiddenOptions> }>[] = [
  { name: 'without inactive mode', patch: { inactiveRequested: false } },
  { name: 'without denied effects', patch: { denyEffectsRequested: false } },
  { name: 'without connected parent IPC', patch: { ipcConnected: false } },
  { name: 'without a nonce', patch: { nonce: undefined } },
  { name: 'with an invalid nonce', patch: { nonce: 'not-a-proof-nonce' } },
  { name: 'in a packaged app', patch: { isPackaged: true, packagedSmokeEnabled: true } },
]

for (const { name, patch } of invalidRequests) {
  test('hidden verification refuses ' + name, () => {
    assert.throws(() => resolveLauncherProofMode({ ...ownedDevelopmentProof(), ...patch }), /hidden/iu)
  })
}

test('hidden verification refuses a non-boolean request', () => {
  const request = { ...ownedDevelopmentProof(), hiddenRequested: '1' } as unknown as HiddenOptions
  assert.throws(() => resolveLauncherProofMode(request), /hidden/iu)
})

test('hidden verification never permits installed first-use mode', () => {
  assert.throws(() => resolveLauncherProofMode({
    ...ownedDevelopmentProof(),
    argv: ['electron', LAUNCHER_INSTALLED_FIRST_USE_FLAG],
  }))
})
