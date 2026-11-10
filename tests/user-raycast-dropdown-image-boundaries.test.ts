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
const darkPng = `data:image/png;base64,${pngWithTextChunk(100).toString('base64')}`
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
  const result = Buffer.concat([png.subarray(0, iend), chunk, png.subarray(iend)])
  assert.equal(result.length, targetBytes)
  return result
}

type PublicCase = 'valid' | 'unknown-fields' | 'unknown-intrinsic-fields' | 'wrong-parent' | 'wrong-section-ancestor' | 'child-node' | 'incomplete-icon-pair' | 'caller-private-image-flag' | 'forged-action-handle' | 'unsafe-svg' | 'unsupported-protocol' | 'invalid-keywords'
function publicSource(kind: PublicCase): string {
  const prefix = `global.fetch=()=>{throw Error('Network prohibited')};const React=require('react');const{List,Grid,Icon,Image,Color}=require('@raycast/api');`
  const unsafeSvg = `data:image/svg+xml;base64,${Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>').toString('base64')}`
  switch (kind) {
    case 'valid': return `${prefix}const image={source:{light:'pixel.png',dark:'dark.png'},fallback:{light:'fallback.png',dark:'dark.png'},mask:Image.Mask.Circle,tintColor:{light:Color.Red,dark:Color.Blue}};exports.default=()=>React.createElement(List,{searchBarAccessory:React.createElement(List.Dropdown,{id:'category',tooltip:'Category',defaultValue:'icon'},React.createElement(List.Dropdown.Section,{title:'Images'},React.createElement(List.Dropdown.Item,{value:'icon',title:'Image',icon:image,keywords:['first','second']}),React.createElement(List.Dropdown.Item,{value:'built-in',title:'Built In',icon:Icon.Star}),React.createElement(List.Dropdown.Item,{value:'emoji',title:'Emoji',icon:'🌱'}),React.createElement(List.Dropdown.Item,{value:'none',title:'No Icon',icon:null}))) });`
    case 'unknown-fields': return `${prefix}exports.default=()=>React.createElement(List,{searchBarAccessory:React.createElement(List.Dropdown,{tooltip:'Choices',defaultValue:'unknown'},React.createElement(List.Dropdown.Item,{value:'unknown',title:'Unknown',unknownField:'ignored'}))});`
    case 'wrong-parent': return `${prefix}exports.default=()=>React.createElement(List,null,React.createElement(List.Dropdown.Item,{value:'loose',title:'Loose'}));`
    case 'wrong-section-ancestor': return `${prefix}exports.default=()=>React.createElement(List,null,React.createElement(List.Section,{title:'Outside'},React.createElement(List.Dropdown.Item,{value:'loose',title:'Loose'})));`
    case 'child-node': return `${prefix}exports.default=()=>React.createElement(List,{searchBarAccessory:React.createElement(List.Dropdown,{tooltip:'Choices'},React.createElement('raycast-dropdown-item',{value:'child',title:'Child'},'unexpected'))});`
    case 'incomplete-icon-pair': return `${prefix}exports.default=()=>React.createElement(List,{searchBarAccessory:React.createElement(List.Dropdown,{tooltip:'Choices'},React.createElement('raycast-dropdown-item',{value:'bad',title:'Bad',iconLight:${JSON.stringify(data)}}))});`
    case 'unknown-intrinsic-fields': return `${prefix}exports.default=()=>React.createElement(List,{searchBarAccessory:React.createElement(List.Dropdown,{tooltip:'Choices'},React.createElement('raycast-dropdown-item',{value:'bad',title:'Bad',unknownField:true}))});`
    case 'caller-private-image-flag': return `${prefix}exports.default=()=>React.createElement(List,{searchBarAccessory:React.createElement(List.Dropdown,{tooltip:'Choices'},React.createElement('raycast-dropdown-item',{value:'bad',title:'Bad',iconLight:${JSON.stringify(data)},iconDark:${JSON.stringify(data)},iconRenderingLight:'template',iconRenderingDark:'template'}))});`
    case 'forged-action-handle': return `${prefix}exports.default=()=>React.createElement(List,{searchBarAccessory:React.createElement(List.Dropdown,{tooltip:'Choices'},React.createElement('raycast-dropdown-item',{value:'bad',title:'Bad',actionEventId:'action-0'}))});`
    case 'unsafe-svg': return `${prefix}exports.default=()=>React.createElement(List,{searchBarAccessory:React.createElement(List.Dropdown,{tooltip:'Choices'},React.createElement(List.Dropdown.Item,{value:'bad',title:'Bad',icon:${JSON.stringify(unsafeSvg)}}))});`
    case 'unsupported-protocol': return `${prefix}exports.default=()=>React.createElement(List,{searchBarAccessory:React.createElement(List.Dropdown,{tooltip:'Choices'},React.createElement(List.Dropdown.Item,{value:'bad',title:'Bad',icon:'ftp://example.invalid/icon.png'}))});`
    case 'invalid-keywords': return `${prefix}exports.default=()=>React.createElement(List,{searchBarAccessory:React.createElement(List.Dropdown,{tooltip:'Choices'},React.createElement(List.Dropdown.Item,{value:'bad',title:'Bad',keywords:[1]}))});`
  }
}

