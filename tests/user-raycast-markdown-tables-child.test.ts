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
const artifact = resolve('plugins/trusted-raycast/vendor/google-translate.tar')
const waitFor = async (check: () => boolean, label: string): Promise<void> => {
  const deadline = performance.now() + 3000
  while (!check() && performance.now() < deadline) await new Promise(resolve => setTimeout(resolve, 5))
  assert.ok(check(), label)
}
after(() => stop())

async function fixture(t: TestContext, source: string, openWebURL?: (owner: UserRaycastOwner, url: string) => Promise<void> | void) {
  const processes = observeSpawnedChildren(t), retirements = new Map<number, CapturedChildRetirement>()
  const root = mkdtempSync(join(tmpdir(), 'tockteam-raycast-markdown-tables-child-')), folder = join(root, 'source'), runtime = join(root, 'runtime')
  const install = new UserRaycastInstall(join(root, 'installed')), owner = { webContentsId: 81 }
  const messages: UserRaycastMessage[] = [], errors: string[] = [], groups = new Set<number>()
  const manager = new UserRaycastManager({ install, runtime, nodePath: process.execPath, artifact, ...(openWebURL ? { openWebURL } : {}),
    onMessage: (_owner, message) => { rememberChild(); messages.push(message) }, onError: (_owner, error) => errors.push(error.message) })
  const rememberChild = () => { const pid = manager.childPid; if (pid) { groups.add(pid); retirements.set(pid, processes.capture(pid)) } }
  t.after(async () => {
    try { await manager.close(); for (const pid of groups) { const child = retirements.get(pid); assert.ok(child); child.assertRetired({ group: true }) } t.diagnostic(`Stopped Markdown-table child groups: ${[...groups].join(', ')}`) }
    finally { rmSync(root, { recursive: true, force: true }); t.diagnostic(`Removed Markdown-table child root: ${root}`) }
  })
  await buildUserRaycast(runtime); mkdirSync(folder)
  writeFileSync(join(folder, 'package.json'), JSON.stringify({ name: 'markdown-table-child', title: 'Markdown Table Child', commands: [{ name: 'show', mode: 'view' }] }))
  const commandSource = `global.fetch=()=>{throw Error('Network prohibited')};const React=require('react');const{Detail,List,Action,ActionPanel}=require('@raycast/api');\n${source}`
  new Script(commandSource, { filename: 'markdown-table.js' }); writeFileSync(join(folder, 'show.js'), commandSource)
  const chosen = install.prepare(folder, 'show'); install.approve(chosen.digest); install.enable()
  const startup = manager.start(owner); rememberChild(); await startup
  assert.deepEqual(errors, [])
  const latest = () => messages.findLast(message => message.type === 'ready' || message.type === 'patch')!
  const links = (frame = latest()): Node[] => nodes(frame.root as Node).filter(node => node.type === 'raycast-detail-markdown-link')
  const invoke = async (node: Node, frame = latest()) => {
    const from = messages.length
    await manager.send(owner, { kind: 'action', revision: frame.revision, eventId: String(node.props.actionEventId), sessionId: frame.sessionId })
    return { eventId: String(node.props.actionEventId), frame, from }
  }
  const outcome = async (run: Awaited<ReturnType<typeof invoke>>, succeeded = true) => {
    await waitFor(() => messages.slice(run.from).some(message => message.type === 'outcome' && message.eventId === run.eventId && message.revision === run.frame.revision), 'Missing Markdown-table action acknowledgement')
    const value = messages.findLast(message => message.type === 'outcome' && message.eventId === run.eventId && message.revision === run.frame.revision)!
    assert.equal(value.type === 'outcome' && value.succeeded, succeeded, value.type === 'outcome' ? value.message : '')
    return value
  }
  return { errors, latest, links, manager, messages, outcome, owner, invoke }
}

