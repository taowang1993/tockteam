import assert from 'node:assert/strict'
import fs, { existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { pathToFileURL } from 'node:url'
import { hasOwnedChildRetired, spawnOwnedChild as spawn, stopOwnedChild } from '../src/user-raycast-process.ts'
import { syncBuiltinESMExports } from 'node:module'
import { DatabaseSync } from 'node:sqlite'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { test } from 'node:test'
import { nativeFixture } from './fixtures/user-raycast-cache.ts'
// @ts-expect-error First-party build helper is JavaScript.
import { buildUserRaycast } from '../scripts/user-raycast-build.mjs'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import { UserRaycastManager, type UserRaycastMessage } from '../src/user-raycast-manager.ts'
import { createUserRaycastCache } from '../src/user-raycast-cache.ts'
import { createUserRaycastStorage } from '../src/user-raycast-storage.ts'

const digest = (bytes: string | Buffer): string => createHash('sha256').update(bytes).digest('hex')

// Exact packaged Node and owned-tree supervision are required once this test imports the native backend.
test('a larger exact cache string persists in its real namespace without rewriting legacy data', async t => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-durable-cache-')), runtime = join(root, 'host'), source = join(root, 'source')
  const rootIdentity = lstatSync(root)
  const install = new UserRaycastInstall(join(root, 'installed')), messages: UserRaycastMessage[] = [], errors: string[] = []
  let proofPassed = false
  const manager = new UserRaycastManager({ install, runtime, nodePath: process.execPath, artifact: resolve('plugins/trusted-raycast/vendor/google-translate.tar'),
    onMessage: (_owner, message) => messages.push(message), onError: (_owner, error) => errors.push(error.message) })
  t.after(async () => {
    let closed = false
    try { await manager.close(); assert.equal(manager.childPid, undefined); closed = true }
    catch (error) { t.diagnostic(`Preserved durable cache root=${root}; manager close failed: ${String(error)}`) }
    if (proofPassed && closed) {
      const current = lstatSync(root)
      assert.deepEqual([current.dev, current.ino, current.uid, current.mode], [rootIdentity.dev, rootIdentity.ino, rootIdentity.uid, rootIdentity.mode], 'Durable cache root identity changed')
      assert.ok(current.isDirectory() && !current.isSymbolicLink())
      rmSync(root, { recursive: true, force: true }); assert.equal(existsSync(root), false)
    } else t.diagnostic(`Preserved durable cache root=${root}; proofPassed=${proofPassed}; managerClosed=${closed}`)
    if (proofPassed && !closed) assert.fail('Durable cache manager did not close cleanly')
  })
  await buildUserRaycast(runtime); mkdirSync(source)
  writeFileSync(join(source, 'package.json'), JSON.stringify({ name: 'durable-cache', title: 'Offline Durable Cache', commands: [{ name: 'run', mode: 'view' }] }))
  const value = 'x'.repeat(5000) + '\ud800|\udc00|\0|"|\\|🪴'
  writeFileSync(join(source, 'run.js'), `
    const React = require('react'), fs = require('node:fs'), path = require('node:path');
    const { Cache, List, LocalStorage, environment } = require('@raycast/api');
    global.fetch = () => { throw Error('Network prohibited'); };
    exports.default = function Command() {
      const cacheRoot = path.join(environment.supportPath, Cache.STORAGE_DIRECTORY_NAME), before = fs.existsSync(cacheRoot);
      const cache = new Cache();
      if (cache.get('kept') !== 'Legacy String') throw Error('Legacy cache fallback changed');
      if (!before && fs.existsSync(cacheRoot)) throw Error('Construction or legacy read created the new cache');
      cache.set('new', ${JSON.stringify(value)});
      const directory = cache.storageDirectory;
      if (directory !== path.join(cacheRoot, 'default')) throw Error('Cache returned a fake namespace location');
      const values = fs.readdirSync(directory).filter(name => /^data-[a-f0-9-]+\\.json$/.test(name)).map(name => JSON.parse(fs.readFileSync(path.join(directory, name), 'utf8')));
      if (!values.includes(${JSON.stringify(value)}) || cache.get('new') !== ${JSON.stringify(value)}) throw Error('Exact JSON cache string did not persist');
      const bounded = new Cache({ namespace: 'command-restart-lru', capacity: 4 });
      if (!bounded.has('a')) { bounded.set('a', 'A'); bounded.set('b', 'B'); bounded.get('a'); }
      else {
        bounded.set('c', 'C');
        if (!bounded.has('a') || bounded.has('b') || bounded.get('c') !== 'C') throw Error('Durable recency did not survive the command restart');
      }
      return React.createElement(List, null, React.createElement(List.Item, { title: 'Durable Cache Ready' }));
    };
  `)
  const selected = install.prepare(source, 'run'); install.approve(selected.digest); install.enable()
  const rawPath = install.statePath(selected.extensionId), typedPath = `${rawPath}.local-storage.v1.json`
  const raw = '{\n "kept": "Legacy String"\n}\n', typed = '{\n "version": 1, "values": {"kept": false}\n}\n'
  writeFileSync(rawPath, raw, { mode: 0o640 }); writeFileSync(typedPath, typed, { mode: 0o640 })
  const tuple = (file: string) => { const s = lstatSync(file); return { dev: s.dev, ino: s.ino, mode: s.mode, bytes: s.size, mtimeMs: s.mtimeMs, ctimeMs: s.ctimeMs } }
  const previous = [rawPath, typedPath].map(tuple)
  for (const run of ['first', 'cold reopen']) {
    messages.length = 0; errors.length = 0
    const opening = manager.start({ webContentsId: 17 })
    const failure = await opening.then(() => undefined, error => String(error))
    assert.equal(failure, undefined, `Larger cache data must persist on ${run}, not fail at the old 4 KiB limit`)
    assert.deepEqual(errors, [])
    assert.ok(messages.some(message => JSON.stringify(message.root).includes('Durable Cache Ready')))
    assert.equal(readFileSync(rawPath, 'utf8'), raw); assert.equal(readFileSync(typedPath, 'utf8'), typed)
    assert.deepEqual([rawPath, typedPath].map(tuple), previous)
    await manager.close()
    assert.equal(manager.childPid, undefined, `Manager close must retire its owned child after ${run}`)
  }
  assert.equal(existsSync(join(install.prepareSupportDirectory(selected.extensionId, selected.digest).path, 'tockteam-cache-v1/index.v1.sqlite')), true)
  proofPassed = true
})

test('masked old Cache values stay hidden after removal and emptiness agrees with reads', t => {
  const f = nativeFixture(t)
  writeFileSync(f.rawPath, JSON.stringify({ kept: 'Protected old string' }), { mode: 0o640 })
  const cache = f.open()(), raw = readFileSync(f.rawPath)
  assert.equal(cache.get('kept'), 'Protected old string'); assert.equal(existsSync(f.locators.root), false)
  cache.set('kept', 'x'.repeat(5000)); assert.equal(cache.remove('kept'), true)
  assert.equal(cache.get('kept'), undefined); assert.equal(cache.has('kept'), false)
  assert.equal(cache.isEmpty, true, 'A masked legacy value must not keep the combined Cache nonempty')
  assert.deepEqual(readFileSync(f.rawPath), raw)
})

for (const access of ['get', 'has'] as const) {
  test(`new Cache values evict by durable recency after ${access} without retiring previous data`, t => {
    const f = nativeFixture(t), cache = f.open()('', { capacity: 4 }), events: unknown[] = []
    cache.set('a', 'A'); cache.set('b', 'B')
    const previous = f.inspect(database => database.prepare('SELECT * FROM previous').all())
    assert.equal(cache[access]('a'), access === 'get' ? 'A' : true)
    assert.deepEqual(f.inspect(database => database.prepare('SELECT * FROM previous').all()), previous)
    const cold = f.open()('', { capacity: 4 }), stop = cache.subscribe((key, value) => events.push([key, value]))
    try {
      cold.set('c', 'C')
      const victim = access === 'get' ? 'b' : 'a'
      assert.equal(cold.has(victim), false); assert.equal(cold.has(victim === 'a' ? 'b' : 'a'), true)
      assert.equal(cold.get('c'), 'C'); assert.deepEqual(events, [[victim, undefined], ['c', 'C']])
    } finally { stop() }
  })
}

for (const limit of ['Logical Bytes', 'Encoded Bytes'] as const) {
  test(`shared Cache ${limit} evict the oldest new value across approved directory slots`, t => {
    const f = nativeFixture(t), factory = f.open(), maximum = 10 * 1024 * 1024, events: unknown[] = []
    const caches = [factory('first'), factory('second'), factory('third', { directory: join(f.locators.root, 'custom') })]
    const key = limit === 'Logical Bytes' ? 'v'.repeat(128) : 'v', length = Math.floor((maximum - 6) / 3) + (limit === 'Encoded Bytes' ? 1 : 0)
    const values = ['A', 'B', 'C'].map(letter => letter.repeat(length))
    if (limit === 'Logical Bytes') { assert.ok(3 * (length + key.length) > maximum); assert.ok(3 * (length + 2) <= maximum) }
    else { assert.ok(3 * (length + key.length) <= maximum); assert.ok(3 * (length + 2) > maximum) }
    caches[0]!.set(key, values[0]!); caches[1]!.set(key, values[1]!)
    const stops = caches.map((cache, index) => cache.subscribe((publicKey, value) => events.push([index, publicKey, value === undefined ? undefined : value[0]])))
    try {
      caches[2]!.set(key, values[2]!)
      assert.equal(caches[0]!.has(key), false); assert.equal(caches[1]!.get(key), values[1]); assert.equal(caches[2]!.get(key), values[2])
      assert.deepEqual(events, [[0, key, undefined], [2, key, 'C']])
      const cold = f.open()('third', { directory: join(f.locators.root, 'custom') })
      assert.equal(cold.get(key), values[2])
    } finally { stops.forEach(stop => stop()) }
  })
}

