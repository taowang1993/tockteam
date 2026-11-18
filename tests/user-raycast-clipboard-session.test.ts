import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { after, test, type TestContext } from 'node:test'
import { stop } from 'esbuild'
// @ts-expect-error First-party private runtime builder.
import { buildUserRaycast } from '../scripts/user-raycast-build.mjs'
import { UserRaycastInstall, type UserRaycastCandidate } from '../src/user-raycast-install.ts'
import { UserRaycastManager, type UserRaycastMessage, type UserRaycastOwner } from '../src/user-raycast-manager.ts'
import type { UserRaycastClipboardRequest } from '../src/user-raycast-clipboard.ts'
import type { UserRaycastClipboardWrite } from '../src/user-raycast-clipboard-write.ts'
import { observeSpawnedChildren, type CapturedChildRetirement } from './fixtures/user-raycast-child-retirement.ts'

type Providers = Readonly<{
  read?: (owner: UserRaycastOwner, request: UserRaycastClipboardRequest, current: () => boolean, signal: AbortSignal) => unknown
  copyText?: (owner: UserRaycastOwner, text: string, current: () => boolean) => void | Promise<void>
  write?: (owner: UserRaycastOwner, request: UserRaycastClipboardWrite, current: () => boolean) => void | Promise<void>
}>
type Factory = (owner: UserRaycastOwner, mode: 'view' | 'no-view' | 'menu-bar', candidate: UserRaycastCandidate, assetsPath: string) => Providers | undefined
type ViewNode = { type: string; props: Record<string, unknown>; children: Array<ViewNode | string> }
const nodes = (node: ViewNode): ViewNode[] => [node, ...node.children.flatMap(child => typeof child === 'string' ? [] : nodes(child))]
after(() => stop())

async function fixture(t: TestContext, clipboardForSession: Factory) {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-clipboard-session-'))
  const runtime = join(root, 'runtime'), source = join(root, 'source')
  const owner = Object.freeze({ webContentsId: 43 }), install = new UserRaycastInstall(join(root, 'installed'))
  const messages: UserRaycastMessage[] = [], errors: string[] = [], baseline: string[] = []
  const children = observeSpawnedChildren(t), retirements = new Set<CapturedChildRetirement>()
  const manager = new UserRaycastManager({
    install, runtime, nodePath: process.execPath, artifact: resolve('plugins/trusted-raycast/vendor/google-translate.tar'),
    onMessage: (_owner, message) => { messages.push(message) }, onError: (_owner, error) => { errors.push(error.message) },
    onSession: () => { if (manager.childPid) retirements.add(children.capture(manager.childPid)) },
    copyText: () => { baseline.push('copy') }, writeClipboard: () => { baseline.push('write') },
    clipboardRead: () => { baseline.push('read'); return 'Baseline Must Not Be Used' },
    ...{ clipboardForSession },
  })
  t.after(async () => {
    await manager.close()
    for (const receipt of retirements) receipt.assertRetired()
    rmSync(root, { recursive: true })
    assert.equal(existsSync(root), false)
  })
  await buildUserRaycast(runtime)
  mkdirSync(source); mkdirSync(join(source, 'assets'))
  writeFileSync(join(source, 'assets', 'scoped.txt'), 'Owned session asset')
  writeFileSync(join(source, 'package.json'), JSON.stringify({ name: 'clipboard-session-fixture', title: 'Clipboard Session Fixture', commands: [{ name: 'run', mode: 'view' }] }))
  writeFileSync(join(source, 'run.js'), `const React = require('react')
const { Detail, Action, ActionPanel, Clipboard } = require('@raycast/api')
exports.default = () => React.createElement(Detail, { markdown: 'Clipboard Session Fixture', actions: React.createElement(ActionPanel, null,
  React.createElement(Action, { title: 'Copy', onAction: async () => { await Clipboard.copy('Session Copy'); const value = await Clipboard.readText(); if (value !== 'Session Copy') throw Error('Scoped copy readback did not match') } }),
  React.createElement(Action, { title: 'Write', onAction: async () => { await Clipboard.copy({ text: 'Session Rich', html: '<b>Session Rich</b>' }); const value = await Clipboard.read(); if (value.text !== 'Session Rich' || value.html !== '<b>Session Rich</b>') throw Error('Scoped rich readback did not match') } }),
  React.createElement(Action, { title: 'Read', onAction: async () => { await Clipboard.readText() } })
) })`)
  const candidate = install.prepare(source, 'run'); install.approve(candidate.digest); install.enable()
  const latest = () => messages.findLast(message => message.type === 'ready' || message.type === 'patch')!
  const wait = async (predicate: () => boolean) => {
    const deadline = performance.now() + 5000
    while (!predicate() && errors.length === 0 && performance.now() < deadline) await new Promise(resolve => setTimeout(resolve, 5))
    assert.deepEqual(errors, []); assert.ok(predicate(), 'Expected an owned first-party clipboard response')
  }
  const invoke = async (title: string, succeeded: boolean) => {
    const frame = latest(), action = nodes(frame.root as ViewNode).find(node => node.type === 'raycast-action' && node.props.title === title)
    assert.ok(action)
    const eventId = String(action.props.actionEventId), start = messages.length
    manager.send(owner, { sessionId: frame.sessionId, revision: frame.revision, eventId, kind: 'action' })
    const find = () => messages.slice(start).find(message => message.type === 'outcome' && message.eventId === eventId && message.revision === frame.revision)
    await wait(() => find() !== undefined)
    assert.equal(find()!.succeeded, succeeded, find()!.message)
    return find()!
  }
  return { manager, owner, candidate, install, baseline, latest, wait, invoke }
}

