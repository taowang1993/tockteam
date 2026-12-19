// Reuse the previous trial's sealed catalog builder and cleanup. Change only the measurement.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { createRequire, registerHooks } from 'node:module'
import { setImmediate as tick } from 'node:timers/promises'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { orders } from './compare.mjs'

const sha = data => createHash('sha256').update(data).digest('hex')
const elapsed = start => performance.now() - start
function cpuMs(start) {
  const { user, system } = process.cpuUsage(start)
  return (user + system) / 1000
}

export async function measureScan({ catalogRoot, legacyRoot, keyed, smoke, ensureCurrent, totals }) {
  const n = smoke ? 2 : 64
  assert.equal(keyed.length, n)
  const length = Buffer.byteLength(catalogRoot), depth = catalogRoot.split('/').length - 1
  if (!smoke) {
    assert.equal(length, 227)
    assert.equal(depth, 13)
    assert.deepEqual(totals, { files: 25415, directories: 329, bytes: 3292041188, symlinks: 0 })
  }
  const { UserRaycastInstallCatalog } = await import(pathToFileURL(resolve('src/user-raycast-catalog.ts')))
  const { createUserRaycastDesktopMenus } = await import(pathToFileURL(resolve('src/user-raycast-desktop-menus.ts')))
  const bridges = JSON.parse(process.env.BRIDGES)
  const helpers = {}, sources = {}
  for (const [name, { path, hash, source }] of Object.entries(bridges)) {
    assert.equal(sha(readFileSync(path)), hash)
    helpers[name] = createRequire(import.meta.url)(path)
    sources[name] = { hash, source }
  }
  assert.equal(helpers.current.abiVersion, 6)
  const titles = [...keyed].sort((a,b) => a.id.localeCompare(b.id)).map(row => 'Saved ' + row.extensionId)
  let reference
  async function sample(name) {
    ensureCurrent()
    global.gc()
    await tick()
    const catalog = new UserRaycastInstallCatalog({ root: catalogRoot, legacyRoot })
    const prepare = catalog.prepareFinalSavedMenuSnapshots.bind(catalog)
    const walk = helpers[name].walkSavedMenuDirectory
    const walks = { prepare: 0, validate: 0, deferred: 0 }
    let phase, validation, validationCpu, first, before, started, ready, elapsedMs, totalCpu
    let reads = 0, joins = 0, created = 0
    const closed = new Set(), wires = [], errors = []
    catalog.prepareFinalSavedMenuSnapshots = async (...args) => {
      phase = 'prepare'
      before = performance.now()
      const finish = await prepare(...args)
      return visit => {
        phase = 'validate'
        const cpu = process.cpuUsage(), start = performance.now()
        const result = finish(visit)
        validation = elapsed(start)
        validationCpu = cpuMs(cpu)
        phase = 'deferred'
        return result
      }
    }
    const read = jobs => {
      assert.equal(jobs.length, Math.min(n, 8))
      assert.equal(reads, joins)
      const job = helpers.current.startSavedMenuBatch(jobs)
      reads++
      return Object.assign(() => { joins++; return job() }, { ready: () => job.ready() })
    }
    const unexpected = () => errors.push('Unexpected action')
    const menus = createUserRaycastDesktopMenus({
      catalog, readDiscoveryBatch: read, readSavedMenuBatch: read,
      getSavedMenuDirectoryWalk: () => path => { walks[phase]++; return walk(path) },
      icon: bytes => bytes, open: unexpected, send: unexpected, onTracking: unexpected,
      onError: error => errors.push(error.message),
      createNative() {
        const id = created++
        return {
          update(wire) {
            first ??= performance.now()
            if (id !== wires.length || closed.has(id)) errors.push('Invalid update')
            wires.push(wire)
          },
          close() { if (closed.has(id)) errors.push('Double close'); closed.add(id) }
        }
      }
    })
    try {
      const cpu = process.cpuUsage()
      started = performance.now()
      ready = await menus.restore()
      elapsedMs = elapsed(started)
      totalCpu = cpuMs(cpu)
    } finally { menus.close() }
    assert.deepEqual(errors, [])
    assert.equal(ready, true)
    assert.equal(reads, 2 * Math.ceil(n / 8))
    assert.equal(joins, reads)
    assert.equal(created, n)
    assert.equal(closed.size, n)
    assert.deepEqual(walks, { prepare: 2*n+1, validate: 4*n+1, deferred: 5*Math.max(0,n-8) })
    const buttons = wires.map(wire => { const { generation, ...button } = JSON.parse(wire); return button })
    assert.deepEqual(buttons.map(button => button.title), titles)
    const contents = sha(JSON.stringify(buttons))
    reference ??= contents
    assert.equal(contents, reference)
    ensureCurrent()
    return { name, validation, validationCpu, afterDiscovery: first - before, first: first - started,
      elapsed: elapsedMs, totalCpu, walks, reads, joins, created, closed: closed.size, contents }
  }
  const groups = []
  for (const order of [orders[0], ...orders.slice(0, smoke ? 1 : orders.length)]) {
    const rows = []
    for (const name of order) rows.push(await sample(name))
    console.log(JSON.stringify({ event: 'block', index: groups.length, rows }))
    groups.push(rows)
  }
  return { totals, length, depth, sources, groups }
}

// Keep the original launcher's source hash, fixture integrity checks and failure handling.
if (import.meta.main) {
  const previous = new URL('../2026-12-19-raycast-menu-discovery-walk/launch.mjs', import.meta.url)
  assert.equal(sha(readFileSync(previous)), '129e62a21c5a1445bf3bca00f9c7f6d29714c37a5fd453ae9f55155fc5dd1db9')
  const original = new URL('scan.mjs', previous).href
  const measurement = import.meta.url + '?measure'
  const hook = registerHooks({ resolve(specifier, context, next) {
    return specifier === original ? { url: measurement, shortCircuit: true } : next(specifier, context)
  } })
  try { await import(previous) } finally { hook.deregister() }
}