test('the shared live-entry ceiling evicts the oldest new entry without discarding its candidate', t => {
  const f = nativeFixture(t), factory = f.open(), first = factory('first'), last = factory('last', { directory: join(f.locators.root, 'custom') })
  for (let index = 0; index < 256; index++) first.set(`key-${index}`, 'Small value')
  last.set('candidate', 'Retained')
  assert.equal(first.has('key-0'), false); assert.equal(first.has('key-1'), true); assert.equal(first.has('key-255'), true)
  assert.equal(f.open()('last', { directory: join(f.locators.root, 'custom') }).get('candidate'), 'Retained')
  assert.equal(f.inspect(database => database.prepare('SELECT count(*) AS n FROM entries').get()!.n), 256)
})

test('each Cache set uses its caller capacity while smaller instances and reads never trim data', t => {
  const f = nativeFixture(t), factory = f.open(), wide = factory('', { capacity: 12 }), events: unknown[] = []
  wide.set('a', 'AAAA'); wide.set('b', 'BBBB')
  const database = join(f.locators.root, 'index.v1.sqlite'), before = readFileSync(database)
  const small = factory('', { capacity: 4 })
  assert.deepEqual(readFileSync(database), before, 'Choosing a smaller capacity is not a write')
  assert.equal(small.get('a'), 'AAAA'); assert.equal(small.has('b'), true); assert.equal(small.isEmpty, false)
  const stop = wide.subscribe((key, value) => events.push([key, value]))
  try {
    small.set('c', 'C'); assert.deepEqual(events, [['b', undefined], ['a', undefined], ['c', 'C']])
    wide.set('d', 'D'); wide.set('e', 'EEEE')
    assert.equal(small.has('c'), true); assert.equal(small.has('d'), true); assert.equal(small.has('e'), true)
    const unchanged = readFileSync(database)
    assert.throws(() => small.set('bad', 'Too large'), /requested entry exceeds/)
    assert.deepEqual(readFileSync(database), unchanged); assert.equal(events.length, 5)
    assert.equal(factory('', { capacity: 1 }).get('e'), 'EEEE', 'Reopening at a smaller capacity retains previously admitted data')
  } finally { stop() }
})

test('eviction leaves masked legacy strings hidden and unranked old values and typed bytes intact', t => {
  const f = nativeFixture(t), typedPath = `${f.rawPath}.local-storage.v1.json`
  writeFileSync(f.rawPath, JSON.stringify({ kept: 'Protected Old String', 'old-only': 'L'.repeat(5000) }), { mode: 0o640 })
  writeFileSync(typedPath, '{"version":1,"values":{"kept":false}}', { mode: 0o640 })
  const paths = [f.rawPath, typedPath], before = paths.map(path => ({ bytes: readFileSync(path), stat: lstatSync(path) }))
  const cache = f.open()('', { capacity: 5 })
  assert.equal(cache.get('old-only'), 'L'.repeat(5000)); assert.equal(existsSync(f.locators.root), false)
  cache.set('kept', 'K'); cache.set('b', 'B')
  assert.equal(cache.get('kept'), undefined); assert.equal(cache.has('kept'), false); assert.equal(cache.get('old-only'), 'L'.repeat(5000))
  cache.remove('b'); assert.equal(cache.isEmpty, false, 'Unranked old values remain in the combined read view')
  for (const [index, path] of paths.entries()) {
    assert.deepEqual(readFileSync(path), before[index]!.bytes)
    const stat = lstatSync(path), previous = before[index]!.stat
    assert.deepEqual([stat.dev, stat.ino, stat.mode, stat.size, stat.mtimeMs, stat.ctimeMs], [previous.dev, previous.ino, previous.mode, previous.size, previous.mtimeMs, previous.ctimeMs])
  }
})

test('a defensive recency tie uses binary key-hash order for victims and their notifications', t => {
  const f = nativeFixture(t), factory = f.open(), wide = factory('', { capacity: 6 }), events: unknown[] = []
  for (const key of ['a', 'b', 'c']) wide.set(key, key.toUpperCase())
  const database = new DatabaseSync(join(f.locators.root, 'index.v1.sqlite'), { allowExtension: false, defensive: true, timeout: 250 })
  try { database.exec('PRAGMA journal_mode=TRUNCATE; PRAGMA synchronous=FULL; BEGIN IMMEDIATE; UPDATE entries SET sequence=1; COMMIT') }
  finally { database.close() }
  const keys = ['a', 'b', 'c'].sort((a, b) => Buffer.compare(Buffer.from(digest(JSON.stringify(a))), Buffer.from(digest(JSON.stringify(b)))))
  const stop = wide.subscribe((key, value) => events.push([key, value]))
  try {
    factory('', { capacity: 4 }).set('d', 'D')
    assert.equal(wide.has(keys[0]!), false); assert.equal(wide.has(keys[1]!), false); assert.equal(wide.has(keys[2]!), true)
    assert.deepEqual(events, [[keys[0], undefined], [keys[1], undefined], ['d', 'D']])
  } finally { stop() }
})

for (const phase of ['Payload', 'Before Commit'] as const) {
  test(`a failed Cache ${phase} does not publish planned eviction or notify subscribers`, t => {
    const f = nativeFixture(t), cache = f.open()('', { capacity: 4 }), events: unknown[] = []
    cache.set('a', 'A'); cache.set('b', 'B')
    const before = readFileSync(join(f.locators.root, 'index.v1.sqlite')), stop = cache.subscribe((key, value) => events.push([key, value]))
    const write = fs.writeSync, exec = DatabaseSync.prototype.exec
    let injected = false
    if (phase === 'Payload') {
      fs.writeSync = ((...args: any[]) => {
        if (!injected && Buffer.isBuffer(args[1]) && args[1].toString() === '"C"') { injected = true; throw Error('Injected eviction payload failure') }
        return Reflect.apply(write, fs, args)
      }) as typeof fs.writeSync
      syncBuiltinESMExports()
    } else DatabaseSync.prototype.exec = function (sql: string) { if (sql === 'COMMIT' && !injected) { injected = true; throw Error('Injected before eviction commit') }; return exec.call(this, sql) }
    try { assert.throws(() => cache.set('c', 'C'), /Injected/) }
    finally { fs.writeSync = write; syncBuiltinESMExports(); DatabaseSync.prototype.exec = exec; stop() }
    assert.equal(injected, true); assert.deepEqual(readFileSync(join(f.locators.root, 'index.v1.sqlite')), before)
    assert.equal(cache.has('a'), true); assert.equal(cache.has('b'), true); assert.equal(cache.has('c'), false); assert.deepEqual(events, [])
  })
}

test('committed eviction callbacks continue after exceptions and run outside the native lock', t => {
  const f = nativeFixture(t), cache = f.open()('', { capacity: 4 }), events: unknown[] = []
  cache.set('a', 'A'); cache.set('b', 'B')
  const stopFirst = cache.subscribe(key => { if (key === 'a') throw Error('Injected victim subscriber failure') })
  const stopSecond = f.open()().subscribe((key, value) => { assert.equal(cache.get(key!), value); events.push([key, value]) })
  try {
    assert.throws(() => cache.set('c', 'C'), error => error instanceof AggregateError && 'committed' in error && error.committed === true)
    assert.deepEqual(events, [['a', undefined], ['c', 'C']]); assert.equal(cache.has('a'), false); assert.equal(cache.has('b'), true); assert.equal(cache.has('c'), true)
  } finally { stopFirst(); stopSecond() }
})

for (const operation of ['set', 'remove'] as const) {
  test(`legacy-mask exhaustion rejects Cache ${operation} before allocating or evicting any value`, t => {
    const f = nativeFixture(t), cache = f.open()('', { capacity: 8 }), events: unknown[] = []
    writeFileSync(f.rawPath, '{"kept":"Protected old value"}', { mode: 0o640 }); cache.set('base', 'B')
    const databasePath = join(f.locators.root, 'index.v1.sqlite'), database = new DatabaseSync(databasePath, { allowExtension: false, defensive: true, timeout: 250 })
    try {
      database.exec('PRAGMA journal_mode=TRUNCATE; PRAGMA synchronous=FULL; BEGIN IMMEDIATE')
      const slot = String(database.prepare('SELECT slot FROM slots').get()!.slot), insert = database.prepare('INSERT INTO masks VALUES(?,?)')
      for (let index = 0; index < 256; index++) insert.run(slot, digest(JSON.stringify(`old-${index}`)))
      database.exec('COMMIT')
    } finally { database.close() }
    const files = fs.readdirSync(cache.storageDirectory), allocation = readFileSync(join(f.locators.root, 'allocation.v1.json')), before = readFileSync(databasePath)
    const stop = cache.subscribe((key, value) => events.push([key, value]))
    try { assert.throws(() => operation === 'set' ? cache.set('kept', 'K') : cache.remove('kept'), /Cache/) }
    finally { stop() }
    assert.deepEqual(fs.readdirSync(cache.storageDirectory), files, 'Impossible metadata admission must not create an orphan payload')
    assert.deepEqual(readFileSync(join(f.locators.root, 'allocation.v1.json')), allocation, 'Impossible admission must not publish allocation or cleanup intent')
    assert.deepEqual(readFileSync(databasePath), before); assert.equal(cache.has('base'), true); assert.equal(cache.get('kept'), 'Protected old value'); assert.deepEqual(events, [])
  })
}

