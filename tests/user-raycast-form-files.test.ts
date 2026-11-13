import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { test, type TestContext } from 'node:test'
import { createRequire, registerHooks } from 'node:module'
import { pathToFileURL } from 'node:url'
import type { BrowserWindow } from 'electron'
// @ts-expect-error First-party private runtime builder.
import { buildUserRaycast } from '../scripts/user-raycast-build.mjs'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import { UserRaycastCommandOwner } from '../src/user-raycast-command-owner.ts'
import { UserRaycastManager, type UserRaycastCommandLaunchOrigin, type UserRaycastMessage } from '../src/user-raycast-manager.ts'
import type { UserRaycastFilePickerOptions } from '../src/user-raycast-files.ts'
import { requestUserRaycastFileSelection } from '../src/user-raycast-file-picker.ts'
import { runUserRaycastMacFileDialog } from '../src/user-raycast-file-picker-mac.ts'
import { observeSpawnedChildren, type CapturedChildRetirement } from './fixtures/user-raycast-child-retirement.ts'

const require = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))
const react = pathToFileURL(require.resolve('react')).href
const hooks = registerHooks({ resolve(specifier, context, next) { return specifier === 'react' ? { url: react, shortCircuit: true } : next(specifier, context) } })
const api = await import('../src/trusted-raycast-compat-api.ts').finally(() => hooks.deregister())
const owner = { webContentsId: 17 }, artifact = resolve('plugins/trusted-raycast/vendor/google-translate.tar')
async function fixture(t: TestContext, body: string, options: { chooseFiles?: (owner: Readonly<{ webContentsId: number }>, options: UserRaycastFilePickerOptions, isCurrent: () => boolean, signal: AbortSignal, origin: UserRaycastCommandLaunchOrigin) => Promise<readonly string[] | null> } = {}) {
  assert.equal(typeof (api.Form as unknown as { FilePicker?: unknown }).FilePicker, 'function', 'Public Form.FilePicker is missing')
  const childObserver = observeSpawnedChildren(t)
  const retirements: CapturedChildRetirement[] = []
  const root = mkdtempSync(join(tmpdir(), 'tockteam-form-files-')), source = join(root, 'source'), runtime = join(root, 'runtime')
  t.diagnostic(`Owned fixture root: ${root}`)
  mkdirSync(source)
  writeFileSync(join(source, 'package.json'), JSON.stringify({ name: 'offline-file-fields', title: 'Offline File Fields', commands: [{ name: 'edit', mode: 'view' }] }))
  writeFileSync(join(source, 'edit.js'), `const React=require('react');const{Form,Action,ActionPanel,List}=require('@raycast/api');global.fetch=()=>{throw Error('Network prohibited')};if(typeof Form.FilePicker!=='function')throw Error('Public Form.FilePicker is missing');${body}`)
  const install = new UserRaycastInstall(join(root, 'installed')), messages: UserRaycastMessage[] = [], errors: string[] = []
  const commandOwner = new UserRaycastCommandOwner({
    install,
    createManager: (_command, callbacks) => new UserRaycastManager({ ...options, ...callbacks, install, runtime, nodePath: process.execPath, artifact }),
    isOwnerCurrent: actual => actual.webContentsId === owner.webContentsId,
    onMessage: (_owner, message) => messages.push(message),
    onError: (_owner, error) => errors.push(error.message),
  })
  t.after(async () => {
    try {
      await commandOwner.close()
      for (const retirement of retirements) retirement.assertRetired({ group: true })
      t.diagnostic(`Stopped owned file-field groups: ${retirements.map(retirement => retirement.pid).join(', ')}`)
    } finally {
      rmSync(root, { recursive: true, force: true })
    }
  })
  await buildUserRaycast(runtime)
  const chosen = install.prepare(source, 'edit'); install.approve(chosen.digest); install.enable()
  const open = async () => {
    await commandOwner.close()
    messages.length = 0
    errors.length = 0
    const opening = commandOwner.start(owner)
    const pid = commandOwner.childPid
    try { await opening }
    finally { retirements.push(childObserver.capture(pid)) }
  }
  await open()
  const latest = () => messages.filter(message => message.root).at(-1)!
  const nodes = (type: string): any[] => { const found: any[] = []; const walk = (node: any): void => { if (!node || typeof node === 'string') return; if (node.type === type) found.push(node); for (const child of node.children) walk(child) }; walk(latest().root); return found }
  const act = async (title: string) => {
    const action = nodes('raycast-action').find(node => node.props.title === title); assert.ok(action)
    const current = latest(), start = messages.length
    commandOwner.send(owner, { sessionId: current.sessionId, revision: current.revision, eventId: action.props.actionEventId, kind: 'action' })
    const outcome = () => messages.slice(start).find(message => message.type === 'outcome' && message.eventId === action.props.actionEventId && message.revision === current.revision)
    const deadline = Date.now() + 3000; while (!outcome() && !errors.length && Date.now() < deadline) await new Promise(resolve => setTimeout(resolve, 10))
    assert.ok(outcome(), JSON.stringify({ errors, messages })); return outcome()!
  }
  let sequence = 0
  const field = (id = 'files') => { const found = nodes('raycast-text-field').find(node => node.props.id === id); assert.ok(found); return found }
  const choose = (id = 'files') => commandOwner.send(owner, { sessionId: latest().sessionId, revision: latest().revision, eventId: field(id).props.fieldEventId, requestId: `files-${++sequence}`, kind: 'fileRequested' } as any)
  return { commandOwner, messages, errors, latest, nodes, field, act, choose, open, candidate: chosen }
}

