import assert from 'node:assert/strict'

export const sidecarNames = Object.freeze(['Sidecar Display', 'Sidecar Display (AirPlay)'])

export function readExtendedSidecar(inventory) {
  assert.ok(Array.isArray(inventory?.SPDisplaysDataType))
  const screens = inventory.SPDisplaysDataType.flatMap(device => device.spdisplays_ndrvs ?? [])
  const primary = screens.filter(screen => screen.spdisplays_main === 'spdisplays_yes')
  const sidecar = screens.filter(screen => sidecarNames.includes(screen._name))
  assert.ok(screens.length === 2 && primary.length === 1 && sidecar.length === 1 && primary[0] !== sidecar[0],
    'Expected one iPad extending the Mac desktop')
  assert.equal(sidecar[0].spdisplays_mirror, 'spdisplays_off', 'Sidecar must extend the Mac desktop')
  assert.notEqual(sidecar[0].spdisplays_online, 'spdisplays_no', 'Sidecar must be online')
  return { name: sidecar[0]._name, displayCount: screens.length, mirrored: false, primary: false }
}

export function screenIsLocked(consoleRegistry) {
  return /"CGSSessionScreenIsLocked"\s*=\s*(?:Yes|true|1)\b/iu.test(consoleRegistry)
}
