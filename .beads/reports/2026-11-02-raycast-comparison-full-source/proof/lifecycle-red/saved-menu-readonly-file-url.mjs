import assert from 'node:assert/strict'
import { types } from 'node:util'
import { URL, fileURLToPath, pathToFileURL } from 'node:url'

const nativeUrlPrototype = URL.prototype
const nativeHref = Object.getOwnPropertyDescriptor(nativeUrlPrototype, 'href').get

/** Normalize only read paths; the caller retains its path, flag and custody checks. */
export function normalizeReadonlyFilePath(value) {
  if (typeof value === 'string') return value
  assert.ok(value !== null && typeof value === 'object' && !types.isProxy(value) &&
    Object.getPrototypeOf(value) === nativeUrlPrototype, 'Require a string path or native file URL')
  const href = Reflect.apply(nativeHref, value, [])
  const path = fileURLToPath(href)
  assert.equal(pathToFileURL(path).href, href, 'Require a canonical file URL without query or fragment')
  return path
}