test('namespace and shared eviction keep disjoint reserves during staging and notify in durable order', t => {
  const f = nativeFixture(t), factory = f.open(), other = factory('other'), target = factory('target', { capacity: 7 * 1024 * 1024 }), events: unknown[] = []
  other.set('v', 'A'.repeat(6 * 1024 * 1024 - 1)); target.set('v', 'B'.repeat(3 * 1024 * 1024 - 1))
  const before = f.inspect(database => ({ current: new Set(database.prepare('SELECT blob_id FROM entries').all().map(row => String(row.blob_id))), previous: new Set(database.prepare('SELECT blob_id FROM previous').all().map(row => String(row.blob_id))) }))
  const totals = (view: typeof before) => {
    const amounts = [0, 0, 0]
    for (const directory of [other.storageDirectory, target.storageDirectory]) for (const name of fs.readdirSync(directory)) {
      const id = name.slice(5, -5), category = view.current.has(id) ? 0 : view.previous.has(id) ? 1 : 2
      amounts[category]! += lstatSync(join(directory, name)).size
    }
    return amounts
  }
  const stops = [other.subscribe((key, value) => events.push(['other', key, value?.[0]])), target.subscribe((key, value) => events.push(['target', key, value?.[0]]))]
  const original = fs.writeSync
  let staged = false
  fs.writeSync = ((...args: any[]) => {
    const count = Reflect.apply(original, fs, args)
    if (Buffer.isBuffer(args[1]) && args[1][0] === 34 && args[1][1] === 67) {
      staged = true
      // Never open a second DB descriptor while this process owns a SQLite write lock.
      assert.deepEqual(totals(before), [9 * 1024 * 1024 + 2, 0, 7 * 1024 * 1024 + 1])
    }
    return count
  }) as typeof fs.writeSync
  syncBuiltinESMExports()
  try { target.set('c', 'C'.repeat(7 * 1024 * 1024 - 1)) }
  finally { fs.writeSync = original; syncBuiltinESMExports(); stops.forEach(stop => stop()) }
  const after = f.inspect(database => ({ current: new Set(database.prepare('SELECT blob_id FROM entries').all().map(row => String(row.blob_id))), previous: new Set(database.prepare('SELECT blob_id FROM previous').all().map(row => String(row.blob_id))) }))
  assert.equal(staged, true); assert.deepEqual(totals(after), [7 * 1024 * 1024 + 1, 9 * 1024 * 1024 + 2, 0])
  assert.deepEqual(events, [['other', 'v', undefined], ['target', 'v', undefined], ['target', 'c', 'C']])
  assert.equal(other.has('v'), false); assert.equal(target.has('v'), false); assert.equal(target.has('c'), true)
})

for (const ordering of ['Namespace Hash', 'Directory Slot'] as const) {
  test(`a global recency tie uses binary ${ordering} order rather than insertion order`, t => {
    const f = nativeFixture(t), factory = f.open(), maximum = 10 * 1024 * 1024
    const names = ['left', 'right'].sort((a, b) => Buffer.compare(Buffer.from(digest(JSON.stringify(a))), Buffer.from(digest(JSON.stringify(b)))))
    const first = ordering === 'Namespace Hash' ? factory(names[1]) : factory('same', { directory: join(f.locators.root, 'custom') })
    const second = ordering === 'Namespace Hash' ? factory(names[0]) : factory('same')
    const third = factory('third'), value = 'x'.repeat(Math.floor((maximum - 6) / 3)), key = 'k'.repeat(128)
    first.set(key, value); second.set(key, value)
    const database = new DatabaseSync(join(f.locators.root, 'index.v1.sqlite'), { allowExtension: false, defensive: true, timeout: 250 })
    try { database.exec('PRAGMA journal_mode=TRUNCATE; PRAGMA synchronous=FULL; BEGIN IMMEDIATE; UPDATE entries SET sequence=1; COMMIT') }
    finally { database.close() }
    third.set(key, value)
    assert.equal(first.has(key), true); assert.equal(second.has(key), false); assert.equal(third.has(key), true)
  })
}

for (const protection of ['Existing Mask', 'Namespace Clear'] as const) {
  test(`a full legacy-mask ledger still permits Cache writes protected by ${protection}`, t => {
    const f = nativeFixture(t), factory = f.open(), cache = factory('', { capacity: 8 })
    writeFileSync(f.rawPath, '{"kept":"Protected old value"}', { mode: 0o640 }); cache.set('base', 'B')
    if (protection === 'Namespace Clear') { cache.clear({ notifySubscribers: false }); factory('other').set('other', 'O') }
    const database = new DatabaseSync(join(f.locators.root, 'index.v1.sqlite'), { allowExtension: false, defensive: true, timeout: 250 })
    try {
      database.exec('PRAGMA journal_mode=TRUNCATE; PRAGMA synchronous=FULL; BEGIN IMMEDIATE')
      const slot = String(database.prepare('SELECT slot FROM entries').get()!.slot), insert = database.prepare('INSERT INTO masks VALUES(?,?)')
      for (let index = 0; index < 256; index++) insert.run(slot, digest(JSON.stringify(index === 0 ? 'kept' : `old-${index}`)))
      database.exec('COMMIT')
    } finally { database.close() }
    cache.set('kept', 'K'); assert.equal(cache.get('kept'), 'K')
    assert.equal(f.inspect(database => database.prepare('SELECT count(*) AS n FROM masks').get()!.n), 256)
    assert.equal(cache.remove('kept'), true); assert.equal(cache.get('kept'), undefined)
    assert.equal(readFileSync(f.rawPath, 'utf8'), '{"kept":"Protected old value"}')
  })
}

for (const failure of ['Counter', 'Native Page', 'Native Commit'] as const) {
  test(`a Cache ${failure} touch failure returns no value, changes no data or previous view and notifies nobody`, t => {
    const f = nativeFixture(t), cache = f.open()(), events: unknown[] = []
    cache.set('a', 'A'); cache.set('b', 'B')
    const databasePath = join(f.locators.root, 'index.v1.sqlite')
    if (failure === 'Counter') {
      const database = new DatabaseSync(databasePath, { allowExtension: false, defensive: true, timeout: 250 })
      try { database.exec(`PRAGMA journal_mode=TRUNCATE; PRAGMA synchronous=FULL; BEGIN IMMEDIATE; UPDATE meta SET clock=${Number.MAX_SAFE_INTEGER}; COMMIT`) }
      finally { database.close() }
    }
    const before = readFileSync(databasePath), allocation = readFileSync(join(f.locators.root, 'allocation.v1.json'))
    const previous = f.inspect(database => database.prepare('SELECT * FROM previous').all())
    const prepare = DatabaseSync.prototype.prepare, exec = DatabaseSync.prototype.exec, stop = cache.subscribe((key, value) => events.push([key, value]))
    let injected = false, inTouch = false, returned = false
    if (failure === 'Native Page') DatabaseSync.prototype.prepare = function (sql: string) {
      if (sql === 'UPDATE entries SET sequence=? WHERE slot=? AND key_hash=?') return { run: () => { injected = true; throw Object.assign(Error('Injected native metadata full'), { errcode: 13 }) } } as unknown as ReturnType<typeof prepare>
      return prepare.call(this, sql)
    }
    if (failure === 'Native Commit') DatabaseSync.prototype.exec = function (sql: string) {
      if (sql === 'BEGIN IMMEDIATE') inTouch = true
      if (sql === 'COMMIT' && inTouch) { injected = true; throw Error('Injected native touch commit failure') }
      return exec.call(this, sql)
    }
    try { assert.throws(() => { cache.get('a'); returned = true }, /counter exhausted|metadata full|Uncertain native touch/) }
    finally { DatabaseSync.prototype.prepare = prepare; DatabaseSync.prototype.exec = exec; stop() }
    assert.equal(returned, false); if (failure !== 'Counter') assert.equal(injected, true)
    assert.deepEqual(readFileSync(databasePath), before); assert.deepEqual(readFileSync(join(f.locators.root, 'allocation.v1.json')), allocation)
    assert.deepEqual(f.inspect(database => database.prepare('SELECT * FROM previous').all()), previous)
    assert.equal(cache.has('a'), true); assert.equal(cache.has('b'), true); assert.deepEqual(events, [])
  })
}

for (const counter of ['Data Generation', 'Recency', 'Allocation'] as const) for (const operation of ['set', 'remove', 'clear'] as const) {
  if (counter === 'Recency' && operation !== 'set') continue
  test(`exhausted Cache ${counter} rejects ${operation} without allocating, evicting or notifying`, t => {
    const f = nativeFixture(t), cache = f.open()(), events: unknown[] = []
    cache.set('kept', 'Before')
    const databasePath = join(f.locators.root, 'index.v1.sqlite'), allocationPath = join(f.locators.root, 'allocation.v1.json')
    if (counter === 'Allocation') {
      const copies = JSON.parse(readFileSync(allocationPath, 'utf8'))
      const bytes = Buffer.from(readFileSync(allocationPath)), latest = copies.reduce((a: any, b: any) => a.sequence >= b.sequence ? a : b)
      for (const offset of [2, 32768]) {
        const base = { version: latest.version, cacheId: latest.cacheId, sequence: Number.MAX_SAFE_INTEGER, body: latest.body }
        const copy = Buffer.alloc(32764, 0x20); Buffer.from(JSON.stringify({ ...base, sha256: digest(JSON.stringify(base)) })).copy(copy); copy.copy(bytes, offset)
      }
      writeFileSync(allocationPath, bytes)
    } else {
      const database = new DatabaseSync(databasePath, { allowExtension: false, defensive: true, timeout: 250 })
      try { database.exec(`PRAGMA journal_mode=TRUNCATE; PRAGMA synchronous=FULL; BEGIN IMMEDIATE; UPDATE meta SET ${counter === 'Recency' ? 'clock' : 'generation'}=${Number.MAX_SAFE_INTEGER}; COMMIT`) }
      finally { database.close() }
    }
    const before = readFileSync(databasePath), allocation = readFileSync(allocationPath), files = fs.readdirSync(cache.storageDirectory)
    const stop = cache.subscribe((key, value) => events.push([key, value]))
    try { assert.throws(() => operation === 'set' ? cache.set('new', 'After') : operation === 'remove' ? cache.remove('kept') : cache.clear(), /Cache/) }
    finally { stop() }
    assert.deepEqual(readFileSync(databasePath), before); assert.deepEqual(readFileSync(allocationPath), allocation)
    assert.deepEqual(fs.readdirSync(cache.storageDirectory), files); assert.equal(cache.has('kept'), true); assert.equal(cache.has('new'), false); assert.deepEqual(events, [])
    if (counter !== 'Recency') assert.equal(cache.get('kept'), 'Before', 'Data or allocation exhaustion does not prohibit a separately admitted recency touch')
  })
}