test('Detail and List.Item.Detail keep table links source-ordered and click-only', { timeout: 20000 }, async t => {
  const calls: string[] = []
  const markdown = [
    'Before [paragraph](https://example.test/before).',
    '',
    '| [Header](https://example.test/header) | Notes |',
    '| --- | --- |',
    '| [Inline](https://example.test/inline) | [Reference][docs] |',
    '| [Ragged](https://example.test/ragged) |',
    '| Empty | [Cell](https://example.test/cell) <https://example.test/autolink> | [Surplus](https://example.test/surplus) |',
    '',
    '[docs]: https://example.test/reference',
    '',
    'After [paragraph](https://example.test/after).',
  ].join('\n')
  const replacement = 'Changed [table cell](https://example.test/changed).'
  const f = await fixture(t, `exports.default=()=>{const[content,setContent]=React.useState(${JSON.stringify(markdown)});const[selection,setSelection]=React.useState('first');return React.createElement(React.Fragment,null,
    React.createElement(Detail,{markdown:content,actions:React.createElement(ActionPanel,null,React.createElement(Action,{title:'Change Markdown',onAction:()=>setContent(${JSON.stringify(replacement)})}))}),
    React.createElement(List,{isShowingDetail:true,selectedItemId:selection,onSelectionChange:setSelection},React.createElement(List.Item,{id:'first',title:'First',detail:React.createElement(List.Item.Detail,{markdown:'| Item | Link |\\n| --- | --- |\\n| First | [Open](https://example.test/first) |'})}),React.createElement(List.Item,{id:'second',title:'Second',detail:React.createElement(List.Item.Detail,{markdown:'| Item | Link |\\n| --- | --- |\\n| Second | [Open](https://example.test/second) |'})})))}`, async (_owner, url) => { calls.push(url) })
  const ready = f.latest(), all = f.links(ready), detailNodes = nodes(ready.root as Node).filter(node => node.type === 'raycast-detail')
  assert.equal(detailNodes[0]!.props.markdown, markdown, 'The table source and surrounding paragraphs are preserved')
  const mainLinks = detailNodes[0]!.children.filter((node): node is Node => typeof node !== 'string' && node.type === 'raycast-detail-markdown-link')
  assert.equal(mainLinks.length, 8, 'Eight visible web links include paragraph, header, body, reference, autolinks and after-paragraph links; surplus-cell link is omitted')
  assert.deepEqual(mainLinks.map(link => link.props.index), [0, 1, 2, 3, 4, 5, 6, 7])
  assert.equal(all.length, 10, 'The two selected-row Details each own their single Markdown link')
  assert.ok(all.every(link => link.children.length === 0 && Object.keys(link.props).sort().join(',') === 'actionEventId,index'))
  assert.equal(new Set(all.map(link => link.props.actionEventId)).size, all.length, 'Every visible occurrence has a unique action handle')
  assert.ok(!mainLinks.some(link => link.props.index === 8), 'The surplus cell beyond the two-column header receives no handle')
  assert.deepEqual(calls, [], 'Startup never opens a table destination')

  const bodyLink = mainLinks.find(link => link.props.index === 3)!
  for (const link of mainLinks) await f.outcome(await f.invoke(link, ready))
  assert.deepEqual(calls, ['before', 'header', 'inline', 'reference', 'ragged', 'cell', 'autolink', 'after'].map(path => `https://example.test/${path}`), 'Each paragraph, header, body, reference and autolink opens its exact visible source target through the fake Host adapter')
  const selectedLink = nodes(ready.root as Node).find(node => node.type === 'raycast-detail-markdown-link' && node.props.index === 0 && node.props.actionEventId !== mainLinks[0]!.props.actionEventId)!
  await f.outcome(await f.invoke(selectedLink, ready))
  assert.equal(calls.at(-1), 'https://example.test/first', 'The selected List.Item.Detail table link stays source-bound')

  const current = f.latest(), change = nodes(current.root as Node).find(node => node.type === 'raycast-action' && node.props.title === 'Change Markdown')!
  await f.outcome(await f.invoke(change, current)); await waitFor(() => f.latest().revision > current.revision, 'Updated Markdown did not publish a patch')
  const changedFrame = f.latest(), changedLink = f.links(changedFrame).find(node => node.props.index === 0)!
  assert.notEqual(changedLink.props.actionEventId, bodyLink.props.actionEventId, 'Replacing the Markdown source retires its earlier row handles')
  const priorCalls = calls.length
  assert.throws(() => f.manager.send(f.owner, { kind: 'action', revision: ready.revision, eventId: String(bodyLink.props.actionEventId), sessionId: ready.sessionId }))
  assert.equal(calls.length, priorCalls)
  await f.outcome(await f.invoke(changedLink, changedFrame))
  assert.deepEqual(calls.at(-1), 'https://example.test/changed')
})

