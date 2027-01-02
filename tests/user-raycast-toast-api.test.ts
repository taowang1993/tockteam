import assert from 'node:assert/strict'
import { createRequire, registerHooks } from 'node:module'
import { pathToFileURL } from 'node:url'
import { afterEach, test } from 'node:test'

const require = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))
const react = pathToFileURL(require.resolve('react')).href
const hooks = registerHooks({ resolve(specifier, context, next) { return specifier === 'react' ? { url: react, shortCircuit: true } : next(specifier, context) } })
const api = await import('../src/trusted-raycast-compat-api.ts').finally(() => hooks.deregister())
type ToastAction = { title: string; shortcut?: unknown; onAction: (toast?: ToastInstance) => unknown }
type ToastOptions = { title: string; message?: string; style?: string; primaryAction?: ToastAction; secondaryAction?: ToastAction }
type ToastState = Readonly<{ id: string; operation: 'show' | 'update' | 'hide'; title: string; message: string; style: string; primaryAction?: Readonly<{ title: string; shortcut?: string; onAction: () => unknown }>; secondaryAction?: Readonly<{ title: string; shortcut?: string; onAction: () => unknown }> }>
type ToastInstance = { title: string; message: string; style: string; show: () => Promise<unknown>; hide: () => Promise<unknown> }
type ToastClass = { new(options: ToastOptions): ToastInstance; Style: {Success:string;Failure:string;Animated:string} }
type ToastApi = typeof api & { Toast?: ToastClass; ToastStyle?: Record<string, string>; showToast: (...args: unknown[]) => Promise<unknown> }
const toastApi = api as ToastApi
const prohibited = async (): Promise<never> => { throw new Error('Native mutation/selection is prohibited') }
const legacy: ToastState[] = []
const base = { native: prohibited, selection: prohibited, toast: (frame: unknown) => { legacy.push(frame as ToastState) } }
type Configuration = Parameters<typeof api.configureCompatibility>[0] & { toastLifecycle?: (state: ToastState) => unknown }
const configure = (provider?: Configuration['toastLifecycle']) => api.configureCompatibility({ ...base, toastLifecycle: provider } as Configuration)
const Toast = (): ToastClass => { assert.equal(typeof toastApi.Toast, 'function', 'The public Toast class is required'); return toastApi.Toast! }
afterEach(() => { legacy.length = 0; api.configureCompatibility(base) })

test('Toast exposes exact uppercase styles and the deprecated alias shares the same values', () => {
  const style = Toast().Style
  assert.deepEqual(style, { Success: 'SUCCESS', Failure: 'FAILURE', Animated: 'ANIMATED' })
  assert.equal(toastApi.ToastStyle, style)
})

test('construction is inert and both showToast call forms return a shown Toast instance', async () => {
  const frames: ToastState[] = []
  configure(state => { frames.push(state); return undefined })
  const toast = new (Toast())({ title: 'Created', message: 'Not shown yet', style: Toast().Style.Success })
  assert.equal(frames.length, 0, 'constructing a Toast must not show it')
  const objectForm = await toastApi.showToast({ title: 'Object Form', message: 'Body', style: Toast().Style.Failure })
  const positional = await toastApi.showToast(Toast().Style.Animated, 'Positional Form', 'Text')
  assert.ok(objectForm instanceof Toast()); assert.ok(positional instanceof Toast())
  assert.deepEqual(frames.map(frame => [frame.operation, frame.title, frame.message, frame.style]), [
    ['show', 'Object Form', 'Body', 'failure'],
    ['show', 'Positional Form', 'Text', 'animated'],
  ])
})