test('invalid keys and oversized values fail before creating a new Cache', t => {
  const f = nativeFixture(t), cache = f.open()()
  for (const key of [undefined, null, '', 1, 'x'.repeat(129)]) {
    assert.throws(() => cache.remove(key as never), /Invalid Cache Key/)
    assert.throws(() => cache.set(key as never, 'value'), /Invalid Cache Key/)
  }
  for (const value of [null, undefined, 1, {}, '\0'.repeat(2 * 1024 * 1024)]) assert.throws(() => cache.set('key', value as never), /Cache Value/)
  assert.equal(existsSync(f.locators.root), false)
  assert.throws(() => f.open()('', { directory: f.locators.supportPath }), /Cache Directory/)
  assert.throws(() => f.open()('', { directory: f.locators.root + '/.' }), /Cache Directory/)
  assert.throws(() => f.open()('', { capacity: 0 }), /Cache Capacity/)
})

test('a known metadata commit remains visible and subscribers run when commit reporting fails', t => {
  const f = nativeFixture(t), cache = f.open()(), events: unknown[] = []
  cache.set('kept', 'Before'); cache.subscribe((key, value) => events.push([key, value]))
  const original = DatabaseSync.prototype.exec
  let injected = false
  DatabaseSync.prototype.exec = function (sql: string) {
    const result = original.call(this, sql)
    if (sql === 'COMMIT' && !injected) { injected = true; throw new Error('Injected after native commit') }
    return result
  }
  try {
    assert.throws(() => cache.set('kept', 'After'), error => error instanceof Error && 'committed' in error && error.committed === true)
  } finally { DatabaseSync.prototype.exec = original }
  assert.equal(injected, true); assert.equal(f.open()().get('kept'), 'After')
  assert.deepEqual(events, [['kept', 'After']], 'A committed write is not falsely reported as a rollback')
})

test('a connection close error after a known Cache commit still reports and notifies that committed write', t => {
  const f = nativeFixture(t), cache = f.open()(), events: unknown[] = []
  cache.set('kept', 'Before'); cache.subscribe((key, value) => events.push([key, value]))
  const original = DatabaseSync.prototype.close
  let injected = false
  DatabaseSync.prototype.close = function () { original.call(this); if (!injected) { injected = true; throw Error('Injected native close failure after commit') } }
  try { assert.throws(() => cache.set('kept', 'After'), error => error instanceof Error && 'committed' in error && error.committed === true) }
  finally { DatabaseSync.prototype.close = original }
  assert.equal(injected, true); assert.equal(f.open()().get('kept'), 'After'); assert.deepEqual(events, [['kept', 'After']])
})

for (const phase of ['Intent', 'Finalization'] as const) {
  test(`a torn Cache ${phase} record preserves its bytes and reports only a known data commit`, t => {
    const f = nativeFixture(t), cache = f.open()(), events: unknown[] = []
    cache.set('kept', 'Before')
    const allocationPath = join(f.locators.root, 'allocation.v1.json'), write = fs.writeSync, stop = cache.subscribe((key, value) => events.push([key, value]))
    let injected = false
    fs.writeSync = ((...args: any[]) => {
      if (!injected && Buffer.isBuffer(args[1]) && args[1].length === 32764) {
        const record = JSON.parse(args[1].toString())
        if (phase === 'Intent' ? record.body.operation?.phase === 'intent' : record.body.operation === null) {
          injected = true; Reflect.apply(write, fs, [args[0], Buffer.from('!'), 0, 1, args[4]]); throw Error('Torn allocation publication')
        }
      }
      return Reflect.apply(write, fs, args)
    }) as typeof fs.writeSync
    syncBuiltinESMExports()
    try { assert.throws(() => cache.set('kept', 'After'), error => error instanceof Error && (phase === 'Finalization' ? 'committed' in error && error.committed === true : !('committed' in error))) }
    finally { fs.writeSync = write; syncBuiltinESMExports(); stop() }
    assert.equal(injected, true); assert.deepEqual(events, phase === 'Finalization' ? [['kept', 'After']] : [])
    const damaged = readFileSync(allocationPath), stat = lstatSync(allocationPath), rows = f.inspect(database => database.prepare('SELECT * FROM entries').all())
    assert.equal(f.inspect(database => database.prepare('SELECT generation FROM meta').get()!.generation), phase === 'Finalization' ? 2 : 1)
    assert.throws(() => f.open()().get('kept'), /Cache Needs Owner/); assert.throws(() => cache.set('kept', 'Must not repair'), /Cache Needs Owner/)
    assert.deepEqual(readFileSync(allocationPath), damaged); assert.deepEqual(f.inspect(database => database.prepare('SELECT * FROM entries').all()), rows)
    const after = lstatSync(allocationPath); assert.deepEqual([after.dev, after.ino, after.mode, after.size, after.mtimeMs, after.ctimeMs], [stat.dev, stat.ino, stat.mode, stat.size, stat.mtimeMs, stat.ctimeMs])
  })
}

test('an unprovable native Cache commit emits no guessed callbacks and retains its pending proof', t => {
  const f = nativeFixture(t), cache = f.open()(), events: unknown[] = [], exec = DatabaseSync.prototype.exec
  cache.set('kept', 'Before')
  let injected = false
  const stop = cache.subscribe((key, value) => events.push([key, value]))
  DatabaseSync.prototype.exec = function (sql: string) {
    const result = exec.call(this, sql)
    if (sql === 'COMMIT' && !injected) {
      injected = true
      // Native outcome fault: same descriptor, never another process-local DB fd under SQLite locks.
      exec.call(this, 'BEGIN IMMEDIATE; UPDATE meta SET generation=generation+1; COMMIT')
      throw Error('Injected ambiguous native metadata outcome')
    }
    return result
  }
  try { assert.throws(() => cache.set('kept', 'After'), /Cache Needs Owner/) }
  finally { DatabaseSync.prototype.exec = exec; stop() }
  assert.equal(injected, true); assert.deepEqual(events, [])
  const allocationPath = join(f.locators.root, 'allocation.v1.json'), pending = readFileSync(allocationPath), before = readFileSync(join(f.locators.root, 'index.v1.sqlite'))
  assert.throws(() => cache.get('kept'), /Cache Needs Owner/); assert.throws(() => cache.set('kept', 'Must not guess'), /Cache Needs Owner/)
  assert.deepEqual(readFileSync(allocationPath), pending); assert.deepEqual(readFileSync(join(f.locators.root, 'index.v1.sqlite')), before)
})

test('a changing allocation publication returns bounded contention rather than stale success', t => {
  const f = nativeFixture(t), cache = f.open()()
  cache.set('kept', 'Before')
  const allocationPath = join(f.locators.root, 'allocation.v1.json'), original = fs.opendirSync
  let injected = false
  fs.opendirSync = ((...args: any[]) => {
    if (!injected && args[0] === f.locators.root) {
      injected = true
      const copies = JSON.parse(readFileSync(allocationPath, 'utf8')) as Array<{ version: number; cacheId: string; sequence: number; body: unknown; sha256: string }>
      const latest = copies[0]!.sequence >= copies[1]!.sequence ? copies[0]! : copies[1]!, target = latest === copies[0] ? 1 : 0
      const base = { version: latest.version, cacheId: latest.cacheId, sequence: latest.sequence + 1, body: latest.body }, bytes = Buffer.alloc(32764, 0x20)
      Buffer.from(JSON.stringify({ ...base, sha256: digest(JSON.stringify(base)) })).copy(bytes)
      const fd = fs.openSync(allocationPath, 'r+'); try { fs.writeSync(fd, bytes, 0, bytes.length, target === 0 ? 2 : 32768); fs.fsyncSync(fd) } finally { fs.closeSync(fd) }
      writeFileSync(join(f.locators.root, 'foreign.txt'), 'Foreign bytes must be retained', { flag: 'wx', mode: 0o600 })
    }
    return Reflect.apply(original, fs, args)
  }) as typeof fs.opendirSync
  syncBuiltinESMExports()
  try { assert.throws(() => cache.has('kept'), /Cache Busy/, 'The publication changed while the read transaction inventoried files') }
  finally { fs.opendirSync = original; syncBuiltinESMExports() }
  assert.equal(readFileSync(join(f.locators.root, 'foreign.txt'), 'utf8'), 'Foreign bytes must be retained')
})

