import assert from 'node:assert/strict'
import childProcess, { type ChildProcess } from 'node:child_process'
import { appendFileSync, mkdtempSync, mkdirSync, writeFileSync } from 'node:fs'
import { syncBuiltinESMExports } from 'node:module'
import { Script } from 'node:vm'
import { tmpdir } from 'node:os'
import { basename, dirname, join, resolve } from 'node:path'
import { after, test, type TestContext } from 'node:test'
import { stop } from 'esbuild'
// @ts-expect-error First-party private runtime builder.
import { buildUserRaycast } from '../scripts/user-raycast-build.mjs'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import { UserRaycastManager, type UserRaycastMessage } from '../src/user-raycast-manager.ts'
import type { UserRaycastApplicationLookup } from '../src/user-raycast-contract.ts'
import type { UserRaycastClipboardRequest } from '../src/user-raycast-clipboard.ts'

type ClipboardLookup = (request: UserRaycastClipboardRequest, isCurrent: () => boolean, signal: AbortSignal) => unknown
type Lookup = (request: UserRaycastApplicationLookup, isCurrent: () => boolean, signal: AbortSignal) => unknown
const metadata = { name: 'Fake Application', path: '/private/Fake Application.app', localizedName: 'Fake Local Name', bundleId: 'com.example.FakeApplication' }
// Optional bookkeeping is confined to this fixture's bounded supervisor, not production code.
const supervisorLog = process.env.TOCKTEAM_LOOKUP_PROCESS_LOG
const originalSpawn = childProcess.spawn
const originalKill = process.kill
let ownedSpawnCount = 0
const recordProcess = (event: object): void => {
  if (!supervisorLog) return
  assert.equal(dirname(supervisorLog), tmpdir())
  appendFileSync(supervisorLog, `${JSON.stringify({ at: new Date().toISOString(), ...event })}\n`)
}
const recordDiagnostic = (event: object): void => {
  try { recordProcess({ type: 'diagnostic', tag: '[DEBUG-lookup-diagnostic]', ...event }) }
  catch { /* Diagnostic I/O must not change a tested call's result or error. */ }
}
if (supervisorLog) {
  childProcess.spawn = function (...args: unknown[]): ChildProcess {
    const executable = args[0], argv = Array.isArray(args[1]) ? args[1] : []
    const role = executable === process.execPath && typeof argv[0] === 'string' && argv[0].startsWith(`${tmpdir()}/`) && argv[0].endsWith('/child.mjs') ? 'extension'
      : typeof executable === 'string' && basename(executable) === 'esbuild' && typeof argv[0] === 'string' && /^--service=\d+\.\d+\.\d+$/.test(argv[0]) ? 'esbuild' : undefined
    assert.ok(role && ++ownedSpawnCount <= 15, 'Unexpected fixture subprocess; no launch permitted')
    const child = Reflect.apply(originalSpawn, childProcess, args) as ChildProcess
    child.once('spawn', () => recordProcess({ type: 'spawn', role, pid: child.pid, executable, argv }))
    child.once('close', (code, signal) => recordProcess({ type: 'close', role, pid: child.pid, code, signal }))
    return child
  } as typeof childProcess.spawn
  process.kill = function (...args: Parameters<typeof process.kill>): ReturnType<typeof process.kill> {
    try {
      const result = Reflect.apply(originalKill, process, args) as ReturnType<typeof process.kill>
      recordDiagnostic({ phase: 'existing-stop-request', target: args[0], signal: args[1] ?? 'SIGTERM', succeeded: true })
      return result
    } catch (error) {
      recordDiagnostic({ phase: 'existing-stop-request', target: args[0], signal: args[1] ?? 'SIGTERM', succeeded: false, code: (error as NodeJS.ErrnoException).code, message: String(error) })
      throw error
    }
  }
  syncBuiltinESMExports()
}
after(() => { stop(); process.kill = originalKill; childProcess.spawn = originalSpawn; syncBuiltinESMExports() })
async function fixture(t: TestContext, source: string, lookup: Lookup | false = request => request.kind === 'all' || request.kind === 'suitable' ? [metadata] : metadata, options: { mode?: 'view' | 'no-view'; esm?: boolean; clipboardRead?: ClipboardLookup | false } = {}) {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-application-lookup-')), runtime = join(root, 'runtime'), folder = join(root, 'command')
  const owner = { webContentsId: 31 }, install = new UserRaycastInstall(join(root, 'installed'))
  const messages: UserRaycastMessage[] = [], errors: string[] = [], requests: UserRaycastApplicationLookup[] = [], effects: string[] = [], clipboardRequests: UserRaycastClipboardRequest[] = []
  const manager = new UserRaycastManager({ install, runtime, nodePath: process.execPath, artifact: resolve('plugins/trusted-raycast/vendor/google-translate.tar'),
    onMessage: (_owner, message) => messages.push(message), onError: (_owner, error) => { errors.push(error.message); recordDiagnostic({ phase: 'manager-error', message: error.message }) },
    ...(lookup === false ? {} : { applicationLookup: async (actualOwner: { webContentsId: number }, request: UserRaycastApplicationLookup, isCurrent: () => boolean, signal: AbortSignal) => {
      assert.deepEqual(actualOwner, owner); assert.equal(isCurrent(), true); assert.equal(signal.aborted, false)
      requests.push({ ...request })
      // Supervised runs keep each real child observable by the native owned-tree journal.
      if (supervisorLog && requests.length === 1) await new Promise(resolve => setTimeout(resolve, 1500))
      return lookup(request, isCurrent, signal)
    } }),
    ...(options.clipboardRead ? { clipboardRead: async (actualOwner: { webContentsId: number }, request: UserRaycastClipboardRequest, isCurrent: () => boolean, signal: AbortSignal) => {
      assert.deepEqual(actualOwner, owner); assert.equal(isCurrent(), true); assert.equal(signal.aborted, false)
      clipboardRequests.push({ ...request })
      if (supervisorLog && clipboardRequests.length === 1) await new Promise(resolve => setTimeout(resolve, 1500))
      return (options.clipboardRead as ClipboardLookup)(request, isCurrent, signal)
    } } : {}),
    // A fake receipt only; never access the real clipboard, applications, files or browser.
    copyText: (_owner, text) => { effects.push(text) },
    openWebURL: async () => { throw Error('Native effects prohibited') }, openFile: async () => { throw Error('Native effects prohibited') }, openApplication: async () => { throw Error('Native effects prohibited') },
  })
  t.after(async () => {
    const started = performance.now()
    recordDiagnostic({ phase: 'manager-close-start', test: t.name, projection: messages.findLast(message => message.type === 'ready' || message.type === 'patch'), errors: errors.slice(-4), requests: requests.slice(-4) })
    try { await manager.close() }
    catch (error) {
      recordDiagnostic({ phase: 'manager-close-failed', elapsedMs: performance.now() - started, message: String(error), stack: error instanceof Error ? error.stack : undefined })
      throw error
    }
    recordDiagnostic({ phase: 'manager-close-completed', elapsedMs: performance.now() - started })
    t.diagnostic(`Fixture manager closed; data retained at ${root}. Native applications were not exercised. This callback does not certify process cleanup.`)
  })
  await buildUserRaycast(runtime); mkdirSync(folder)
  writeFileSync(join(folder, 'package.json'), JSON.stringify({ name: 'application-lookup-fixture', title: 'Offline Application Reads', ...(options.esm ? { type: 'module' } : {}), commands: [{ name: 'run', mode: options.mode ?? 'view' }] }))
  const code = `${options.esm ? "import React from 'react'; import * as api from '@raycast/api';" : "const React=require('react');const api=require('@raycast/api');"}global.fetch=()=>{throw Error('Network prohibited')};const expected=${JSON.stringify(metadata)};\n${source}`
  if (!options.esm) new Script(code, { filename: 'first-party-application-lookup.js' })
  writeFileSync(join(folder, 'run.js'), code)
  const selected = install.prepare(folder, 'run'); install.approve(selected.digest); install.enable()
  recordDiagnostic({ phase: 'manager-start-begin' })
  try { await manager.start(owner) }
  catch (error) { recordDiagnostic({ phase: 'manager-start-failed', message: String(error) }); throw error }
  recordDiagnostic({ phase: 'manager-start-completed' })
  const latest = () => messages.findLast(message => message.type === 'ready' || message.type === 'patch')!
  const wait = async (check: () => boolean, expectedError?: RegExp) => {
    const end = performance.now() + 4000
    while (!check() && (!errors.length || expectedError) && performance.now() < end) await new Promise(resolve => setTimeout(resolve, 5))
    try {
      if (!expectedError) assert.deepEqual(errors, []); else for (const error of errors) assert.match(error, expectedError)
      assert.ok(check(), `Expected application-read state; actual ${JSON.stringify(messages)}`)
    } catch (error) {
      recordDiagnostic({ phase: 'lookup-wait-failed', message: String(error), stack: error instanceof Error ? error.stack : undefined })
      throw error
    }
  }
  return { manager, owner, messages, errors, requests, effects, clipboardRequests, latest, wait }
}

