import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import test, { type TestContext } from 'node:test'
import { createUserRaycastBuildStorage } from '../src/launcher-user-raycast-build-storage.ts'
import type { UserRaycastBuildStoragePage, UserRaycastBuildStorageRemoval } from '../src/user-raycast-build-storage-controller.ts'
import type { UserRaycastBuildStorageMeasurement } from '../src/user-raycast-build-storage-protocol.ts'

const { JSDOM } = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))('jsdom')
const id = (n: number) => n.toString(16).padStart(32, '0')
const known = (n: number, activity: 'active' | 'released' | 'unknown' = 'released') => ({
  id: id(n), state: 'known' as const, title: `Build ${n}`, command: 'build', createdAt: n, activity,
})
const unknown = (n: number) => ({ id: id(n), state: 'unknown' as const })
const page = (entries: UserRaycastBuildStoragePage['entries'] = [], extra: Partial<UserRaycastBuildStoragePage> = {}): UserRaycastBuildStoragePage => ({
  state: 'available', entries, unknownEntries: entries.filter(entry => entry.state === 'unknown').length, truncated: false, ...extra,
})
const flush = async () => { for (let index = 0; index < 5; index++) await new Promise<void>(resolve => setImmediate(resolve)) }

function deferred<T>() {
  let resolve!: (value: T) => void, reject!: (error: unknown) => void
  const promise = new Promise<T>((yes, no) => { resolve = yes; reject = no })
  return { promise, resolve, reject }
}

function fixture(t: TestContext) {
  const dom = new JSDOM('<!doctype html><html><body><button id="outside">Outside</button></body></html>')
  const document = dom.window.document as Document
  const calls: { list: unknown[]; measure: unknown[]; remove: unknown[] } = { list: [], measure: [], remove: [] }
  let listReply: (request: unknown) => Promise<unknown> = async () => page()
  let measureReply: (request: unknown) => Promise<unknown> = async (request: any) => request.ids.map((target: string) => ({ id: target, state: 'measured', bytes: 1, files: 1, directories: 1 }))
  let removeReply: (request: unknown) => Promise<unknown> = async (request: any) => ({ id: request.id, state: 'removed' })
  const busy: boolean[] = []
  const widget = createUserRaycastBuildStorage(document, {
    list: request => { calls.list.push(request); return listReply(request) },
    measure: request => { calls.measure.push(request); return measureReply(request) },
    remove: request => { calls.remove.push(request); return removeReply(request) },
  }, value => busy.push(value))
  document.body.append(widget.element)
  widget.update({ blocked: false, visible: true })
  t.after(() => { widget.dispose(); dom.window.close() })
  const action = (name: string) => document.querySelector<HTMLButtonElement>(`[data-build-storage-action="${name}"]`)
  const rows = () => [...widget.element.querySelectorAll<HTMLLIElement>('ul > li')]
  const status = () => widget.element.querySelector<HTMLElement>('[role="status"], [role="alert"]')
  const waitFor = async (predicate: () => boolean, label: string) => {
    const deadline = Date.now() + 2_000
    while (!predicate() && Date.now() < deadline) await new Promise<void>(resolve => setImmediate(resolve))
    assert.ok(predicate(), label)
  }
  return {
    dom, document, widget, calls, busy, action, rows, status, waitFor,
    setListReply: (reply: (request: unknown) => Promise<unknown>) => { listReply = reply },
    setMeasureReply: (reply: (request: unknown) => Promise<unknown>) => { measureReply = reply },
    setRemoveReply: (reply: (request: unknown) => Promise<unknown>) => { removeReply = reply },
  }
}

