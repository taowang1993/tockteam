import assert from 'node:assert/strict'
import test from 'node:test'
import { readExtendedSidecar, screenIsLocked } from './sidecar-menu-readiness.mjs'

const primary = { _name: 'Built-In Display', spdisplays_main: 'spdisplays_yes' }
const sidecar = { _name: 'Sidecar Display', spdisplays_mirror: 'spdisplays_off', spdisplays_online: 'spdisplays_yes' }
const inventory = (...screens) => ({ SPDisplaysDataType: screens.map(screen => ({ spdisplays_ndrvs: [screen] })) })

test('both reported Sidecar labels qualify on the single extended iPad', () => {
  for (const name of ['Sidecar Display', 'Sidecar Display (AirPlay)']) {
    assert.deepEqual(readExtendedSidecar(inventory(primary, { ...sidecar, _name: name })),
      { name, displayCount: 2, mirrored: false, primary: false })
  }
})

test('mirrored, offline, unrelated, ambiguous, and primary Sidecar displays are refused', () => {
  for (const screens of [
    [primary, { ...sidecar, spdisplays_mirror: 'spdisplays_on' }],
    [primary, { ...sidecar, spdisplays_online: 'spdisplays_no' }],
    [primary, { ...sidecar, _name: 'Another Display' }],
    [primary, sidecar, { ...sidecar, _name: 'Sidecar Display (AirPlay)' }],
    [{ ...primary, spdisplays_main: 'spdisplays_no' }, { ...sidecar, spdisplays_main: 'spdisplays_yes' }],
  ]) assert.throws(() => readExtendedSidecar(inventory(...screens)))
})

test('the console status gate recognizes the reported lock flag without treating an unlocked status as locked', () => {
  assert.equal(screenIsLocked('\"CGSSessionScreenIsLocked\" = Yes'), true)
  assert.equal(screenIsLocked('\"CGSSessionScreenIsLocked\"=true'), true)
  assert.equal(screenIsLocked('\"CGSSessionScreenIsLocked\" = 1'), true)
  assert.equal(screenIsLocked('\"CGSSessionScreenIsLocked\" = No'), false)
  assert.equal(screenIsLocked('\"CGSSessionScreenIsLocked\" = 0'), false)
})
