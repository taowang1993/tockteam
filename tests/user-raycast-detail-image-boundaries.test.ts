import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { Script } from 'node:vm'
import { test } from 'node:test'
// @ts-expect-error Existing first-party builder uses JavaScript.
import { buildUserRaycast } from '../scripts/user-raycast-build.mjs'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import { UserRaycastManager } from '../src/user-raycast-manager.ts'
import { observeSpawnedChildren } from './fixtures/user-raycast-child-retirement.ts'

const artifact = resolve('plugins/trusted-raycast/vendor/google-translate.tar')
const nodePath = resolve('.stage/node-runtime/bin/node')
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==', 'base64')
const data = `data:image/png;base64,${png.toString('base64')}`
type Node = { type: string; props: Record<string, unknown>; children: Array<Node | string> }

function pngWithTextChunk(targetBytes: number): Buffer {
  const crc32 = (bytes: Buffer): number => {
    let crc = 0xffffffff
    for (const byte of bytes) { crc ^= byte; for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0) }
    return (crc ^ 0xffffffff) >>> 0
  }
  let cursor = 8, iend = -1
  while (cursor + 12 <= png.length) { const size = png.readUInt32BE(cursor); if (png.toString('ascii', cursor + 4, cursor + 8) === 'IEND') { iend = cursor; break }; cursor += 12 + size }
  assert.ok(iend >= 0)
  const chunkLength = targetBytes - png.length, payload = Buffer.alloc(chunkLength - 12, 0x78), chunk = Buffer.alloc(chunkLength)
  payload.write('Note\0', 0, 'latin1')
  const type = Buffer.from('tEXt'); chunk.writeUInt32BE(payload.length, 0); type.copy(chunk, 4); payload.copy(chunk, 8)
  chunk.writeUInt32BE(crc32(chunk.subarray(4, 8 + payload.length)), 8 + payload.length)
  const result = Buffer.concat([png.subarray(0, 8), png.subarray(8, iend), chunk, png.subarray(iend)])
  assert.equal(result.length, targetBytes)
  return result
}