test('FilePicker provider receives the immutable launch origin of its owning command session', { timeout: 20000 }, async t => {
  const observed: UserRaycastCommandLaunchOrigin[] = []
  const f = await fixture(t, `exports.default=function Edit(){return React.createElement(Form,null,React.createElement(Form.FilePicker,{id:'files'}))}`, { chooseFiles: async (actual, _options, current, signal, origin) => {
    assert.deepEqual(actual, owner); assert.equal(current(), true); assert.equal(signal.aborted, false)
    observed.push(origin)
    return null
  } })
  const expected = () => ({ extensionId: f.candidate.extensionId, command: f.candidate.command, digest: f.candidate.digest, sessionId: f.latest().sessionId, mode: 'view', launchType: 'userInitiated' })
  await f.choose()
  assert.deepEqual(observed, [expected()])
  assert.equal(Object.isFrozen(observed[0]), true)
  assert.equal(Reflect.set(observed[0]!, 'command', 'forged'), false)
  await f.choose()
  assert.equal(observed[1], observed[0], 'Repeated requests retain the exact owning session origin')
  const previousSessionId = f.latest().sessionId
  await f.open()
  await f.choose()
  assert.notEqual(f.latest().sessionId, previousSessionId)
  assert.deepEqual(observed[2], expected())
  assert.notEqual(observed[2], observed[0], 'Replacement commands receive their own origin')
  assert.equal(Object.isFrozen(observed[2]), true)
  assert.deepEqual(f.errors, [])
})

test('FilePicker submits private typed path arrays while the inert field exposes only display names', { timeout: 20000 }, async t => {
  const f = await fixture(t, `exports.default=function Edit(){const[answer,setAnswer]=React.useState('Ready');return React.createElement(React.Fragment,null,React.createElement(Form,{actions:React.createElement(ActionPanel,null,React.createElement(Action.SubmitForm,{title:'Submit Files',onSubmit:values=>{if(!Array.isArray(values.files)||values.files.join('|')!=='/private/fixture-only/Étude 李.md|/private/fixture-only/other.txt'||!Array.isArray(values.empty)||values.empty.length)throw Error('Files lost their private typed values');values.files.push('/private/fixture-only/callback-only');setAnswer('Private Arrays Received')}}))},React.createElement(Form.FilePicker,{id:'files',title:'Attachments',defaultValue:['/private/fixture-only/Étude 李.md','/private/fixture-only/other.txt']}),React.createElement(Form.FilePicker,{id:'empty',title:'Optional Files'})),React.createElement(List,null,React.createElement(List.Item,{title:answer})))}`)
  const fields = f.nodes('raycast-text-field'); assert.equal(fields.length, 2)
  assert.equal(fields[0].props.fieldKind, 'file'); assert.equal(fields[0].props.value, null)
  assert.deepEqual(JSON.parse(fields[0].props.fileNames), ['Étude 李.md', 'other.txt'])
  assert.equal(fields[0].props.canChooseFiles, true); assert.equal(fields[0].props.canChooseDirectories, false)
  assert.equal(fields[0].props.showHiddenFiles, false); assert.equal(fields[0].props.allowMultipleSelection, true)
  assert.equal(JSON.stringify(f.latest().root).includes('/private/fixture-only'), false, 'The renderer does not receive absolute file values')
  assert.equal((await f.act('Submit Files')).succeeded, true); assert.equal((await f.act('Submit Files')).succeeded, true, 'Submission arrays never alias the owned field')
  assert.deepEqual(f.errors, [])
})