test('visible changes publish updates, hidden mutations wait until show, and actions receive their exact handle', async () => {
  const frames: ToastState[] = [], calls: unknown[] = []
  configure(state => { assert.equal(Object.isFrozen(state), true); frames.push(state); return undefined })
  const primaryAction: ToastAction = { title: 'Open Item', shortcut: {modifiers:['cmd'],key:'o'}, onAction: actual => { calls.push(actual) } }
  const secondaryAction: ToastAction = { title: 'Dismiss Later', onAction: actual => { calls.push(actual) } }
  const options: ToastOptions = { title: 'Original', message: 'Body', style: Toast().Style.Success, primaryAction, secondaryAction }
  const toast = new (Toast())(options)
  options.title = 'Changed Options'; options.message = 'Changed Body'; options.style = Toast().Style.Failure
  await toast.show()
  primaryAction.title = 'Mutated Caller Action'; primaryAction.shortcut = {modifiers:['cmd'],key:'x'}
  secondaryAction.title = 'Changed Caller Secondary'
  toast.title = 'Visible Update'
  await toast.hide()
  toast.message = 'Hidden Change'
  assert.deepEqual(frames.map(frame => frame.operation), ['show', 'update', 'hide'])
  await toast.show()
  const shownAgain = frames.at(-1)!
  assert.equal(shownAgain.operation, 'show'); assert.equal(shownAgain.title, 'Visible Update'); assert.equal(shownAgain.message, 'Hidden Change')
  assert.equal(shownAgain.primaryAction!.title, 'Open Item'); assert.equal(shownAgain.primaryAction!.shortcut, JSON.stringify({key:'o',modifiers:['cmd']}))
  assert.equal(shownAgain.secondaryAction!.title, 'Dismiss Later')
  assert.equal(Object.isFrozen(shownAgain.primaryAction), true); assert.equal(Object.isFrozen(shownAgain.secondaryAction), true)
  await shownAgain.primaryAction!.onAction(); await shownAgain.secondaryAction!.onAction()
  assert.deepEqual(calls, [toast, toast], 'provider callbacks are bound to the original Toast handle')
})

test('invalid values never reach the provider and failed setters retain the last accepted value', async () => {
  let calls = 0
  configure(() => { calls++; return undefined })
  const style = Toast().Style
  for (const options of [
    { title: 'x'.repeat(513) }, { title: '\ud800' }, { title: 'Title', message: 'x'.repeat(4097) }, { title: 'Title', message: '\ud800' },
    { title: 'Title', style: 'BOGUS' }, { title: 'Title', primaryAction: { title: 'Missing callback' } },
    { title: 'Title', primaryAction: { title: 'Bad shortcut', shortcut: 'bad\0shortcut', onAction() {} } },
  ]) assert.throws(() => new (Toast())(options as ToastOptions))
  const toast = new (Toast())({ title: 'Valid', message: 'Kept', style: style.Success })
  await toast.show(); assert.throws(() => { toast.title = 'x'.repeat(513) })
  assert.equal(toast.title, 'Valid'); assert.equal(calls, 1)
})

test('a Toast remains owned by the compatibility provider that created it', async () => {
  const old: ToastState[] = [], replacement: ToastState[] = []
  configure(state => { old.push(state) })
  const toast = new (Toast())({ title: 'Owned', message: '', style: Toast().Style.Success })
  await toast.show()
  configure(state => { replacement.push(state) })
  await assert.rejects(toast.hide(), /no longer current|owner/i)
  await assert.rejects(toast.show(), /no longer current|owner/i)
  assert.throws(() => { toast.title = 'Stale Update' }, /no longer current|owner/i)
  assert.deepEqual(old.map(frame => frame.operation), ['show'])
  assert.deepEqual(replacement, [])
})

test('legacy feedback receives normalized three-field frames but cannot emulate lifecycle Toast behavior', async () => {
  await toastApi.showToast({ title: 'Legacy Object', message: 'Body', style: Toast().Style.Success })
  await toastApi.showToast('failure', 'Legacy Positional', 'Text')
  assert.deepEqual(legacy, [
    { title: 'Legacy Object', message: 'Body', style: 'success' },
    { title: 'Legacy Positional', message: 'Text', style: 'failure' },
  ])
  const toast = new (Toast())({ title: 'No Lifecycle Provider', style: Toast().Style.Success })
  await assert.rejects(toast.show(), /unavailable|lifecycle/i)
  await assert.rejects(toast.hide(), /unavailable|lifecycle/i)
})

test('showToast waits for its lifecycle provider completion before returning the handle', async () => {
  const receipt = Promise.withResolvers<void>(), frames: ToastState[] = []
  configure(frame => { frames.push(frame); return receipt.promise })
  const showing = toastApi.showToast({ title: 'Awaiting Presentation' })
  let settled = false
  void showing.then(() => { settled = true }, () => { settled = true })
  try {
    await new Promise<void>(resolve => setImmediate(resolve))
    assert.equal(frames.length, 1)
    assert.equal(settled, false, 'queueing a lifecycle frame does not complete its asynchronous provider')
  } finally { receipt.resolve() }
  assert.ok(await showing instanceof Toast())
})

