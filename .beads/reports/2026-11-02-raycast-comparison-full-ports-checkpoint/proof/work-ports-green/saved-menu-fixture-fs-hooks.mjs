import fs, * as fsExports from 'node:fs'
import promises, * as promiseExports from 'node:fs/promises'
import { syncBuiltinESMExports } from 'node:module'
import { types } from 'node:util'

const syncNames = new Set(['mkdirSync', 'chmodSync', 'openSync', 'fchmodSync', 'writeFileSync', 'fsyncSync', 'closeSync', 'renameSync', 'unlinkSync', 'rmdirSync', 'rmSync'])
const promiseNames = new Set(['mkdir', 'open', 'rename', 'chmod', 'rm'])
const asyncPrototype = Object.getPrototypeOf(async function () {})
let active = null

function dataRecord(value, names, label) {
  if (!value || typeof value !== 'object' || types.isProxy(value)) throw new TypeError(`${label} must be a plain data record`)
  const prototype = Object.getPrototypeOf(value)
  if (prototype !== Object.prototype && prototype !== null) throw new TypeError(`${label} must be a plain data record`)
  const keys = Reflect.ownKeys(value)
  if (keys.length > names.size) throw new TypeError(`${label} has too many fields`)
  const result = new Map()
  for (const name of keys) {
    const descriptor = Object.getOwnPropertyDescriptor(value, name)
    if (!names.has(name) || !descriptor || !Object.hasOwn(descriptor, 'value')) throw new TypeError(`${label} has an unsupported field`)
    result.set(name, descriptor.value)
  }
  return result
}

const sameDescriptor = (actual, expected) => actual && Object.hasOwn(actual, 'value') &&
  actual.value === expected.value && actual.writable === expected.writable &&
  actual.enumerable === expected.enumerable && actual.configurable === expected.configurable

/** Explicit setup-only binding installation. This grants no file ownership or cleanup authority. */
export function installFixtureFsHooks(options) {
  if (active !== null) throw new Error('Fixture filesystem hooks are already installed')
  const input = dataRecord(options, new Set(['syncOverrides', 'promiseOverrides']), 'Hook options')
  if (input.size !== 2) throw new TypeError('Both filesystem override records are required')
  const sync = dataRecord(input.get('syncOverrides'), syncNames, 'Sync overrides')
  const asynchronous = dataRecord(input.get('promiseOverrides'), promiseNames, 'Promise overrides')
  if (sync.size + asynchronous.size === 0) throw new TypeError('At least one filesystem override is required')

  // Validate both planes completely before changing either default object.
  const entries = []
  for (const [object, exports, overrides, synchronous] of [[fs, fsExports, sync, true], [promises, promiseExports, asynchronous, false]]) {
    for (const [name, replacement] of overrides) {
      if (typeof replacement !== 'function' || types.isProxy(replacement) || types.isGeneratorFunction(replacement) ||
          (synchronous && types.isAsyncFunction(replacement))) throw new TypeError('Filesystem overrides must be ordinary functions with matching sync behavior')
      // Node's type predicates do not recognize bound async/generator functions.
      // This rejects their known prototypes without invoking the trusted callback.
      const prototype = Object.getPrototypeOf(replacement)
      if (prototype !== Function.prototype && (synchronous || prototype !== asyncPrototype)) throw new TypeError('Filesystem overrides have an unsupported function prototype')
      const original = Object.getOwnPropertyDescriptor(object, name)
      if (!original || !Object.hasOwn(original, 'value') || typeof original.value !== 'function' ||
          !original.writable || !original.configurable || exports[name] !== original.value) throw new Error(`Filesystem binding is not available: ${name}`)
      entries.push({ object, exports, name, original, installed: { ...original, value: replacement } })
    }
  }
  const token = {}
  let restored = false
  const selectedSync = Object.freeze([...sync.keys()])
  const selectedPromise = Object.freeze([...asynchronous.keys()])
  const assertCurrent = state => {
    for (const entry of entries) {
      if (!sameDescriptor(Object.getOwnPropertyDescriptor(entry.object, entry.name), entry[state]) ||
          entry.exports[entry.name] !== entry[state].value) throw new Error(`Filesystem hook ownership changed: ${entry.name}`)
    }
    return true
  }
  const apply = state => {
    for (const entry of entries) Object.defineProperty(entry.object, entry.name, entry[state])
    syncBuiltinESMExports()
    assertCurrent(state)
  }
  const transition = (from, to) => {
    // Refuse a foreign replacement before restoring any selected field.
    assertCurrent(from)
    try { apply(to) } catch (error) {
      try {
        // An unexpected platform failure may leave a mixed, but still owned, batch.
        for (const entry of entries) {
          const current = Object.getOwnPropertyDescriptor(entry.object, entry.name)
          if (!sameDescriptor(current, entry.original) && !sameDescriptor(current, entry.installed)) throw new Error(`Cannot roll back a foreign filesystem binding: ${entry.name}`)
        }
        apply(from)
      } catch (rollbackError) {
        throw new AggregateError([error, rollbackError], 'Filesystem binding transition and rollback failed', { cause: error })
      }
      throw error
    }
  }

  active = token
  try { transition('original', 'installed') } catch (error) {
    try { assertCurrent('original'); active = null } catch (rollbackError) {
      throw new AggregateError([error, rollbackError], 'Filesystem hook installation did not restore its baseline', { cause: error })
    }
    throw error
  }
  return Object.freeze({
    verify() {
      if (!restored && active !== token) throw new Error('Fixture filesystem hook owner changed')
      return assertCurrent(restored ? 'original' : 'installed')
    },
    restore() {
      if (restored) return true
      if (active !== token) throw new Error('Fixture filesystem hook owner changed')
      transition('installed', 'original')
      restored = true
      active = null
      return true
    },
    snapshot: () => Object.freeze({ installed: !restored, restored, syncNames: selectedSync, promiseNames: selectedPromise }),
  })
}