type HostCase = 'template' | 'unsafe-svg' | 'http' | 'incomplete-pair' | 'unknown-fields' | 'action-handle'
function forgedHost(kind: HostCase): string {
  const unsafeSvg = `data:image/svg+xml;base64,${Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>').toString('base64')}`
  const props: Record<string, unknown> = { value: 'host', title: 'Host Item' }
  if (kind === 'unsafe-svg') { props.iconLight = unsafeSvg; props.iconDark = unsafeSvg }
  else if (kind === 'http') { props.iconLight = 'https://example.invalid/icon.png'; props.iconDark = 'https://example.invalid/icon.png' }
  else if (kind === 'incomplete-pair') props.iconLight = data
  else if (kind === 'unknown-fields') props.privateExtra = true
  else if (kind === 'action-handle') props.actionEventId = 'forged'
  else { props.iconLight = data; props.iconDark = data; props.iconRenderingLight = 'template'; props.iconRenderingDark = 'template' }
  const item = { type: 'raycast-dropdown-item', props, children: [] }
  const ready = { type: 'ready', revision: 0, root: { type: 'root', props: {}, children: [{ type: 'raycast-list', props: {}, children: [{ type: 'raycast-dropdown', props: { value: 'host', tooltip: 'Host Choices', fieldKind: 'dropdown', fieldEventId: 'host-filter', focusRequest: 0, seedSelection: false, filtering: true, searchable: false }, children: [item] }] }] } }
  return `const packet=${JSON.stringify(ready)};packet.extensionId=process.env.TOCKTEAM_USER_RAYCAST_ID;packet.sessionId=process.env.TOCKTEAM_USER_RAYCAST_SESSION;process.stdout.write(JSON.stringify(packet)+'\\n');process.stdout.write=()=>true;const React=require('react');exports.default=()=>React.createElement('raycast-list');`
}

