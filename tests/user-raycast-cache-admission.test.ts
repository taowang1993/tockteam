import assert from 'node:assert/strict'
import { createHash, randomUUID } from 'node:crypto'
import { lstatSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { test } from 'node:test'
import { nativeFixture } from './fixtures/user-raycast-cache.ts'

const digest = (bytes: string | Buffer): string => createHash('sha256').update(bytes).digest('hex')

// First-party native fixture: valid bounded rows/receipt-proven files near a defensive metadata limit.
// This is not evidence that ordinary public mutations create every possible admitted recovery state.
test('impossible canonical Cache metadata rejects a set before allocation, cleanup, eviction or callbacks', t => {
  const f = nativeFixture(t), factory = f.open(), cache = factory(), events: unknown[] = []
  for (let index = 0; index < 32; index++) factory(index === 0 ? '' : `slot-${index}`).set('base', 'V')
  writeFileSync(f.rawPath, '{"legacy":"Protected Legacy"}', { mode: 0o640 })
  const databasePath = join(f.locators.root, 'index.v1.sqlite'), database = new DatabaseSync(databasePath, { allowExtension: false, defensive: true, timeout: 250 })
  let admittedBytes = 0
  try {
    database.exec('PRAGMA journal_mode=TRUNCATE; PRAGMA synchronous=FULL; PRAGMA max_page_count=512; BEGIN IMMEDIATE')
    const slot = '0:' + digest(JSON.stringify('')), blobs = database.prepare('SELECT data FROM blobs').all().map(row => JSON.parse(String(row.data)))
    for (const blob of blobs) {
      // These are owned first-party fixture files, not product deletion or inference by filename.
      // Reuse their exact admitted creation facts; put every old record into the synthetic current/previous views below.
      assert.equal(blob.slot.startsWith('0:'), true)
    }
    database.exec('DELETE FROM entries; DELETE FROM previous; DELETE FROM masks')
    const insertBlob = database.prepare('INSERT INTO blobs VALUES(?,?)')
    while (blobs.length < 511) {
      const id = randomUUID(), bytes = Buffer.from('"V"'), path = join(cache.storageDirectory, `data-${id}.json`)
      writeFileSync(path, bytes, { flag: 'wx', mode: 0o600 })
      const stat = lstatSync(path), blob = { id, slot, bytes: bytes.length, sha256: digest(bytes), creationToken: randomUUID(), dev: stat.dev, ino: stat.ino, mode: stat.mode, nlink: stat.nlink, mtimeMs: stat.mtimeMs, ctimeMs: stat.ctimeMs }
      insertBlob.run(id, JSON.stringify(blob)); blobs.push(blob)
    }
    const mask = database.prepare('INSERT INTO masks VALUES(?,?)')
    for (let index = 0; index < 256; index++) mask.run(slot, digest(JSON.stringify(`masked-${index}`)))
    database.prepare('UPDATE meta SET clock=?').run(Number.MAX_SAFE_INTEGER - 1)
    const entries = blobs.slice(0, 255).map((blob, index) => ({ slot: blob.slot, key_hash: '', key_json: '', blob_id: blob.id, charge: 129, sequence: Number.MAX_SAFE_INTEGER - 1 - index }))
    const previous = blobs.slice(255).map((blob, index) => ({ slot: blob.slot, key_hash: digest(JSON.stringify(`previous-${index}`)), key_json: JSON.stringify(`previous-${index}`), blob_id: blob.id, charge: Buffer.byteLength(`previous-${index}`) + 1, sequence: 1 }))
    const meta = database.prepare('SELECT * FROM meta').get(), directories = database.prepare('SELECT data FROM directories').all().map(row => JSON.parse(String(row.data)))
    const slots = database.prepare('SELECT * FROM slots').all(), masks = database.prepare('SELECT * FROM masks').all()
    const size = () => Buffer.byteLength(JSON.stringify({ meta, entries, previous: [], blobs, directories, slots, masks }))
    for (const [index, entry] of entries.entries()) { const key = String(index).padStart(128, 'x'); entry.key_json = JSON.stringify(key); entry.key_hash = digest(entry.key_json) }
    // Tune only valid <=128-code-unit keys. Every row still points to its exact owned string file.
    const key = '\0'.repeat(128), candidateBytes = Buffer.byteLength(JSON.stringify(key))
    const target = 512 * 1024 - candidateBytes
    for (const [index, entry] of entries.entries()) {
      const controls = Math.min(125, Math.max(0, Math.ceil((target - size()) / 6)))
      const changed = '\0'.repeat(controls) + String(index).padStart(128 - controls, 'x')
      entry.key_json = JSON.stringify(changed); entry.key_hash = digest(entry.key_json)
    }
    admittedBytes = size()
    assert.ok(admittedBytes <= 512 * 1024 && admittedBytes + candidateBytes > 512 * 1024 - 16, `Fixture near metadata limit: ${admittedBytes}`)
    for (const [table, rows] of [['entries', entries], ['previous', previous]] as const) {
      const insert = database.prepare(`INSERT INTO ${table} VALUES(?,?,?,?,?,?)`)
      for (const entry of rows) insert.run(entry.slot, entry.key_hash, entry.key_json, entry.blob_id, entry.charge, entry.sequence)
    }
    database.exec('COMMIT')
  } finally { database.close() }
  assert.equal(cache.has('legacy'), true, 'The synthetic prior view must pass ordinary read-only admission')
  const allocationPath = join(f.locators.root, 'allocation.v1.json'), before = readFileSync(databasePath), allocation = readFileSync(allocationPath)
  const files = readdirSync(cache.storageDirectory), legacy = readFileSync(f.rawPath), stop = cache.subscribe((key, value) => events.push([key, value]))
  try { assert.throws(() => cache.set('\0'.repeat(128), 'V'), /Cache metadata limit exceeded/) }
  finally { stop() }
  assert.deepEqual(readFileSync(databasePath), before)
  assert.equal(readFileSync(allocationPath).compare(allocation), 0, 'Impossible logical metadata must not publish filesystem intent')
  assert.deepEqual(readdirSync(cache.storageDirectory), files, 'Impossible metadata must not allocate or remove payloads')
  assert.deepEqual(readFileSync(f.rawPath), legacy); assert.equal(cache.has('legacy'), true); assert.deepEqual(events, [])
  t.diagnostic(`Canonical current metadata before rejected set: ${admittedBytes}/524288 bytes`)
})

test('the largest admitted previous snapshot fits its separate canonical metadata allowance', () => {
  const key = '\0'.repeat(128), entry = { slot: '1:' + 'f'.repeat(64), key_hash: 'f'.repeat(64), key_json: JSON.stringify(key), blob_id: 'f'.repeat(8) + '-ffff-ffff-ffff-' + 'f'.repeat(12), charge: 10 * 1024 * 1024, sequence: Number.MAX_SAFE_INTEGER }
  // <=256 records, fixed hashes/UUIDs, <=128 code units and bounded charge/counter widths.
  // Even independently maximizing every record is below 512 KiB; a legal whole view is smaller.
  assert.ok(Buffer.byteLength(JSON.stringify(Array(256).fill(entry))) < 512 * 1024)
})

test('actual native SQLITE_FULL rolls back a staged Cache set and preserves current, previous and legacy values', t => {
  const f = nativeFixture(t), cache = f.open()(), events: unknown[] = []
  const keys = Array.from({ length: 5 }, (_, index) => '\0'.repeat(125) + String(index).padStart(3, 'x'))
  for (const key of keys.slice(0, 4)) cache.set(key, 'V')
  writeFileSync(f.rawPath, '{"legacy":"Protected Legacy"}', { mode: 0o640 })
  const databasePath = join(f.locators.root, 'index.v1.sqlite'), database = new DatabaseSync(databasePath, { allowExtension: false, defensive: true, timeout: 250 })
  let padding = 0
  try {
    database.exec('PRAGMA journal_mode=TRUNCATE; PRAGMA synchronous=FULL; PRAGMA page_size=4096; PRAGMA max_page_count=512; PRAGMA cache_spill=OFF; PRAGMA cache_size=-4096; PRAGMA temp_store=MEMORY')
    const blob = database.prepare('SELECT id,data FROM blobs LIMIT 1').get()!, data = String(blob.data), update = database.prepare('UPDATE blobs SET data=? WHERE id=?')
    // Native-only physical stress: JSON whitespace in an existing valid receipt row is not a new schema/owner/value.
    // Binary search actual native admission; don't manufacture SQLITE_FULL or relax the 512-page ceiling.
    let low = 0, high = 2 * 1024 * 1024
    while (low < high) {
      const amount = Math.ceil((low + high) / 2)
      database.exec('BEGIN IMMEDIATE')
      try { update.run(data + ' '.repeat(amount), String(blob.id)); database.exec('ROLLBACK'); low = amount }
      catch (error) { try { database.exec('ROLLBACK') } catch {}; assert.equal((error as { errcode?: number }).errcode, 13); high = amount - 1 }
    }
    database.exec('BEGIN IMMEDIATE'); update.run(data + ' '.repeat(low), String(blob.id)); database.exec('COMMIT')
    padding = low
    assert.equal(database.prepare('PRAGMA page_count').get()!.page_count, 512)
    assert.equal(database.prepare('PRAGMA freelist_count').get()!.freelist_count, 0)
  } finally { database.close() }
  assert.equal(lstatSync(databasePath).size, 2 * 1024 * 1024)
  assert.equal(cache.has(keys[0]!), true, 'Native-page stress retains an admitted visible state')
  const before = readFileSync(databasePath), previous = f.inspect(database => database.prepare('SELECT * FROM previous').all())
  const legacy = readFileSync(f.rawPath), oldFiles = readdirSync(cache.storageDirectory), stop = cache.subscribe((key, value) => events.push([key, value]))
  try { assert.throws(() => cache.set(keys[4]!, 'V'), error => (error as { errcode?: number }).errcode === 13 && !(error as { committed?: boolean }).committed) }
  finally { stop() }
  assert.equal(readFileSync(databasePath).compare(before), 0); assert.deepEqual(f.inspect(database => database.prepare('SELECT * FROM previous').all()), previous)
  for (const key of keys.slice(0, 4)) assert.equal(cache.has(key), true)
  assert.equal(cache.has(keys[4]!), false); assert.equal(cache.get('legacy'), 'Protected Legacy'); assert.deepEqual(readFileSync(f.rawPath), legacy); assert.deepEqual(events, [])
  const pending = JSON.parse(readFileSync(join(f.locators.root, 'allocation.v1.json'), 'utf8')).toSorted((a: { sequence: number }, b: { sequence: number }) => b.sequence - a.sequence)[0]
  assert.equal(pending.body.operation.phase, 'payload'); assert.ok(pending.body.candidate.identity, 'Only identity-proven staged work survives the native rollback')
  assert.equal(readdirSync(cache.storageDirectory).length, oldFiles.length + 1)
  assert.ok(lstatSync(databasePath + '-journal').size <= 3 * 1024 * 1024)
  assert.equal(readdirSync(f.locators.root).some(name => /-wal$|-shm$|\.tmp$/.test(name)), false)
  t.diagnostic(`Actual 512-page SQLITE_FULL; admitted fixture JSON padding ${padding} bytes; known candidate remains charged to work`)
})
