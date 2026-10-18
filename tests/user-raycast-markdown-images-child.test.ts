import assert from 'node:assert/strict'
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { Script } from 'node:vm'
import { after, test, type TestContext } from 'node:test'
import { stop } from 'esbuild'
// @ts-expect-error First-party private build helper is JavaScript.
import { buildUserRaycast } from '../scripts/user-raycast-build.mjs'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import { UserRaycastManager, type UserRaycastMessage } from '../src/user-raycast-manager.ts'

type Node = { type: string; props: Record<string, unknown>; children: Array<Node | string> }
const nodes = (node: Node): Node[] => [node, ...node.children.flatMap(child => typeof child === 'string' ? [] : nodes(child))]
const artifact = resolve('plugins/trusted-raycast/vendor/google-translate.tar')
const pixelDataURI = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg=='
const waitFor = async (check: () => boolean, label: string): Promise<void> => {
  const deadline = performance.now() + 3000
  while (!check() && performance.now() < deadline) await new Promise(resolve => setTimeout(resolve, 5))
  assert.ok(check(), label)
}
after(() => stop())

async function fixture(t: TestContext, source: string, options: { mockFetch?: boolean } = {}) {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-raycast-markdown-images-child-')), folder = join(root, 'source'), runtime = join(root, 'runtime')
  const install = new UserRaycastInstall(join(root, 'installed')), owner = { webContentsId: 83 }
  const messages: UserRaycastMessage[] = [], errors: string[] = [], groups = new Set<number>()
  await buildUserRaycast(runtime); mkdirSync(join(folder, 'assets'), { recursive: true })
  writeFileSync(join(folder, 'package.json'), JSON.stringify({ name: 'markdown-image-child', title: 'Markdown Image Child', commands: [{ name: 'show', mode: 'view' }] }))
  writeFileSync(join(folder, 'assets', 'pixel.png'), Buffer.from(pixelDataURI.slice(pixelDataURI.indexOf(',') + 1), 'base64'))
  let nodePath = process.execPath
  if (options.mockFetch) {
    const receipt = join(root, 'fetch.jsonl'), preload = join(root, 'fetch-preload.mjs'), launcher = join(root, 'node-with-fetch-mock')
    writeFileSync(preload, `import { appendFileSync } from 'node:fs';\nconst receipt=${JSON.stringify(receipt)};\nconst image=Buffer.from(${JSON.stringify(pixelDataURI.slice(pixelDataURI.indexOf(',') + 1))},'base64');\nglobalThis.fetch=(input,init={})=>{const url=String(input);appendFileSync(receipt,JSON.stringify({kind:'fetch',url,redirect:init.redirect,credentials:init.credentials,referrerPolicy:init.referrerPolicy,cache:init.cache})+'\\n');if(url.endsWith('/hold'))return new Promise((resolve,reject)=>init.signal?.addEventListener('abort',()=>{appendFileSync(receipt,JSON.stringify({kind:'abort',url})+'\\n');reject(init.signal.reason)},{once:true}));return Promise.resolve(new Response(image,{status:200,headers:{'content-type':'image/png','content-length':String(image.byteLength)}}))};\n`)
    writeFileSync(launcher, `#!/bin/sh\nexec ${JSON.stringify(process.execPath)} --import ${JSON.stringify(preload)} "$@"\n`)
    chmodSync(launcher, 0o755); nodePath = launcher
  }
  const manager = new UserRaycastManager({ install, runtime, nodePath, artifact,
    onMessage: (_owner, message) => { if (manager.childPid) groups.add(manager.childPid); messages.push(message) }, onError: (_owner, error) => errors.push(error.message) })
  t.after(async () => {
    try { await manager.close(); for (const pid of groups) assert.throws(() => process.kill(-pid, 0), /ESRCH/); t.diagnostic(`Stopped Markdown-image child groups: ${[...groups].join(', ')}`) }
    finally { rmSync(root, { recursive: true, force: true }); t.diagnostic(`Removed Markdown-image child root: ${root}`) }
  })
  const commandSource = `global.fetch=()=>{throw Error('Network prohibited')};const React=require('react');const{Detail,List,Action,ActionPanel}=require('@raycast/api');\n${source}`
  new Script(commandSource, { filename: 'markdown-image.js' }); writeFileSync(join(folder, 'show.js'), commandSource)
  const chosen = install.prepare(folder, 'show'); install.approve(chosen.digest); install.enable()
  const startup = manager.start(owner); if (manager.childPid) groups.add(manager.childPid); await startup
  assert.deepEqual(errors, [])
  const latest = () => messages.findLast(message => message.type === 'ready' || message.type === 'patch')!
  const images = (frame = latest()): Node[] => nodes(frame.root as Node).filter(node => node.type === 'raycast-detail-markdown-image')
  const fetchRecords = () => {
    const path = join(root, 'fetch.jsonl')
    return existsSync(path) ? readFileSync(path, 'utf8').trim().split('\n').filter(Boolean).map(line => JSON.parse(line) as { kind: string; url: string; redirect?: string; credentials?: string; referrerPolicy?: string; cache?: string }) : []
  }
  return { fetchRecords, images, latest, manager, messages }
}

