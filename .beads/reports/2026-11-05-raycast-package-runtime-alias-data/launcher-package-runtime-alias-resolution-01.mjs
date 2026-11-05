import assert from 'node:assert/strict'
import { types } from 'node:util'

const ROOTS = new Set(['dsh-runtime', 'node-runtime'])
const DEFAULTS = Object.freeze({
  maxExpansions: 64,
  maxSteps: 4096,
  maxPendingBytes: 4096,
  maxLexicalBytes: 25165824,
})
const PATH_BYTES = 335
const TARGET_BYTES = 196

function dataRecord(value, allowed, required = []) {
  assert.ok(value !== null && typeof value === 'object' && !types.isProxy(value), 'Expected a DATA record')
  assert.ok(!Array.isArray(value), 'Arrays are not DATA records')
  const prototype = Object.getPrototypeOf(value)
  assert.ok(prototype === Object.prototype || prototype === null, 'Unexpected DATA prototype')
  const keys = Reflect.ownKeys(value)
  assert.ok(keys.length <= allowed.length, 'Too many DATA fields')
  const result = Object.create(null)
  for (const key of keys) {
    assert.ok(typeof key === 'string' && allowed.includes(key), 'Unexpected DATA field')
    const descriptor = Object.getOwnPropertyDescriptor(value, key)
    assert.ok(descriptor && descriptor.enumerable && Object.hasOwn(descriptor, 'value'), 'Expected an enumerable DATA field')
    result[key] = descriptor.value
  }
  for (const key of required) assert.ok(Object.hasOwn(result, key), 'Missing DATA field')
  return result
}

function integer(value, low, high) {
  assert.ok(Number.isSafeInteger(value) && !Object.is(value, -0) && value >= low && value <= high, 'Invalid bounded integer')
  return value
}

function textBytes(value, maximum, allowEmpty = false) {
  assert.ok(typeof value === 'string', 'Expected a string')
  assert.ok(value.length <= maximum && (allowEmpty || value.length > 0), 'Invalid string length')
  assert.ok(!/[\u0000-\u001f\u007f]/u.test(value), 'Control character in path data')
  const bytes = Buffer.from(value, 'utf8')
  assert.ok(bytes.length <= maximum && bytes.toString('utf8') === value, 'Invalid UTF-8 path data')
  return bytes.length
}

function pathParts(value, allowStructuralRoot) {
  textBytes(value, PATH_BYTES, allowStructuralRoot)
  if (value === '') {
    assert.ok(allowStructuralRoot, 'Structural root is not an alias')
    return []
  }
  const parts = value.split('/')
  assert.ok(ROOTS.has(parts[0]), 'Path is outside the selected roots')
  assert.ok(parts.every(part => part.length > 0 && part !== '.' && part !== '..'), 'Noncanonical source path')
  return parts
}