for (const change of ['Missing Journal', 'Unknown Journal', 'Damaged Allocation Copy', 'Hard Link', 'Wrong Mode', 'Replaced Root', 'Foreign File', 'Malformed Owner'] as const) {
  test(`native Cache preserves data and refuses ${change}`, t => {
    const f = nativeFixture(t), cache = f.open()()
    cache.set('kept', 'Protected string')
    const allocation = join(f.locators.root, 'allocation.v1.json'), journal = join(f.locators.root, 'index.v1.sqlite-journal')
    const database = join(f.locators.root, 'index.v1.sqlite'), before = readFileSync(database)
    let preserved: string
    switch (change) {
      case 'Missing Journal': fs.renameSync(journal, journal + '.original'); preserved = journal + '.original'; break
      case 'Unknown Journal': fs.renameSync(journal, journal + '.original'); writeFileSync(journal, 'Unknown journal', { flag: 'wx', mode: 0o600 }); preserved = journal; break
      case 'Damaged Allocation Copy': {
        const fd = fs.openSync(allocation, 'r+'); try { fs.writeSync(fd, Buffer.from('!'), 0, 1, 2); fs.fsyncSync(fd) } finally { fs.closeSync(fd) }
        preserved = allocation; break
      }
      case 'Hard Link': fs.linkSync(allocation, join(f.root, 'other-link')); preserved = allocation; break
      case 'Wrong Mode': fs.chmodSync(allocation, 0o640); preserved = allocation; break
      case 'Replaced Root': fs.renameSync(f.locators.root, f.locators.root + '.original'); mkdirSync(f.locators.root, { mode: 0o700 }); preserved = join(f.locators.root + '.original', 'allocation.v1.json'); break
      case 'Foreign File': preserved = join(f.locators.root, 'foreign.txt'); writeFileSync(preserved, 'Unknown data', { flag: 'wx', mode: 0o600 }); break
      case 'Malformed Owner': preserved = f.locators.ownershipReceipt; writeFileSync(preserved, 'Invalid ownership JSON'); break
    }
    const bytes = readFileSync(preserved), stat = lstatSync(preserved)
    assert.throws(() => cache.get('kept'), /Cache Needs Owner/)
    assert.throws(() => cache.set('kept', 'Must not replace data'), /Cache Needs Owner/)
    assert.deepEqual(readFileSync(preserved), bytes)
    assert.deepEqual([lstatSync(preserved).dev, lstatSync(preserved).ino, lstatSync(preserved).mode], [stat.dev, stat.ino, stat.mode])
    assert.deepEqual(readFileSync(change === 'Replaced Root' ? join(f.locators.root + '.original', 'index.v1.sqlite') : database), before)
    if (change === 'Missing Journal') assert.equal(existsSync(journal), false, 'The missing journal is never recreated')
  })
}

test('live, previous and staged Cache values stay in disjoint ten-MiB reserves', t => {
  const f = nativeFixture(t), cache = f.open()(), maximum = 10 * 1024 * 1024
  const totals = () => f.inspect(database => {
    const current = new Set(database.prepare('SELECT blob_id FROM entries').all().map(row => String(row.blob_id)))
    const previous = new Set(database.prepare('SELECT blob_id FROM previous').all().map(row => String(row.blob_id)))
    const amounts = [0, 0, 0]
    for (const row of database.prepare('SELECT data FROM blobs').all()) {
      const blob = JSON.parse(String(row.data)); amounts[current.has(blob.id) ? 0 : previous.has(blob.id) ? 1 : 2]! += blob.bytes
    }
    return amounts
  })
  for (const letter of ['A', 'B', 'C']) {
    cache.set('v', letter.repeat(maximum - 2))
    assert.equal(cache.get('v'), letter.repeat(maximum - 2))
    assert.deepEqual(totals(), letter === 'A' ? [maximum, 0, 0] : letter === 'B' ? [maximum, maximum, 0] : [maximum, maximum, maximum])
  }
  const rootFiles = fs.readdirSync(f.locators.root), allocation = lstatSync(join(f.locators.root, 'allocation.v1.json'))
  const previous = f.inspect(database => database.prepare('SELECT * FROM previous').all())
  assert.equal(cache.has('v'), true); assert.equal(cache.isEmpty, false); assert.equal(cache.get('v')?.[0], 'C')
  assert.deepEqual(totals(), [maximum, maximum, maximum], 'A durable get never retires previous data or cleans the full work reserve')
  assert.deepEqual(f.inspect(database => database.prepare('SELECT * FROM previous').all()), previous)
  assert.deepEqual(fs.readdirSync(f.locators.root), rootFiles)
  assert.equal(lstatSync(join(f.locators.root, 'allocation.v1.json')).ino, allocation.ino)
  assert.equal(lstatSync(join(f.locators.root, 'allocation.v1.json')).size, 65536)
  assert.ok(lstatSync(join(f.locators.root, 'index.v1.sqlite')).size <= 2 * 1024 * 1024)
  assert.ok(lstatSync(join(f.locators.root, 'index.v1.sqlite-journal')).size <= 3 * 1024 * 1024)
  assert.ok(rootFiles.every(name => !/-wal$|-shm$|\.tmp$/.test(name)))
})

test('failed payload writes preserve old values and retain cleanup proof across SQL rollback', t => {
  const f = nativeFixture(t), cache = f.open()(), events: unknown[] = []
  for (const value of ['A', 'B', 'C']) cache.set('kept', value)
  cache.subscribe((key, value) => events.push([key, value]))
  const before = cache.get('kept'), original = fs.writeSync
  let injected = false
  fs.writeSync = ((...args: any[]) => {
    if (!injected && Buffer.isBuffer(args[1]) && args[1].toString() === '"Failure"') { injected = true; throw new Error('Injected payload write failure') }
    return Reflect.apply(original, fs, args)
  }) as typeof fs.writeSync
  syncBuiltinESMExports()
  try { assert.throws(() => cache.set('kept', 'Failure'), /Injected payload/) }
  finally { fs.writeSync = original; syncBuiltinESMExports() }
  assert.equal(injected, true); assert.equal(cache.get('kept'), before); assert.deepEqual(events, [])
  assert.throws(() => cache.set('kept', 'Retry'), /cleanup completed; retry/, 'First reconcile the durable cleanup and candidate receipt without changing visible data')
  assert.equal(cache.get('kept'), before); assert.deepEqual(events, [])
  cache.set('kept', 'Retry'); assert.equal(f.open()().get('kept'), 'Retry'); assert.deepEqual(events, [['kept', 'Retry']])
})

test('an owned interrupted Unicode payload stays recoverable work without blocking the old Cache values', t => {
  const f = nativeFixture(t), cache = f.open()(), events: unknown[] = [], value = '🪴 Interrupted Payload'
  for (const before of ['A', 'B', 'C']) cache.set('kept', before)
  const previous = f.inspect(database => database.prepare('SELECT * FROM previous').all()), write = fs.writeSync
  let injected = false
  fs.writeSync = ((...args: any[]) => {
    if (!injected && Buffer.isBuffer(args[1]) && args[1].equals(Buffer.from(JSON.stringify(value)))) {
      injected = true; Reflect.apply(write, fs, [args[0], args[1], 0, 2, 0]); throw Error('Interrupted inside a Unicode character')
    }
    return Reflect.apply(write, fs, args)
  }) as typeof fs.writeSync
  syncBuiltinESMExports()
  const stop = cache.subscribe((key, saved) => events.push([key, saved]))
  try {
    assert.throws(() => cache.set('kept', value), /Interrupted inside/)
    assert.equal(injected, true); assert.equal(cache.get('kept'), 'C'); assert.deepEqual(events, [])
    assert.throws(() => cache.set('kept', 'Retry'), /cleanup completed; retry/, 'Proven partial bytes remain owned work, not damaged Cache data')
    assert.equal(cache.get('kept'), 'C'); assert.deepEqual(f.inspect(database => database.prepare('SELECT * FROM previous').all()), previous)
    assert.deepEqual(events, []); cache.set('kept', 'Retry'); assert.equal(f.open()().get('kept'), 'Retry')
    assert.deepEqual(events, [['kept', 'Retry']])
  } finally { fs.writeSync = write; syncBuiltinESMExports(); stop() }
})

