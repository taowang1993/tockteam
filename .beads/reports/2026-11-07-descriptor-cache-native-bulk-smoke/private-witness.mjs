import assert from 'node:assert/strict'
import fs from 'node:fs'
import { createHash } from 'node:crypto'
import { dirname, isAbsolute, join, relative, resolve } from 'node:path'
import { types } from 'node:util'
import { normalizeReadonlyFilePath } from './saved-menu-readonly-file-url.mjs'
import { installFixtureFsHooks } from './saved-menu-fixture-fs-hooks.mjs'
import { installFixtureFileHandleHooks } from './saved-menu-fixture-file-handle-hooks.mjs'
import { createSnapshotPromiseObserver } from './saved-menu-snapshot-port-promises.mjs'
import { captureRosterFixture, removeRosterFixture } from '/Users/taowang/projects/tockteam/scripts/user-raycast-roster-saved-state.mjs'

const native = Object.freeze(Object.fromEntries([
  'mkdirSync', 'chmodSync', 'openSync', 'fchmodSync', 'writeFileSync', 'fsyncSync', 'closeSync',
  'renameSync', 'unlinkSync', 'rmdirSync', 'rmSync', 'lstatSync', 'fstatSync', 'realpathSync', 'readdirSync', 'readSync',
].map(name => [name, fs[name]])))
const NativePromise = Promise, nativeThen = Promise.prototype.then
const nativePromises = Object.freeze(Object.fromEntries(['mkdir', 'open', 'rename', 'chmod', 'rm'].map(name => [name, fs.promises[name]])))
const fields = ['dev', 'ino', 'uid', 'mode', 'size', 'mtimeNs', 'ctimeNs']
const identity = stat => Object.fromEntries(fields.map(key => [key, String(stat[key])]))
const stableFields = ['dev', 'ino', 'uid', 'mode']
const hash = bytes => createHash('sha256').update(bytes).digest('hex')
const maxEntries = 100000, maxFile = 16 * 1024 ** 2, maxTotalBytes = 5 * 1024 ** 3, maxEvents = 1000000, maxDescriptors = 128
const sameStable = (actual, expected) => stableFields.every(key => actual[key] === expected[key])
const emptyHash = hash(Buffer.alloc(0))
const noEntry = path => {
  try { native.lstatSync(path); return false } catch (error) { if (error?.code === 'ENOENT') return true; throw error }
}
function dataRecord(value, allowed) {
  assert.ok(value && typeof value === 'object' && !types.isProxy(value), 'Require ordinary options')
  assert.ok([Object.prototype, null].includes(Object.getPrototypeOf(value)), 'Require plain options')
  const out = Object.create(null), keys = Reflect.ownKeys(value)
  assert.ok(keys.length <= allowed.length, 'Too many options')
  for (const key of keys) {
    assert.ok(allowed.includes(key), 'Unsupported option')
    const descriptor = Object.getOwnPropertyDescriptor(value, key)
    assert.ok(descriptor && Object.hasOwn(descriptor, 'value'), 'Require data options')
    out[key] = descriptor.value
  }
  return out
}

