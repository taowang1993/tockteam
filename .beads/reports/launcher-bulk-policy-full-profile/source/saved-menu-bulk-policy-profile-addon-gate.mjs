import assert from 'node:assert/strict'
import { createRequire, syncBuiltinESMExports } from 'node:module'
import { dirname } from 'node:path'
import * as processNamespace from 'node:process'
import { types } from 'node:util'
import { checkedFile, directoryPin } from './saved-menu-snapshot-custody-prepare.mjs'

/** Gate native loads in the private comparison child for its entire lifetime. */
export function installBulkPolicyProfileAddonGate({ cache, hash }) {
  const require = createRequire(import.meta.url)
  const original = Object.getOwnPropertyDescriptor(process, 'dlopen')
  assert.ok(original && Object.hasOwn(original, 'value') && typeof original.value === 'function')
  const permits = new Map([
    ['cache', { pin: cache, exports: ['applyNoCache'], loads: 0, opened: false }],
    ['hash', { pin: hash, exports: ['digestJobs', 'digestJobsForTest'], loads: 0, opened: false }],
  ])
  let active = null, refused = 0

  function gatedDlopen(module, filename) {
    if (arguments.length !== 2 || !active || filename !== active.pin.path || active.loads !== 0) {
      refused++
      throw new Error('Unapproved native addon load in the private comparison child')
    }
    active.loads++
    return Reflect.apply(original.value, process, [module, filename])
  }
  const binding = { value: gatedDlopen, enumerable: original.enumerable, writable: false, configurable: false }
  Object.defineProperty(process, 'dlopen', binding)
  syncBuiltinESMExports()
  function ensureCurrent() {
    assert.deepEqual(Object.getOwnPropertyDescriptor(process, 'dlopen'), binding)
    assert.strictEqual(processNamespace.dlopen, gatedDlopen)
    assert.equal(refused, 0)
  }
  ensureCurrent()

  function checkArtifact(pin) {
    assert.equal(dirname(pin.path), pin.parent.path)
    assert.deepEqual(directoryPin(pin.parent.path), pin.parent)
    const actual = checkedFile(pin.path, 128 * 1024, false)
    assert.equal(actual.bytes, pin.bytes)
    assert.equal(actual.sha256, pin.sha256)
    assert.deepEqual(actual.identity, pin.identity)
    assert.deepEqual(directoryPin(pin.parent.path), pin.parent)
  }

  function load(kind) {
    ensureCurrent()
    const permit = permits.get(kind)
    assert.ok(permit && !permit.opened && permit.loads === 0 && active === null)
    assert.equal(require.resolve(permit.pin.path), permit.pin.path)
    assert.equal(Object.hasOwn(require.cache, permit.pin.path), false)
    checkArtifact(permit.pin)
    let bindings
    active = permit
    try { bindings = require(permit.pin.path) }
    finally { active = null }
    assert.equal(permit.loads, 1)
    ensureCurrent()
    checkArtifact(permit.pin)
    assert.ok(bindings && typeof bindings === 'object' && !types.isProxy(bindings))
    assert.equal(Object.getPrototypeOf(bindings), Object.prototype)
    assert.deepEqual(Reflect.ownKeys(bindings).sort(), permit.exports)
    const primary = Object.getOwnPropertyDescriptor(bindings, permit.exports[0])
    assert.ok(primary && Object.hasOwn(primary, 'value') && typeof primary.value === 'function' && !types.isProxy(primary.value))
    assert.equal(Object.getPrototypeOf(primary.value), Function.prototype)
    permit.opened = true
    return primary.value
  }

  return Object.freeze({
    loadCache() { return load('cache') },
    loadHash() {
      assert.equal(permits.get('cache').opened, true)
      return load('hash')
    },
    ensureCurrent,
    snapshot: () => Object.freeze({ cacheLoads: permits.get('cache').loads, cacheOpened: permits.get('cache').opened,
      hashLoads: permits.get('hash').loads, hashOpened: permits.get('hash').opened, refused }),
  })
}