for (const phase of ['Intent', 'Identity', 'Payload', 'Before Commit', 'After Commit'] as const) {
  test(`a real process interruption at Cache ${phase} preserves data and never replays the lost writer callbacks`, async t => {
    const f = nativeFixture(t, { cleanup: 'manual' }), cache = f.open()(), events: unknown[] = []
    let proofPassed = false
    cache.set('kept', 'Before')
    const databasePath = join(f.locators.root, 'index.v1.sqlite'), allocationPath = join(f.locators.root, 'allocation.v1.json')
    const before = readFileSync(databasePath), oldRows = f.inspect(database => database.prepare('SELECT * FROM entries').all())
    const workerPath = join(f.root, 'interrupted-writer.mjs')
    writeFileSync(workerPath, `
      import fs from 'node:fs';import {syncBuiltinESMExports} from 'node:module';import {DatabaseSync} from 'node:sqlite';
      import {createUserRaycastCache} from ${JSON.stringify(pathToFileURL(resolve('src/user-raycast-cache.ts')).href)};
      import {createUserRaycastStorage} from ${JSON.stringify(pathToFileURL(resolve('src/user-raycast-storage.ts')).href)};
      const phase=${JSON.stringify(phase)},cache=createUserRaycastCache(${JSON.stringify(f.locators)},createUserRaycastStorage(${JSON.stringify(f.rawPath)}).legacyCache)();
      let stopped=false;
      const pause=()=>{if(stopped)return;stopped=true;process.send({paused:process.pid,phase});process.kill(process.pid,'SIGSTOP')};
      const write=fs.writeSync;
      fs.writeSync=(...args)=>{
        const result=Reflect.apply(write,fs,args),bytes=args[1];
        if(Buffer.isBuffer(bytes)&&bytes.length===32764){const record=JSON.parse(bytes.toString());if(phase==='Intent'&&record.body.operation?.phase==='intent'||phase==='Identity'&&record.body.operation?.phase==='identity')pause()}
        if(phase==='Payload'&&Buffer.isBuffer(bytes)&&bytes.toString()==='"After"')pause();return result;
      };syncBuiltinESMExports();
      const exec=DatabaseSync.prototype.exec;
      DatabaseSync.prototype.exec=function(sql){if(sql==='COMMIT'&&phase==='Before Commit')pause();const result=exec.call(this,sql);if(sql==='COMMIT'&&phase==='After Commit')pause();return result};
      cache.subscribe((key,value)=>process.send({unexpectedCallback:[key,value]}));
      try{cache.set('kept','After');process.send({unexpectedSuccess:true})}catch(error){process.send({unexpectedError:error.message})}
    `)
    const child = spawn(process.execPath, [workerPath], { detached: true, env: { HOME: f.root, PATH: '/usr/bin:/bin', TMPDIR: tmpdir(), SQLITE_TMPDIR: tmpdir() }, stdio: ['ignore', 'ignore', 'pipe', 'ipc'] })
    let stderr = ''
    child.stderr!.on('data', bytes => { stderr += bytes })
    const stop = cache.subscribe((key, value) => events.push([key, value]))
    try {
      const paused = await new Promise<unknown>((yes, no) => {
        const timer = setTimeout(() => no(Error(`Owned interruption timed out: ${stderr}`)), 5000)
        child.once('message', message => { clearTimeout(timer); yes(message) }); child.once('error', error => { clearTimeout(timer); no(error) })
        child.once('exit', () => { clearTimeout(timer); no(Error(`Owned interruption exited early: ${stderr}`)) })
      })
      assert.deepEqual(paused, { paused: child.pid, phase })
      await stopOwnedChild(child, 250, true)
      assert.equal(hasOwnedChildRetired(child, { group: true }), true)
      const committed = phase === 'After Commit', copies = JSON.parse(readFileSync(allocationPath, 'utf8'))
      const selected = copies.reduce((a: any, b: any) => a.sequence >= b.sequence ? a : b)
      assert.equal(selected.body.operation.phase, phase === 'Intent' ? 'intent' : phase === 'Identity' || phase === 'Payload' ? 'identity' : 'payload')
      assert.deepEqual(f.inspect(database => database.prepare(`SELECT * FROM ${committed ? 'previous' : 'entries'}`).all()), oldRows)
      assert.equal(cache.get('kept'), committed ? 'After' : 'Before'); assert.deepEqual(events, [])
      if (!committed) {
        // Only the separately admitted get changed recency; the crashed data transaction did not publish.
        assert.equal(f.inspect(database => database.prepare('SELECT generation FROM meta').get()!.generation), 1)
        assert.throws(() => cache.set('kept', 'Next'), /cleanup completed; retry/)
        assert.equal(cache.get('kept'), 'Before'); assert.deepEqual(events, [])
      } else assert.notDeepEqual(readFileSync(databasePath), before)
      cache.set('kept', 'Next'); assert.equal(f.open()().get('kept'), 'Next')
      assert.deepEqual(events, [['kept', 'Next']], 'A recovered writer has no callback replay transport')
      const totals = f.inspect(database => {
        const current = new Set(database.prepare('SELECT blob_id FROM entries').all().map(row => row.blob_id)), previous = new Set(database.prepare('SELECT blob_id FROM previous').all().map(row => row.blob_id)), amounts = [0, 0, 0]
        for (const row of database.prepare('SELECT id,data FROM blobs').all()) { const blob = JSON.parse(String(row.data)); amounts[current.has(row.id) ? 0 : previous.has(row.id) ? 1 : 2]! += blob.bytes }
        return amounts
      })
      assert.ok(totals.every(bytes => bytes <= 10 * 1024 * 1024)); assert.equal(fs.readdirSync(f.locators.root).some(name => /-wal$|-shm$|\.tmp$/.test(name)), false)
      proofPassed = true
    } finally {
      stop()
      let retired = false, cleanupError = ''
      try { if (!hasOwnedChildRetired(child, { group: true })) await stopOwnedChild(child, 250, true); retired = hasOwnedChildRetired(child, { group: true }) }
      catch (error) { cleanupError = String(error) }
      if (proofPassed && retired) f.cleanupRoot()
      else {
        t.diagnostic(`Preserved interrupted Cache root=${f.root}; phase=${phase}; proofPassed=${proofPassed}; retired=${retired}; cleanupError=${cleanupError || 'none'}`)
        if (proofPassed) assert.fail(`Interrupted Cache cleanup was incomplete: ${cleanupError || 'worker handle was not publicly retired'}`)
      }
    }
  })
}

for (const behavior of ['Partial Reads', 'Short Read'] as const) {
  test(`Cache ${behavior} validates exact payload bytes without publishing a failed read`, t => {
    const f = nativeFixture(t), cache = f.open()(), value = 'Exact 🪴 Unicode', events: unknown[] = []
    cache.set('kept', value)
    const payload = join(cache.storageDirectory, fs.readdirSync(cache.storageDirectory)[0]!), ino = lstatSync(payload).ino
    const databasePath = join(f.locators.root, 'index.v1.sqlite'), before = readFileSync(databasePath), read = fs.readSync
    let intercepted = 0
    fs.readSync = ((...args: any[]) => {
      if (fs.fstatSync(args[0]).ino === ino && Buffer.isBuffer(args[1])) {
        intercepted++
        if (behavior === 'Short Read') return 0
        args[3] = Math.min(args[3], 1)
      }
      return Reflect.apply(read, fs, args)
    }) as typeof fs.readSync
    syncBuiltinESMExports()
    const stop = cache.subscribe((key, saved) => events.push([key, saved]))
    try { if (behavior === 'Partial Reads') assert.equal(cache.get('kept'), value); else assert.throws(() => cache.get('kept'), /Cache Needs Owner/) }
    finally { fs.readSync = read; syncBuiltinESMExports(); stop() }
    assert.ok(intercepted > 0); assert.deepEqual(events, [])
    if (behavior === 'Short Read') assert.deepEqual(readFileSync(databasePath), before)
    assert.equal(f.open()().get('kept'), value)
  })
}

test('more than one cleanup batch commits only bookkeeping and requires an explicit retry', t => {
  const f = nativeFixture(t), cache = f.open()(), events: unknown[] = []
  for (let i = 0; i < 65; i++) cache.set(String(i), 'owned small value')
  cache.clear({ notifySubscribers: false }); cache.clear({ notifySubscribers: false })
  assert.equal(f.inspect(database => database.prepare('SELECT count(*) AS n FROM blobs').get()!.n), 65)
  const before = f.inspect(database => database.prepare('SELECT * FROM meta').get())
  cache.subscribe((key, value) => events.push([key, value]))
  assert.throws(() => cache.set('new', 'Larger'.repeat(1000)), /cleanup completed; retry/)
  assert.deepEqual(f.inspect(database => database.prepare('SELECT * FROM meta').get()), before, 'No data-generation, recency or visible data mutation is smuggled into cleanup')
  assert.equal(f.inspect(database => database.prepare('SELECT count(*) AS n FROM blobs').get()!.n), 1)
  assert.deepEqual(events, []); assert.equal(cache.isEmpty, true)
  cache.set('new', 'Larger'.repeat(1000)); assert.equal(f.open()().get('new'), 'Larger'.repeat(1000))
  assert.deepEqual(events, [['new', 'Larger'.repeat(1000)]])
})

test('named and approved custom Cache directories persist exact strings without importing legacy values', t => {
  const f = nativeFixture(t), factory = f.open(), first = factory('name\ud800'), second = factory('name\udc00'), custom = factory('', { directory: join(f.locators.root, 'custom') })
  assert.equal(existsSync(f.locators.root), false)
  writeFileSync(f.rawPath, '{"legacy":"Not in custom"}')
  assert.equal(custom.get('legacy'), undefined)
  for (const value of ['', '\ud800', '\udfff', '\0', '"\\', '🪴']) { first.set('key', value); assert.equal(f.open()('name\ud800').get('key'), value) }
  second.set('key', 'Different namespace'); custom.set('key', 'Different parent')
  assert.equal(first.get('key'), '🪴'); assert.equal(second.get('key'), 'Different namespace'); assert.equal(custom.get('key'), 'Different parent')
  assert.notEqual(first.storageDirectory, second.storageDirectory)
  assert.equal(custom.storageDirectory, join(f.locators.root, 'custom/default'))
  assert.equal(readFileSync(f.rawPath, 'utf8'), '{"legacy":"Not in custom"}')
})

for (const runtime of ['SQLite Version', 'Disk-Temp Compile Option'] as const) {
  test(`Cache refuses an unreviewed native ${runtime} before allocating its root`, t => {
    const f = nativeFixture(t), original = DatabaseSync.prototype.prepare
    DatabaseSync.prototype.prepare = function (sql: string) {
      if (runtime === 'SQLite Version' && sql.includes('sqlite_version()')) return { get: () => ({ version: 'Unreviewed' }) } as unknown as ReturnType<typeof original>
      if (runtime === 'Disk-Temp Compile Option' && sql === 'PRAGMA compile_options') return { all: () => [{ compile_options: 'TEMP_STORE=0' }] } as unknown as ReturnType<typeof original>
      return original.call(this, sql)
    }
    try { assert.throws(() => f.open()().set('new', 'x'.repeat(5000)), /reviewed runtime/) }
    finally { DatabaseSync.prototype.prepare = original }
    assert.equal(existsSync(f.locators.root), false)
  })
}

