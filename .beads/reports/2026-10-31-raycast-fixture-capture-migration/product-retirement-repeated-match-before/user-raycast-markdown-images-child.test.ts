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
import { observeSpawnedChildren, type CapturedChildRetirement } from './fixtures/user-raycast-child-retirement.ts'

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

async function fixture(t: TestContext, source: string, options: { mockFetch?: boolean; largeSvg?: string } = {}) {
  const processes = observeSpawnedChildren(t), retirements = new Map<number, CapturedChildRetirement>()
  const root = mkdtempSync(join(tmpdir(), 'tockteam-raycast-markdown-images-child-')), folder = join(root, 'source'), runtime = join(root, 'runtime')
  const install = new UserRaycastInstall(join(root, 'installed')), owner = { webContentsId: 83 }
  const messages: UserRaycastMessage[] = [], errors: string[] = [], groups = new Set<number>()
  let manager: UserRaycastManager | undefined
  t.after(async () => {
    try { await manager?.close(); for (const pid of groups) { const child = retirements.get(pid); assert.ok(child); child.assertRetired({ group: true }) } t.diagnostic(`Stopped Markdown-image child groups: ${[...groups].join(', ')}`) }
    finally { rmSync(root, { recursive: true, force: true }); t.diagnostic(`Removed Markdown-image child root: ${root}`) }
  })
  await buildUserRaycast(runtime); mkdirSync(join(folder, 'assets'), { recursive: true })
  writeFileSync(join(folder, 'package.json'), JSON.stringify({ name: 'markdown-image-child', title: 'Markdown Image Child', commands: [{ name: 'show', mode: 'view' }] }))
  writeFileSync(join(folder, 'assets', 'pixel.png'), Buffer.from(pixelDataURI.slice(pixelDataURI.indexOf(',') + 1), 'base64'))
  if (options.largeSvg !== undefined) writeFileSync(join(folder, 'assets', 'large.svg'), options.largeSvg)
  let nodePath = process.execPath
  if (options.mockFetch) {
    const receipt = join(root, 'fetch.jsonl'), preload = join(root, 'fetch-preload.mjs'), launcher = join(root, 'node-with-fetch-mock')
    writeFileSync(preload, `import { appendFileSync } from 'node:fs';\nconst receipt=${JSON.stringify(receipt)};\nconst image=Buffer.from(${JSON.stringify(pixelDataURI.slice(pixelDataURI.indexOf(',') + 1))},'base64');\nglobalThis.fetch=(input,init={})=>{const url=String(input);appendFileSync(receipt,JSON.stringify({kind:'fetch',url,redirect:init.redirect,credentials:init.credentials,referrerPolicy:init.referrerPolicy,cache:init.cache})+'\\n');if(url.endsWith('/hold'))return new Promise((resolve,reject)=>init.signal?.addEventListener('abort',()=>{appendFileSync(receipt,JSON.stringify({kind:'abort',url})+'\\n');reject(init.signal.reason)},{once:true}));return Promise.resolve(new Response(image,{status:200,headers:{'content-type':'image/png','content-length':String(image.byteLength)}}))};\n`)
    const quote = (word: string): string => `'${word.replace(/'/g, "'\\''")}'`
    writeFileSync(launcher, `#!/bin/sh\nexec ${quote(process.execPath)} --import ${quote(preload)} "$@"\n`)
    chmodSync(launcher, 0o755); nodePath = launcher
  }
  manager = new UserRaycastManager({ install, runtime, nodePath, artifact,
    onMessage: (_owner, message) => { rememberChild(); messages.push(message) }, onError: (_owner, error) => errors.push(error.message) })
  const rememberChild = () => { const pid = manager?.childPid; if (pid) { groups.add(pid); if (!retirements.has(pid)) retirements.set(pid, processes.capture(pid)) } }
  const commandSource = `global.fetch=()=>{throw Error('Network prohibited')};const React=require('react');const{Detail,List,Action,ActionPanel}=require('@raycast/api');\n${source}`
  new Script(commandSource, { filename: 'markdown-image.js' }); writeFileSync(join(folder, 'show.js'), commandSource)
  const chosen = install.prepare(folder, 'show'); install.approve(chosen.digest); install.enable()
  const startup = manager.start(owner); rememberChild(); await startup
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

test('optional Markdown image payloads preserve the document and actions within shared projection budgets', { timeout: 20000 }, async t => {
  const prefix = '<svg xmlns="http://www.w3.org/2000/svg">', suffix = '</svg>'
  const largeSvg = `${prefix}<text>${'x'.repeat(45 * 1024)}</text>${suffix}`
  assert.ok(Buffer.byteLength(largeSvg) > 40 * 1024 && Buffer.byteLength(largeSvg) < 64 * 1024)
  const markdown = `${Array.from({ length: 6 }, (_, index) => `![Image ${index}](assets/large.svg)`).join('\n\n')}\n\nOrdinary text stays readable.`
  const f = await fixture(t, `exports.default=()=>React.createElement(Detail,{markdown:${JSON.stringify(markdown)},actions:React.createElement(ActionPanel,null,React.createElement(Action,{title:'Keep Action',onAction:()=>{}}))})`, { largeSvg })
  const ready = f.latest(), rows = f.images(ready)
  assert.equal(ready.type, 'ready')
  assert.equal(rows.length, 6)
  const admitted = rows.filter(row => row.props.status === 'ready'), unavailable = rows.filter(row => row.props.status === 'unavailable')
  assert.ok(admitted.length >= 1 && admitted.length < rows.length, 'The optional image queue admits some large images and marks the rest unavailable')
  assert.ok(unavailable.length >= 1)
  assert.ok(admitted.every(row => typeof row.props.source === 'string' && row.props.source.startsWith('data:image/svg+xml;base64,')))
  const tree = ready.root as Node
  const serializedStringBytes = (value: unknown): number => typeof value === 'string' ? Buffer.byteLength(value)
    : Array.isArray(value) ? value.reduce((sum, entry) => sum + serializedStringBytes(entry), 0)
      : value && typeof value === 'object' ? Object.values(value).reduce((sum, entry) => sum + serializedStringBytes(entry), 0) : 0
  assert.ok(serializedStringBytes(tree) <= 256 * 1024, 'All projected strings fit the shared 256 KiB allowance')
  assert.ok(Buffer.byteLength(JSON.stringify(ready)) <= 1024 * 1024, 'The complete ready frame fits the 1 MiB allowance')
  assert.equal(nodes(tree).find(node => node.type === 'raycast-detail')?.props.markdown, markdown, 'The complete Markdown remains available')
  const action = nodes(tree).find(node => node.type === 'raycast-action' && node.props.title === 'Keep Action')
  assert.ok(action, 'The real Action remains in the ready frame')
  assert.equal(f.messages.some(message => message.type === 'error'), false)
  await f.manager.send({ webContentsId: 83 }, { kind: 'action', revision: ready.revision, eventId: String(action!.props.actionEventId), sessionId: ready.sessionId })
  await waitFor(() => f.messages.some(message => message.type === 'outcome' && message.eventId === action!.props.actionEventId && message.revision === ready.revision), 'The retained action did not receive its acknowledgement')
  assert.equal(f.messages.find(message => message.type === 'outcome' && message.eventId === action!.props.actionEventId && message.revision === ready.revision)?.succeeded, true)
})