test('storage inspection starts only on demand and safely describes missing, empty, unavailable, and unknown records', async t => {
  const f = fixture(t)
  assert.deepEqual(f.calls, { list: [], measure: [], remove: [] }, 'mounting the widget performs no storage query')
  assert.match(f.widget.element.textContent ?? '', /including while extensions are disabled/u)
  assert.match(f.widget.element.textContent ?? '', /Shared npm and pnpm caches are kept/u)
  assert.equal(f.widget.element.getAttribute('aria-label'), 'Build Storage')

  f.setListReply(async () => ({ state: 'missing', entries: [], unknownEntries: 0, truncated: false }))
  f.action('check')!.click(); await f.waitFor(() => f.calls.list.length === 1 && f.busy.at(-1) === false, 'missing result settles')
  assert.equal(f.status()?.textContent, 'No recorded build files were found.')
  assert.equal(f.rows().length, 0)
  assert.equal(f.action('measure')?.hidden, true)

  f.setListReply(async () => page([], { state: 'available' }))
  f.action('check')!.click(); await f.waitFor(() => f.calls.list.length === 2 && f.busy.at(-1) === false, 'empty result settles')
  assert.equal(f.status()?.textContent, 'No recorded build files were found.')
  f.setListReply(async () => ({ state: 'unavailable', entries: [], unknownEntries: 0, truncated: false }))
  f.action('check')!.click(); await f.waitFor(() => f.calls.list.length === 3 && f.busy.at(-1) === false, 'unavailable result settles')
  assert.equal(f.status()?.textContent, 'Build storage is unavailable. Refresh storage to try again.')

  f.setListReply(async () => page([unknown(1)], { unknownEntries: 1, truncated: true }))
  f.action('check')!.click(); await f.waitFor(() => f.calls.list.length === 4 && f.busy.at(-1) === false, 'unknown result settles')
  assert.match(f.rows()[0]?.textContent ?? '', /Unverified Build/u)
  assert.match(f.rows()[0]?.textContent ?? '', /Ownership could not be verified\. These files are kept\./u)
  assert.equal(f.rows()[0]?.querySelector<HTMLButtonElement>('[data-build-storage-action="remove"]')?.hidden, true)
  assert.equal(f.action('measure')?.hidden, true)
  assert.match(f.status()?.textContent ?? '', /1 unverified record is kept/u)
  assert.match(f.status()?.textContent ?? '', /Some records could not be listed/u)
})

test('measuring a page sends only known non-removed IDs and removal requires measured, known, safe activity', async t => {
  const f = fixture(t)
  const entries = [known(1, 'active'), known(2, 'unknown'), unknown(3), known(4, 'released')]
  f.setListReply(async () => page(entries))
  f.action('check')!.click(); await f.waitFor(() => f.calls.list.length === 1 && f.busy.at(-1) === false, 'page loads')
  assert.equal(f.rows().length, 4)
  const remove = (n: number) => f.rows().find(row => row.textContent?.includes(`Build ${n}`))?.querySelector<HTMLButtonElement>('[data-build-storage-action="remove"]')
  assert.equal(remove(1)?.disabled, true, 'known but unmeasured entries cannot be removed')
  assert.equal(remove(2)?.hidden, true, 'unknown activity has no removal control')
  assert.equal(f.rows()[2]?.querySelector<HTMLButtonElement>('[data-build-storage-action="remove"]')?.hidden, true, 'unknown records have no removal control')
  assert.equal(remove(4)?.disabled, true)

  f.setMeasureReply(async () => [
    { id: id(1), state: 'measured', bytes: 1024, files: 2, directories: 1 },
    { id: id(2), state: 'measured', bytes: 2, files: 1, directories: 1 },
    { id: id(4), state: 'measured', bytes: 3, files: 2, directories: 1 },
  ])
  f.action('measure')!.click(); await f.waitFor(() => f.calls.measure.length === 1 && f.busy.at(-1) === false, 'measurement settles')
  assert.deepEqual(f.calls.measure[0], { ids: [id(1), id(2), id(4)] })
  assert.match(remove(1)?.parentElement?.textContent ?? '', /1 KiB · 2 Files · 1 Folder/u)
  assert.equal(remove(1)?.disabled, false)
  assert.equal(remove(2)?.hidden, true)
  assert.equal(remove(4)?.disabled, false)
  assert.match(f.rows()[2]?.textContent ?? '', /^Unverified BuildOwnership could not be verified\. These files are kept\.Size Not Measured/u)
})