function publicSource(kind: 'valid' | 'wrong-label-parent' | 'wrong-tag-parent' | 'child-node' | 'missing-text-icon' | 'incomplete-icon-pair' | 'partial-color' | 'raw-label-color' | 'dynamic-label-color' | 'unknown-fields' | 'caller-private-image-flag' | 'forged-action-handle'): string {
  const prefix = `global.fetch=()=>{throw Error('Network prohibited')};const React=require('react');const{Detail,List,Image,Color}=require('@raycast/api');`
  const label = (props: Record<string, unknown>, child?: string): string => `React.createElement('raycast-detail-label',${JSON.stringify(props)}${child === undefined ? '' : `,${JSON.stringify(child)}`})`
  const tag = (props: Record<string, unknown>, child?: string): string => `React.createElement('raycast-detail-tag',${JSON.stringify(props)}${child === undefined ? '' : `,${JSON.stringify(child)}`})`
  const wrapper = (node: string): string => `React.createElement(Detail,{markdown:'boundary',metadata:React.createElement(Detail.Metadata,null,${node})})`
  switch (kind) {
    case 'valid': return `${prefix}const image={source:{light:'pixel.png',dark:'pixel.png'},tintColor:Color.Blue};exports.default=()=>{const[n,setN]=React.useState(0);return React.createElement(Detail,{markdown:'ok '+n,metadata:React.createElement(Detail.Metadata,null,React.createElement(Detail.Metadata.Label,{title:'Label',text:{value:'Text',color:Color.Red},icon:image}),React.createElement(Detail.Metadata.TagList,{title:'Tags'},React.createElement(Detail.Metadata.TagList.Item,{text:'Tag',icon:image,color:{light:Color.Red,dark:Color.Blue,adjustContrast:false},onAction:()=>setN(v=>v+1)})))});};`
    case 'wrong-label-parent': return `${prefix}exports.default=()=>React.createElement(List,null,${label({ title: 'Wrong parent', text: 'text' })});`
    case 'wrong-tag-parent': return `${prefix}exports.default=()=>${wrapper(tag({ text: 'Wrong parent' }))};`
    case 'child-node': return `${prefix}exports.default=()=>${wrapper(label({ title: 'Child', text: 'text' }, 'unexpected child'))};`
    case 'missing-text-icon': return `${prefix}exports.default=()=>${wrapper(`React.createElement(Detail.Metadata.TagList,{title:'Tags'},${tag({})})`)};`
    case 'incomplete-icon-pair': return `${prefix}exports.default=()=>${wrapper(label({ title: 'Incomplete', text: 'text', iconLight: data }))};`
    case 'partial-color': return `${prefix}exports.default=()=>${wrapper(`React.createElement(Detail.Metadata.TagList,{title:'Tags'},${tag({ text: 'Partial', colorLight: 'raycast-red' })})`)};`
    case 'raw-label-color': return `${prefix}exports.default=()=>${wrapper(label({ title: 'Raw color', text: 'text', color: 'raycast-red' }))};`
    case 'dynamic-label-color': return `${prefix}exports.default=()=>React.createElement(Detail,{markdown:'dynamic color',metadata:React.createElement(Detail.Metadata,null,React.createElement(Detail.Metadata.Label,{title:'Dynamic color',text:{value:'text',color:{light:Color.Red,dark:Color.Blue}}}))});`
    case 'unknown-fields': return `${prefix}exports.default=()=>${wrapper(label({ title: 'Unknown', text: 'text', unknownField: true }))};`
    case 'caller-private-image-flag': return `${prefix}exports.default=()=>${wrapper(label({ title: 'Private', text: 'text', iconLight: data, iconDark: data, iconRenderingLight: 'template' }))};`
    case 'forged-action-handle': return `${prefix}exports.default=()=>${wrapper(`React.createElement(Detail.Metadata.TagList,{title:'Tags'},${tag({ text: 'Forged', actionEventId: 'action-0' })})`)};`
  }
}

function forgedHost(kind: 'template' | 'unsafe-svg' | 'http' | 'unknown-fields' | 'action-handle' | 'label-raw-color' | 'label-dynamic-color'): string {
  const unsafeSvg = `data:image/svg+xml;base64,${Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>').toString('base64')}`
  const icon = kind === 'unsafe-svg' ? unsafeSvg : kind === 'http' ? 'https://example.invalid/icon.png' : data
  const props: Record<string, unknown> = kind === 'action-handle' ? { text: 'Forged Tag', actionEventId: 'forged' }
    : { title: 'Forged Label', text: 'text', iconLight: icon, iconDark: icon }
  if (kind === 'template') { props.iconRenderingLight = 'template'; props.iconRenderingDark = 'template' }
  if (kind === 'unknown-fields') props.privateExtra = true
  if (kind === 'label-raw-color' || kind === 'label-dynamic-color') {
    props.colorLight = kind === 'label-raw-color' ? '#f00' : 'raycast-red'
    props.colorDark = kind === 'label-raw-color' ? '#f00' : 'raycast-blue'
    props.colorAdjustContrast = true
  }
  const leaf = kind === 'action-handle' ? { type: 'raycast-detail-tag', props, children: [] } : { type: 'raycast-detail-label', props, children: [] }
  const metadataChildren = kind === 'action-handle' ? [{ type: 'raycast-detail-tag-list', props: { title: 'Tags' }, children: [leaf] }] : [leaf]
  const ready = { type: 'ready', revision: 0, root: { type: 'root', props: {}, children: [{ type: 'raycast-detail', props: { markdown: 'forged' }, children: [{ type: 'raycast-detail-metadata', props: {}, children: metadataChildren }] }] } }
  return `const packet=${JSON.stringify(ready)};packet.extensionId=process.env.TOCKTEAM_USER_RAYCAST_ID;packet.sessionId=process.env.TOCKTEAM_USER_RAYCAST_SESSION;process.stdout.write(JSON.stringify(packet)+'\\n');process.stdout.write=()=>true;const React=require('react');exports.default=()=>React.createElement('raycast-detail');`
}

