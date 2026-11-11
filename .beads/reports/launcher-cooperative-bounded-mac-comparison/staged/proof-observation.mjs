import assert from 'node:assert/strict'

export function parseProofRecord(pin, bytes) {
  assert.ok(Buffer.isBuffer(bytes) && bytes.length === pin.bytes)
  return { pin, bytes, data: JSON.parse(bytes) }
}

export function retainProofRecord(record, save) {
  assert.ok(Buffer.isBuffer(record.bytes))
  const archive = save(record.bytes)
  assert.equal(archive.bytes, record.pin.bytes, 'The proof archive changed the receipt length')
  assert.equal(archive.sha256, record.pin.sha256, 'The proof archive changed the receipt digest')
  return archive
}

export function requireRestoreResources(boundary, stage) {
  try { return boundary.check(stage) }
  catch (error) {
    if (error?.code !== 'SNAPSHOT_RESOURCE_REFUSED' || error.record?.stage !== stage) throw error
    const record = JSON.stringify(error.record)
    assert.ok(Buffer.byteLength(record) <= 8192)
    throw new Error('Snapshot resource boundary refused at ' + stage + ' ' + record, { cause: error })
  }
}

export const RESTORE_ADMISSION = Object.freeze({ minimumAvailableBytes: 6.25 * 1024 ** 3, readings: 16, intervalMs: 1000, consecutive: 3 })
export const RESTORE_RETRY_LIMIT = 2
const refusalPrefix = 'Restore memory admission V2 '

export function isRestoreMemoryWait(record) {
  const available = record?.availableMemory
  if (record?.stage !== 'restore-admission' || !Number.isSafeInteger(available) || available < 0 ||
      available >= RESTORE_ADMISSION.minimumAvailableBytes) return false
  return available < 4 * 1024 ** 3
    ? record.passed === false && record.issues === 'Available memory below 4 GiB'
    : record.passed === true && record.issues === ''
}

function isRestoreMemoryReady(record) {
  return record?.stage === 'restore-admission' && record.passed === true && record.issues === '' &&
    Number.isSafeInteger(record.availableMemory) && record.availableMemory >= RESTORE_ADMISSION.minimumAvailableBytes
}

function restoreAdmissionIndex(records) {
  let consecutive = 0
  return records.findIndex(record => {
    consecutive = isRestoreMemoryReady(record) ? consecutive + 1 : 0
    return consecutive === RESTORE_ADMISSION.consecutive
  })
}

export function hasRestoreAdmission(records) {
  return Array.isArray(records) && records.length >= RESTORE_ADMISSION.consecutive && records.length <= RESTORE_ADMISSION.readings &&
    records.every(record => isRestoreMemoryReady(record) || isRestoreMemoryWait(record)) && restoreAdmissionIndex(records) === records.length - 1
}

export async function waitForRestoreResources(createBoundary, ensure, delay) {
  const records = []
  for (let index = 0; index < RESTORE_ADMISSION.readings; index++) {
    ensure()
    let record
    try {
      record = createBoundary().check('restore-admission')
    } catch (error) {
      if (error?.code !== 'SNAPSHOT_RESOURCE_REFUSED' || error.record?.stage !== 'restore-admission') throw error
      record = error.record
      if (!isRestoreMemoryWait(record)) {
        throw new Error('Restore resource admission failed ' + JSON.stringify(record), { cause: error })
      }
    }
    assert.ok(isRestoreMemoryWait(record) || isRestoreMemoryReady(record), 'Invalid restore admission reading')
    records.push(record)
    if (hasRestoreAdmission(records)) return records
    if (index + 1 < RESTORE_ADMISSION.readings) await delay(RESTORE_ADMISSION.intervalMs)
  }
  const receipt = JSON.stringify(records)
  assert.ok(Buffer.byteLength(receipt) <= 8192)
  throw new Error(refusalPrefix + receipt)
}

export function readRetryableRestoreAdmission(app, supervisor, retired) {
  if (!retired || app?.checksPassed !== false || app.cleanupPassed !== true ||
      app.securityAgentAppeared !== false || app.savedMenuRestore !== undefined ||
      supervisor?.stopped !== true || supervisor.verificationProcessComplete !== false ||
      supervisor.closeResult?.code !== 1 || supervisor.closeResult.signal !== null ||
      typeof app.failure !== 'string' || !app.failure.startsWith('AssertionError [ERR_ASSERTION]: Packaged Main proof failed\n')) return undefined
  const copies = [...app.failure.matchAll(/Restore memory admission V2 (\[[^\r\n]*?\}\])/gu)].map(match => match[1])
  if (copies.length !== 2 || copies[0] !== copies[1] || Buffer.byteLength(copies[0]) > 8192) return undefined
  let records
  try { records = JSON.parse(copies[0]) } catch { return undefined }
  if (Array.isArray(records) && records.length === RESTORE_ADMISSION.readings && restoreAdmissionIndex(records) === -1 &&
      records.every(record => isRestoreMemoryReady(record) || isRestoreMemoryWait(record))) return records
}

export async function runRestoreArms(order, launch, recover) {
  let retriesRemaining = RESTORE_RETRY_LIMIT
  for (const [index, role] of order.entries()) {
    const refusal = await launch(role, index, 1)
    if (refusal === undefined) continue
    if (retriesRemaining === 0) throw new Error('Restore admission retry budget exhausted before run ' + (index + 1))
    retriesRemaining--
    await recover(refusal)
    if (await launch(role, index, 2) !== undefined) throw new Error('Restore admission refused again before run ' + (index + 1))
  }
}