test('Toast show and hide wait for their own provider receipts', async () => {
  const receipts: Array<ReturnType<typeof Promise.withResolvers<void>>> = [], frames: ToastState[] = []
  configure(frame => { const receipt = Promise.withResolvers<void>(); frames.push(frame); receipts.push(receipt); return receipt.promise })
  const toast = new (Toast())({ title: 'Owned Presentation' })
  for (const operation of ['show', 'hide'] as const) {
    const pending = toast[operation]()
    let settled = false
    void pending.then(() => { settled = true }, () => { settled = true })
    try {
      await new Promise<void>(resolve => setImmediate(resolve))
      assert.equal(frames.at(-1)!.operation, operation)
      assert.equal(settled, false)
    } finally { receipts.at(-1)!.resolve() }
    await pending
  }
})

test('asynchronous lifecycle failure rejects the requesting Toast operation', async () => {
  const receipt = Promise.withResolvers<void>()
  void receipt.promise.catch(() => {}) // Keep the intentional old-source failure bounded.
  configure(() => receipt.promise)
  const showing = toastApi.showToast({ title: 'Failed Presentation' })
  const rejected = assert.rejects(showing, /Presentation rejected/)
  receipt.reject(new Error('Presentation rejected'))
  await rejected
})

test('a rejected Toast show or hide can be retried on the same handle', async () => {
  const operations: string[] = []
  configure(async frame => {
    operations.push(frame.operation)
    if (operations.length % 2 === 1) throw new Error('Presentation rejected')
  })
  const toast = new (Toast())({ title: 'Retry' })
  await assert.rejects(toast.show(), /Presentation rejected/)
  await toast.show()
  await assert.rejects(toast.hide(), /Presentation rejected/)
  await toast.hide()
  assert.deepEqual(operations, ['show', 'show', 'hide', 'hide'])
})

test('overlapping failed Toast deliveries restore the last confirmed visibility in either order', async () => {
  for (const order of [[0, 1], [1, 0]]) {
    const receipts = [Promise.withResolvers<void>(), Promise.withResolvers<void>()]
    const operations: string[] = []
    configure(frame => {
      operations.push(frame.operation)
      return receipts[operations.length - 1]?.promise
    })
    const toast = new (Toast())({ title: 'Pending' })
    const failed = assert.rejects(toast.show(), /Not displayed/)
    toast.title = 'Pending Update'
    for (const i of order) {
      receipts[i]!.reject(new Error('Not displayed'))
      await Promise.resolve()
    }
    await failed
    await toast.show()
    assert.deepEqual(operations, ['show', 'update', 'show'])
  }
})

test('a late Toast rejection cannot undo a newer presentation or dismissal', async () => {
  const first = Promise.withResolvers<void>()
  const frames: Array<ToastState & { onDismiss?: () => void }> = []
  configure(frame => {
    frames.push(frame)
    return frames.length === 1 ? first.promise : undefined
  })
  const toast = new (Toast())({ title: 'First' })
  const rejected = assert.rejects(toast.show(), /Late rejection/)
  await toast.hide()
  await toast.show()
  first.reject(new Error('Late rejection'))
  await rejected
  toast.title = 'Still Visible'
  frames.at(-1)!.onDismiss!()
  toast.title = 'Hidden'
  assert.deepEqual(frames.map(frame => frame.operation), ['show', 'hide', 'show', 'update'])
})

test('a pending Toast operation cannot complete for a replacement compatibility owner', async () => {
  for (const operation of ['show', 'hide'] as const) {
    const receipt = Promise.withResolvers<void>()
    configure(frame => frame.operation === operation ? receipt.promise : undefined)
    const toast = new (Toast())({ title: 'Original Owner' })
    if (operation === 'hide') await toast.show()
    const pending = toast[operation](), rejected = assert.rejects(pending, /no longer current|owner/i)
    configure(() => {})
    receipt.resolve()
    await rejected
  }
})

test('confirmed dismissal hides the original Toast handle until it is explicitly shown again', async () => {
  const frames: Array<ToastState & { onDismiss?: () => void }> = []
  configure(frame => { frames.push(frame) })
  const toast = new (Toast())({ title: 'Original' })
  await toast.show()
  assert.equal(typeof frames[0]!.onDismiss, 'function', 'the provider must be able to confirm removal to this handle')
  frames[0]!.onDismiss!()
  toast.title = 'Hidden Change'
  await toast.hide()
  assert.equal(frames.length, 1, 'dismissed handles do not publish hidden setters or another hide')
  await toast.show()
  assert.deepEqual(frames.map(frame => [frame.operation, frame.title]), [['show', 'Original'], ['show', 'Hidden Change']])
  frames[0]!.onDismiss!()
  toast.title = 'Current Update'
  assert.equal(frames.at(-1)!.operation, 'update', 'an old dismissal cannot hide a new presentation')
})
