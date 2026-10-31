import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { Script } from 'node:vm'
import { after, test, type TestContext } from 'node:test'
import { stop } from 'esbuild'
// @ts-expect-error First-party private build helper is JavaScript.
import { buildUserRaycast } from '../scripts/user-raycast-build.mjs'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import { UserRaycastManager, type UserRaycastMessage, type UserRaycastOwner } from '../src/user-raycast-manager.ts'
import { observeSpawnedChildren, type CapturedChildRetirement } from './fixtures/user-raycast-child-retirement.ts'

type Node = { type: string; props: Record<string, unknown>; children: Array<Node | string> }
const nodes = (node: Node): Node[] => [node, ...node.children.flatMap(child => typeof child === 'string' ? [] : nodes(child))]
const waitFor = async (check: () => boolean, label: string): Promise<void> => {
  const until = performance.now() + 3000
  while (!check() && performance.now() < until) await new Promise(resolve => setTimeout(resolve, 5))
  assert.ok(check(), label)
}
after(() => stop())

async function fixture(t: TestContext, source: string, openWebURL?: (owner: UserRaycastOwner, url: string) => Promise<void> | void) {
  const processes = observeSpawnedChildren(t), retirements = new Map<number, CapturedChildRetirement>()
  const root = mkdtempSync(join(tmpdir(), 'tockteam-raycast-markdown-links-child-')), folder = join(root, 'source'), runtime = join(root, 'runtime')
  const install = new UserRaycastInstall(join(root, 'installed')), owner = { webContentsId: 51 }
  const messages: UserRaycastMessage[] = [], errors: string[] = [], groups = new Set<number>()
  const manager = new UserRaycastManager({ install, runtime, nodePath: process.execPath, artifact: resolve('plugins/trusted-raycast/vendor/google-translate.tar'),
    ...(openWebURL ? { openWebURL } : {}), onMessage: (_owner, message) => { rememberChild(); messages.push(message) }, onError: (_owner, error) => errors.push(error.message) })
  const rememberChild = () => { const pid = manager.childPid; if (pid) { groups.add(pid); if (!retirements.has(pid)) retirements.set(pid, processes.capture(pid)) } }
  t.after(async () => {
    try { await manager.close(); for (const pid of groups) { const child = retirements.get(pid); assert.ok(child); child.assertRetired({ group: true }) } t.diagnostic(`Stopped Markdown-link fixture process groups: ${[...groups].join(', ')}`) }
    finally { rmSync(root, { recursive: true, force: true }); t.diagnostic(`Removed Markdown-link fixture root: ${root}`) }
  })
  await buildUserRaycast(runtime); mkdirSync(folder)
  writeFileSync(join(folder, 'package.json'), JSON.stringify({ name: 'markdown-link-child', title: 'Markdown Link Child', commands: [{ name: 'show', mode: 'view' }] }))
  const commandSource = `global.fetch=()=>{throw Error('Network prohibited')};const React=require('react');const{Detail,List,Action,ActionPanel,useNavigation}=require('@raycast/api');\n${source}`
  new Script(commandSource, { filename: 'markdown-links.js' })
  writeFileSync(join(folder, 'show.js'), commandSource)
  const chosen = install.prepare(folder, 'show'); install.approve(chosen.digest); install.enable()
  const opening = manager.start(owner); rememberChild(); await opening
  assert.deepEqual(errors, [])
  const latest = () => messages.findLast(message => message.type === 'ready' || message.type === 'patch')!
  const links = (frame = latest()): Node[] => nodes(frame.root as Node).filter(node => node.type === 'raycast-detail-markdown-link')
  const invoke = async (node: Node, frame = latest()) => {
    const from = messages.length
    await manager.send(owner, { kind: 'action', revision: frame.revision, eventId: String(node.props.actionEventId), sessionId: frame.sessionId })
    return { frame, from, eventId: String(node.props.actionEventId) }
  }
  const outcome = async (run: Awaited<ReturnType<typeof invoke>>, succeeded: boolean) => {
    await waitFor(() => messages.slice(run.from).some(message => message.type === 'outcome' && message.eventId === run.eventId && message.revision === run.frame.revision), 'Missing Markdown-link action acknowledgement')
    const result = messages.findLast(message => message.type === 'outcome' && message.eventId === run.eventId && message.revision === run.frame.revision)!
    assert.equal(result.type === 'outcome' && result.succeeded, succeeded, result.type === 'outcome' ? result.message : '')
    return result
  }
  return { errors, install, latest, links, manager, messages, outcome, owner, invoke }
}