test('only an owned file request chooses private paths; cancellation keeps the field and callbacks unchanged', { timeout: 20000 }, async t => {
  const selected = ['/private/fixture-only/new.md'], calls: UserRaycastFilePickerOptions[] = []
  let cancel = false
  const f = await fixture(t, `exports.default=function Edit(){const[answer,setAnswer]=React.useState('Ready'),ref=React.useRef(null),expected=React.useRef(['/private/fixture-only/default.md']);return React.createElement(React.Fragment,null,React.createElement(Form,{actions:React.createElement(ActionPanel,null,React.createElement(Action.SubmitForm,{title:'Submit Files',onSubmit:values=>{if(values.files.join('|')!==expected.current.join('|'))throw Error('Private file values changed');setAnswer('Submitted Private Files')}}),React.createElement(Action,{title:'Reset Files',onAction:()=>{ref.current.reset();ref.current.focus()}}))},React.createElement(Form.FilePicker,{id:'files',title:'Attachments',ref,defaultValue:['/private/fixture-only/default.md'],canChooseDirectories:true,showHiddenFiles:true,onChange:paths=>{expected.current=[...paths];paths.push('/private/callback-only');setAnswer('Changed Files')},onFocus:event=>{if(event.target.id!=='files'||event.target.value.join('|')!==expected.current.join('|'))throw Error('Wrong private focus value');setAnswer('Focused Files')},onBlur:event=>{if(event.target.value.join('|')!==expected.current.join('|'))throw Error('Wrong private blur value');setAnswer('Blurred Files')}})),React.createElement(List,null,React.createElement(List.Item,{title:answer})))}`, { chooseFiles: async (actual, options, current, signal) => {
    assert.deepEqual(actual, owner); assert.equal(current(), true); assert.equal(signal.aborted, false); calls.push(options); return cancel ? null : selected
  } })
  await f.choose()
  assert.deepEqual(calls, [{ canChooseFiles: true, canChooseDirectories: true, showHiddenFiles: true, allowMultipleSelection: true }])
  assert.deepEqual(JSON.parse(f.field().props.fileNames), ['new.md']); selected[0] = '/private/provider-mutated.md'
  assert.equal((await f.act('Submit Files')).succeeded, true)
  const revision = f.latest().revision; cancel = true; await f.choose(); assert.equal(f.latest().revision, revision, 'Cancel neither clears the field nor invokes change')
  for (const kind of ['fieldFocused', 'fieldBlurred']) await f.commandOwner.send(owner, { sessionId: f.latest().sessionId, revision: f.latest().revision, eventId: f.field().props.fieldEventId, requestId: `focus-${kind}`, kind, value: null } as any)
  for (const value of [selected, [], null, '/private/injected.md']) await assert.rejects(async () => f.commandOwner.send(owner, { sessionId: f.latest().sessionId, revision: f.latest().revision, eventId: f.field().props.fieldEventId, requestId: 'forged', kind: 'fieldChanged', value } as any), /field|stale|invalid/i)
  assert.equal((await f.act('Submit Files')).succeeded, true)
  const before = f.field().props.focusRequest; assert.equal((await f.act('Reset Files')).succeeded, true)
  assert.deepEqual(JSON.parse(f.field().props.fileNames), ['default.md']); assert.ok(f.field().props.focusRequest > before)
  assert.equal((await f.act('Submit Files')).succeeded, true); assert.equal(JSON.stringify(f.latest().root).includes('/private/'), false); assert.deepEqual(f.errors, [])
})