const clipboardContent = { text: 'Private Clipboard 字', html: '<script>Inert Fixture</script>', file: '/private/Clipboard Fixture.md' }
const clipboardProvider: ClipboardLookup = request => request.kind === 'content' ? { ...clipboardContent } : clipboardContent.text
const detailHas = (root: unknown, text: string): boolean => JSON.stringify(root).includes(JSON.stringify(text))
const assertClipboardPrivate = (messages: UserRaycastMessage[]): void => {
  for (const message of messages) for (const value of Object.values(clipboardContent)) assert.equal(JSON.stringify(message).includes(value), false)
}

test('a real ESM child can await clipboard content and text before its first view', async t => {
  const source = `let status='Waiting';try{const content=await api.Clipboard.read();const text=await api.Clipboard.readText({offset:0});
    if(JSON.stringify(content)!==${JSON.stringify(JSON.stringify(clipboardContent))}||text!==${JSON.stringify(clipboardContent.text)})throw Error('Clipboard data changed');
    status='Clipboard Startup Accepted';}catch(error){status=error.message}export default function Root(){return React.createElement(api.Detail,{markdown:status})}`
  const f = await fixture(t, source, false, { esm: true, clipboardRead: clipboardProvider })
  await f.wait(() => detailHas(f.latest().root, 'Clipboard Startup Accepted'))
  assert.deepEqual(f.clipboardRequests, [{ kind: 'content' }, { kind: 'text' }]); assert.deepEqual(f.effects, []); assertClipboardPrivate(f.messages)
})

