import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'

const FIELDS = ['dev', 'ino', 'uid', 'mode', 'size', 'mtimeNs', 'ctimeNs']
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex')
const identity = (index, mode, size) => Object.freeze({
  dev: BigInt(20_000 + index).toString(),
  ino: BigInt(30_000 + index).toString(),
  uid: '501',
  mode: BigInt(mode).toString(),
  size: BigInt(size).toString(),
  mtimeNs: (BigInt(1_800_000_000_000_000_000) + BigInt(index)).toString(),
  ctimeNs: (BigInt(1_800_000_000_100_000_000) + BigInt(index)).toString(),
})

export function makeToolPayloadFixture() {
  const sourceRootIndices = [...Array(244).keys(), 261]
  assert.equal(sourceRootIndices.length, 245)
  assert.ok([9, 85, 261].every(index => sourceRootIndices.includes(index)))
  const cases = sourceRootIndices.map(sourceRootIndex => {
    const root = `synthetic-${String(sourceRootIndex).padStart(3, '0')}`
    const manifestBytes = Buffer.from(`{"name":"fixture-${sourceRootIndex}"}\n`)
    const extraBytes = sourceRootIndex % 3 === 0 ? Buffer.from(`extra-${sourceRootIndex}\n`) : null
    const files = new Map([[`${root}/package.json`, manifestBytes]])
    if (extraBytes) files.set(`${root}/payload.txt`, extraBytes)
    const identities = new Map([
      [root, identity(sourceRootIndex, 0o040755, 4096)],
      [`${root}/package.json`, identity(sourceRootIndex + 1000, 0o100644, manifestBytes.length)],
    ])
    if (extraBytes) identities.set(`${root}/payload.txt`, identity(sourceRootIndex + 2000, 0o100644, extraBytes.length))
    const hashStats = { calls: 0, bytes: 0 }
    const ports = Object.freeze({
      stat(path) {
        assert.ok(identities.has(path), `Unexpected stat path: ${path}`)
        return identities.get(path)
      },
      names(path, countLimit, byteLimit) {
        assert.equal(path, root, `Unexpected names path: ${path}`)
        const names = [...files.keys()].map(pathname => pathname.slice(root.length + 1))
        assert.ok(names.length <= countLimit)
        assert.ok(names.reduce((sum, name) => sum + Buffer.byteLength(name), 0) <= byteLimit)
        return { complete: true, names }
      },
      readLink(path) { assert.fail(`Unexpected symlink read: ${path}`) },
      hashFile(path, expectedBytes, expectedIdentity) {
        assert.ok(files.has(path), `Unexpected hash path: ${path}`)
        assert.deepEqual(expectedIdentity, identities.get(path))
        const bytes = files.get(path)
        assert.equal(bytes.length, expectedBytes)
        hashStats.calls++
        hashStats.bytes += bytes.length
        return { sha256: sha256(bytes), identity: identities.get(path) }
      },
    })

    const rows = [{ kind: 'directory', path: root, identity: identities.get(root) }]
    for (const [path, bytes] of [...files].sort(([a], [b]) => a.localeCompare(b))) {
      rows.push({ kind: 'file', path, identity: identities.get(path), bytes: bytes.length, sha256: sha256(bytes) })
    }
    const metadataHash = createHash('sha256')
    let metadataBytesPerPass = 0
    let legacyCaptureRecordsJsonBytes = 2
    let logicalFileBytes = 0
    let maxFileBytes = 0
    const records = rows.map(record => {
      const row = record.kind === 'directory'
        ? { path: record.path, directory: true, mode: Number(record.identity.mode) }
        : { path: record.path, bytes: record.bytes, sha256: record.sha256, mode: Number(record.identity.mode) }
      const item = { row, identity: record.identity }
      legacyCaptureRecordsJsonBytes += Buffer.byteLength(JSON.stringify(item)) + (legacyCaptureRecordsJsonBytes === 2 ? 0 : 1)
      const metadataLine = JSON.stringify({ kind: record.kind, path: record.path, identity: record.identity }) + '\n'
      metadataHash.update(metadataLine)
      metadataBytesPerPass += Buffer.byteLength(metadataLine)
      if (record.kind === 'file') {
        logicalFileBytes += record.bytes
        maxFileBytes = Math.max(maxFileBytes, record.bytes)
      }
      return Object.freeze({ row: Object.freeze(row), identity: record.identity })
    })
    const namespace = Object.freeze({
      metadataSha256: metadataHash.digest('hex'), metadataBytesPerPass,
      legacyCaptureRecordsJsonBytes, entries: rows.length,
      files: rows.length - 1, directories: 1, symlinks: 0,
      logicalFileBytes, maxFileBytes,
    })
    const manifest = files.get(`${root}/package.json`)
    const request = Object.freeze({
      sourceRootIndex, root, rootIdentity: identities.get(root),
      manifestIdentity: identities.get(`${root}/package.json`),
      manifestBytes: manifest.length, manifestSha256: sha256(manifest), namespace,
    })
    return Object.freeze({ request, expectedRecords: Object.freeze(records), files, hashStats })
  })
  const totalFileBytes = cases.reduce((sum, item) => sum + item.request.namespace.logicalFileBytes, 0)
  return Object.freeze({ cases: Object.freeze(cases), totalFileBytes })
}

export { FIELDS }