test('page navigation uses cursor requests and replaces rather than accumulates rows', async t => {
  const f = fixture(t)
  const firstEntries = Array.from({ length: 32 }, (_, index) => unknown(index + 1))
  f.setListReply(async request => 'after' in (request as object)
    ? page([unknown(33)], { unknownEntries: 1 })
    : page(firstEntries, { next: id(32) }))
  f.action('check')!.click(); await f.waitFor(() => f.calls.list.length === 1 && f.busy.at(-1) === false, 'first page settles')
  assert.equal(f.rows().length, 32)
  assert.equal(f.action('next')?.hidden, false)
  f.action('next')!.click(); await f.waitFor(() => f.calls.list.length === 2 && f.busy.at(-1) === false, 'second page settles')
  assert.deepEqual(f.calls.list, [{}, { after: id(32) }])
  assert.deepEqual(f.rows().map(row => row.textContent?.slice(0, 16)), ['Unverified Build'])
  assert.equal(f.action('previous')?.hidden, false)
  f.action('previous')!.click(); await f.waitFor(() => f.calls.list.length === 3 && f.busy.at(-1) === false, 'previous page settles')
  assert.deepEqual(f.calls.list[2], {})
  assert.equal(f.rows().length, 32)
  assert.equal(f.rows().some(row => row.textContent?.includes('Build 33')), false)
})

test('malformed replies and started removal failures show fixed recovery text without Host diagnostics', async t => {
  const f = fixture(t)
  const secret = '/private/build/root pid 99127'
  f.setListReply(async () => ({ state: 'available', entries: [{ ...unknown(1), path: secret }], unknownEntries: 1, truncated: false }))
  f.action('check')!.click(); await f.waitFor(() => f.busy.at(-1) === false, 'malformed page is rejected')
  assert.equal(f.status()?.textContent, 'Storage could not be checked. Refresh storage to try again.')
  assert.doesNotMatch(f.widget.element.textContent ?? '', /private|99127/u)

  let getterReads = 0
  const accessorEntry = Object.defineProperty({ id: id(1) }, 'state', { enumerable: true, get() { getterReads++; return 'unknown' } })
  f.setListReply(async () => ({ state: 'available', entries: [accessorEntry], unknownEntries: 1, truncated: false }))
  f.action('check')!.click(); await f.waitFor(() => f.calls.list.length === 2 && f.busy.at(-1) === false, 'accessor page is rejected')
  assert.equal(getterReads, 0, 'malformed reply accessors are never invoked')
  assert.equal(f.status()?.textContent, 'Storage could not be checked. Refresh storage to try again.')

  f.setListReply(async () => page([known(1)]))
  f.action('check')!.click(); await f.waitFor(() => f.calls.list.length === 3 && f.busy.at(-1) === false, 'valid page reloads')
  f.action('measure')!.click(); await f.waitFor(() => f.calls.measure.length === 1 && f.busy.at(-1) === false, 'known row is measured')
  f.setRemoveReply(async request => ({ id: id(2), state: 'removed', path: secret }))
  f.rows()[0]!.querySelector<HTMLButtonElement>('[data-build-storage-action="remove"]')!.click()
  f.action('confirm')!.click(); await f.waitFor(() => f.calls.remove.length === 1 && f.busy.at(-1) === false, 'mismatched removal reply is rejected')
  assert.equal(f.status()?.textContent, 'Removal could not be confirmed. Refresh storage before trying again.')
  assert.doesNotMatch(f.widget.element.textContent ?? '', /private|99127/u)
  assert.equal(f.action('measure')?.disabled, true)
  assert.equal(f.rows()[0]?.querySelector<HTMLButtonElement>('[data-build-storage-action="remove"]')?.disabled, true)
  f.action('measure')!.click()
  f.rows()[0]!.querySelector<HTMLButtonElement>('[data-build-storage-action="remove"]')!.click()
  assert.equal(f.calls.measure.length, 1)
  assert.equal(f.calls.remove.length, 1)
  f.setListReply(async () => page([known(1)]))
  f.action('check')!.click(); await f.waitFor(() => f.calls.list.length === 4 && f.busy.at(-1) === false, 'explicit refresh recovers')
  assert.equal(f.action('measure')?.disabled, false)
})