test('a real view action reads clipboard data and still owns its separate fake mutation receipt', async t => {
  const f = await fixture(t, `exports.default=function Root(){const[status,setStatus]=React.useState('Ready');return React.createElement(api.Detail,{markdown:status,actions:
    React.createElement(api.ActionPanel,null,React.createElement(api.Action,{title:'Read Clipboard',onAction:async()=>{
      const content=await api.Clipboard.read();const text=await api.Clipboard.readText();
      if(JSON.stringify(content)!==${JSON.stringify(JSON.stringify(clipboardContent))}||text!==${JSON.stringify(clipboardContent.text)})throw Error('Clipboard data changed');
      await api.Clipboard.copy('Clipboard Action Accepted');setStatus('Clipboard Action Accepted');
    }}))})}`, false, { clipboardRead: clipboardProvider })
  const projection = f.latest(), find = (value: unknown): string | undefined => {
    if (!value || typeof value !== 'object') return
    const node = value as { props?: { title?: string; actionEventId?: string }; children?: unknown[] }
    if (node.props?.title === 'Read Clipboard') return node.props.actionEventId
    return node.children?.map(find).find(Boolean)
  }
  const eventId = find(projection.root); assert.ok(eventId)
  f.manager.send(f.owner, { sessionId: projection.sessionId, revision: projection.revision, kind: 'action', eventId })
  await f.wait(() => f.messages.some(message => message.type === 'outcome' && message.eventId === eventId))
  assert.equal(f.messages.find(message => message.type === 'outcome')?.succeeded, true)
  assert.deepEqual(f.effects, ['Clipboard Action Accepted']); assert.deepEqual(f.clipboardRequests, [{ kind: 'content' }, { kind: 'text' }]); assertClipboardPrivate(f.messages)
})