test('two owned commands serialize larger Cache writes and report bounded native contention', async t => {
  const f = nativeFixture(t, { cleanup: 'manual' }), cache = f.open()(), events: unknown[] = [], children: ReturnType<typeof spawn>[] = []
  let proofPassed = false
  t.after(async () => {
    const cleanupErrors: string[] = []
    for (const child of children) {
      try { if (!hasOwnedChildRetired(child, { group: true })) await stopOwnedChild(child, 250, true) } catch (error) { cleanupErrors.push(String(error)) }
      if (!hasOwnedChildRetired(child, { group: true })) cleanupErrors.push(`child ${child.pid ?? 'unknown'} is not publicly retired`)
    }
    if (proofPassed && children.length === 2 && cleanupErrors.length === 0) f.cleanupRoot()
    else {
      t.diagnostic(`Preserved concurrent Cache root=${f.root}; proofPassed=${proofPassed}; childCount=${children.length}; cleanupErrors=${cleanupErrors.join('; ') || 'none'}`)
      if (proofPassed) assert.fail(`Concurrent Cache cleanup was incomplete: ${cleanupErrors.join('; ') || `recorded ${children.length} children`}`)
    }
  })
  cache.set('base', 'Initial'); cache.subscribe((key, value) => events.push([key, value]))
  const script = join(f.root, 'worker.mjs')
  writeFileSync(script, `
    import {createUserRaycastCache} from ${JSON.stringify(pathToFileURL(resolve('src/user-raycast-cache.ts')).href)};
    import {createUserRaycastStorage} from ${JSON.stringify(pathToFileURL(resolve('src/user-raycast-storage.ts')).href)};
    const cache=createUserRaycastCache(${JSON.stringify(f.locators)},createUserRaycastStorage(${JSON.stringify(f.rawPath)}).legacyCache)();
    process.send({ready:process.pid});process.on('message',m=>{const start=performance.now();try{cache.set(m.key,m.value);process.send({ok:true,milliseconds:performance.now()-start})}catch(e){process.send({ok:false,error:e.message,milliseconds:performance.now()-start})}});
  `)
  for (let index = 0; index < 2; index++) {
    const child = spawn(process.execPath, [script], { detached: true, env: { HOME: f.root, PATH: '/usr/bin:/bin', TMPDIR: tmpdir(), SQLITE_TMPDIR: tmpdir() }, stdio: ['ignore', 'ignore', 'pipe', 'ipc'] })
    children.push(child)
  }
  const response = (index: number): Promise<any> => new Promise((yes, no) => {
    const child = children[index]!, timer = setTimeout(() => no(new Error('Owned Cache worker response timed out')), 5000)
    child.once('message', message => { clearTimeout(timer); yes(message) }); child.once('error', error => { clearTimeout(timer); no(error) })
  })
  await Promise.all([response(0), response(1)])
  const pending = [response(0), response(1)]
  children[0]!.send({ key: 'first', value: 'A'.repeat(5000) }); children[1]!.send({ key: 'second', value: 'B'.repeat(5000) })
  const written = await Promise.all(pending)
  assert.ok(written.every(result => result.ok), JSON.stringify(written)); assert.equal(cache.get('first'), 'A'.repeat(5000)); assert.equal(cache.get('second'), 'B'.repeat(5000))
  assert.deepEqual(events, [], 'Coherent reads do not imply cross-process push callbacks')
  const database = new DatabaseSync(join(f.locators.root, 'index.v1.sqlite'), { allowExtension: false, defensive: true, timeout: 250 })
  try {
    database.exec('PRAGMA journal_mode=TRUNCATE; PRAGMA synchronous=FULL; BEGIN IMMEDIATE')
    const blocked = response(0); children[0]!.send({ key: 'blocked', value: 'Must not commit' })
    const result = await blocked; assert.equal(result.ok, false); assert.match(result.error, /Cache Busy/)
    t.diagnostic(`Configured native wait: 250 ms; measured whole-call contention: ${result.milliseconds} ms (not a 250 ms API deadline)`)
    database.exec('ROLLBACK')
  } finally { database.close() }
  assert.equal(cache.get('blocked'), undefined); assert.deepEqual(events, [])
  proofPassed = true
})

test('a classified Cache hit rechecks the latest committed view before touching or returning', t => {
  const f = nativeFixture(t), cache = f.open()()
  cache.set('kept', 'Before')
  const original = DatabaseSync.prototype.exec
  let injected = false
  DatabaseSync.prototype.exec = function (sql: string) {
    const result = original.call(this, sql)
    if (sql === 'COMMIT' && !injected) {
      injected = true
      const script = `import {createUserRaycastCache} from ${JSON.stringify(pathToFileURL(resolve('src/user-raycast-cache.ts')).href)};import {createUserRaycastStorage} from ${JSON.stringify(pathToFileURL(resolve('src/user-raycast-storage.ts')).href)};createUserRaycastCache(${JSON.stringify(f.locators)},createUserRaycastStorage(${JSON.stringify(f.rawPath)}).legacyCache)().remove('kept');`
      const result = spawnSync(process.execPath, ['--input-type=module', '-e', script], { env: { HOME: f.root, PATH: '/usr/bin:/bin', TMPDIR: tmpdir(), SQLITE_TMPDIR: tmpdir() }, timeout: 5000 })
      assert.equal(result.error, undefined); assert.equal(result.status, 0, result.stderr?.toString()); assert.equal(result.signal, null)
    }
    return result
  }
  try { assert.equal(cache.get('kept'), undefined, 'Never return the stale read-only-classified value after another command removes it') }
  finally { DatabaseSync.prototype.exec = original }
  assert.equal(injected, true)
  assert.equal(cache.has('kept'), false)
})

for (const corruption of ['Logical Charge', 'Blob Registry Identity', 'Missing Schema Constraint', 'Malformed Blob JSON'] as const) {
  test(`Cache rejects inconsistent ${corruption} before returning or changing data`, t => {
    const f = nativeFixture(t), cache = f.open()()
    cache.set('kept', 'x'.repeat(5000))
    const database = new DatabaseSync(join(f.locators.root, 'index.v1.sqlite'), { allowExtension: false, defensive: true, timeout: 250 })
    try {
      database.exec('PRAGMA journal_mode=TRUNCATE; PRAGMA synchronous=FULL; BEGIN IMMEDIATE')
      switch (corruption) {
        case 'Logical Charge': database.exec('UPDATE entries SET charge=1'); break
        case 'Blob Registry Identity': database.exec("UPDATE blobs SET id='00000000-0000-0000-0000-000000000000'"); break
        case 'Missing Schema Constraint': database.exec('DROP TABLE masks; CREATE TABLE masks(slot TEXT NOT NULL, key_hash TEXT NOT NULL)'); break
        case 'Malformed Blob JSON': database.exec("UPDATE blobs SET data='Invalid JSON'"); break
      }
      database.exec('COMMIT')
    } finally { database.close() }
    const before = readFileSync(join(f.locators.root, 'index.v1.sqlite'))
    assert.throws(() => cache.get('kept'), /Cache Needs Owner/)
    assert.throws(() => cache.set('new', 'Must not publish'), /Cache Needs Owner/)
    assert.deepEqual(readFileSync(join(f.locators.root, 'index.v1.sqlite')), before)
  })
}

test('an empty candidate created before its identity receipt is never adopted or deleted', t => {
  const f = nativeFixture(t), cache = f.open()(), events: unknown[] = []
  cache.set('kept', 'Before'); cache.subscribe((key, value) => events.push([key, value]))
  const before = readFileSync(join(f.locators.root, 'index.v1.sqlite')), original = fs.openSync
  let unreceipted: string | undefined
  fs.openSync = ((...args: any[]) => {
    const fd = Reflect.apply(original, fs, args)
    if (!unreceipted && typeof args[0] === 'string' && /\/data-[a-f0-9-]+\.json$/.test(args[0]) && args[1] & fs.constants.O_EXCL) {
      unreceipted = args[0]; fs.closeSync(fd); throw Error('Injected before candidate identity publication')
    }
    return fd
  }) as typeof fs.openSync
  syncBuiltinESMExports()
  try { assert.throws(() => cache.set('kept', 'After'), /Injected before candidate/) }
  finally { fs.openSync = original; syncBuiltinESMExports() }
  assert.ok(unreceipted); const identity = lstatSync(unreceipted)
  assert.equal(identity.size, 0)
  assert.throws(() => cache.get('kept'), /Cache Needs Owner/)
  assert.throws(() => cache.set('kept', 'Must not adopt'), /Cache Needs Owner/)
  assert.deepEqual(lstatSync(unreceipted), identity); assert.equal(readFileSync(unreceipted).length, 0)
  assert.deepEqual(readFileSync(join(f.locators.root, 'index.v1.sqlite')), before); assert.deepEqual(events, [])
})

test('every Cache write connection verifies the reviewed native settings and disables unsafe modes', t => {
  const f = nativeFixture(t), cache = f.open()(), original = DatabaseSync.prototype.exec, snapshots: unknown[] = []
  DatabaseSync.prototype.exec = function (sql: string) {
    if (sql === 'BEGIN IMMEDIATE') {
      const expected = { journal_mode: 'truncate', synchronous: 2, locking_mode: 'normal', page_size: 4096, max_page_count: 512, cache_spill: 0, cache_size: -4096, temp_store: 2, busy_timeout: 250 }
      const observed = Object.fromEntries(Object.keys(expected).map(name => [name, Object.values(this.prepare(`PRAGMA ${name}`).get()!)[0]]))
      assert.deepEqual(observed, expected); snapshots.push(observed)
      assert.throws(() => this.enableLoadExtension(true), /extension|disabled/i)
      assert.equal(Object.values(this.prepare('PRAGMA journal_mode=OFF').get()!)[0], 'truncate')
      original.call(this, 'PRAGMA writable_schema=ON')
      assert.equal(Object.values(this.prepare('PRAGMA writable_schema').get()!)[0], 0)
    }
    return original.call(this, sql)
  }
  try { cache.set('new', 'x'.repeat(5000)); assert.equal(cache.get('new'), 'x'.repeat(5000)); cache.remove('new') }
  finally { DatabaseSync.prototype.exec = original }
  assert.equal(snapshots.length, 5, 'Set, touch, remove and both receipt settlements admit their own write connections')
  assert.equal(f.inspect(database => database.prepare('SELECT sqlite_version() AS v').get()!.v), '3.53.4')
  assert.ok(f.inspect(database => database.prepare('PRAGMA compile_options').all()).some(row => Object.values(row)[0] === 'TEMP_STORE=1'))
  assert.deepEqual(fs.readdirSync(join(f.locators.root, 'default')).filter(name => !/^data-[a-f0-9-]+\.json$/.test(name)), [])
  assert.ok(fs.readdirSync(f.locators.root).every(name => !/-wal$|-shm$|\.tmp$/.test(name)))
})