test('Detail Markdown projects local, data and reference images in source order; invalid and surplus destinations stay unavailable', { timeout: 20000 }, async t => {
  const markdown = [
    `![Data](<${pixelDataURI}>)`,
    '',
    '![Asset](assets/pixel.png "Asset title")',
    '',
    '![Reference][logo]',
    '',
    '![Missing](assets/missing.png)',
    '',
    '| Main |',
    '| --- |',
    `| ![Visible](<${pixelDataURI}>) | ![Surplus](https://image.invalid/surplus.png) |`,
    '',
    '[logo]: assets/pixel.png "first definition"',
    '[logo]: https://image.invalid/ignored.png "second definition"',
  ].join('\n')
  const f = await fixture(t, `exports.default=()=>React.createElement(React.Fragment,null,
    React.createElement(Detail,{markdown:${JSON.stringify(markdown)}}),
    React.createElement(List,{isShowingDetail:true},React.createElement(List.Item,{id:'selected',title:'Selected',detail:React.createElement(List.Item.Detail,{markdown:'![Row](assets/pixel.png)'})})))`)
  const ready = f.latest(), details = nodes(ready.root as Node).filter(node => node.type === 'raycast-detail')
  assert.equal(details[0]!.props.markdown, markdown)
  const main = f.images(ready).filter(node => nodes(details[0]!).includes(node))
  assert.equal(main.length, 5, 'Only the four authored images plus the visible table-cell image get private rows')
  assert.deepEqual(main.map(node => node.props.index), [0, 1, 2, 3, 4])
  assert.deepEqual(main.map(node => node.props.status), ['ready', 'ready', 'ready', 'unavailable', 'ready'])
  assert.deepEqual(main.map(node => node.props.source), [pixelDataURI, pixelDataURI, pixelDataURI, undefined, pixelDataURI])
  assert.ok(main.every(node => node.children.length === 0 && Object.keys(node.props).sort().join(',') === (node.props.status === 'ready' ? 'index,source,status' : 'index,status')))
  assert.equal(f.images(ready).length, 6, 'The selected List.Item.Detail owns its own image row')
  assert.ok(!f.images(ready).some(node => node.props.index === 5), 'A clipped surplus table cell receives no private image row')
})

test('a source update aborts an obsolete remote image and admits only the offline fetch response', { timeout: 20000 }, async t => {
  const first = '![Old](https://images.example.test/hold)', replacement = '![New](https://images.example.test/ready)'
  const f = await fixture(t, `exports.default=()=>{const[markdown,setMarkdown]=React.useState(${JSON.stringify(first)});return React.createElement(Detail,{markdown,actions:React.createElement(ActionPanel,null,React.createElement(Action,{title:'Replace Markdown',onAction:()=>setMarkdown(${JSON.stringify(replacement)})}))})}`, { mockFetch: true })
  const ready = f.latest(), oldRows = f.images(ready)
  assert.equal(oldRows.length, 1)
  assert.deepEqual(oldRows[0]!.props, { index: 0, status: 'loading' })
  await waitFor(() => f.fetchRecords().some(row => row.kind === 'fetch' && row.url.endsWith('/hold')), 'Mock remote fetch did not start')
  const request = f.fetchRecords().find(row => row.kind === 'fetch')!
  assert.deepEqual([request.redirect, request.credentials, request.referrerPolicy, request.cache], ['manual', 'omit', 'no-referrer', 'no-store'])

  const action = nodes(ready.root as Node).find(node => node.type === 'raycast-action' && node.props.title === 'Replace Markdown')!
  await f.manager.send({ webContentsId: 83 }, { kind: 'action', revision: ready.revision, eventId: String(action.props.actionEventId), sessionId: ready.sessionId })
  await waitFor(() => f.messages.some(message => message.type === 'outcome' && message.eventId === action.props.actionEventId && message.revision === ready.revision), 'Source-change action did not receive an acknowledgement')
  await waitFor(() => f.latest().revision > ready.revision && f.images().some(row => row.props.status === 'ready'), 'The replacement image did not publish a ready resource row')
  assert.ok(f.fetchRecords().some(row => row.kind === 'abort' && row.url.endsWith('/hold')), 'Removing the old Markdown source aborts its in-flight fetch')
  const current = f.images()
  assert.equal(current.length, 1)
  assert.deepEqual(current[0]!.props, { index: 0, status: 'ready', source: pixelDataURI })
  assert.equal(f.latest().root && (f.latest().root as Node).children.some(child => typeof child !== 'string' && child.type === 'raycast-detail' && child.props.markdown === replacement), true)
})

test('the public Detail caller cannot forge a private Markdown-image projection row', { timeout: 15000 }, async t => {
  await assert.rejects(fixture(t, `exports.default=()=>React.createElement(Detail,{markdown:'![Alt](assets/pixel.png)'},React.createElement('raycast-detail-markdown-image',{index:0,status:'ready',source:${JSON.stringify(pixelDataURI)}}))`))
})