test('a real no-view command reads clipboard data at startup and during its owned run', async t => {
  const f = await fixture(t, `const first=await api.Clipboard.read();const text=await api.Clipboard.readText();
    if(JSON.stringify(first)!==${JSON.stringify(JSON.stringify(clipboardContent))}||text!==${JSON.stringify(clipboardContent.text)})throw Error('Startup Clipboard data changed');
    export default async function Run(){const next=await api.Clipboard.readText();const content=await api.Clipboard.read();
      if(JSON.stringify(content)!==JSON.stringify(first)||next!==text)throw Error('Clipboard run data changed');await api.Clipboard.copy('Clipboard No-View Accepted')}`,
    false, { esm: true, mode: 'no-view', clipboardRead: clipboardProvider })
  await f.wait(() => f.messages.some(message => message.type === 'outcome' && message.eventId === 'run'))
  assert.equal(f.messages.find(message => message.type === 'outcome')?.succeeded, true)
  assert.deepEqual(f.effects, ['Clipboard No-View Accepted'])
  assert.deepEqual(f.clipboardRequests, [{ kind: 'content' }, { kind: 'text' }, { kind: 'text' }, { kind: 'content' }]); assertClipboardPrivate(f.messages)
})

for (const [label, provider, expected] of [
  ['unavailable', false, 'Clipboard read is unavailable'],
  ['refusing', () => { throw Error('Fixture Clipboard Refused') }, 'Fixture Clipboard Refused'],
  ['malformed', () => ({ text: 'Private', html: 1 }), 'Clipboard read returned invalid or oversized results'],
] as const) test(`a real child receives ${label} clipboard failures without a successful read`, async t => {
  const f = await fixture(t, `exports.default=function Root(){const[status,setStatus]=React.useState('Waiting');React.useEffect(()=>{
    void api.Clipboard.read().then(()=>setStatus('Unexpected Success'),error=>setStatus(error.message));
  },[]);return React.createElement(api.Detail,{markdown:status})}`, false, { clipboardRead: provider })
  await f.wait(() => detailHas(f.latest().root, expected))
  if (supervisorLog && label === 'unavailable') await new Promise(resolve => setTimeout(resolve, 1500))
  assert.deepEqual(f.effects, []); assertClipboardPrivate(f.messages)
})

test('closing a real child aborts its pending clipboard read and suppresses late private data', async t => {
  let signal: AbortSignal | undefined, current: (() => boolean) | undefined, release: ((value: unknown) => void) | undefined
  const f = await fixture(t, `exports.default=function Root(){React.useEffect(()=>{void api.Clipboard.read().catch(()=>{})},[]);return React.createElement(api.Detail,{markdown:'Waiting'})}`,
    false, { clipboardRead: (_request, owned, abort) => new Promise(resolve => { signal = abort; current = owned; release = resolve }) })
  await f.wait(() => signal !== undefined)
  assert.equal(signal!.aborted, false); assert.equal(current!(), true)
  await f.manager.closeOwner(f.owner); assert.equal(signal!.aborted, true); assert.equal(current!(), false)
  release!({ ...clipboardContent }); await new Promise(resolve => setImmediate(resolve))
  assert.deepEqual(f.errors, []); assert.deepEqual(f.effects, []); assertClipboardPrivate(f.messages)
})

test('approved view commands receive all application lookups without a mutation or renderer metadata', async t => {
  const f = await fixture(t, `exports.default=function Root(){const[report,setReport]=React.useState('Waiting');React.useEffect(()=>{void(async()=>{
    const all=await api.getApplications();if(JSON.stringify(all)!==JSON.stringify([expected]))throw Error('Installed metadata changed');
    all[0].name='Caller Changed';
    const suitable=await api.getApplications(Buffer.from('/private/Document #1.txt'));
    const chosen=await api.getDefaultApplication(new URL('file:///private/Document%20%231.txt'));
    const frontmost=await api.getFrontmostApplication();
    if(JSON.stringify(suitable)!==JSON.stringify([expected])||JSON.stringify(chosen)!==JSON.stringify(expected)||JSON.stringify(frontmost)!==JSON.stringify(expected))throw Error('Read result changed');
    setReport('Lookups Accepted');
  })().catch(error=>setReport(error.message))},[]);return React.createElement(api.Detail,{markdown:report})};`)
  await f.wait(() => (f.latest().root as { children: Array<{ props: { markdown?: string } }> }).children.some(node => node.props.markdown === 'Lookups Accepted'))
  assert.deepEqual(f.requests, [{ kind: 'all' }, { kind: 'suitable', path: '/private/Document #1.txt' }, { kind: 'default', path: '/private/Document #1.txt' }, { kind: 'frontmost' }])
  assert.deepEqual(f.effects, [])
  for (const message of f.messages) { assert.equal(JSON.stringify(message).includes(metadata.path), false); assert.equal(JSON.stringify(message).includes(metadata.bundleId), false) }
})