test('limited and unavailable measurements remain non-removable and a limited removal stays visible', async t => {
  const f = fixture(t)
  f.setListReply(async () => page([known(1), known(2), known(3)]))
  f.action('check')!.click(); await f.waitFor(() => f.busy.at(-1) === false, 'page loads')
  f.setMeasureReply(async () => [
    { id: id(1), state: 'limited' }, { id: id(2), state: 'unavailable' }, { id: id(3), state: 'measured', bytes: 1, files: 1, directories: 1 },
  ])
  f.action('measure')!.click(); await f.waitFor(() => f.busy.at(-1) === false && f.calls.measure.length === 1, 'measurement settles')
  assert.match(f.rows()[0]?.textContent ?? '', /Size Limit Reached/u)
  assert.match(f.rows()[1]?.textContent ?? '', /Size Unavailable/u)
  assert.equal(f.rows()[0]?.querySelector<HTMLButtonElement>('[data-build-storage-action="remove"]')?.disabled, true)
  assert.equal(f.rows()[1]?.querySelector<HTMLButtonElement>('[data-build-storage-action="remove"]')?.disabled, true)

  f.setRemoveReply(async request => ({ id: (request as { id: string }).id, state: 'preserved', reason: 'limited' } satisfies UserRaycastBuildStorageRemoval))
  f.rows()[2]!.querySelector<HTMLButtonElement>('[data-build-storage-action="remove"]')!.click()
  f.action('confirm')!.click(); await f.waitFor(() => f.busy.at(-1) === false && f.calls.remove.length === 1, 'removal limit settles')
  assert.equal(f.rows().length, 3)
  assert.match(f.rows()[2]?.textContent ?? '', /Removal Limit Reached/u)
  assert.equal(f.rows()[2]?.querySelector<HTMLButtonElement>('[data-build-storage-action="remove"]')?.disabled, true)
})