test('Detail image boundary accepts public data and legal template packets, and rejects malformed projections', async t => {
  const children = observeSpawnedChildren(t)
  const root = mkdtempSync(join(tmpdir(), 'tockteam-raycast-detail-images-boundary-'))
  const folder = join(root, 'source'), runtime = join(root, 'runtime'), install = new UserRaycastInstall(join(root, 'installed'))
  const names = ['valid', 'wrong-label-parent', 'wrong-tag-parent', 'child-node', 'missing-text-icon', 'incomplete-icon-pair', 'partial-color', 'raw-label-color', 'dynamic-label-color', 'unknown-fields', 'caller-private-image-flag', 'forged-action-handle', 'host-template', 'host-unsafe-svg', 'host-http', 'host-unknown-fields', 'host-action-handle', 'host-label-raw-color', 'host-label-dynamic-color']
  try {
    mkdirSync(folder); mkdirSync(join(folder, 'assets')); writeFileSync(join(folder, 'assets', 'pixel.png'), png)
    writeFileSync(join(folder, 'package.json'), JSON.stringify({ name: 'detail-image-boundaries', title: 'Detail Image Boundaries', commands: names.map(name => ({ name, title: name, mode: 'view' })) }))
    const sources: Record<string, string> = Object.fromEntries(names.map(name => [name, name.startsWith('host-') ? forgedHost(name.slice(5) as Parameters<typeof forgedHost>[0]) : publicSource(name as Parameters<typeof publicSource>[0])]))
    for (const [name, source] of Object.entries(sources)) { new Script(source, { filename: `${name}.js` }); writeFileSync(join(folder, `${name}.js`), source) }
    await buildUserRaycast(runtime)
    const selected = install.prepare(folder, 'valid'); install.approve(selected.digest); install.enable()
    const start = async (command: string, id: number) => {
      const messages: any[] = [], manager = new UserRaycastManager({ install, runtime, nodePath, artifact, onMessage: (_owner, message) => messages.push(message) })
      const startup = manager.start({ webContentsId: id }, undefined, undefined, command), pid = manager.childPid
      assert.ok(pid, `${command} child starts`)
      let error: unknown
      try { await startup } catch (caught) { error = caught }
      return { manager, messages, pid, error }
    }
    const valid = await start('valid', 201)
    t.diagnostic(`Owned valid public Detail image group: ${valid.pid}`)
    try {
      assert.equal(valid.error, undefined); const ready = valid.messages.find(message => message.type === 'ready'); assert.ok(ready)
      const labels: Node[] = [], tags: Node[] = []
      const collect = (node: Node): void => { if (node.type === 'raycast-detail-label') labels.push(node); if (node.type === 'raycast-detail-tag') tags.push(node); for (const child of node.children ?? []) if (typeof child !== 'string') collect(child) }
      collect(ready.root); assert.equal(labels.length, 1); assert.equal(tags.length, 1)
      assert.equal(labels[0]!.props.title, 'Label'); assert.equal(labels[0]!.props.text, 'Text'); assert.equal(labels[0]!.props.colorLight, 'raycast-red')
      assert.equal(labels[0]!.props.iconLight, data); assert.equal(labels[0]!.props.iconDark, data)
      assert.equal(tags[0]!.props.text, 'Tag'); assert.equal(tags[0]!.props.iconLight, data); assert.equal(tags[0]!.props.iconDark, data)
      assert.equal(tags[0]!.props.colorAdjustContrast, false); assert.equal(typeof tags[0]!.props.actionEventId, 'string')
      await valid.manager.send({ webContentsId: 201 }, { kind: 'action', revision: ready.revision, eventId: String(tags[0]!.props.actionEventId), sessionId: ready.sessionId })
      for (let attempt = 0; attempt < 100 && !valid.messages.some(message => message.type === 'patch'); attempt++) await new Promise(resolve => setTimeout(resolve, 10))
      assert.ok(valid.messages.some(message => message.type === 'patch'), 'The real Tag callback refreshes the projection')
      assert.equal(valid.messages.some(message => message.type === 'native'), false)
      assert.equal(JSON.stringify(ready.root).includes(root), false)
    } finally { await valid.manager.close(); children.capture(valid.pid).assertRetired(); t.diagnostic(`Stopped valid public Detail image group: ${valid.pid}`) }

    const template = await start('host-template', 202)
    t.diagnostic(`Owned admitted Host template control group: ${template.pid}`)
    try { assert.equal(template.error, undefined); const ready = template.messages.find(message => message.type === 'ready'); assert.ok(ready); assert.equal(ready.root.children[0].children[0].children[0].props.iconRenderingLight, 'template') }
    finally { await template.manager.close(); children.capture(template.pid).assertRetired(); t.diagnostic(`Stopped admitted Host template control group: ${template.pid}`) }

    const expected = [
      ['wrong-label-parent', 'Invalid extension projection'], ['wrong-tag-parent', 'Invalid extension projection'], ['child-node', 'Invalid extension projection'],
      ['missing-text-icon', 'Invalid extension projection'], ['incomplete-icon-pair', 'Error: Invalid image source projection'], ['partial-color', 'Invalid extension projection'],
      ['raw-label-color', 'Invalid extension projection'], ['dynamic-label-color', 'Error: Invalid Detail label'], ['unknown-fields', 'Invalid extension projection'],
      ['caller-private-image-flag', 'Error: Invalid caller-supplied item icon image rendering mode'], ['forged-action-handle', 'Error: Invalid extension projection: caller-supplied Detail tag handle'],
      ['host-unsafe-svg', 'Invalid extension projection'], ['host-http', 'Invalid extension projection'], ['host-unknown-fields', 'Invalid extension projection'], ['host-action-handle', 'Invalid extension projection'],
      ['host-label-raw-color', 'Invalid extension projection'], ['host-label-dynamic-color', 'Invalid extension projection'],
    ] as const
    for (const [index, [command, expectedError]] of expected.entries()) {
      const result = await start(command, 203 + index)
      t.diagnostic(`Owned ${command} Detail boundary group: ${result.pid}`)
      try { assert.ok(result.error, `${command} rejects`); assert.equal(result.messages.find(message => message.type === 'error')?.message, expectedError); assert.equal(result.messages.some(message => message.type === 'ready' || message.type === 'patch'), false) }
      finally { await result.manager.close(); children.capture(result.pid).assertRetired(); t.diagnostic(`Stopped ${command} Detail boundary group: ${result.pid}`) }
    }
  } finally { rmSync(root, { recursive: true, force: true }); t.diagnostic(`Removed Detail boundary fixture root: ${root}`) }
})