test('approved ESM modules can await an application read before rendering their first view', async t => {
  const f = await fixture(t, `const applications=await api.getApplications();
    if(JSON.stringify(applications)!==JSON.stringify([expected]))throw Error('Startup metadata changed');
    export default function Root(){return React.createElement(api.Detail,{markdown:'Startup Reads Accepted'})}`,
    undefined, { esm: true })
  await f.wait(() => (f.latest().root as { children: Array<{ props: { markdown?: string } }> }).children.some(node => node.props.markdown === 'Startup Reads Accepted'))
  assert.deepEqual(f.requests, [{ kind: 'all' }]); assert.deepEqual(f.effects, [])
  for (const message of f.messages) assert.equal(JSON.stringify(message).includes(metadata.path), false)
})

test('no-view reads work at module startup and leave the one fake native action available', async t => {
  const f = await fixture(t, `const applications=await api.getApplications();
    if(JSON.stringify(applications)!==JSON.stringify([expected]))throw Error('Startup metadata changed');
    export default async function Run(){
      const suitable=await api.getApplications('/private/Document.txt');
      const chosen=await api.getDefaultApplication('/private/Document.txt');
      const frontmost=await api.getFrontmostApplication();
      if(JSON.stringify(suitable)!==JSON.stringify([expected])||JSON.stringify(chosen)!==JSON.stringify(expected)||JSON.stringify(frontmost)!==JSON.stringify(expected))throw Error('Read metadata changed');
      await api.Clipboard.copy('No-View Reads Accepted');
    }`, undefined, { esm: true, mode: 'no-view' })
  await f.wait(() => f.messages.some(message => message.type === 'outcome' && message.eventId === 'run'))
  assert.equal(f.messages.find(message => message.type === 'outcome')?.succeeded, true)
  assert.deepEqual(f.requests, [{ kind: 'all' }, { kind: 'suitable', path: '/private/Document.txt' }, { kind: 'default', path: '/private/Document.txt' }, { kind: 'frontmost' }])
  assert.deepEqual(f.effects, ['No-View Reads Accepted'])
  for (const message of f.messages) assert.equal(JSON.stringify(message).includes(metadata.path), false)
})

for (const [label, lookup, expected] of [
  ['unavailable', false, 'Application lookup is unavailable'],
  ['refusing', () => { throw Error('Fixture provider refused') }, 'Fixture provider refused'],
  ['malformed', () => [{ ...metadata, path: 'relative.app' }], 'Application lookup returned invalid or oversized results'],
] as const) test(`a real child receives a private ${label} failure instead of fabricated application success`, async t => {
  const f = await fixture(t, `exports.default=function Root(){const[report,setReport]=React.useState('Waiting');React.useEffect(()=>{
    void api.getApplications().then(()=>setReport('Unexpected Success'),error=>setReport(error.message));
  },[]);return React.createElement(api.Detail,{markdown:report})}`, lookup)
  await f.wait(() => (f.latest().root as { children: Array<{ props: { markdown?: string } }> }).children.some(node => node.props.markdown === expected))
  if (supervisorLog && label === 'unavailable') await new Promise(resolve => setTimeout(resolve, 1500))
  assert.deepEqual(f.effects, [])
})

test('closing a real child aborts its pending read and suppresses late host data', async t => {
  let signal: AbortSignal | undefined, current: (() => boolean) | undefined, release: ((value: unknown) => void) | undefined
  const f = await fixture(t, `exports.default=function Root(){React.useEffect(()=>{void api.getApplications().catch(()=>{})},[]);return React.createElement(api.Detail,{markdown:'Waiting'})}`,
    (_request, isCurrent, abortSignal) => new Promise(resolve => { signal = abortSignal; current = isCurrent; release = resolve }))
  await f.wait(() => signal !== undefined)
  assert.equal(signal!.aborted, false); assert.equal(current!(), true)
  await f.manager.closeOwner(f.owner)
  assert.equal(signal!.aborted, true); assert.equal(current!(), false)
  release!([metadata]); await new Promise(resolve => setImmediate(resolve))
  assert.deepEqual(f.errors, []); assert.deepEqual(f.effects, [])
  for (const message of f.messages) assert.equal(JSON.stringify(message).includes(metadata.path), false)
})