test('removal confirmation cancels inline or with Escape and successful removal restores focus', async t => {
  const f = fixture(t)
  f.setListReply(async () => page([known(1)]))
  f.action('check')!.click(); await f.waitFor(() => f.busy.at(-1) === false, 'page loads')
  f.action('measure')!.click(); await f.waitFor(() => f.busy.at(-1) === false, 'measurement settles')
  const remove = f.rows()[0]!.querySelector<HTMLButtonElement>('[data-build-storage-action="remove"]')!
  remove.click()
  assert.equal(f.action('confirm')?.closest('[hidden]'), null)
  f.action('cancel')!.click()
  assert.equal(f.calls.remove.length, 0)
  assert.equal(f.document.activeElement, remove)
  remove.click()
  f.widget.element.querySelector('[role="group"]')!.dispatchEvent(new f.dom.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
  assert.equal(f.calls.remove.length, 0)
  assert.equal(f.action('confirm'), null)

  remove.click()
  f.action('confirm')!.click(); await f.waitFor(() => f.calls.remove.length === 1 && f.busy.at(-1) === false, 'removal settles')
  assert.deepEqual(f.calls.remove, [{ id: id(1) }])
  assert.equal(f.rows().length, 0)
  f.widget.focus()
  assert.equal(f.document.activeElement, f.action('check'))
})

test('duplicate confirmation stays single-flight and reports a balanced busy lifecycle', async t => {
  const f = fixture(t), gate = deferred<unknown>()
  f.setListReply(async () => page([known(1)]))
  f.action('check')!.click(); await f.waitFor(() => f.busy.at(-1) === false, 'page loads')
  f.action('measure')!.click(); await f.waitFor(() => f.busy.at(-1) === false, 'measurement settles')
  f.setRemoveReply(async () => gate.promise)
  f.rows()[0]!.querySelector<HTMLButtonElement>('[data-build-storage-action="remove"]')!.click()
  const confirm = f.action('confirm')!
  confirm.click(); confirm.click()
  await f.waitFor(() => f.calls.remove.length === 1, 'one removal request starts')
  assert.deepEqual(f.busy.slice(-1), [true])
  assert.equal(f.widget.element.getAttribute('aria-busy'), 'true')
  gate.resolve({ id: id(1), state: 'removed' }); await f.waitFor(() => f.busy.at(-1) === false, 'removal operation closes')
  assert.deepEqual(f.busy.slice(-2), [true, false])
  assert.equal(f.calls.remove.length, 1)
})

test('blocked, hidden, detached, and disposed views fence queued calls; stale replies require explicit refresh', async t => {
  for (const mode of ['blocked', 'hidden', 'detached', 'disposed'] as const) {
    const f = fixture(t)
    f.action('check')!.click()
    if (mode === 'blocked') f.widget.update({ blocked: true, visible: true })
    else if (mode === 'hidden') f.widget.update({ blocked: false, visible: false })
    else if (mode === 'detached') f.widget.element.remove()
    else f.widget.dispose()
    await flush()
    assert.equal(f.calls.list.length, 0, `${mode} before queued dispatch sends no request`)
    assert.equal(f.busy.at(-1), false, `${mode} before queued dispatch releases its busy signal`)
    if (mode === 'blocked') {
      f.widget.update({ blocked: false, visible: true })
      f.action('check')!.click(); await f.waitFor(() => f.calls.list.length === 1 && f.busy.at(-1) === false, 'unblocked view resumes on explicit check')
    }
  }

  for (const mode of ['blocked', 'hidden', 'disposed'] as const) {
    const f = fixture(t), gate = deferred<unknown>(), entered = deferred<void>()
    f.setListReply(async () => { entered.resolve(); return gate.promise })
    f.action('check')!.click(); await entered.promise
    if (mode === 'blocked') f.widget.update({ blocked: true, visible: true })
    else if (mode === 'hidden') f.widget.update({ blocked: false, visible: false })
    else f.widget.dispose()
    if (mode !== 'disposed') f.widget.update({ blocked: false, visible: true })
    gate.resolve(page([known(8)])); await flush()
    assert.equal(f.rows().length, 0, `${mode} stale reply must not publish rows`)
    if (mode !== 'disposed') {
      assert.equal(f.status()?.textContent, 'Refresh storage to confirm its current state.')
      assert.equal(f.action('check')?.textContent, 'Refresh Storage')
      assert.equal(f.calls.list.length, 1, 'unblocking does not retry a stale request')
      f.setListReply(async () => page([known(8)]))
      f.action('check')!.click(); await f.waitFor(() => f.calls.list.length === 2 && f.busy.at(-1) === false, 'explicit refresh publishes current state')
      assert.equal(f.rows().length, 1)
    }
  }
})

test('a held removal reply cannot clear a retired view or authorize another removal without refresh', async t => {
  for (const mode of ['blocked', 'hidden', 'detached', 'disposed'] as const) {
    const f = fixture(t), entered = deferred<void>(), gate = deferred<unknown>()
    f.setListReply(async () => page([known(1)]))
    f.action('check')!.click(); await f.waitFor(() => f.busy.at(-1) === false, 'page loads')
    f.action('measure')!.click(); await f.waitFor(() => f.busy.at(-1) === false, 'size is measured')
    f.setRemoveReply(async () => { entered.resolve(); return gate.promise })
    f.action('remove')!.click(); f.action('confirm')!.click(); await entered.promise
    if (mode === 'blocked') f.widget.update({ blocked: true, visible: true })
    else if (mode === 'hidden') f.widget.update({ blocked: false, visible: false })
    else if (mode === 'detached') f.widget.element.remove()
    else f.widget.dispose()
    if (mode === 'blocked' || mode === 'hidden') f.widget.update({ blocked: false, visible: true })
    gate.resolve({ id: id(1), state: 'removed' }); await flush()
    assert.equal(f.calls.remove.length, 1, mode)
    if (mode === 'disposed') { assert.equal(f.widget.element.children.length, 0); continue }
    if (mode === 'detached') { f.document.body.append(f.widget.element); f.widget.update({ blocked: false, visible: true }) }
    assert.equal(f.rows().length, 1, 'A retired projection waits for explicit refresh even after confirmed Host removal')
    assert.equal(f.status()?.textContent, 'Refresh storage to confirm its current state.')
    assert.equal(f.action('remove')?.disabled, true)
    f.action('remove')!.click()
    assert.equal(f.calls.remove.length, 1)
    f.setListReply(async () => page())
    f.action('check')!.click(); await f.waitFor(() => f.rows().length === 0 && f.busy.at(-1) === false, 'refresh reconciles actual removal')
  }
})