test('a table with 256 valid links fits the global action ceiling and the next action is rejected', { timeout: 30000 }, async t => {
  const links = Array.from({ length: 256 }, (_, index) => `[Link ${index}](https://example.test/${index})`).join(' ')
  const markdown = `| Links |\n| --- |\n| ${links} |`
  const accepted = await fixture(t, `exports.default=()=>React.createElement(Detail,{markdown:${JSON.stringify(markdown)}})`)
  assert.equal(accepted.links().length, 256)
  await accepted.manager.close()

  const tooMany = `| Links |\n| --- |\n| ${Array.from({ length: 257 }, (_, index) => `[Link ${index}](https://example.test/${index})`).join(' ')} |`
  await assert.rejects(fixture(t, `exports.default=()=>React.createElement(Detail,{markdown:${JSON.stringify(tooMany)}})`))
  await assert.rejects(fixture(t, `exports.default=()=>React.createElement(Detail,{markdown:${JSON.stringify(markdown)},actions:React.createElement(ActionPanel,null,React.createElement(Action,{title:'Overflow',onAction:()=>{}}))})`))
})

test('Host admits the closed legal Markdown-table link row and rejects an extra row for a surplus cell', { timeout: 20000 }, async t => {
  const processes = observeSpawnedChildren(t)
  const root = mkdtempSync(join(tmpdir(), 'tockteam-raycast-markdown-table-host-boundary-')), folder = join(root, 'source'), runtime = join(root, 'runtime')
  const install = new UserRaycastInstall(join(root, 'installed')), groups = new Set<number>()
  const names = ['legal', 'surplus']
  const markdown = '| Header |\n| --- |\n| [Visible](https://example.test/visible) | [Hidden](https://example.test/hidden) |'
  try {
    mkdirSync(folder)
    writeFileSync(join(folder, 'package.json'), JSON.stringify({ name: 'markdown-table-host', title: 'Markdown Table Host', commands: names.map(name => ({ name, mode: 'view' })) }))
    for (const name of names) {
      const rows = name === 'legal' ? [{ index: 0, actionEventId: 'action-0' }] : [{ index: 0, actionEventId: 'action-0' }, { index: 1, actionEventId: 'action-1' }]
      const packet = { type: 'ready', revision: 0, root: { type: 'root', props: { searchable: false, querySequence: 0, navigationDepth: 0, preferenceSetup: false }, children: [{ type: 'raycast-detail', props: { markdown }, children: rows.map(props => ({ type: 'raycast-detail-markdown-link', props, children: [] })) }] } }
      const source = `const packet=${JSON.stringify(packet)};packet.extensionId=process.env.TOCKTEAM_USER_RAYCAST_ID;packet.sessionId=process.env.TOCKTEAM_USER_RAYCAST_SESSION;process.stdout.write(JSON.stringify(packet)+'\\n');process.stdout.write=()=>true;const React=require('react');const{Detail}=require('@raycast/api');exports.default=()=>React.createElement(Detail,{markdown:'Fallback'});`
      new Script(source, { filename: `${name}.js` }); writeFileSync(join(folder, `${name}.js`), source)
    }
    await buildUserRaycast(runtime)
    for (const [index, name] of names.entries()) {
      const candidate = install.prepare(folder, name); install.approve(candidate.digest); install.enable()
      const messages: UserRaycastMessage[] = [], errors: string[] = [], manager = new UserRaycastManager({ install, runtime, nodePath: process.execPath, artifact, onMessage: (_owner, message) => messages.push(message), onError: (_owner, error) => errors.push(error.message) })
      const opening = manager.start({ webContentsId: 91 + index }, undefined, undefined, name), pid = manager.childPid
      assert.ok(pid, `Host ${name} fixture starts`); groups.add(pid); t.diagnostic(`Owned Host ${name} process group: ${pid}`)
      try {
        if (name === 'legal') {
          await opening
          const ready = messages.find(message => message.type === 'ready'); assert.ok(ready, JSON.stringify(messages))
          const link = nodes(ready.root as Node).find(node => node.type === 'raycast-detail-markdown-link')
          assert.deepEqual(link?.props, { index: 0, actionEventId: 'action-0' })
        } else {
          let failure: unknown; try { await opening } catch (error) { failure = error }
          assert.ok(failure || errors.length || messages.some(message => message.type === 'error'), 'Host rejects the hidden surplus-cell link handle')
          assert.equal(messages.some(message => message.type === 'ready' || message.type === 'patch'), false)
        }
      } finally { await manager.close(); processes.capture(pid).assertRetired({ group: true }); t.diagnostic(`Stopped Host ${name} process group: ${pid}`) }
    }
  } finally { rmSync(root, { recursive: true, force: true }); t.diagnostic(`Removed Markdown-table Host root: ${root}`) }
})