test('Detail images share the resolved byte budget and reset it on tag refresh', async t => {
  const children = observeSpawnedChildren(t)
  const root = mkdtempSync(join(tmpdir(), 'tockteam-raycast-detail-images-budget-'))
  const folder = join(root, 'source'), runtime = join(root, 'runtime'), install = new UserRaycastInstall(join(root, 'installed'))
  try {
    mkdirSync(folder); mkdirSync(join(folder, 'assets')); writeFileSync(join(folder, 'assets', 'large.png'), pngWithTextChunk(32768))
    const names = ['pair', 'over']
    writeFileSync(join(folder, 'package.json'), JSON.stringify({ name: 'detail-image-budget', title: 'Detail Image Budget', commands: names.map(name => ({ name, title: name, mode: 'view' })) }))
    const source = `global.fetch=()=>{throw Error('Network prohibited')};const React=require('react');const{Detail}=require('@raycast/api');const image={source:{light:'large.png',dark:'large.png'}};exports.default=()=>{const[n,setN]=React.useState(0);const count=process.env.TOCKTEAM_USER_RAYCAST_COMMAND==='over'?2:1;const rows=[];for(let i=0;i<count;i++){rows.push(React.createElement(Detail.Metadata.Label,{key:'l'+i,title:'Label '+i,text:'large',icon:image}));rows.push(React.createElement(Detail.Metadata.TagList,{key:'list'+i,title:'Tags '+i},React.createElement(Detail.Metadata.TagList.Item,{text:'Tag '+i,icon:image,onAction:()=>setN(v=>v+1)})))}return React.createElement(Detail,{markdown:'refresh '+n,metadata:React.createElement(Detail.Metadata,null,...rows)});};`
    new Script(source, { filename: 'detail-budget.js' }); writeFileSync(join(folder, 'pair.js'), source); writeFileSync(join(folder, 'over.js'), source)
    await buildUserRaycast(runtime)
    const selected = install.prepare(folder, 'pair'); install.approve(selected.digest); install.enable()
    const messages: any[] = [], manager = new UserRaycastManager({ install, runtime, nodePath, artifact, onMessage: (_owner, message) => messages.push(message) })
    let pid: number | undefined
    try {
      const startup = manager.start({ webContentsId: 220 }); pid = manager.childPid; assert.ok(pid); t.diagnostic(`Owned one-label/one-tag budget control group: ${pid}`)
      await startup
      const ready = messages.find(message => message.type === 'ready'); assert.ok(ready)
      const leaves: Node[] = []; const collect = (node: Node): void => { if (node.type === 'raycast-detail-label' || node.type === 'raycast-detail-tag') leaves.push(node); for (const child of node.children ?? []) if (typeof child !== 'string') collect(child) }; collect(ready.root)
      assert.equal(leaves.length, 2); assert.ok(leaves.every(node => node.props.iconLight === `data:image/png;base64,${pngWithTextChunk(32768).toString('base64')}`))
      const tag = leaves.find(node => node.type === 'raycast-detail-tag')!; await manager.send({ webContentsId: 220 }, { kind: 'action', revision: ready.revision, eventId: String(tag.props.actionEventId), sessionId: ready.sessionId })
      for (let attempt = 0; attempt < 100 && !messages.some(message => message.type === 'patch'); attempt++) await new Promise(resolve => setTimeout(resolve, 10))
      assert.ok(messages.some(message => message.type === 'patch'), 'A Tag callback rerender resets the aggregate image budget')
    } finally { await manager.close(); if (pid) { children.capture(pid).assertRetired(); t.diagnostic(`Stopped one-label/one-tag budget control group: ${pid}`) } }
    const rejected: any[] = [], overManager = new UserRaycastManager({ install, runtime, nodePath, artifact, onMessage: (_owner, message) => rejected.push(message) })
    let overPid: number | undefined
    try {
      const startup = overManager.start({ webContentsId: 221 }, undefined, undefined, 'over'); overPid = overManager.childPid; assert.ok(overPid); t.diagnostic(`Owned two-label/two-tag over-budget group: ${overPid}`)
      let error: unknown; try { await startup } catch (caught) { error = caught }
      assert.ok(error, 'The larger Detail image projection exceeds the aggregate child budget')
      assert.equal(rejected.find(message => message.type === 'error')?.message, 'Error: Extension image projection exceeds limit')
      assert.equal(rejected.some(message => message.type === 'ready' || message.type === 'patch'), false)
    } finally { await overManager.close(); if (overPid) { children.capture(overPid).assertRetired(); t.diagnostic(`Stopped two-label/two-tag over-budget group: ${overPid}`) } }
  } finally { rmSync(root, { recursive: true, force: true }); t.diagnostic(`Removed Detail image-budget fixture root: ${root}`) }
})