test('malformed or foreign file choices cannot borrow fields or native action authority', { timeout: 20000 }, async t => {
  let result: unknown = ['/private/a.md', '/private/b.md'], calls = 0
  const f = await fixture(t, `const{Clipboard}=require('@raycast/api');exports.default=function Edit(){return React.createElement(Form,{actions:React.createElement(ActionPanel,null,React.createElement(Action.SubmitForm,{title:'Submit Files',onSubmit:values=>{if(values.files[0]!=='/private/good.md')throw Error('Unexpected file')}}))},React.createElement(Form.FilePicker,{id:'files',defaultValue:['/private/default.md'],allowMultipleSelection:false,onChange:paths=>{if(paths[0]==='/private/blocked.md')return Clipboard.copy('must-not-copy')}}),React.createElement(Form.TextField,{id:'text',defaultValue:'Keep'}))}`, { chooseFiles: async () => { calls++; if (result instanceof Error) throw result; return result as readonly string[] } })
  await assert.rejects(async () => f.choose('text'), /unavailable/)
  const event = { sessionId: f.latest().sessionId, revision: f.latest().revision, eventId: f.field().props.fieldEventId, requestId: 'invalid', kind: 'fileRequested' }
  for (const patch of [{ sessionId: 'foreign' }, { revision: -1 }, { eventId: 'unknown' }, { value: ['/private/injected.md'] }, { path: '/private/injected.md' }, { options: { showHiddenFiles: true } }]) await assert.rejects(async () => f.commandOwner.send(owner, { ...event, ...patch } as any), /stale|invalid|unavailable/i)
  await assert.rejects(async () => f.commandOwner.send({ webContentsId: 99 }, event as any), /owner/); assert.equal(calls, 0)
  for (const value of [['/private/a.md', '/private/b.md'], ['relative'], Array(1), ['/' + '字'.repeat(1366)]]) { result = value; await assert.rejects(async () => f.choose(), /unavailable/); assert.deepEqual(JSON.parse(f.field().props.fileNames), ['default.md']) }
  result = ['/private/blocked.md']; await assert.rejects(async () => f.choose(), /current approved action/)
  result = ['/private/good.md']; await f.choose(); assert.equal((await f.act('Submit Files')).succeeded, true)
  result = Error('Private native diagnostic /private/do-not-disclose.md'); await assert.rejects(async () => f.choose(), error => { assert.match(String(error), /unavailable/); assert.doesNotMatch(String(error), /do-not-disclose|Private native/); return true })
  assert.deepEqual(JSON.parse(f.field().props.fileNames), ['good.md']); assert.deepEqual(f.errors, [])
})

test('closing a pending file choice aborts its lease and late paths cannot enter a replacement command', { timeout: 20000 }, async t => {
  const nativeStarted = Promise.withResolvers<void>()
  const window: Pick<BrowserWindow, 'getNativeWindowHandle'> = { getNativeWindowHandle: () => Buffer.from([1, 2, 3]) }
  let complete: ((result?: unknown) => void) | undefined
  let current: (() => boolean) | undefined, signal: AbortSignal | undefined, calls = 0, cancelCalls = 0
  const f = await fixture(t, `exports.default=function Edit(){return React.createElement(Form,null,React.createElement(Form.FilePicker,{id:'files',defaultValue:['/private/default.md']}))}`, {
    chooseFiles: async (_owner, options, isCurrent, ownedSignal) => {
      calls++
      current = isCurrent
      signal = ownedSignal
      return requestUserRaycastFileSelection(options, {
        isCurrent,
        signal: ownedSignal,
        dialogOwner: window,
        choose: dialogOptions => runUserRaycastMacFileDialog(
          window,
          dialogOptions.properties,
          ownedSignal,
          (_handle, _flags, done) => {
            complete = done
            nativeStarted.resolve()
            return () => { cancelCalls++ }
          },
          () => {},
        ),
      })
    },
  })
  try {
    const pending = Promise.resolve(f.choose())
    void pending.catch(() => {})
    await nativeStarted.promise
    await assert.rejects(async () => f.choose(), /busy/)
    assert.equal(calls, 1)
    assert.equal(current!(), true)

    const rejected = assert.rejects(pending, /closed/)
    await f.commandOwner.close()
    await rejected
    assert.equal(signal!.aborted, true)
    assert.equal(current!(), false)
    assert.equal(cancelCalls, 1)

    await f.open()
    const session = f.latest().sessionId
    complete!({ canceled: false, filePaths: ['/private/late.md'] })
    complete = undefined
    await new Promise(resolve => setImmediate(resolve))
    assert.equal(f.latest().sessionId, session)
    assert.deepEqual(JSON.parse(f.field().props.fileNames), ['default.md'])
    assert.deepEqual(f.errors, [])
    assert.equal(cancelCalls, 1)
  } finally {
    complete?.({ canceled: true, filePaths: [] })
  }
})

