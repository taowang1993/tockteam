import assert from 'node:assert/strict'
import test from 'node:test'
// @ts-expect-error First-party packaged proof runner mode guard.
const { assertOwnedPreferencePickersMode } = await import('../scripts/raycast-packaged-desktop-proof.mjs')

const approval = 'a'.repeat(64)
const preparedPath = '/private/tmp/raycast-installed-proof.noindex-Stage/transition.noindex/prepared-preference-pickers.json'

test('preference-picker preparation is file-only and exclusive', () => {
  assert.equal(assertOwnedPreferencePickersMode({ scene: 'preference-pickers', prepareOnly: true,
    disposableInstalled: true, singleInstall: true }), true)
  for (const patch of [
    { approved: true },
    { mainDisplayAuthorized: true },
    { disposableInstalled: false },
    { singleInstall: false },
    { preparedPath, preparedSha256: approval },
    { scene: 'preference-pickers-preview' },
  ]) assert.throws(() => assertOwnedPreferencePickersMode({ scene: 'preference-pickers', prepareOnly: true,
    disposableInstalled: true, singleInstall: true, ...patch }), /preference picker|preparation|approval|main-display|disposable|single-install/iu)
  assert.throws(() => assertOwnedPreferencePickersMode({ scene: 'preferences-editor', prepareOnly: true }), /exclusive/iu)
})

test('prepared runtime adoption still requires exact native and display approvals', () => {
  const base = { scene: 'preference-pickers', disposableInstalled: true, singleInstall: true,
    approved: true, mainDisplayAuthorized: true, preparedPath, preparedSha256: approval }
  assert.equal(assertOwnedPreferencePickersMode(base), true)
  for (const patch of [
    { approved: false },
    { mainDisplayAuthorized: false },
    { preparedPath: undefined },
    { preparedSha256: undefined },
    { preparedSha256: 'invalid' },
    { scene: 'preference-pickers-preview' },
  ]) assert.throws(() => assertOwnedPreferencePickersMode({ ...base, ...patch }), /preference picker|prepared|approval|main-display|exclusive/iu)
  assert.equal(assertOwnedPreferencePickersMode({ scene: 'preference-pickers', disposableInstalled: true,
    singleInstall: true, approved: true, mainDisplayAuthorized: true }), true, 'The existing direct runtime route remains supported')
})

