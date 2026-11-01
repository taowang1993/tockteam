import assert from 'node:assert/strict'
import { basename, dirname, isAbsolute, join, resolve } from 'node:path'
import { types } from 'node:util'

const repository = '/Users/taowang/projects/tockteam'
function ownRecord(value, names) {
  assert.ok(value && typeof value === 'object' && !types.isProxy(value))
  assert.ok([Object.prototype, null].includes(Object.getPrototypeOf(value)))
  const descriptors = Object.getOwnPropertyDescriptors(value)
  assert.deepEqual(Reflect.ownKeys(descriptors).sort(), [...names].sort())
  return Object.fromEntries(names.map(name => {
    assert.ok(Object.hasOwn(descriptors[name], 'value'))
    return [name, descriptors[name].value]
  }))
}

/** Pure scope capture; native root identity checks remain the emitter's responsibility. */
export function captureFullVariantScope(options) {
  const scope = ownRecord(options, ['repoRoot', 'fixtureRoot', 'directory', 'rootIdentity'])
  assert.equal(scope.repoRoot, repository)
  for (const path of [scope.fixtureRoot, scope.directory]) {
    assert.ok(typeof path === 'string' && path.length <= 4096 && isAbsolute(path) && resolve(path) === path)
  }
  assert.equal(dirname(scope.fixtureRoot), join(repository, '.cache'))
  assert.match(basename(scope.fixtureRoot), /^tockteam-user-raycast-roster-[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}\.noindex$/u)
  assert.equal(scope.directory, join(scope.fixtureRoot, 'private-src'))
  const rootIdentity = ownRecord(scope.rootIdentity, ['path', 'dev', 'ino', 'uid', 'mode'])
  assert.equal(rootIdentity.path, scope.fixtureRoot)
  for (const key of ['dev', 'ino', 'uid', 'mode']) assert.ok(Number.isSafeInteger(rootIdentity[key]) && rootIdentity[key] >= 0)
  assert.equal(rootIdentity.mode, 0o40700)
  return Object.freeze({ ...scope, rootIdentity: Object.freeze(rootIdentity) })
}
