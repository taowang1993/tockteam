import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createLauncherExtensionIconAssets } from '../src/launcher-extension-icon-assets.ts'
import { createLauncherSymbolCatalog, type LauncherSymbolCatalog } from '../src/launcher-symbol-catalog.ts'

test('the picker can read the owned lazy catalog without constructing the native renderer', async () => {
  let catalogs = 0, renderers = 0
  const catalog = createLauncherSymbolCatalog()
  const service = createLauncherExtensionIconAssets({
    renderer: () => { renderers++; throw Error('must not construct') },
    catalog: async () => { catalogs++; return catalog }, readAppearances: () => [], publish: () => undefined,
  })
  try {
    const metadata = await service.catalog(() => true)
    assert.equal(metadata?.source, 'suggested')
    assert.equal(metadata?.has('sparkles'), true)
    assert.equal(await service.catalog(() => true), catalog)
    assert.equal(catalogs, 1)
    assert.equal(renderers, 0)
  } finally { await service.close() }
})

test('a retired picker read does not cancel a current reader sharing the owned catalog load', async () => {
  const gate = Promise.withResolvers<LauncherSymbolCatalog>(), entered = Promise.withResolvers<void>()
  let firstCurrent = true, ownedSignal: AbortSignal | undefined, loads = 0, renderers = 0
  const service = createLauncherExtensionIconAssets({
    renderer: () => { renderers++; throw Error('must not construct') },
    catalog: async signal => { loads++; ownedSignal = signal; entered.resolve(); return await gate.promise },
    readAppearances: () => [], publish: () => undefined,
  })
  const first = service.catalog(() => firstCurrent)
  try {
    await entered.promise
    firstCurrent = false
    const second = service.catalog(() => true)
    gate.resolve(createLauncherSymbolCatalog())
    const [retired, current] = await Promise.allSettled([first, second])
    assert.equal(retired.status, 'rejected')
    assert.match(String((retired as PromiseRejectedResult).reason), /canceled/u)
    assert.equal(current.status, 'fulfilled')
    assert.equal((current as PromiseFulfilledResult<LauncherSymbolCatalog>).value.has('sparkles'), true)
    assert.equal(ownedSignal?.aborted, false)
    assert.equal(loads, 1)
    assert.equal(renderers, 0)
  } finally { gate.resolve(createLauncherSymbolCatalog()); await Promise.allSettled([first]); await service.close() }
  assert.equal(ownedSignal?.aborted, true)
})

test('closing aborts and drains a pending catalog read without publishing metadata or constructing native work', async () => {
  const entered = Promise.withResolvers<void>(), stopped = Promise.withResolvers<void>()
  let renderers = 0, reads = 0
  const service = createLauncherExtensionIconAssets({
    renderer: () => { renderers++; throw Error('must not construct') },
    catalog: async signal => {
      entered.resolve()
      await new Promise<void>((_resolve, reject) => signal.addEventListener('abort', () => { stopped.resolve(); reject(Error('/private/catalog aborted')) }, { once: true }))
      return createLauncherSymbolCatalog()
    }, readAppearances: () => [], publish: () => undefined,
  })
  const reading = service.catalog(() => true).then(value => { reads++; return value })
  await entered.promise
  const closing = service.close()
  await stopped.promise
  await assert.rejects(reading, error => /canceled/u.test(String(error)) && !/private/u.test(String(error)))
  await closing
  await assert.rejects(service.catalog(() => true), /canceled/u)
  assert.equal(reads, 0)
  assert.equal(renderers, 0)
})

test('unavailable catalog diagnostics stay fixed and an invalid owner starts no load', async () => {
  let loads = 0
  const service = createLauncherExtensionIconAssets({
    renderer: () => { throw Error('must not construct') },
    catalog: async () => { loads++; throw Error('/private/catalog path') }, readAppearances: () => [], publish: () => undefined,
  })
  try {
    await assert.rejects(service.catalog(() => false), /canceled/u)
    assert.equal(loads, 0)
    await assert.rejects(service.catalog(() => true), error => /could not be prepared/u.test(String(error)) && !/private|path/u.test(String(error)))
    await assert.rejects(service.catalog(() => true), /could not be prepared/u)
    assert.equal(loads, 1, 'the shared metadata failure is retained consistently with symbol preparation')
  } finally { await service.close() }
})