test('near-limit approved ancestry keeps the complete Cache root receipt within 32 KiB', t => {
  const f = nativeFixture(t), ancestors = [...f.locators.ancestors]
  while (Buffer.byteLength(JSON.stringify({ ...f.locators, ancestors: [...ancestors, ancestors[0]!] })) <= 32768) ancestors.push(ancestors[0]!)
  const factory = createUserRaycastCache({ ...f.locators, ancestors }, createUserRaycastStorage(f.rawPath).legacyCache)
  assert.equal(existsSync(f.locators.root), false)
  factory().set('new', 'x'.repeat(5000)); assert.equal(factory().get('new'), 'x'.repeat(5000))
  const receipt = JSON.parse(readFileSync(f.locators.ownershipReceipt, 'utf8')), maximum = { dev: Number.MAX_SAFE_INTEGER, ino: Number.MAX_SAFE_INTEGER, mode: 0o100600, nlink: 1 }
  assert.ok(Buffer.byteLength(JSON.stringify({ ...receipt, root: { ...maximum, mode: 0o40700 }, database: maximum, journal: maximum, allocation: maximum })) <= 32768)
  assert.ok(lstatSync(f.locators.ownershipReceipt).size <= 32768); assert.equal(lstatSync(f.locators.ownershipReceipt).mode, 0o100600)
})

test('native Cache callbacks share a namespace, continue after exceptions and run outside the write lock', t => {
  const f = nativeFixture(t), first = f.open()(), second = f.open()(), events: unknown[] = []
  const unsubscribe = first.subscribe(() => { throw Error('Injected subscriber failure') })
  second.subscribe((key, value) => { assert.equal(second.get(key!), value); events.push([key, value]) })
  assert.throws(() => first.set('new', 'x'.repeat(5000)), error => error instanceof AggregateError && 'committed' in error && error.committed === true)
  assert.deepEqual(events, [['new', 'x'.repeat(5000)]]); assert.equal(first.has('new'), true)
  unsubscribe()
  first.set('new', 'After'); assert.deepEqual(events.at(-1), ['new', 'After'])
  assert.equal(first.remove('new'), true); assert.deepEqual(events.at(-1), ['new', undefined])
  const count = events.length; assert.equal(first.remove('new'), false); assert.equal(events.length, count)
})

for (const phase of ['Read-Only Classification', 'Before Durable Touch'] as const) {
  test(`a real hot journal ${phase} preserves payloads and never recreates recovery files`, async t => {
    const f = nativeFixture(t, { cleanup: 'manual' }), cache = f.open()(), events: unknown[] = []
    let proofPassed = false
    cache.set('kept', 'x'.repeat(5000)); cache.subscribe((key, value) => events.push([key, value]))
    const databasePath = join(f.locators.root, 'index.v1.sqlite'), journalPath = databasePath + '-journal'
    const before = readFileSync(databasePath), allocation = readFileSync(join(f.locators.root, 'allocation.v1.json')), journalIdentity = lstatSync(journalPath)
    const payloadPath = join(cache.storageDirectory, fs.readdirSync(cache.storageDirectory)[0]!), payload = readFileSync(payloadPath)
    const worker = join(f.root, 'hot-journal.mjs')
    writeFileSync(worker, `
      import {DatabaseSync} from 'node:sqlite';
      const d=new DatabaseSync(process.argv[2],{allowExtension:false,defensive:true,timeout:250});
      d.exec('PRAGMA journal_mode=TRUNCATE; PRAGMA synchronous=FULL; PRAGMA locking_mode=NORMAL; PRAGMA page_size=4096; PRAGMA max_page_count=512; PRAGMA cache_spill=OFF; PRAGMA cache_size=-4096; PRAGMA temp_store=MEMORY; PRAGMA busy_timeout=250; BEGIN IMMEDIATE');
      // First-party native fault only: an interrupted metadata write, not an admitted Cache value.
      d.prepare('UPDATE entries SET key_json=?').run('x'.repeat(1500000));
      process.send({ready:process.pid});process.once('message',()=>{d.exec('COMMIT');d.close();process.exit(0)});
    `)
    const child = spawn(process.execPath, [worker, databasePath], { detached: true, env: { HOME: f.root, PATH: '/usr/bin:/bin', TMPDIR: tmpdir(), SQLITE_TMPDIR: tmpdir() }, stdio: ['ignore', 'ignore', 'pipe', 'ipc'] })
    const exited = new Promise(resolve => child.once('exit', (code, signal) => resolve({ code, signal })))
    let stderr = '', interrupted = false
    child.stderr!.on('data', bytes => { stderr += bytes })
    const interrupt = (): void => {
      // A fast COMMIT can truncate the journal before a late open. Arm the reader first.
      const magic = Buffer.from('d9d505f920a163d7', 'hex'), header = Buffer.alloc(magic.length)
      const fd = fs.openSync(journalPath, 'r')
      try {
        const isHot = () => fs.readSync(fd, header, 0, header.length, 0) === header.length && header.equals(magic)
        assert.equal(isHot(), false, 'The journal must be cold before the worker starts its single COMMIT')
        const end = performance.now() + 1000
        child.send!('commit')
        while (performance.now() < end) {
          if (isHot()) {
            assert.ok(child.pid, 'The retained hot-journal worker must have a PID')
            assert.equal(child.exitCode, null); assert.equal(child.signalCode, null, 'The exact worker must still be live at the hot header')
            assert.equal(child.kill('SIGSTOP'), true, 'The retained worker must accept the synchronous pause')
            assert.equal(child.kill('SIGKILL'), true, 'The retained worker must accept the synchronous interruption')
            interrupted = true; break
          }
        }
      } finally { fs.closeSync(fd) }
      assert.equal(interrupted, true, 'One bounded native COMMIT must produce a real hot journal; never manufacture or retry the header')
      const stat = lstatSync(journalPath)
      assert.deepEqual([stat.dev, stat.ino], [journalIdentity.dev, journalIdentity.ino]); assert.ok(stat.size <= 3 * 1024 * 1024)
    }
    try {
      await new Promise<void>((yes, no) => {
        const timer = setTimeout(() => no(new Error('Owned hot-journal worker readiness timed out')), 5000)
        child.once('message', message => { clearTimeout(timer); assert.deepEqual(message, { ready: child.pid }); yes() })
        child.once('error', error => { clearTimeout(timer); no(error) })
        child.once('exit', () => { clearTimeout(timer); no(new Error(`Owned hot-journal worker exited early: ${stderr}`)) })
      })
      if (phase === 'Read-Only Classification') {
        interrupt(); assert.deepEqual(await exited, { code: null, signal: 'SIGKILL' })
        assert.equal(readFileSync(journalPath).subarray(0, 8).toString('hex'), 'd9d505f920a163d7')
        const hot = readFileSync(journalPath), changedDatabase = readFileSync(databasePath)
        for (const read of [() => cache.has('kept'), () => cache.isEmpty, () => cache.get('kept')]) assert.throws(read, /Cache Needs Recovery/)
        assert.deepEqual(readFileSync(journalPath), hot); assert.deepEqual(readFileSync(databasePath), changedDatabase)
        assert.throws(() => cache.set('new', 'Must not publish'), /Cache Needs Owner/)
      } else {
        const original = DatabaseSync.prototype.exec
        let injected = false
        DatabaseSync.prototype.exec = function (sql: string) { const result = original.call(this, sql); if (sql === 'COMMIT' && !injected) { injected = true; interrupt() }; return result }
        try { assert.throws(() => cache.get('kept'), /Cache Needs Owner/, 'Recovery between classification and touch is not stale read success') }
        finally { DatabaseSync.prototype.exec = original }
        assert.equal(injected, true); assert.deepEqual(await exited, { code: null, signal: 'SIGKILL' })
      }
      assert.equal(existsSync(journalPath), false, 'Early known native recovery removed its journal; the backend must stop, never recreate it')
      assert.deepEqual(readFileSync(databasePath), before); assert.deepEqual(readFileSync(payloadPath), payload)
      assert.deepEqual(readFileSync(join(f.locators.root, 'allocation.v1.json')), allocation); assert.deepEqual(events, [])
      assert.throws(() => cache.has('kept'), /Cache Needs Owner/)
      proofPassed = true
    } finally {
      let retired = false, cleanupError = ''
      try { if (!hasOwnedChildRetired(child, { group: true })) await stopOwnedChild(child, 250, true); retired = hasOwnedChildRetired(child, { group: true }) }
      catch (error) { cleanupError = String(error) }
      if (proofPassed && retired) f.cleanupRoot()
      else {
        t.diagnostic(`Preserved hot-journal Cache root=${f.root}; phase=${phase}; proofPassed=${proofPassed}; retired=${retired}; cleanupError=${cleanupError || 'none'}`)
        if (proofPassed) assert.fail(`Hot-journal cleanup was incomplete: ${cleanupError || 'worker handle was not publicly retired'}`)
      }
    }
  })
}