test('Detail and List.Item.Detail project source-ordered Markdown web links as inert owned actions', { timeout: 15000 }, async t => {
  const calls: string[] = []; let rejectNext = true
  const markdown = (target: string): string => [
    `Inline [guide](${target}) and duplicate [guide again](${target}).`,
    'Reference [handbook][docs] and autolink <https://example.invalid/autolink>.',
    '',
    '[docs]: https://example.invalid/reference',
    '[unsafe](javascript:alert(1)) [credentials](https://user:secret@example.invalid/)',
    `[control](https://example.invalid/a${String.fromCharCode(1)}b) [long](https://example.invalid/${'x'.repeat(4096)})`,
  ].join('\n')
  const initial = markdown('HTTP://EXAMPLE.INVALID:80/current')
  const f = await fixture(t, `exports.default=()=>{const[target,setTarget]=React.useState('HTTP://EXAMPLE.INVALID:80/current');const[tick,setTick]=React.useState(0);const body=${JSON.stringify(markdown('HTTP://EXAMPLE.INVALID:80/current'))}.replace('HTTP://EXAMPLE.INVALID:80/current',target);return React.createElement(React.Fragment,null,
    React.createElement(Detail,{markdown:body,actions:React.createElement(ActionPanel,null,React.createElement(Action,{title:'Unrelated Refresh',onAction:()=>setTick(value=>value+1)}),React.createElement(Action,{title:'Change Destination',onAction:()=>setTarget('https://changed.example.invalid/new')}))}),
    React.createElement(List,{isShowingDetail:true,selectedItemId:'selected'},React.createElement(List.Item,{id:'selected',title:'Refresh '+tick,detail:React.createElement(List.Item.Detail,{markdown:'Selected <http://example.invalid/selected>'})})))}`, async (_owner, url) => { calls.push(url); if (rejectNext) { rejectNext = false; throw Error('Fixture browser rejected') } })
  const ready = f.latest(), projected = f.links(ready)
  assert.equal(projected.length, 5, 'Only inline, duplicate, reference, autolink and selected-detail web occurrences receive handles')
  assert.deepEqual(projected.map(link => link.props.index), [0, 1, 2, 3, 0], 'Occurrence indices are local to each parsed Markdown block')
  for (const link of projected) {
    assert.deepEqual(Object.keys(link.props).sort(), ['actionEventId', 'index'])
    assert.match(String(link.props.actionEventId), /^action-\d+$/u)
    assert.equal(link.children.length, 0)
  }
  assert.equal(new Set(projected.map(link => link.props.actionEventId)).size, projected.length, 'Every link occurrence has a distinct action handle')
  const details = nodes(ready.root as Node).filter(node => node.type === 'raycast-detail')
  assert.ok(details.some(detail => detail.props.markdown === initial), 'The original Markdown stays intact in the child projection')
  assert.ok(initial.includes('javascript:') && initial.includes('user:secret@') && initial.includes(String.fromCharCode(1)) && initial.includes('x'.repeat(4096)), 'Invalid web destinations remain in the original Markdown for inert display')
  assert.ok(details.some(detail => detail.props.markdown === 'Selected <http://example.invalid/selected>'), 'The selected List.Item.Detail alias uses the same link projector')
  assert.ok(projected.every(link => !['href', 'url', 'target'].some(key => Object.hasOwn(link.props, key))), 'Link destinations are absent from the active child packet')
  assert.deepEqual(calls, [], 'Startup does not open any browser destination')

  const first = projected[0]!, failed = await f.invoke(first, ready)
  await f.outcome(failed, false)
  assert.deepEqual(calls, ['http://example.invalid/current'], 'The Host adapter receives only the normalized, source-bound destination after acceptance')
  const retried = await f.invoke(first, ready); await f.outcome(retried, true)
  assert.deepEqual(calls, ['http://example.invalid/current', 'http://example.invalid/current'], 'A failed open can be retried without changing its source destination')
  for (const link of projected.slice(1)) await f.outcome(await f.invoke(link, ready), true)
  const priorCalls = ['http://example.invalid/current', 'http://example.invalid/current', 'http://example.invalid/current', 'https://example.invalid/reference', 'https://example.invalid/autolink', 'http://example.invalid/selected']
  assert.deepEqual(calls, priorCalls, 'Each duplicate, reference, autolink and selected-detail occurrence owns its exact destination')

  const refreshAction = nodes(ready.root as Node).find(node => node.type === 'raycast-action' && node.props.title === 'Unrelated Refresh')!
  const refresh = await f.invoke(refreshAction, ready); await f.outcome(refresh, true)
  await waitFor(() => f.latest().revision > ready.revision, 'Unrelated callback did not publish a patch')
  const refreshed = f.links()
  assert.deepEqual(refreshed.map(link => link.props.actionEventId), projected.map(link => link.props.actionEventId), 'Same occurrence and URL retain their handles across unrelated patches')

  const changeAction = nodes(f.latest().root as Node).find(node => node.type === 'raycast-action' && node.props.title === 'Change Destination')!
  const beforeChange = f.latest(), change = await f.invoke(changeAction, beforeChange); await f.outcome(change, true)
  await waitFor(() => f.latest().revision > beforeChange.revision, 'Changed link destination did not publish a patch')
  const changed = f.links()[0]!
  assert.notEqual(changed.props.actionEventId, first.props.actionEventId, 'A changed target receives a fresh link handle')
  assert.throws(() => f.manager.send(f.owner, { kind: 'action', revision: ready.revision, eventId: String(first.props.actionEventId), sessionId: ready.sessionId }), /stale/)
  assert.throws(() => f.manager.send(f.owner, { kind: 'action', revision: f.latest().revision, eventId: String(first.props.actionEventId), sessionId: ready.sessionId }), /stale/)
  const opened = await f.invoke(changed, f.latest()); await f.outcome(opened, true)
  assert.deepEqual(calls, [...priorCalls, 'https://changed.example.invalid/new'])
})

