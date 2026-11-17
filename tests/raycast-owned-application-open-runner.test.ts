import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { test } from 'node:test'
// @ts-expect-error First-party JavaScript proof runner.
import * as runner from '../scripts/raycast-packaged-desktop-proof.mjs'

const preparedPath = '/private/tmp/owned-application-open-preparation.json'
const preparedSha256 = 'a'.repeat(64)
const valid = { scene: 'owned-application-open', disposableInstalled: true, singleInstall: true,
  approved: true, preparedPath, preparedSha256 }

test('the native application-opening runner requires its exclusive reviewed preparation and effect approval', () => {
  assert.equal(typeof runner.assertOwnedApplicationOpenMode, 'function')
  assert.equal(runner.assertOwnedApplicationOpenMode(valid), true)
  for (const patch of [{ disposableInstalled: false }, { singleInstall: false }, { approved: false },
    { preparedPath: undefined }, { preparedPath: 'relative.json' }, { preparedSha256: undefined }, { preparedSha256: 'invalid' }]) {
    assert.throws(() => runner.assertOwnedApplicationOpenMode({ ...valid, ...patch }), /application|prepar|installed|single/iu)
  }
  assert.equal(runner.assertOwnedApplicationOpenMode({ scene: 'ordinary' }), false)
  for (const extra of [{ approved: true }, { preparedPath }, { preparedSha256 }]) {
    assert.throws(() => runner.assertOwnedApplicationOpenMode({ scene: 'ordinary', ...extra }), /exclusive/iu)
  }
})

test('the CLI rejects an unapproved application-opening scene before reading a package or launching apps', () => {
  const result = spawnSync(process.execPath, ['scripts/raycast-packaged-desktop-proof.mjs', '--owned-application-open-only',
    '--main-display-authorized', '--disposable-installed', '--single-install'], { encoding: 'utf8', timeout: 10000 })
  assert.equal(result.status, 1)
  assert.match(result.stderr, /Owned application opening requires explicit effect approval/u)
  assert.doesNotMatch(result.stderr, /ENOENT|Unknown option/u)
})