export function createRuntimeAliasResolver(request) {
  assert.equal(arguments.length, 1, 'Expected exactly one request')
  const options = dataRecord(request, ['expected', 'limits'], ['expected'])
  const suppliedExpected = dataRecord(options.expected, ['directories', 'aliases'], ['directories', 'aliases'])
  const expected = Object.freeze({
    directories: integer(suppliedExpected.directories, 3, 40739),
    aliases: integer(suppliedExpected.aliases, 0, 18831),
  })
  const suppliedLimits = Object.hasOwn(options, 'limits') ? dataRecord(options.limits, Object.keys(DEFAULTS)) : Object.create(null)
  const limits = Object.freeze(Object.fromEntries(Object.entries(DEFAULTS).map(([key, maximum]) => [
    key, Object.hasOwn(suppliedLimits, key) ? integer(suppliedLimits[key], 1, maximum) : maximum,
  ])))
  const directories = new Set()
  const aliases = new Map()
  const totals = { directory: 0, 'file-candidate': 0, unresolved: 0 }
  let phase = 'collect', lexicalBytes = 0, iterator, endObserved = false, emitted = 0
  let maxExpansionsSeen = 0, maxStepsSeen = 0

  function run(action) {
    try { return action() } catch (error) { phase = 'failed'; throw error }
  }

  function requirePhase(wanted) {
    assert.equal(phase, wanted, 'Invalid alias resolver lifecycle')
  }

  function reserveLexical(bytes) {
    assert.ok(bytes <= limits.maxLexicalBytes - lexicalBytes, 'Alias lexical budget exceeded')
  }

  function pendingBytes(parts) {
    let bytes = Math.max(0, parts.length - 1)
    for (const part of parts) bytes += Buffer.byteLength(part, 'utf8')
    return bytes
  }

  function resolve(path, literalTarget) {
    let expansions = 1, steps = 0
    const result = (kind, reason, resolvedPath = null) => {
      if (resolvedPath !== null) assert.ok(Buffer.byteLength(resolvedPath) <= PATH_BYTES)
      const record = Object.freeze({
        path, literalTarget, resolvedPath, kind, reason, expansions, steps,
        metadataCandidateOnly: true, copyEligible: false,
      })
      assert.ok(Buffer.byteLength(JSON.stringify(record) + '\n') <= 4096, 'Alias record budget exceeded')
      return record
    }
    const unresolved = reason => result('unresolved', reason)
    if (literalTarget.startsWith('/')) return unresolved('absolute-target')
    let pending = literalTarget.split('/'), cursor = 0
    const base = path.split('/').slice(0, -1)
    let directoryRequired = literalTarget.endsWith('/')
    const seen = new Set([JSON.stringify([path, [], directoryRequired])])
    if (pendingBytes(pending) > limits.maxPendingBytes) return unresolved('pending-limit')
    while (cursor < pending.length) {
      if (steps >= limits.maxSteps) return unresolved('step-limit')
      steps++
      const component = pending[cursor++]
      if (component === '' || component === '.') continue
      if (component === '..') {
        if (base.length === 0) return unresolved('root-escape')
        base.pop()
        continue
      }
      if (base.length === 0 && !ROOTS.has(component)) return unresolved('unselected-root')
      const candidate = [...base, component].join('/')
      if (Buffer.byteLength(candidate, 'utf8') > PATH_BYTES) return unresolved('path-limit')
      if (aliases.has(candidate)) {
        const remainder = pending.slice(cursor)
        const key = JSON.stringify([candidate, remainder, directoryRequired])
        if (seen.has(key)) return unresolved('cycle')
        if (expansions >= limits.maxExpansions) return unresolved('resolution-limit')
        seen.add(key)
        expansions++
        const target = aliases.get(candidate)
        if (target.startsWith('/')) return unresolved('absolute-target')
        if (remainder.length === 0 && target.endsWith('/')) directoryRequired = true
        pending = [...target.split('/'), ...remainder]
        cursor = 0
        if (pendingBytes(pending) > limits.maxPendingBytes) return unresolved('pending-limit')
        continue
      }
      if (directories.has(candidate)) {
        base.push(component)
        continue
      }
      const remainder = pending.slice(cursor)
      if (remainder.length > 0) return unresolved(remainder.every(part => part === '' || part === '.') ? 'requires-directory' : 'missing-parent')
      if (directoryRequired) return unresolved('requires-directory')
      return result('file-candidate', null, candidate)
    }
    const resolvedPath = base.join('/')
    if (resolvedPath === '') return unresolved('structural-root')
    assert.ok(directories.has(resolvedPath), 'Internal directory resolution mismatch')
    return result('directory', null, resolvedPath)
  }

  return Object.freeze({
    addDirectory(...args) {
      return run(() => {
        requirePhase('collect'); assert.equal(args.length, 1)
        const path = args[0], parts = pathParts(path, true)
        assert.ok(directories.size < expected.directories, 'Too many directories')
        assert.ok(!directories.has(path) && !aliases.has(path), 'Duplicate directory or alias')
        if (parts.length > 0) assert.ok(directories.has(parts.slice(0, -1).join('/')), 'Directory parent is not registered')
        const bytes = Buffer.byteLength(path, 'utf8'); reserveLexical(bytes)
        directories.add(path); lexicalBytes += bytes
      })
    },
    addAlias(...args) {
      return run(() => {
        requirePhase('collect'); assert.equal(args.length, 2)
        const [path, target] = args, parts = pathParts(path, false)
        assert.ok(parts.length >= 2, 'Runtime roots must be directories')
        textBytes(target, TARGET_BYTES)
        assert.ok(aliases.size < expected.aliases, 'Too many aliases')
        assert.ok(!directories.has(path) && !aliases.has(path), 'Duplicate alias or directory')
        assert.ok(directories.has(parts.slice(0, -1).join('/')), 'Alias parent is not registered')
        const bytes = Buffer.byteLength(path, 'utf8') + Buffer.byteLength(target, 'utf8'); reserveLexical(bytes)
        aliases.set(path, target); lexicalBytes += bytes
      })
    },
    seal(...args) {
      return run(() => {
        requirePhase('collect'); assert.equal(args.length, 0)
        assert.equal(directories.size, expected.directories); assert.equal(aliases.size, expected.aliases)
        assert.ok(directories.has('') && [...ROOTS].every(root => directories.has(root)), 'Missing structural or runtime root')
        iterator = aliases.entries(); phase = 'resolve'
      })
    },
    next(...args) {
      return run(() => {
        requirePhase('resolve'); assert.equal(args.length, 0); assert.equal(endObserved, false)
        const next = iterator.next()
        if (next.done) { endObserved = true; return null }
        const record = resolve(...next.value)
        emitted++; totals[record.kind]++
        maxExpansionsSeen = Math.max(maxExpansionsSeen, record.expansions)
        maxStepsSeen = Math.max(maxStepsSeen, record.steps)
        return record
      })
    },
    finish(...args) {
      return run(() => {
        requirePhase('resolve'); assert.equal(args.length, 0); assert.equal(endObserved, true); assert.equal(emitted, expected.aliases)
        phase = 'finished'
        return Object.freeze({
          schema: 'runtime-alias-resolution-summary/v1',
          directories: directories.size, aliases: aliases.size,
          resolvedDirectories: totals.directory, fileCandidates: totals['file-candidate'], unresolved: totals.unresolved,
          emitted, lexicalBytes, maxExpansionsSeen, maxStepsSeen,
          metadataCandidateOnly: true, allAliasTargetMembershipVerified: false, copyEligible: false,
        })
      })
    },
  })
}
