import { types } from 'node:util'

const methodNames = Object.freeze(['writeFile', 'sync', 'close'])
const allowedMethods = new Set(methodNames)
const asyncPrototype = Object.getPrototypeOf(async function () {})
const active = new WeakMap()

function dataRecord(value, names, label) {
  if (!value || typeof value !== 'object' || types.isProxy(value)) throw new TypeError(`${label} must be a plain data record`)
  const prototype = Object.getPrototypeOf(value)
  if (prototype !== Object.prototype && prototype !== null) throw new TypeError(`${label} must be a plain data record`)
  const keys = Reflect.ownKeys(value)
  if (keys.length !== names.size) throw new TypeError(`${label} requires every selected field`)
  const result = new Map()
  for (const name of keys) {
    const descriptor = Object.getOwnPropertyDescriptor(value, name)
    if (!names.has(name) || !descriptor || !Object.hasOwn(descriptor, 'value')) throw new TypeError(`${label} has an unsupported field`)
    result.set(name, descriptor.value)
  }
  return result
}

function sameDescriptor(actual, expected) {
  if (actual === undefined || expected === undefined) return actual === expected
  return Object.hasOwn(actual, 'value') && Object.hasOwn(expected, 'value') && actual.value === expected.value &&
    actual.writable === expected.writable && actual.enumerable === expected.enumerable && actual.configurable === expected.configurable
}

const mutableFunction = descriptor => descriptor && Object.hasOwn(descriptor, 'value') &&
  typeof descriptor.value === 'function' && !types.isProxy(descriptor.value) && descriptor.writable && descriptor.configurable

/** Method bindings only. The trusted caller supplies the actual handle and owns its lifetime and paths. */
export function installFixtureFileHandleHooks(options) {
  const input = dataRecord(options, new Set(['handle', 'overrides']), 'FileHandle hook options')
  const handle = input.get('handle')
  if (!handle || typeof handle !== 'object' || types.isProxy(handle)) throw new TypeError('A non-proxy handle is required')
  if (active.has(handle)) throw new Error('FileHandle hooks are already installed on this handle')
  const overrides = dataRecord(input.get('overrides'), allowedMethods, 'FileHandle overrides')
  const prototype = Object.getPrototypeOf(handle)
  if (!prototype || types.isProxy(prototype) || !Object.isExtensible(handle)) throw new Error('FileHandle method bindings are not available')

  // The pinned Node shape has two inherited methods and one own close field.
  const entries = methodNames.map(name => {
    const replacement = overrides.get(name)
    if (typeof replacement !== 'function' || types.isProxy(replacement) || types.isGeneratorFunction(replacement)) throw new TypeError('FileHandle overrides must be ordinary promise functions')
    const replacementPrototype = Object.getPrototypeOf(replacement)
    if (replacementPrototype !== Function.prototype && replacementPrototype !== asyncPrototype) throw new TypeError('FileHandle override function prototype is unsupported')
    const original = Object.getOwnPropertyDescriptor(handle, name)
    const inherited = Object.getOwnPropertyDescriptor(prototype, name)
    if (name === 'close') {
      if (!mutableFunction(original) || inherited !== undefined) throw new Error('The FileHandle close binding is not available')
    } else if (original !== undefined || !mutableFunction(inherited)) throw new Error(`The inherited FileHandle binding is not available: ${name}`)
    return { name, original, inherited, installed: { ...(original ?? inherited), value: replacement } }
  })
  const token = {}
  let restored = false
  const assertContext = () => {
    if (Object.getPrototypeOf(handle) !== prototype) throw new Error('FileHandle prototype ownership changed')
    for (const entry of entries) {
      if (!sameDescriptor(Object.getOwnPropertyDescriptor(prototype, entry.name), entry.inherited)) throw new Error(`FileHandle prototype method changed: ${entry.name}`)
    }
  }
  const assertCurrent = state => {
    assertContext()
    for (const entry of entries) {
      if (!sameDescriptor(Object.getOwnPropertyDescriptor(handle, entry.name), entry[state])) throw new Error(`FileHandle hook ownership changed: ${entry.name}`)
    }
    return true
  }
  const apply = state => {
    for (const entry of entries) {
      if (entry[state] === undefined) {
        if (!Reflect.deleteProperty(handle, entry.name)) throw new Error(`Cannot remove the FileHandle method shadow: ${entry.name}`)
      } else Object.defineProperty(handle, entry.name, entry[state])
    }
    assertCurrent(state)
  }
  const transition = (from, to) => {
    assertCurrent(from)
    try { apply(to) } catch (error) {
      try {
        assertContext()
        for (const entry of entries) {
          const current = Object.getOwnPropertyDescriptor(handle, entry.name)
          if (!sameDescriptor(current, entry.original) && !sameDescriptor(current, entry.installed)) throw new Error(`Cannot roll back a foreign FileHandle method: ${entry.name}`)
        }
        apply(from)
      } catch (rollbackError) {
        throw new AggregateError([error, rollbackError], 'FileHandle binding transition and rollback failed', { cause: error })
      }
      throw error
    }
  }

  active.set(handle, token)
  try { transition('original', 'installed') } catch (error) {
    try { assertCurrent('original'); active.delete(handle) } catch (rollbackError) {
      throw new AggregateError([error, rollbackError], 'FileHandle hook installation did not restore its baseline', { cause: error })
    }
    throw error
  }
  return Object.freeze({
    verify() {
      if (!restored && active.get(handle) !== token) throw new Error('FileHandle hook owner changed')
      return assertCurrent(restored ? 'original' : 'installed')
    },
    restore() {
      if (restored) return true
      if (active.get(handle) !== token) throw new Error('FileHandle hook owner changed')
      transition('installed', 'original')
      restored = true
      active.delete(handle)
      return true
    },
    snapshot: () => Object.freeze({ installed: !restored, restored, methodNames }),
  })
}