test('a pending file choice times out with a renderer error and ignores late native results', { timeout: 20000 }, async t => {
  const nativeStarted = Promise.withResolvers<void>()
  const window: Pick<BrowserWindow, 'getNativeWindowHandle'> = { getNativeWindowHandle: () => Buffer.from([1, 2, 3]) }
  let complete: ((result?: unknown) => void) | undefined
  let presentations = 0, cancelCalls = 0
  const f = await fixture(t, `exports.default=function Edit(){return React.createElement(Form,null,React.createElement(Form.FilePicker,{id:'files',defaultValue:['/private/default.md']}))}`, {
    chooseFiles: async (_owner, options, isCurrent, signal) => requestUserRaycastFileSelection(options, { isCurrent, signal, dialogOwner: window,
      choose: dialogOptions => runUserRaycastMacFileDialog(window, dialogOptions.properties, signal, (_handle, _flags, done) => {
        if (++presentations === 1) { complete = done; nativeStarted.resolve() }
        else done({ canceled: true, filePaths: [] })
        return () => { cancelCalls++ }
      }, () => {}) }),
  })
  try {
    const { extensionId, sessionId, revision } = f.latest()
    const schedule = t.mock.method(globalThis, 'setTimeout')
    let pending: Promise<void>
    try { pending = Promise.resolve(f.choose()) }
    finally { schedule.mock.restore() }
    const rejected = assert.rejects(pending, /File selection timed out/)
    void rejected.catch(() => {})
    await nativeStarted.promise
    assert.equal(schedule.mock.calls.length, 1)
    const [deadline, delay] = schedule.mock.calls[0]!.arguments
    assert.equal(delay, 60_000)
    deadline()
    await rejected
    assert.deepEqual(f.messages.filter(message => message.type === 'error' || message.type === 'retired'), [
      { type: 'error', extensionId, sessionId, revision, message: 'File selection timed out' },
    ])
    assert.equal(cancelCalls, 1, 'Timeout should cancel the native dialog once')
    const retirementDeadline = Date.now() + 3000
    while (f.commandOwner.liveCommandCount && Date.now() < retirementDeadline) await new Promise(resolve => setTimeout(resolve, 10))
    assert.equal(f.commandOwner.liveCommandCount, 0, 'The original command must retire without manual close')

    await f.open()
    const replacement = f.latest().sessionId
    assert.notEqual(replacement, sessionId)
    await assert.rejects(async () => f.choose(), /File selection is unavailable/)
    assert.equal(presentations, 1, 'The original panel must keep its slot until it settles')
    complete!({ canceled: false, filePaths: ['/private/late.md'] })
    complete = undefined
    await new Promise(resolve => setImmediate(resolve))
    assert.equal(f.latest().sessionId, replacement)
    assert.deepEqual(JSON.parse(f.field().props.fileNames), ['default.md'])
    await f.choose()
    assert.equal(presentations, 2, 'The replacement may open its own panel after the original settles')
    assert.equal(cancelCalls, 1)
  } finally {
    complete?.({ canceled: true, filePaths: [] })
  }
})

test('explicit stored file values restore privately only after accepted submission', { timeout: 20000 }, async t => {
  const f = await fixture(t, `exports.default=function Edit(){const[accept,setAccept]=React.useState(false);return React.createElement(Form,{actions:React.createElement(ActionPanel,null,React.createElement(Action.SubmitForm,{title:'Submit Files',onSubmit:()=>accept}),React.createElement(Action,{title:'Accept Submission',onAction:()=>setAccept(true)}))},React.createElement(Form.FilePicker,{id:'files',storeValue:true,defaultValue:['/private/default.md']}))}`, { chooseFiles: async () => ['/private/remembered.md'] })
  await f.choose(); assert.equal((await f.act('Submit Files')).succeeded, false); await f.open(); assert.deepEqual(JSON.parse(f.field().props.fileNames), ['default.md'])
  await f.choose(); const accepted = await f.act('Accept Submission'); assert.equal(accepted.succeeded, true, accepted.message)
  const saved = await f.act('Submit Files'); assert.equal(saved.succeeded, true, saved.message); await f.open()
  assert.deepEqual(JSON.parse(f.field().props.fileNames), ['remembered.md']); assert.equal(JSON.stringify(f.latest().root).includes('/private/'), false)
})
