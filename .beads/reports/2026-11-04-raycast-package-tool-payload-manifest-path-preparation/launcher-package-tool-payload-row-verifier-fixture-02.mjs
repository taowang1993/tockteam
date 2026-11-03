import { createHash } from 'node:crypto'

const FIELDS = ['dev', 'ino', 'uid', 'mode', 'size', 'mtimeNs', 'ctimeNs']
const DIR_MODE = 0o040700
const FILE_MODE = 0o100600
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex')

function identity(serial, mode, size) {
  const id = BigInt(serial)
  return {
    dev: '16777234',
    ino: (700_000n + id).toString(),
    uid: '501',
    mode: BigInt(mode).toString(),
    size: BigInt(size).toString(),
    mtimeNs: (1_700_000_000_000_000_000n + id).toString(),
    ctimeNs: (1_700_000_001_000_000_000n + id).toString(),
  }
}

function rootFixture(sourceNodeIndex, root, serial, extraContents) {
  const sourceBase = '/synthetic/tool-payload/node_modules'
  const sourcePackageRoot = `${sourceBase}/${root}`
  const directoryIdentity = identity(serial++, DIR_MODE, 4096)
  const manifestContents = Buffer.from(`{"name":"${root}"}\n`)
  const extraBytes = Buffer.from(extraContents)
  const manifestIdentity = identity(serial++, FILE_MODE, manifestContents.length)
  const extraIdentity = identity(serial++, FILE_MODE, extraBytes.length)
  const files = [
    {
      row: { path: `${root}/package.json`, bytes: manifestContents.length, sha256: sha256(manifestContents), mode: FILE_MODE },
      identity: manifestIdentity,
    },
    {
      row: { path: `${root}/extra.txt`, bytes: extraBytes.length, sha256: sha256(extraBytes), mode: FILE_MODE },
      identity: extraIdentity,
    },
  ].sort((left, right) => left.row.path < right.row.path ? -1 : left.row.path > right.row.path ? 1 : 0)
  const records = [
    { row: { path: root, directory: true, mode: DIR_MODE }, identity: directoryIdentity },
    ...files,
  ]
  const rowsForLegacyEncoding = records.map(({ row, identity: recordIdentity }) => ({ row, identity: recordIdentity }))
  const metadataHash = createHash('sha256')
  let metadataBytesPerPass = 0
  let logicalFileBytes = 0
  let maxFileBytes = 0
  for (const { row, identity: recordIdentity } of records) {
    const line = JSON.stringify({
      kind: Object.hasOwn(row, 'directory') ? 'directory' : 'file',
      path: row.path,
      identity: Object.fromEntries(FIELDS.map(field => [field, recordIdentity[field]])),
    }) + '\n'
    metadataHash.update(line)
    metadataBytesPerPass += Buffer.byteLength(line)
    if (Object.hasOwn(row, 'bytes')) {
      logicalFileBytes += row.bytes
      maxFileBytes = Math.max(maxFileBytes, row.bytes)
    }
  }
  const namespace = {
    metadataSha256: metadataHash.digest('hex'),
    metadataBytesPerPass,
    legacyCaptureRecordsJsonBytes: Buffer.byteLength(JSON.stringify(rowsForLegacyEncoding)),
    entries: records.length,
    files: files.length,
    directories: 1,
    symlinks: 0,
    logicalFileBytes,
    maxFileBytes,
  }
  const plan = {
    sourceNodeIndex,
    root,
    sourceBase,
    sourcePackageRoot,
    identity: directoryIdentity,
    manifest: {
      path: `${sourcePackageRoot}/package.json`,
      identity: manifestIdentity,
      bytes: manifestContents.length,
      sha256: files.find(file => file.row.path === `${root}/package.json`).row.sha256,
    },
    request: { namespace },
  }
  const taggedRecords = records.map(({ row, identity: recordIdentity }) => ({ sourceRootIndex: sourceNodeIndex, row, identity: recordIdentity }))
  const rootSummary = {
    sourceRootIndex: sourceNodeIndex,
    namespace,
    treeMetadataSha256: sha256(Buffer.from(`synthetic-tree:${sourceNodeIndex}:${root}`)),
    hashCalls: 2 * namespace.files,
    hashBytes: 2 * namespace.logicalFileBytes,
    portCalls: 2 * (namespace.entries + namespace.files),
  }
  return { plan, records: taggedRecords, rootSummary }
}

export function makeToolPayloadRowsFixture() {
  const alpha = rootFixture(0, 'alpha', 1, 'small synthetic bytes')
  const beta = rootFixture(261, 'beta', 10, '')
  const roots = [alpha, beta]
  const plans = roots.map(root => root.plan)
  const records = roots.flatMap(root => root.records)
  const rootSummaries = roots.map(root => root.rootSummary)
  const allNamespaces = plans.map(root => root.request.namespace)
  const totalFiles = allNamespaces.reduce((sum, namespace) => sum + namespace.files, 0)
  const totalLogicalFileBytes = allNamespaces.reduce((sum, namespace) => sum + namespace.logicalFileBytes, 0)
  const totals = {
    roots: plans.length,
    entries: allNamespaces.reduce((sum, namespace) => sum + namespace.entries, 0),
    files: totalFiles,
    directories: allNamespaces.reduce((sum, namespace) => sum + namespace.directories, 0),
    symlinks: allNamespaces.reduce((sum, namespace) => sum + namespace.symlinks, 0),
    logicalFileBytes: totalLogicalFileBytes,
    maxFileBytes: Math.max(...allNamespaces.map(namespace => namespace.maxFileBytes)),
    metadataBytesPerPassSum: allNamespaces.reduce((sum, namespace) => sum + namespace.metadataBytesPerPass, 0),
    legacyCaptureRecordsJsonBytesSum: allNamespaces.reduce((sum, namespace) => sum + namespace.legacyCaptureRecordsJsonBytes, 0),
    maxLegacyCaptureRecordsJsonBytes: Math.max(...allNamespaces.map(namespace => namespace.legacyCaptureRecordsJsonBytes)),
    hashCallsPerActor: 2 * totalFiles,
    hashBytesPerActor: 2 * totalLogicalFileBytes,
    hashBytesCombined: 4 * totalLogicalFileBytes,
    originalDirectories: plans.length,
    rootManifests: plans.length,
  }
  const capturePortCalls = rootSummaries.reduce((sum, summary) => sum + summary.portCalls, 0)
  const capturedIdentityPostcheckCalls = 2 * records.length
  const statistics = {
    failed: false,
    elapsedMs: 0,
    portCalls: capturePortCalls + capturedIdentityPostcheckCalls,
    capturePortCalls,
    hashCalls: 2 * totalFiles,
    hashBytes: 2 * totalLogicalFileBytes,
    completedRoots: plans.length,
    originalGuardCalls: 8,
    capturedIdentityPostcheckCalls,
    encodedRecordsBytes: Buffer.byteLength(JSON.stringify(records)),
  }
  return {
    plan: { plans, totals },
    records,
    rootSummaries,
    statistics,
    postcheckPasses: 2,
  }
}