/** Setup-only observed mutations; no same-user sandbox or final-scan ownership adoption. */
export function installFixtureMutationWitness({ root, rootIdentity, ensureCurrent, applyBulkNoCache }) {
  assert.ok(typeof root === 'string' && isAbsolute(root) && resolve(root) === root)
  assert.match(root, /\/tockteam-user-raycast-roster-[A-Za-z0-9-]+\.noindex$/u)
  assert.ok(typeof ensureCurrent === 'function' && !types.isProxy(ensureCurrent) &&
    Object.getPrototypeOf(ensureCurrent) === Function.prototype && !types.isAsyncFunction(ensureCurrent) &&
    !types.isGeneratorFunction(ensureCurrent), 'Require a synchronous owner guard')
  const owner = dataRecord(rootIdentity, ['path', 'dev', 'ino', 'uid', 'mode'])
  assert.equal(owner.path, root)
  for (const key of ['dev', 'ino', 'uid', 'mode']) assert.ok(Number.isSafeInteger(owner[key]) && owner[key] >= 0)
  let restored = false, failed = false, guarding = false, hooks
  let createdFiles = 0, createdDirectories = 0, removedFiles = 0, removedDirectories = 0
  let liveFiles = 0, liveDirectories = 1, liveBytes = 0, mutationEvents = 0
  let eventSha256 = hash('fixture-mutation-witness-source-v1')
  const nodes = new Map(), descriptors = new Map(), receipts = new WeakMap(), writeFrames = []
  const handles = new Map(), pending = new Set(), asyncErrors = []
  const guardPromise = createSnapshotPromiseObserver(), operationPromises = createSnapshotPromiseObserver()
  const bulkThresholdBytes = 1024 ** 2
  if (applyBulkNoCache !== undefined) {
    assert.ok(typeof applyBulkNoCache === 'function' && !types.isProxy(applyBulkNoCache) &&
      Object.getPrototypeOf(applyBulkNoCache) === Function.prototype && !types.isAsyncFunction(applyBulkNoCache) &&
      !types.isGeneratorFunction(applyBulkNoCache), 'Require an ordinary synchronous bulk policy setter')
  }
  let policyAttempts = 0, policyReturns = 0, policyErrors = 0, policyUnknownOutcomes = 0
  let policyEventSha256 = hash('fixture-bulk-policy-observations-v1')
  const policyPromise = createSnapshotPromiseObserver()
  function policyErrorState(error) {
    const state = { policyAttempted: 'unknown', policyCallAccepted: 'unknown' }
    if (error !== null && (typeof error === 'object' || typeof error === 'function') && !types.isProxy(error)) {
      for (const key of Object.keys(state)) {
        const d = Object.getOwnPropertyDescriptor(error, key)
        if (d && Object.hasOwn(d, 'value') && typeof d.value === 'boolean') state[key] = d.value
      }
    }
    return state
  }
  function policyEvent(fd, record, selected, outcome, state = null) {
    policyEventSha256 = hash(JSON.stringify([policyEventSha256, policyAttempts, fd,
      relative(root, record.path), selected, outcome, state]))
  }
  function applyBulkPolicy(fd, record, creator, selected) {
    if (applyBulkNoCache === undefined || record.bulkPolicyApplied === true) return
    assert.strictEqual(descriptors.get(fd), record, 'Require the retained descriptor lifetime')
    assert.ok(creator, 'Bulk policy requires witnessed creator lineage')
    const stat = native.fstatSync(fd, { bigint: true }), current = identity(stat)
    assert.deepEqual(current, selected, 'Bulk descriptor metadata changed before policy')
    assert.ok(stat.isFile(), 'Bulk policy requires a regular file')
    assert.equal(stat.uid, BigInt(process.getuid()), 'Bulk policy file owner changed')
    assert.equal(Number(stat.mode) & 0o7777, 0o600, 'Bulk policy requires exact0600 permissions')
    assert.equal(stat.nlink, 1n, 'Bulk policy requires a single-link file')
    for (const key of ['dev', 'ino', 'uid']) assert.equal(current[key], creator[key], 'Bulk policy creator changed')
    assert.ok(policyAttempts < maxEvents, 'Bulk policy observation bound exceeded')
    policyAttempts++
    try {
      const value = applyBulkNoCache(fd, stat.dev, stat.ino)
      if (value !== undefined) {
        policyPromise.observe(value)
        throw new TypeError('Bulk policy setter must return undefined synchronously')
      }
      record.bulkPolicyApplied = true
      policyReturns++
      policyEvent(fd, record, selected, 'returned-undefined')
    } catch (error) {
      policyErrors++
      const state = policyErrorState(error)
      if (state.policyAttempted === 'unknown' || state.policyCallAccepted === 'unknown') policyUnknownOutcomes++
      policyEvent(fd, record, selected, 'threw', state)
      throw error
    }
  }
  function applyBeforeOpenReturns(fd, record, creator, selected) {
    try { applyBulkPolicy(fd, record, creator, selected) } catch (primary) {
      try { closeKnown(fd, fs, [fd]) } catch (closeError) {
        throw new AggregateError([primary, closeError], 'Bulk policy and unreturned descriptor close failed', { cause: primary })
      }
      throw primary
    }
  }

  const fail = error => { failed = true; return error }
  function live() {
    assert.equal(restored, false, 'Fixture observer is restored')
    assert.equal(failed, false, 'Fixture is unsealed after an observer failure')
  }
  function guard() {
    live()
    assert.equal(guarding, false, 'Owner guard must not initiate a nested mutation')
    guarding = true
    try {
      const value = ensureCurrent()
      if (value !== undefined) {
        guardPromise.observe(value)
        throw new TypeError('Owner guard must return undefined synchronously')
      }
    } catch (error) { throw fail(error) } finally { guarding = false }
  }
  function inspect(path) {
    const stat = native.lstatSync(path, { bigint: true })
    assert.ok(!stat.isSymbolicLink() && (stat.isFile() || stat.isDirectory()), 'Refuse an unexpected fixture type')
    assert.equal(stat.uid, BigInt(process.getuid()), 'Fixture owner changed')
    assert.equal(native.realpathSync(path), path, 'Fixture path is not canonical')
    const mode = Number(stat.mode) & 0o777
    assert.ok(stat.isDirectory() ? mode === 0o700 : mode === 0o600 || mode === 0o700, 'Unexpected fixture mode')
    assert.ok(stat.isDirectory() || stat.size <= BigInt(maxFile), 'Fixture file exceeds its bound')
    return { kind: stat.isDirectory() ? 'directory' : 'file', identity: identity(stat) }
  }
  const initial = inspect(root)
  assert.equal(initial.kind, 'directory')
  for (const key of stableFields) assert.equal(initial.identity[key], String(owner[key]), 'Root creator identity changed')
  assert.deepEqual(native.readdirSync(root), [], 'Require the caller-created empty root')
  nodes.set(root, { path: root, ...initial, children: new Set() })
  function pathWithin(path) {
    assert.ok(typeof path === 'string' && path.length <= 4096 && isAbsolute(path) && resolve(path) === path, 'Require a canonical absolute path')
    assert.ok(path === root || path.startsWith(root + '/'), 'Mutation is outside the fixture')
    assert.ok(relative(root, path).split('/').length <= 24, 'Fixture depth exceeds its bound')
    return path
  }
  function checkNode(node) {
    assert.ok(node, 'Path has no witnessed creator')
    const actual = inspect(node.path)
    assert.equal(actual.kind, node.kind)
    assert.deepEqual(actual.identity, node.identity, 'Witnessed entry changed outside an acknowledged operation')
    if (node.kind === 'directory') assert.deepEqual(native.readdirSync(node.path).sort(), [...node.children].sort(), 'Directory contains an unwitnessed entry')
    return node
  }
  function ancestors(path) {
    checkNode(nodes.get(root))
    let parent = dirname(path)
    while (parent !== root) { checkNode(nodes.get(parent)); parent = dirname(parent) }
    return checkNode(nodes.get(dirname(path)))
  }
  function acknowledgeParent(path) {
    const parent = nodes.get(dirname(path))
    assert.ok(parent?.kind === 'directory')
    const actual = inspect(parent.path)
    assert.equal(actual.kind, 'directory')
    assert.ok(sameStable(actual.identity, parent.identity), 'Parent creator identity changed')
    assert.deepEqual(native.readdirSync(parent.path).sort(), [...parent.children].sort(), 'Unexpected child during mutation')
    parent.identity = actual.identity
  }
  function event(operation, path, extra = {}) {
    assert.ok(mutationEvents < maxEvents, 'Mutation event bound exceeded')
    mutationEvents++
    eventSha256 = hash(JSON.stringify([eventSha256, mutationEvents, operation, relative(root, path), extra]))
  }
  function add(path, entry) {
    assert.ok(!nodes.has(path) && nodes.size < maxEntries)
    const parent = nodes.get(dirname(path))
    assert.ok(parent?.kind === 'directory')
    const node = { path, ...entry, ...(entry.kind === 'directory' ? { children: new Set() } : {}) }
    nodes.set(path, node); parent.children.add(relative(parent.path, path))
    if (node.kind === 'file') { liveFiles++; createdFiles++; liveBytes += node.bytes } else { liveDirectories++; createdDirectories++ }
    acknowledgeParent(path)
    event('create-' + node.kind, path, node.kind === 'file' ? { bytes: node.bytes, sha256: node.sha256 } : {})
    return node
  }
  function cookie(fd, selected) {
    const stat = native.fstatSync(fd, { bigint: true })
    assert.ok(['dev', 'ino'].every(key => identity(stat)[key] === selected[key]), 'Descriptor identity changed; refuse to close a different resource')
  }
  function closeKnown(fd, receiver, args) {
    const record = descriptors.get(fd)
    assert.ok(record, 'Descriptor has no witnessed open')
    cookie(fd, record.identity)
    const result = Reflect.apply(native.closeSync, receiver, args)
    descriptors.delete(fd)
    return result
  }
  function contents(path, expectedBytes, expectedHash, creatorIdentity) {
    const selected = inspect(path)
    assert.equal(selected.kind, 'file')
    assert.ok(resourceCount() < maxDescriptors, 'Open/pending resource bound exceeded')
    const fd = native.openSync(path, fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW | fs.constants.O_NONBLOCK)
    const record = { path, identity: selected.identity, internal: true }; descriptors.set(fd, record)
    const errors = []; let result
    try {
      assert.deepEqual(identity(native.fstatSync(fd, { bigint: true })), selected.identity)
      if (BigInt(selected.identity.size) >= BigInt(bulkThresholdBytes)) {
        applyBulkPolicy(fd, record, creatorIdentity ?? nodes.get(path)?.identity, selected.identity)
      }
      const digest = createHash('sha256'), buffer = Buffer.alloc(65536)
      let total = 0
      while (true) {
        const count = native.readSync(fd, buffer, 0, Math.min(buffer.length, maxFile + 1 - total), null)
        if (!count) break
        total += count; assert.ok(total <= maxFile)
        digest.update(buffer.subarray(0, count))
      }
      const sha256 = digest.digest('hex')
      assert.equal(total, Number(selected.identity.size))
      assert.equal(total, expectedBytes); assert.equal(sha256, expectedHash, 'Created content differs from the witnessed write')
      assert.deepEqual(identity(native.fstatSync(fd, { bigint: true })), selected.identity)
      assert.deepEqual(inspect(path), selected)
      result = { ...selected, bytes: total, sha256 }
    } catch (error) { errors.push(error) }
    try { closeKnown(fd, fs, [fd]) } catch (error) { errors.push(error) }
    if (errors.length === 1) throw errors[0]
    if (errors.length > 1) throw new AggregateError(errors, 'Fixture inspection and close failed', { cause: errors[0] })
    return result
  }
  function mutation(body) {
    try { assert.equal(pending.size, 0, 'Drain asynchronous operations before synchronous mutation'); guard(); hooks.verify(); return body() } catch (error) { throw fail(error) }
  }

  function resourceCount() { return descriptors.size + handles.size + pending.size }
  function asyncFailure(error) {
    // New mutations stop at the first failure. Each of at most 128 retained
    // handles can initiate close once, so settlement errors remain bounded.
    failed = true
    asyncErrors.push(error)
  }
  function trackAsync(invoke, fulfilled, rejected) {
    assert.equal(pending.size, 0, 'Serialize asynchronous fixture operations')
    assert.ok(resourceCount() < maxDescriptors, 'Open/pending resource bound exceeded')
    let finish
    const token = { done: new NativePromise(resolve => { finish = resolve }) }
    pending.add(token) // Reserve custody before invoking the native operation.
    const settled = () => { pending.delete(token); finish(undefined) }
    let original
    try { original = invoke() } catch (error) {
      asyncFailure(error); settled(); throw error
    }
    if (operationPromises.observe(original) !== 'observed-native-promise') {
      token.unobservable = new TypeError('Require an ordinary native filesystem Promise')
      asyncFailure(token.unobservable)
      // An unobservable native operation remains in custody; never unhook it.
      throw token.unobservable
    }
    Reflect.apply(nativeThen, original, [
      value => {
        try { fulfilled(value) } catch (error) { asyncFailure(error) }
        finally { settled() }
        return undefined
      },
      reason => {
        try {
          if (rejected?.(reason) !== true) asyncFailure(reason)
        } catch (error) { asyncFailure(reason); asyncFailure(error) }
        finally { settled() }
        return undefined
      },
    ])
    return original
  }
  function plannedSync(makePlan, method, receiver, args) {
    let ordinary = null
    const result = mutation(() => {
      const plan = makePlan()
      let value
      try { value = Reflect.apply(method, receiver, args) } catch (error) {
        let accepted = false
        try { accepted = plan.reject?.(error) === true } catch (validationError) {
          throw new AggregateError([error, validationError], 'Native refusal and witness validation failed', { cause: error })
        }
        if (!accepted) throw error
        ordinary = { reason: error }
        return undefined
      }
      plan.finish(value)
      return value
    })
    if (ordinary !== null) throw ordinary.reason
    return result
  }
  function plannedAsync(makePlan, method, receiver, args) {
    return mutation(() => {
      const plan = makePlan()
      return trackAsync(() => Reflect.apply(method, receiver, args),
        value => { guard(); hooks.verify(); plan.finish(value) },
        reason => {
          if (!plan.reject) return false
          guard(); hooks.verify()
          return plan.reject(reason)
        })
    })
  }
  async function drain() {
    while (pending.size) {
      for (const token of pending) if (token.unobservable) throw token.unobservable
      await NativePromise.all([...pending].map(token => token.done))
    }
    if (asyncErrors.length === 1) throw asyncErrors[0]
    if (asyncErrors.length > 1) throw new AggregateError([...asyncErrors], 'Asynchronous fixture observation failed', { cause: asyncErrors[0] })
  }

  function planMkdir(path, options) {
    pathWithin(path)
    const selected = dataRecord(options, ['mode', 'recursive'])
    assert.equal(selected.mode, 0o700)
    assert.ok(selected.recursive === undefined || typeof selected.recursive === 'boolean')
    const recursive = selected.recursive === true, missing = []
    if (recursive) {
      checkNode(nodes.get(root))
      let current = root
      for (const name of relative(root, path).split('/').filter(Boolean)) {
        current = join(current, name)
        const node = nodes.get(current)
        if (node) { checkNode(node); assert.equal(node.kind, 'directory') }
        else { assert.ok(noEntry(current), 'Refuse an unwitnessed mkdir ancestor'); missing.push(current) }
      }
    } else {
      if (path !== root) ancestors(path)
      if (!nodes.has(path)) { assert.ok(noEntry(path), 'Require an absent directory target'); missing.push(path) }
    }
    const known = nodes.get(path)
    if (known) { checkNode(known); assert.equal(known.kind, 'directory') }
    assert.ok(nodes.size + missing.length <= maxEntries)
    return {
      reject(error) {
        if (recursive || !known || error?.code !== 'EEXIST') return false
        checkNode(known)
        return true
      },
      finish(value) {
        if (!recursive && known) throw new Error('Existing directory mkdir did not return the expected native EEXIST')
        assert.equal(value, recursive ? missing[0] : undefined, 'Unexpected native mkdir return')
        if (!missing.length) { checkNode(known); return }
        // Verify every planned new directory and its exact planned child set
        // before adding any of them to the ownership ledger.
        const created = missing.map((entryPath, index) => {
          const entry = inspect(entryPath)
          assert.equal(entry.kind, 'directory')
          const child = missing[index + 1]
          assert.deepEqual(native.readdirSync(entryPath), child ? [relative(entryPath, child)] : [])
          return { path: entryPath, entry }
        })
        for (const row of created) add(row.path, row.entry)
      },
    }
  }
  function mkdir(path, options) {
    return plannedSync(() => planMkdir(path, options), native.mkdirSync, this, [path, options])
  }
  function mkdirAsync(path, options) {
    return plannedAsync(() => planMkdir(path, options), nativePromises.mkdir, this, [path, options])
  }
  function writeFile(path, data, options) {
    const args = arguments
    return mutation(() => {
      if (typeof path === 'number') return writeDescriptor(path, data, options, this, args)
      pathWithin(path); assert.notEqual(path, root); ancestors(path)
      const selected = dataRecord(options, ['flag', 'mode', 'encoding'])
      assert.equal(selected.flag, 'wx'); assert.ok(selected.mode === 0o600 || selected.mode === 0o700)
      assert.ok(selected.encoding === undefined || selected.encoding === 'utf8')
      assert.ok(!types.isProxy(data) && (typeof data === 'string' || Buffer.isBuffer(data)), 'Require a string or Buffer')
      const bytes = typeof data === 'string' ? Buffer.byteLength(data) : data.byteLength
      assert.ok(bytes <= maxFile && liveBytes + bytes <= maxTotalBytes, 'Fixture write exceeds its byte bounds'); assert.ok(noEntry(path) && !nodes.has(path)); assert.ok(nodes.size < maxEntries)
      if (applyBulkNoCache !== undefined && bytes >= bulkThresholdBytes) assert.ok(Buffer.isBuffer(data), 'Bulk path strings are unsupported before native I/O')
      const expectedHash = hash(data), frame = { path, mode: selected.mode, plannedBytes: bytes, opened: false }
      writeFrames.push(frame)
      let result
      try { result = Reflect.apply(native.writeFileSync, this, args) } finally {
        assert.strictEqual(writeFrames.pop(), frame)
      }
      const entry = contents(path, bytes, expectedHash)
      if (frame.opened) {
        const node = nodes.get(path)
        assert.ok(node?.kind === 'file' && sameStable(entry.identity, node.identity))
        liveBytes += entry.bytes - node.bytes
        Object.assign(node, entry)
        event('write-file', path, { bytes, sha256: expectedHash })
      } else add(path, entry)
      return result
    })
  }
  function descriptorNode(fd) {
    assert.ok(Number.isInteger(fd) && fd >= 0)
    const record = descriptors.get(fd)
    assert.ok(record && !record.internal, 'Require a caller-opened tracked descriptor')
    pathWithin(record.path)
    if (record.path !== root) ancestors(record.path)
    const node = checkNode(nodes.get(record.path))
    cookie(fd, record.identity)
    assert.deepEqual(identity(native.fstatSync(fd, { bigint: true })), node.identity)
    return { record, node }
  }
  function writeDescriptor(fd, data, options, receiver, args) {
    const { record, node } = descriptorNode(fd)
    assert.ok(record.writable && node.kind === 'file' && !record.written && node.bytes === 0, 'Require a fresh writable fixture descriptor')
    const selected = options === undefined ? {} : typeof options === 'string' ? { encoding: options } : dataRecord(options, ['encoding'])
    assert.ok(selected.encoding === undefined || selected.encoding === 'utf8')
    assert.ok(!types.isProxy(data) && (typeof data === 'string' || Buffer.isBuffer(data)), 'Require a string or Buffer')
    const bytes = typeof data === 'string' ? Buffer.byteLength(data) : data.byteLength
    assert.ok(bytes <= maxFile && liveBytes + bytes <= maxTotalBytes, 'Fixture write exceeds its byte bounds')
    const expectedHash = hash(data)
    if (bytes >= bulkThresholdBytes) applyBulkPolicy(fd, record, node.identity, node.identity)
    const result = Reflect.apply(native.writeFileSync, receiver, args)
    const entry = contents(record.path, bytes, expectedHash)
    assert.ok(sameStable(entry.identity, node.identity))
    ancestors(record.path)
    liveBytes += entry.bytes - node.bytes
    Object.assign(node, entry); record.identity = entry.identity; record.written = true
    event('write-file', record.path, { bytes, sha256: expectedHash })
    return result
  }
  function fchmod(fd, mode) {
    return mutation(() => {
      const { record, node } = descriptorNode(fd)
      assert.ok(node.kind === 'directory' ? mode === 0o700 : mode === 0o600 || mode === 0o700, 'Unexpected fixture mode')
      if (node.kind === 'file') contents(node.path, node.bytes, node.sha256)
      const result = Reflect.apply(native.fchmodSync, this, [fd, mode])
      const entry = node.kind === 'file' ? contents(node.path, node.bytes, node.sha256) : inspect(node.path)
      assert.equal(entry.kind, node.kind)
      for (const key of ['dev', 'ino', 'uid']) assert.equal(entry.identity[key], node.identity[key])
      assert.equal(Number(entry.identity.mode) & 0o777, mode)
      if (node.kind === 'directory') assert.deepEqual(native.readdirSync(node.path).sort(), [...node.children].sort())
      if (node.path !== root) ancestors(node.path)
      node.identity = entry.identity; record.identity = entry.identity
      assert.deepEqual(identity(native.fstatSync(fd, { bigint: true })), entry.identity)
      event('fchmod', node.path, { mode })
      return result
    })
  }
  function fsync(fd) {
    return mutation(() => {
      const { record, node } = descriptorNode(fd)
      const result = Reflect.apply(native.fsyncSync, this, [fd])
      checkNode(node)
      assert.deepEqual(identity(native.fstatSync(fd, { bigint: true })), node.identity)
      if (node.kind === 'file') contents(node.path, node.bytes, node.sha256)
      event('fsync', record.path)
      return result
    })
  }
  function open(path, flags, mode) {
    const frame = writeFrames.at(-1)
    if (flags === 'wx') {
      return mutation(() => {
        pathWithin(path); assert.notEqual(path, root)
        assert.ok(!frame || (frame.path === path && !frame.opened), 'Nested opens must match the active path write')
        assert.ok(mode === 0o600 || mode === 0o700)
        if (frame) assert.equal(mode, frame.mode)
        ancestors(path); assert.ok(noEntry(path) && !nodes.has(path))
        assert.ok(resourceCount() + 2 <= maxDescriptors && nodes.size < maxEntries)
        const fd = Reflect.apply(native.openSync, this, [path, flags, mode])
        const record = { path, identity: null, writable: true, written: false }; descriptors.set(fd, record)
        const stat = identity(native.fstatSync(fd, { bigint: true })); record.identity = stat
        const entry = contents(path, 0, emptyHash)
        assert.ok(sameStable(entry.identity, stat)); const node = add(path, entry)
        if (frame) frame.opened = true
        if (frame && frame.plannedBytes >= bulkThresholdBytes) applyBeforeOpenReturns(fd, record, node.identity, entry.identity)
        return fd
      })
    }
    let allowMissing = false, knownNode
    try {
      live()
      path = normalizeReadonlyFilePath(path)
      assert.ok(typeof path === 'string' && isAbsolute(path) && resolve(path) === path)
      const readFlags = fs.constants.O_NOFOLLOW | fs.constants.O_NONBLOCK | (fs.constants.O_DIRECTORY ?? 0)
      assert.ok(flags === 'r' || (Number.isSafeInteger(flags) && flags >= 0 && (flags & ~readFlags) === 0), 'Unsupported open flags')
      allowMissing = !(path === root || path.startsWith(root + '/')) || !nodes.has(path)
      if (path === root || path.startsWith(root + '/')) {
        knownNode = nodes.get(path)
        if (knownNode) checkNode(knownNode)
        else assert.ok(noEntry(path), 'Refuse to open an existing unwitnessed fixture entry')
      }
      assert.ok(resourceCount() < maxDescriptors)
      const fd = Reflect.apply(native.openSync, this, [path, flags, mode])
      // Register the native descriptor before validation so a later failure cannot hide it.
      const record = { path, identity: null, writable: false }; descriptors.set(fd, record)
      record.identity = identity(native.fstatSync(fd, { bigint: true }))
      if (knownNode?.kind === 'file' && BigInt(knownNode.identity.size) >= BigInt(bulkThresholdBytes)) {
        applyBeforeOpenReturns(fd, record, knownNode.identity, knownNode.identity)
      }
      return fd
    } catch (error) {
      // Missing read-only state is a normal product result and creates no ownership.
      if (error?.code === 'ENOENT' && allowMissing) throw error
      throw fail(error)
    }
  }
  function close(fd) {
    try { return closeKnown(fd, this, [fd]) } catch (error) { throw fail(error) }
  }
  function unlink(path) {
    return mutation(() => {
      pathWithin(path); assert.notEqual(path, root); ancestors(path)
      const node = checkNode(nodes.get(path)); assert.equal(node.kind, 'file')
      contents(path, node.bytes, node.sha256)
      const result = Reflect.apply(native.unlinkSync, this, [path])
      assert.ok(noEntry(path)); nodes.delete(path); nodes.get(dirname(path)).children.delete(relative(dirname(path), path))
      liveFiles--; removedFiles++; liveBytes -= node.bytes; acknowledgeParent(path); event('remove-file', path)
      return result
    })
  }
  function rmdir(path) {
    return mutation(() => {
      pathWithin(path); assert.notEqual(path, root, 'Root removal belongs to the outer post-restoration receipt owner')
      ancestors(path); const node = checkNode(nodes.get(path)); assert.equal(node.kind, 'directory'); assert.equal(node.children.size, 0)
      const result = Reflect.apply(native.rmdirSync, this, [path])
      assert.ok(noEntry(path)); nodes.delete(path); nodes.get(dirname(path)).children.delete(relative(dirname(path), path))
      liveDirectories--; removedDirectories++; acknowledgeParent(path); event('remove-directory', path)
      return result
    })
  }
  function selectedNodes(path) {
    pathWithin(path)
    const result = []
    function visit(node, depth) {
      assert.ok(node && depth <= 24 && result.length < maxEntries, 'Invalid witnessed subtree')
      result.push(node)
      if (node.kind === 'directory') for (const name of node.children) visit(nodes.get(join(node.path, name)), depth + 1)
    }
    visit(nodes.get(path), 0)
    return result
  }
  function noOpenSubtree(path) {
    for (const record of [...descriptors.values(), ...handles.values()]) assert.ok(record.path !== path && !record.path.startsWith(path + '/'), 'Close subtree descriptors and handles before moving or removing it')
  }
  function verifiedSubtree(path) {
    const selected = selectedNodes(path)
    for (const node of selected) {
      checkNode(node)
      if (node.kind === 'file') contents(node.path, node.bytes, node.sha256)
    }
    return selected
  }
  function forget(selected) {
    for (const node of selected) {
      assert.strictEqual(nodes.get(node.path), node)
      nodes.delete(node.path)
      if (node.kind === 'file') { liveFiles--; removedFiles++; liveBytes -= node.bytes }
      else { liveDirectories--; removedDirectories++ }
    }
  }
  function planChmod(path, mode) {
    pathWithin(path)
    if (path !== root) ancestors(path)
    const node = checkNode(nodes.get(path))
    assert.ok(node.kind === 'directory' ? mode === 0o700 : mode === 0o600 || mode === 0o700, 'Unexpected fixture mode')
    if (node.kind === 'file') contents(path, node.bytes, node.sha256)
    return { finish() {
      const entry = node.kind === 'file' ? contents(path, node.bytes, node.sha256) : inspect(path)
      assert.equal(entry.kind, node.kind)
      for (const key of ['dev', 'ino', 'uid']) assert.equal(entry.identity[key], node.identity[key])
      assert.equal(Number(entry.identity.mode) & 0o777, mode)
      if (node.kind === 'directory') assert.deepEqual(native.readdirSync(path).sort(), [...node.children].sort())
      if (path !== root) ancestors(path)
      node.identity = entry.identity
      event('chmod', path, { mode })
    } }
  }
  function chmod(path, mode) {
    return plannedSync(() => planChmod(path, mode), native.chmodSync, this, [path, mode])
  }
  function chmodAsync(path, mode) {
    return plannedAsync(() => planChmod(path, mode), nativePromises.chmod, this, [path, mode])
  }
  function planRename(from, to) {
    pathWithin(from); pathWithin(to)
    assert.ok(from !== root && to !== root && from !== to && !from.startsWith(to + '/') && !to.startsWith(from + '/'), 'Require distinct disjoint fixture paths')
    ancestors(from); ancestors(to)
    noOpenSubtree(from); noOpenSubtree(to)
    const selected = verifiedSubtree(from), first = selected[0], target = nodes.get(to)
    if (target) {
      assert.ok(first.kind === 'file' && target.kind === 'file', 'Directory rotations require an absent destination')
      verifiedSubtree(to)
    } else assert.ok(noEntry(to), 'Refuse an unwitnessed rename destination')
    const moves = selected.map(node => {
      const path = join(to, relative(from, node.path))
      pathWithin(path)
      assert.ok(!nodes.has(path) || (path === to && nodes.get(path) === target), 'Rename collides with a witnessed path')
      return { node, oldPath: node.path, path, identity: node.identity }
    })
    return { finish() {
      assert.ok(noEntry(from), 'Rename source was recreated')
      const verified = moves.map(move => {
        const entry = move.node.kind === 'file' ? contents(move.path, move.node.bytes, move.node.sha256, move.identity) : inspect(move.path)
        assert.equal(entry.kind, move.node.kind)
        if (move.node === first) {
          for (const key of ['dev', 'ino', 'uid', 'mode', 'size', 'mtimeNs']) assert.equal(entry.identity[key], move.identity[key], 'Moved root metadata changed unexpectedly')
        } else assert.deepEqual(entry.identity, move.identity, 'Moved descendant metadata changed unexpectedly')
        if (entry.kind === 'directory') assert.deepEqual(native.readdirSync(move.path).sort(), [...move.node.children].sort())
        return { ...move, identity: entry.identity }
      })
      if (target) forget([target])
      for (const move of verified) nodes.delete(move.oldPath)
      for (const move of verified) { move.node.path = move.path; move.node.identity = move.identity; nodes.set(move.path, move.node) }
      nodes.get(dirname(from)).children.delete(relative(dirname(from), from))
      nodes.get(dirname(to)).children.add(relative(dirname(to), to))
      acknowledgeParent(from)
      if (dirname(from) !== dirname(to)) acknowledgeParent(to)
      event('rename', from, { to: relative(root, to), replacedFiles: target ? 1 : 0 })
    } }
  }
  function rename(from, to) {
    return plannedSync(() => planRename(from, to), native.renameSync, this, [from, to])
  }
  function renameAsync(from, to) {
    return plannedAsync(() => planRename(from, to), nativePromises.rename, this, [from, to])
  }

  function planRm(path, options) {
    pathWithin(path); assert.notEqual(path, root, 'Root removal belongs to the outer receipt owner')
    ancestors(path)
    const selectedOptions = options === undefined ? {} : dataRecord(options, ['force', 'recursive'])
    for (const key of ['force', 'recursive']) assert.ok(selectedOptions[key] === undefined || typeof selectedOptions[key] === 'boolean', 'Require boolean removal options')
    const node = nodes.get(path)
    if (!node) {
      assert.ok(noEntry(path), 'Refuse an unwitnessed removal target')
      return { finish() {
        assert.ok(noEntry(path)); checkNode(nodes.get(dirname(path))); event('rm-missing', path)
      } }
    }
    assert.ok(node.kind === 'file' || selectedOptions.recursive === true, 'Directory removal requires explicit recursion')
    noOpenSubtree(path)
    const selected = verifiedSubtree(path)
    return { finish() {
      for (const row of selected) assert.ok(noEntry(row.path), 'Removal target was recreated')
      forget(selected)
      nodes.get(dirname(path)).children.delete(relative(dirname(path), path))
      acknowledgeParent(path)
      event('rm', path, { entries: selected.length })
    } }
  }
  function rm(path, options) {
    return plannedSync(() => planRm(path, options), native.rmSync, this, [path, options])
  }
  function rmAsync(path, options) {
    return plannedAsync(() => planRm(path, options), nativePromises.rm, this, [path, options])
  }

  function handleNode(handle, record) {
    assert.strictEqual(handles.get(handle), record, 'FileHandle has no witnessed open')
    assert.equal(record.closing, false, 'FileHandle close is pending')
    record.hooks.verify()
    assert.equal(handle.fd, record.fd)
    pathWithin(record.path)
    if (record.path !== root) ancestors(record.path)
    const node = checkNode(nodes.get(record.path))
    cookie(record.fd, record.identity)
    assert.deepEqual(identity(native.fstatSync(record.fd, { bigint: true })), node.identity)
    return node
  }
  function writeHandle(handle, record, receiver, args) {
    return mutation(() => {
      assert.strictEqual(receiver, handle, 'FileHandle receiver changed')
      const node = handleNode(handle, record), [data, options] = args
      assert.ok(args.length === 1 || args.length === 2)
      assert.ok(record.writable && !record.written && node.kind === 'file' && node.bytes === 0, 'Require a fresh writable fixture handle')
      const selected = options === undefined ? {} : typeof options === 'string' ? { encoding: options } : dataRecord(options, ['encoding'])
      assert.ok(selected.encoding === undefined || selected.encoding === 'utf8')
      assert.ok(!types.isProxy(data) && (typeof data === 'string' || Buffer.isBuffer(data)), 'Require a string or Buffer')
      const bytes = typeof data === 'string' ? Buffer.byteLength(data) : data.byteLength
      assert.ok(bytes <= maxFile && liveBytes + bytes <= maxTotalBytes, 'Fixture write exceeds its byte bounds')
      assert.ok(applyBulkNoCache === undefined || bytes < bulkThresholdBytes, 'Bulk FileHandle writes are unsupported before native I/O')
      const sha256 = hash(data)
      return trackAsync(() => Reflect.apply(record.originals.writeFile, receiver, args), () => {
        guard(); hooks.verify(); record.hooks.verify()
        assert.equal(handle.fd, record.fd); cookie(record.fd, record.identity)
        const entry = contents(record.path, bytes, sha256)
        assert.ok(sameStable(entry.identity, node.identity))
        assert.deepEqual(identity(native.fstatSync(record.fd, { bigint: true })), entry.identity)
        ancestors(record.path)
        liveBytes += entry.bytes - node.bytes
        Object.assign(node, entry); record.identity = entry.identity; record.written = true
        event('write-file', record.path, { bytes, sha256 })
      })
    })
  }
  function syncHandle(handle, record, receiver, args) {
    return mutation(() => {
      assert.strictEqual(receiver, handle); assert.equal(args.length, 0)
      const node = handleNode(handle, record)
      if (node.kind === 'file') contents(node.path, node.bytes, node.sha256)
      return trackAsync(() => Reflect.apply(record.originals.sync, receiver, args), () => {
        guard(); hooks.verify(); handleNode(handle, record)
        if (node.kind === 'file') contents(node.path, node.bytes, node.sha256)
        event('file-handle-sync', record.path)
      })
    })
  }
  function closeHandle(handle, record, receiver, args) {
    try {
      assert.equal(restored, false); assert.strictEqual(receiver, handle); assert.equal(args.length, 0)
      assert.strictEqual(handles.get(handle), record)
      if (record.closing) {
        assert.ok(record.closePromise, 'FileHandle close is still dispatching')
        return record.closePromise
      }
      assert.equal(pending.size, 0, 'Drain pending operations before closing a FileHandle')
      record.hooks.verify()
      assert.equal(handle.fd, record.fd); cookie(record.fd, record.identity)
      assert.ok(resourceCount() < maxDescriptors, "Drain another resource before reserving close")
      record.closing = true
      const original = trackAsync(() => Reflect.apply(record.originals.close, receiver, args), () => {
        assert.equal(handle.fd, -1, 'Native close did not confirm handle retirement')
        record.hooks.restore()
        handles.delete(handle)
      })
      record.closePromise = original
      return original
    } catch (error) { throw fail(error) }
  }
  function observeHandle(handle, path, writable) {
    const record = { path, writable, written: false, closing: false, fd: null, identity: null, hooks: null, originals: null }
    // Keep the actual returned resource even if later validation or hook installation fails.
    assert.equal(handles.has(handle), false, "Native open returned an already tracked handle")
    handles.set(handle, record)
    assert.ok(handle && typeof handle === 'object' && !types.isProxy(handle))
    record.fd = handle.fd
    assert.ok(Number.isInteger(record.fd) && record.fd >= 0)
    record.identity = identity(native.fstatSync(record.fd, { bigint: true }))
    const prototype = Object.getPrototypeOf(handle)
    record.originals = {
      writeFile: Object.getOwnPropertyDescriptor(prototype, 'writeFile')?.value,
      sync: Object.getOwnPropertyDescriptor(prototype, 'sync')?.value,
      close: Object.getOwnPropertyDescriptor(handle, 'close')?.value,
    }
    record.hooks = installFixtureFileHandleHooks({ handle, overrides: {
      writeFile: function (...args) { return writeHandle(handle, record, this, args) },
      sync: function (...args) { return syncHandle(handle, record, this, args) },
      close: function (...args) { return closeHandle(handle, record, this, args) },
    } })
    return record
  }
  function openAsync(path, flags, mode) {
    let allowMissing = false
    try {
      live()
      assert.equal(pending.size, 0, 'Serialize asynchronous fixture operations')
      assert.ok(typeof path === 'string' && isAbsolute(path) && resolve(path) === path)
      const writeFlags = fs.constants.O_WRONLY | fs.constants.O_CREAT | fs.constants.O_EXCL | fs.constants.O_NOFOLLOW
      const writable = flags === 'wx' || flags === writeFlags
      if (writable) {
        guard(); hooks.verify()
        pathWithin(path); assert.notEqual(path, root)
        assert.ok(mode === 0o600 || mode === 0o700)
        ancestors(path); assert.ok(noEntry(path) && !nodes.has(path)); assert.ok(nodes.size < maxEntries)
      } else {
        hooks.verify()
        const readFlags = fs.constants.O_NOFOLLOW | fs.constants.O_NONBLOCK | (fs.constants.O_DIRECTORY ?? 0)
        assert.ok(flags === 'r' || (Number.isSafeInteger(flags) && flags >= 0 && (flags & ~readFlags) === 0), 'Unsupported open flags')
        allowMissing = !(path === root || path.startsWith(root + '/')) || !nodes.has(path)
        if (path === root || path.startsWith(root + '/')) {
          const known = nodes.get(path)
          if (known) {
            checkNode(known)
            assert.ok(applyBulkNoCache === undefined || known.kind !== 'file' || BigInt(known.identity.size) < BigInt(bulkThresholdBytes),
              'Bulk readonly promise opens are unsupported before native I/O')
          } else assert.ok(noEntry(path), 'Refuse an existing unwitnessed fixture entry')
        }
      }
      // Reserve the pending open, the future handle, and one inspection FD.
      assert.ok(resourceCount() + 3 <= maxDescriptors, 'Open/pending resource bound exceeded')
      return trackAsync(() => Reflect.apply(nativePromises.open, this, [path, flags, mode]), handle => {
        const record = observeHandle(handle, path, writable)
        if (writable) {
          guard(); hooks.verify()
          const entry = contents(path, 0, emptyHash)
          assert.ok(sameStable(entry.identity, record.identity))
          assert.deepEqual(identity(native.fstatSync(record.fd, { bigint: true })), entry.identity)
          add(path, entry)
          record.identity = entry.identity
        } else {
          live(); hooks.verify()
          if (path === root || path.startsWith(root + '/')) checkNode(nodes.get(path))
        }
      }, reason => !writable && allowMissing && reason?.code === 'ENOENT')
    } catch (error) { throw fail(error) }
  }
  function compareReceipt(path, receipt) {
    assert.equal(receipt.root, path); assert.equal(receipt.canonical, path)
    assert.equal(receipt.owner.path, root); assert.equal(receipt.owner.canonical, root)
    for (const key of stableFields) assert.equal(String(receipt.owner[key]), String(owner[key]))
    const selected = selectedNodes(path)
    assert.equal(receipt.entries.length, selected.length)
    const selectedByPath = new Map(selected.map(node => [relative(path, node.path), node]))
    let files = 0, directories = 0, bytes = 0
    for (const row of receipt.entries) {
      const node = selectedByPath.get(row.path); assert.ok(node); selectedByPath.delete(row.path)
      checkNode(node); assert.equal(row.kind, node.kind)
      for (const key of stableFields) assert.equal(String(row[key]), node.identity[key])
      assert.equal(row.ctimeNs, node.identity.ctimeNs)
      if (node.kind === 'file') { assert.equal(row.bytes, node.bytes); assert.equal(row.sha256, node.sha256); files++; bytes += node.bytes } else directories++
    }
    assert.equal(selectedByPath.size, 0)
    assert.deepEqual(receipt.totals, { files, directories, bytes, symlinks: 0 })
    assert.equal(receipt.sha256, hash(JSON.stringify(receipt.entries)))
  }
  function capture(path) {
    return mutation(() => {
      assert.equal(descriptors.size + handles.size + pending.size, 0, 'Close and drain resources before capturing a removal receipt')
      for (const node of selectedNodes(path)) checkNode(node)
      const receipt = captureRosterFixture(path)
      compareReceipt(path, receipt)
      receipts.set(receipt, { path, epoch: mutationEvents, sha256: receipt.sha256 })
      return receipt
    })
  }
  function remove(path, receipt) {
    return mutation(() => {
      const issued = receipts.get(receipt)
      assert.ok(issued && issued.path === path && issued.sha256 === receipt.sha256, 'Require an observer-checked original receipt')
      compareReceipt(path, receipt)
      return removeRosterFixture(path, receipt)
    })
  }
  guard()
  hooks = installFixtureFsHooks({
    syncOverrides: { mkdirSync: mkdir, writeFileSync: writeFile, openSync: open, closeSync: close,
      unlinkSync: unlink, rmdirSync: rmdir, chmodSync: chmod, fchmodSync: fchmod,
      fsyncSync: fsync, renameSync: rename, rmSync: rm },
    promiseOverrides: { mkdir: mkdirAsync, open: openAsync, rename: renameAsync, chmod: chmodAsync, rm: rmAsync },
  })
  const snapshot = () => Object.freeze({ installed: !restored, restored, failed, trackedEntries: nodes.size,
    liveFiles, liveDirectories, liveBytes, createdFiles, createdDirectories, removedFiles, removedDirectories,
    mutationEvents, eventSha256, openDescriptors: descriptors.size, openFileHandles: handles.size, pendingOperations: pending.size })
  function restore() {
    if (restored) return true
    assert.equal(descriptors.size + handles.size + pending.size, 0, 'Cannot restore while resources remain open or pending')
    hooks.restore(); restored = true
    return true
  }
  return Object.freeze({
    fixtureIO: Object.freeze({ mkdirSync: mkdir, writeFileSync: writeFile, captureRosterFixture: capture, removeRosterFixture: remove }),
    snapshot,
    policySnapshot: () => Object.freeze({ enabled: applyBulkNoCache !== undefined, thresholdBytes: bulkThresholdBytes,
      attempts: policyAttempts, returnedUndefined: policyReturns, errors: policyErrors, unknownOutcomes: policyUnknownOutcomes, eventSha256: policyEventSha256 }),
    drain,
    restore,
    sealAndRestore(receipt) {
      return mutation(() => {
        const issued = receipts.get(receipt)
        assert.ok(issued?.path === root && issued.epoch === mutationEvents && issued.sha256 === receipt.sha256, 'Require the latest complete root receipt')
        assert.equal(descriptors.size + handles.size + pending.size, 0)
        compareReceipt(root, receipt)
        restore()
        return Object.freeze({ fixtureSnapshot: receipt, witness: snapshot() })
      })
    },
  })
}