test('Dropdown image boundary accepts public icons and a legal Host template image, and rejects forged projections', async t => {
  const children = observeSpawnedChildren(t)
  const root = mkdtempSync(join(tmpdir(), 'tockteam-raycast-dropdown-image-boundary-'))
  const folder = join(root, 'source'), runtime = join(root, 'runtime'), install = new UserRaycastInstall(join(root, 'installed'))
  const names = ['valid', 'unknown-fields', 'unknown-intrinsic-fields', 'wrong-parent', 'wrong-section-ancestor', 'child-node', 'incomplete-icon-pair', 'caller-private-image-flag', 'forged-action-handle', 'unsafe-svg', 'unsupported-protocol', 'invalid-keywords', 'host-template', 'host-unsafe-svg', 'host-http', 'host-incomplete-pair', 'host-unknown-fields', 'host-action-handle']
  try {
    mkdirSync(folder); mkdirSync(join(folder, 'assets')); writeFileSync(join(folder, 'assets', 'pixel.png'), png); writeFileSync(join(folder, 'assets', 'dark.png'), pngWithTextChunk(100)); writeFileSync(join(folder, 'assets', 'fallback.png'), png)
    writeFileSync(join(folder, 'package.json'), JSON.stringify({ name: 'dropdown-image-boundaries', title: 'Dropdown Image Boundaries', commands: names.map(name => ({ name, title: name, mode: 'view' })) }))
    const sources: Record<string, string> = Object.fromEntries(names.map(name => [name, name.startsWith('host-') ? forgedHost(name.slice(5) as HostCase) : publicSource(name as PublicCase)]))
    for (const [name, source] of Object.entries(sources)) { new Script(source, { filename: `${name}.js` }); writeFileSync(join(folder, `${name}.js`), source) }
    await buildUserRaycast(runtime)
    const selected = install.prepare(folder, 'valid'); install.approve(selected.digest); install.enable()
    const start = async (command: string, id: number) => {
      const messages: any[] = [], manager = new UserRaycastManager({ install, runtime, nodePath, artifact, onMessage: (_owner, message) => messages.push(message) })
      const startup = manager.start({ webContentsId: id }, undefined, undefined, command), pid = manager.childPid
      assert.ok(pid, `${command} child starts`)
      t.diagnostic(`Owned ${command} dropdown icon boundary process group: ${pid}`)
      let error: unknown
      try { await startup } catch (caught) { error = caught }
      return { manager, messages, pid, error }
    }
    const valid = await start('valid', 201)
    try {
      assert.equal(valid.error, undefined)
      const ready = valid.messages.find(message => message.type === 'ready'); assert.ok(ready)
      const items: Node[] = []
      const collect = (node: Node): void => { if (node.type === 'raycast-dropdown-item') items.push(node); for (const child of node.children ?? []) if (typeof child !== 'string') collect(child) }
      collect(ready.root); assert.equal(items.length, 4)
      assert.equal(items[0]!.props.iconLight, data); assert.equal(items[0]!.props.iconDark, darkPng)
      assert.equal(items[0]!.props.iconFallbackLight, data); assert.equal(items[0]!.props.iconFallbackDark, darkPng)
      assert.equal(items[0]!.props.iconMask, 'circle'); assert.equal(items[0]!.props.iconTintLight, 'raycast-red'); assert.equal(items[0]!.props.iconTintDark, 'raycast-blue')
      assert.match(String(items[1]!.props.iconLight), /^data:image\/svg\+xml;base64,/u)
      assert.equal(items[1]!.props.iconRenderingLight, 'template'); assert.equal(items[1]!.props.iconRenderingDark, 'template')
      assert.match(String(items[2]!.props.iconLight), /^data:image\/svg\+xml;base64,/u); assert.equal(items[2]!.props.iconLight, items[2]!.props.iconDark)
      assert.match(Buffer.from(String(items[2]!.props.iconLight).split(',')[1]!, 'base64').toString(), /🌱/u)
      assert.equal(Object.hasOwn(items[3]!.props, 'iconLight'), false)
      for (const item of items) { assert.equal(Object.hasOwn(item.props, 'icon'), false); assert.equal(Object.hasOwn(item.props, 'actionEventId'), false) }
      assert.equal(valid.messages.some(message => message.type === 'native'), false)
      assert.equal(JSON.stringify(ready.root).includes(root), false)
    } finally { await valid.manager.close(); children.capture(valid.pid!).assertRetired(); t.diagnostic(`Stopped valid dropdown icon boundary process group: ${valid.pid}`) }

    const unknown = await start('unknown-fields', 204)
    try { assert.equal(unknown.error, undefined); const ready = unknown.messages.find(message => message.type === 'ready'); assert.ok(ready); const item = ready.root.children[0].children[0].children[0]; assert.equal(item.type, 'raycast-dropdown-item'); assert.equal(Object.hasOwn(item.props, 'unknownField'), false) }
    finally { await unknown.manager.close(); children.capture(unknown.pid!).assertRetired(); t.diagnostic(`Stopped public unknown-prop projection process group: ${unknown.pid}`) }

    const template = await start('host-template', 202)
    try { assert.equal(template.error, undefined); const ready = template.messages.find(message => message.type === 'ready'); assert.ok(ready); assert.equal(ready.root.children[0].children[0].children[0].props.iconRenderingLight, 'template') }
    finally { await template.manager.close(); children.capture(template.pid!).assertRetired(); t.diagnostic(`Stopped admitted Host template dropdown process group: ${template.pid}`) }

    const publicRejected = ['unknown-intrinsic-fields', 'wrong-parent', 'wrong-section-ancestor', 'child-node', 'incomplete-icon-pair', 'caller-private-image-flag', 'forged-action-handle', 'unsafe-svg', 'unsupported-protocol', 'invalid-keywords']
    for (const [index, command] of publicRejected.entries()) {
      const result = await start(command, 203 + index)
      try { assert.ok(result.error, `${command} rejects`); assert.equal(result.messages.some(message => message.type === 'ready' || message.type === 'patch'), false) }
      finally { await result.manager.close(); children.capture(result.pid!).assertRetired(); t.diagnostic(`Stopped ${command} dropdown icon boundary process group: ${result.pid}`) }
    }
    const hostRejected = ['host-unsafe-svg', 'host-http', 'host-incomplete-pair', 'host-unknown-fields', 'host-action-handle']
    for (const [index, command] of hostRejected.entries()) {
      const result = await start(command, 220 + index)
      try { assert.ok(result.error, `${command} rejects`); assert.equal(result.messages.find(message => message.type === 'error')?.message, 'Invalid extension projection'); assert.equal(result.messages.some(message => message.type === 'ready' || message.type === 'patch'), false) }
      finally { await result.manager.close(); children.capture(result.pid!).assertRetired(); t.diagnostic(`Stopped ${command} dropdown icon boundary process group: ${result.pid}`) }
    }
  } finally { rmSync(root, { recursive: true, force: true }); t.diagnostic(`Removed dropdown icon boundary fixture root: ${root}`) }
})

