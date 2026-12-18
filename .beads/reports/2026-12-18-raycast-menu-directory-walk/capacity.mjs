// Called from the offline fixture builder, before the app starts.
export async function timeSavedMenuValidation({openCatalog, keyed, addon, ensureCurrent, assert}) {
  assert.equal(keyed.length, 64)
  const ids = keyed.map(k => k.id)
  assert.equal(new Set(ids).size, ids.length)
  const measurements = []
  let reference
  for (let pair = -1; pair < 8; pair++) {
    for (const native of (pair % 2 === 1 ? [true, false] : [false, true])) {
      ensureCurrent()
      let batches = 0, walks = 0
      const walk = native ? path => {
        walks++
        return addon.walkSavedMenuDirectory(path)
      } : undefined
      const rows = []
      const finish = await openCatalog().prepareFinalSavedMenuSnapshots(ids, jobs => {
        assert.equal(jobs.length, 8)
        batches++
        const reader = addon.startSavedMenuBatch(jobs)
        assert.equal(typeof reader.ready, 'function')
        return reader
      }, () => { ensureCurrent(); return true }, walk)
      assert.equal(batches, 8)
      assert.equal(walks, native ? 129 : 0)
      walks = 0
      const cpu = process.threadCpuUsage()
      const start = performance.now()
      const accepted = finish((id, snapshot) => {rows.push([id, snapshot]); return true})
      const ms = performance.now() - start
      const spent = process.threadCpuUsage(cpu)
      assert.equal(accepted, true)
      assert.equal(walks, native ? 257 : 0)
      assert.equal(rows.length, ids.length)
      const records = rows.map(([id, item], index) => {
        const expected = keyed[index]
        assert.equal(id, expected.id)
        assert.ok(item?.enabled && !item.error)
        assert.equal(item.candidate.digest, expected.digest)
        assert.equal(item.records.length, 1)
        const record = item.records[0]
        assert.equal(record.digest, expected.digest)
        assert.equal(record.command, 'bench000')
        assert.equal(record.button.title, 'Saved ' + expected.extensionId)
        return record
      })
      reference ??= records
      assert.deepEqual(records, reference)
      ensureCurrent()
      if (pair >= 0) measurements.push({pair, native, batches, walks, ms, cpuMs: (spent.user + spent.system) / 1000})
      await new Promise(resolve => setImmediate(resolve))
    }
  }
  return measurements
}