test('clipboard providers bind the admitted owner and copied assets to the original command session', async t => {
  const contexts: Parameters<Factory>[] = [], calls: string[] = [], leases: Array<() => boolean> = []
  const f = await fixture(t, (...context) => {
    contexts.push(context)
    return {
      copyText: (owner, text, current) => { assert.deepEqual(owner, context[0]); assert.equal(current(), true); calls.push(text); leases.push(current) },
      write: (owner, request, current) => { assert.deepEqual(owner, context[0]); assert.equal(current(), true); assert.equal(request.kind, 'copy'); calls.push('rich'); leases.push(current) },
      read: (owner, request, current, signal) => { assert.deepEqual(owner, context[0]); assert.equal(current(), true); assert.equal(signal.aborted, false); return request.kind === 'text' ? 'Session Copy' : { text: 'Session Rich', html: '<b>Session Rich</b>' } },
    }
  })
  await f.manager.start(f.owner)
  assert.equal(contexts.length, 1, 'The original session must capture its clipboard providers')
  const [owner, mode, candidate, assetsPath] = contexts[0]!
  assert.deepEqual(owner, f.owner); assert.equal(mode, 'view')
  assert.equal(candidate.command, 'run'); assert.equal(candidate.digest, f.candidate.digest); assert.equal(candidate.mode, undefined)
  assert.equal(readFileSync(join(assetsPath, 'scoped.txt'), 'utf8'), 'Owned session asset')
  assert.notEqual(assetsPath, join(f.install.runtimeDir()!, 'assets'))
  await f.invoke('Copy', true); await f.invoke('Write', true)
  assert.deepEqual(calls, ['Session Copy', 'rich']); assert.deepEqual(f.baseline, [])
  await f.manager.closeOwner(f.owner)
  assert.ok(leases.length === 2 && leases.every(current => current() === false))
})

test('a configured unavailable clipboard session cannot fall back to generic providers', async t => {
  const f = await fixture(t, () => undefined)
  await f.manager.start(f.owner)
  assert.match((await f.invoke('Copy', false)).message!, /Copy is unavailable/)
  assert.match((await f.invoke('Write', false)).message!, /Clipboard write is unavailable/)
  assert.match((await f.invoke('Read', false)).message!, /Clipboard read is unavailable/)
  assert.deepEqual(f.baseline, [])
})

test('a partial clipboard session leaves its missing capabilities unavailable', async t => {
  const copies: string[] = []
  const f = await fixture(t, () => ({ copyText: (_owner, text) => { copies.push(text) } }))
  await f.manager.start(f.owner)
  assert.match((await f.invoke('Copy', false)).message!, /Clipboard read is unavailable/)
  assert.deepEqual(copies, ['Session Copy'])
  assert.match((await f.invoke('Write', false)).message!, /Clipboard write is unavailable/)
  assert.match((await f.invoke('Read', false)).message!, /Clipboard read is unavailable/)
  assert.deepEqual(f.baseline, [])
})

test('restarting a retired command captures fresh clipboard providers and revokes its original leases', async t => {
  const contexts: Parameters<Factory>[] = [], leases: Array<() => boolean> = []
  const f = await fixture(t, (...context) => {
    contexts.push(context)
    return { copyText: (_owner, _text, current) => { assert.equal(current(), true); leases.push(current) }, read: () => 'Session Copy' }
  })
  await f.manager.start(f.owner); await f.invoke('Copy', true)
  await f.manager.closeOwner(f.owner)
  await f.manager.start(f.owner)
  assert.equal(contexts.length, 2)
  assert.notEqual(contexts[0]![3], contexts[1]![3])
  assert.equal(leases[0]!(), false)
  await f.invoke('Copy', true)
  assert.deepEqual(f.baseline, [])
  await f.manager.closeOwner(f.owner)
  assert.ok(leases.every(current => current() === false))
})

for (const field of ['read', 'copyText', 'write'] as const) test(`invalid session ${field} is refused before a command starts`, async t => {
  const f = await fixture(t, () => ({ [field]: 'not a provider' }) as unknown as Providers)
  await assert.rejects(f.manager.start(f.owner), /Invalid Clipboard session provider/)
  assert.equal(f.manager.childPid, undefined)
  assert.deepEqual(f.baseline, [])
})