test('Markdown link handles follow navigation and retire when the owner closes', { timeout: 15000 }, async t => {
  const calls: string[] = []
  const f = await fixture(t, `function Child(){const navigation=useNavigation();return React.createElement(Detail,{markdown:'Child [link](https://example.invalid/child)',actions:React.createElement(ActionPanel,null,React.createElement(Action,{title:'Pop Detail',onAction:navigation.pop}))})}exports.default=()=>{const navigation=useNavigation();return React.createElement(Detail,{markdown:'Root [link](https://example.invalid/root)',actions:React.createElement(ActionPanel,null,React.createElement(Action,{title:'Push Detail',onAction:()=>navigation.push(React.createElement(Child))}))})}`, async (_owner, url) => { calls.push(url) })
  const root = f.latest(), rootLink = f.links(root)[0]!, push = nodes(root.root as Node).find(node => node.type === 'raycast-action' && node.props.title === 'Push Detail')!
  await f.outcome(await f.invoke(push, root), true)
  const child = f.latest(); assert.ok(child.revision > root.revision); assert.ok(f.links(child).length)
  assert.throws(() => f.manager.send(f.owner, { kind: 'action', revision: root.revision, eventId: String(rootLink.props.actionEventId), sessionId: root.sessionId }), /stale/)
  assert.throws(() => f.manager.send(f.owner, { kind: 'action', revision: child.revision, eventId: String(rootLink.props.actionEventId), sessionId: root.sessionId }), /stale/)
  assert.deepEqual(calls, [], 'A link from the suspended navigation screen cannot open')
  const pop = nodes(child.root as Node).find(node => node.type === 'raycast-action' && node.props.title === 'Pop Detail')!
  await f.outcome(await f.invoke(pop, child), true)
  assert.ok(f.links().some(link => link.props.index === 0))
  assert.equal(f.links()[0]!.props.actionEventId, rootLink.props.actionEventId, 'The mounted source retains its original handle when popped back')
  await f.outcome(await f.invoke(f.links()[0]!), true)
  assert.deepEqual(calls, ['https://example.invalid/root'])

  await f.manager.closeOwner(f.owner)
  const reopening = f.manager.start(f.owner); if (f.manager.childPid) assert.ok(f.manager.childPid)
  await reopening
  const reopened = f.latest(); assert.notEqual(reopened.sessionId, root.sessionId, 'Reopening creates a new owner session')
  assert.throws(() => f.manager.send(f.owner, { kind: 'action', revision: reopened.revision, eventId: String(rootLink.props.actionEventId), sessionId: root.sessionId }), /stale/)
  assert.deepEqual(calls, ['https://example.invalid/root'])
})

test('Markdown web-link actions share the existing exact 256-action ceiling', { timeout: 15000 }, async t => {
  const markdown = '[Link](https://example.invalid) '.repeat(256)
  const accepted = await fixture(t, `exports.default=()=>React.createElement(Detail,{markdown:${JSON.stringify(markdown)}})`)
  assert.equal(accepted.links().length, 256)
  await accepted.manager.close()
  await assert.rejects(fixture(t, `exports.default=()=>React.createElement(Detail,{markdown:${JSON.stringify(markdown + '[Extra](https://example.invalid)')}})`), /Markdown exceeds the link limit/)
  await assert.rejects(fixture(t, `exports.default=()=>React.createElement(Detail,{markdown:${JSON.stringify(markdown)},actions:React.createElement(ActionPanel,null,React.createElement(Action,{title:'Overflow',onAction:()=>{}}))})`), /Invalid extension projection/)
})

test('closing the owner drops a pending Markdown-link browser acknowledgement', { timeout: 15000 }, async t => {
  const calls: string[] = []; let release!: () => void
  const held = new Promise<void>(resolve => { release = resolve }); t.after(() => release())
  const f = await fixture(t, `exports.default=()=>React.createElement(Detail,{markdown:'[link](https://example.invalid/pending)'})`, async (_owner, url) => { calls.push(url); await held })
  const ready = f.latest(), link = f.links(ready)[0]!; await f.invoke(link, ready); await waitFor(() => calls.length === 1, 'The pending adapter was not called')
  await f.manager.closeOwner(f.owner); const messageCount = f.messages.length
  release(); await new Promise(resolve => setImmediate(resolve))
  assert.equal(f.messages.length, messageCount, 'A late browser acknowledgement cannot revive a closed owner')
  assert.equal(f.messages.some(message => message.type === 'outcome' && message.eventId === String(link.props.actionEventId)), false)
  assert.deepEqual(calls, ['https://example.invalid/pending'])
})