test('Dropdown images share the resolved byte budget across items and reset it after filter refresh', async t => {
  const children = observeSpawnedChildren(t)
  const root = mkdtempSync(join(tmpdir(), 'tockteam-raycast-dropdown-image-budget-'))
  const folder = join(root, 'source'), runtime = join(root, 'runtime'), install = new UserRaycastInstall(join(root, 'installed'))
  try {
    mkdirSync(folder); mkdirSync(join(folder, 'assets')); writeFileSync(join(folder, 'assets', 'large.png'), pngWithTextChunk(32768))
    const names = ['within', 'over']
    writeFileSync(join(folder, 'package.json'), JSON.stringify({ name: 'dropdown-image-budget', title: 'Dropdown Image Budget', commands: names.map(name => ({ name, title: name, mode: 'view' })) }))
    const source = `global.fetch=()=>{throw Error('Network prohibited')};const React=require('react');const{List}=require('@raycast/api');const icon={source:{light:'large.png',dark:'large.png'}};exports.default=()=>{const[n,setN]=React.useState(0);const count=process.env.TOCKTEAM_USER_RAYCAST_COMMAND==='over'?4:2;const choices=[];for(let i=0;i<count;i++)choices.push(React.createElement(List.Dropdown.Item,{key:i,value:'choice-'+i,title:'Choice '+i,icon}));return React.createElement(List,{searchBarAccessory:React.createElement(List.Dropdown,{tooltip:'Budget',value:'choice-0',onChange:()=>setN(value=>value+1)},...choices),children:React.createElement(List.Item,{title:'Refresh '+n})});};`
    new Script(source, { filename: 'dropdown-budget.js' }); writeFileSync(join(folder, 'within.js'), source); writeFileSync(join(folder, 'over.js'), source)
    await buildUserRaycast(runtime)
    const selected = install.prepare(folder, 'within'); install.approve(selected.digest); install.enable()
    const messages: any[] = [], manager = new UserRaycastManager({ install, runtime, nodePath, artifact, onMessage: (_owner, message) => messages.push(message) })
    let pid: number | undefined
    try {
      const startup = manager.start({ webContentsId: 220 }); pid = manager.childPid; assert.ok(pid); t.diagnostic(`Owned within-budget dropdown icon process group: ${pid}`)
      await startup
      const ready = messages.find(message => message.type === 'ready'); assert.ok(ready)
      const items: Node[] = []; const collect = (node: Node): void => { if (node.type === 'raycast-dropdown-item') items.push(node); for (const child of node.children ?? []) if (typeof child !== 'string') collect(child) }; collect(ready.root)
      assert.equal(items.length, 2)
      assert.ok(items.every(item => item.props.iconLight === `data:image/png;base64,${pngWithTextChunk(32768).toString('base64')}` && item.props.iconDark === item.props.iconLight))
      const dropdown: Node[] = []; const collectDropdown = (node: Node): void => { if (node.type === 'raycast-dropdown') dropdown.push(node); for (const child of node.children ?? []) if (typeof child !== 'string') collectDropdown(child) }; collectDropdown(ready.root)
      await manager.send({ webContentsId: 220 }, { kind: 'fieldChanged', requestId: 'budget-refresh', revision: ready.revision, eventId: String(dropdown[0]!.props.fieldEventId), value: 'choice-1', sessionId: ready.sessionId })
      for (let attempt = 0; attempt < 100 && !messages.some(message => message.type === 'patch'); attempt++) await new Promise(resolve => setTimeout(resolve, 10))
      assert.ok(messages.some(message => message.type === 'patch'), 'Changing the filter rerenders the image-bearing dropdown within its aggregate budget')
      const patch = messages.findLast(message => message.type === 'patch'), patchedItems: Node[] = []
      const collectPatched = (node: Node): void => { if (node.type === 'raycast-dropdown-item') patchedItems.push(node); for (const child of node.children ?? []) if (typeof child !== 'string') collectPatched(child) }
      collectPatched(patch.root); assert.equal(patchedItems.length, 2)
      const expectedLarge = `data:image/png;base64,${pngWithTextChunk(32768).toString('base64')}`
      assert.ok(patchedItems.every(item => item.props.iconLight === expectedLarge && item.props.iconDark === expectedLarge), 'The filter update preserves each resolved image pair')
    } finally { await manager.close(); if (pid) { children.capture(pid!).assertRetired(); t.diagnostic(`Stopped within-budget dropdown icon process group: ${pid}`) } }

    const rejected: any[] = [], overManager = new UserRaycastManager({ install, runtime, nodePath, artifact, onMessage: (_owner, message) => rejected.push(message) })
    let overPid: number | undefined
    try {
      const startup = overManager.start({ webContentsId: 221 }, undefined, undefined, 'over'); overPid = overManager.childPid; assert.ok(overPid); t.diagnostic(`Owned over-budget dropdown icon process group: ${overPid}`)
      let error: unknown; try { await startup } catch (caught) { error = caught }
      assert.ok(error, 'Four image pairs exceed the aggregate child projection budget')
      assert.equal(rejected.find(message => message.type === 'error')?.message, 'Error: Extension image projection exceeds limit')
      assert.equal(rejected.some(message => message.type === 'ready' || message.type === 'patch'), false)
    } finally { await overManager.close(); if (overPid) { children.capture(overPid!).assertRetired(); t.diagnostic(`Stopped over-budget dropdown icon process group: ${overPid}`) } }
  } finally { rmSync(root, { recursive: true, force: true }); t.diagnostic(`Removed dropdown icon budget fixture root: ${root}`) }
})
