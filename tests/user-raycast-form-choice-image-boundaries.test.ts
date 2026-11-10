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
  const result = Buffer.concat([png.subarray(0, iend), chunk, png.subarray(iend)])
  assert.equal(result.length, targetBytes)
  return result
}

type PublicCase = 'valid' | 'public-unknown-field' | 'raw-unknown-field' | 'raw-private-image-flag' | 'wrong-parent' | 'wrong-section-ancestor' | 'collection-dropdown' | 'child-node' | 'incomplete-pair' | 'missing-value' | 'action-handle' | 'unsafe-svg' | 'unsupported-protocol'
function publicSource(kind: PublicCase): string {
  const prefix = `global.fetch=()=>{throw Error('Network prohibited')};const React=require('react');const{Form,List,Icon,Image,Color}=require('@raycast/api');`
  const unsafeSvg = `data:image/svg+xml;base64,${Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>').toString('base64')}`
  switch (kind) {
    case 'valid': return `${prefix}const icon={source:{light:'pixel.png',dark:'pixel.png'},mask:Image.Mask.Circle,tintColor:{light:Color.Red,dark:Color.Blue}};exports.default=()=>React.createElement(Form,null,React.createElement(Form.Dropdown,{id:'choice',title:'Choice',defaultValue:'image'},React.createElement(Form.Dropdown.Section,{title:'Choices'},React.createElement(Form.Dropdown.Item,{value:'image',title:'Image',icon,keywords:['first','second']}),React.createElement(Form.Dropdown.Item,{value:'built-in',title:'Built In',icon:Icon.Star}),React.createElement(Form.Dropdown.Item,{value:'emoji',title:'Emoji',icon:'🌱'}),React.createElement(Form.Dropdown.Item,{value:'none',title:'None',icon:null}))));`
    case 'public-unknown-field': return `${prefix}exports.default=()=>React.createElement(Form,null,React.createElement(Form.Dropdown,{id:'choice',title:'Choice'},React.createElement(Form.Dropdown.Item,{value:'choice',title:'Choice',extraCallerProperty:'discard'})));`
    case 'raw-unknown-field': return `${prefix}exports.default=()=>React.createElement(Form,null,React.createElement(Form.Dropdown,{id:'choice',title:'Choice'},React.createElement('raycast-form-dropdown-item',{value:'choice',title:'Choice',unknownField:true})));`
    case 'raw-private-image-flag': return `${prefix}exports.default=()=>React.createElement(Form,null,React.createElement(Form.Dropdown,{id:'choice',title:'Choice'},React.createElement('raycast-form-dropdown-item',{value:'choice',title:'Choice',iconLight:${JSON.stringify(data)},iconDark:${JSON.stringify(data)},iconRenderingLight:'template',iconRenderingDark:'template'})));`
    case 'wrong-parent': return `${prefix}exports.default=()=>React.createElement(Form,null,React.createElement(Form.Dropdown.Item,{value:'loose',title:'Loose'}));`
    case 'wrong-section-ancestor': return `${prefix}exports.default=()=>React.createElement(Form,null,React.createElement('raycast-section',{title:'Other'},React.createElement('raycast-form-dropdown-item',{value:'loose',title:'Loose'})));`
    case 'collection-dropdown': return `${prefix}exports.default=()=>React.createElement(List,{searchBarAccessory:React.createElement(List.Dropdown,{tooltip:'Choices'},React.createElement(Form.Dropdown.Item,{value:'wrong',title:'Wrong Parent'}))});`
    case 'child-node': return `${prefix}exports.default=()=>React.createElement(Form,null,React.createElement(Form.Dropdown,{id:'choice',title:'Choice'},React.createElement(Form.Dropdown.Item,{value:'child',title:'Child'},React.createElement('span',null,'unexpected'))));`
    case 'incomplete-pair': return `${prefix}exports.default=()=>React.createElement(Form,null,React.createElement(Form.Dropdown,{id:'choice',title:'Choice'},React.createElement('raycast-form-dropdown-item',{value:'bad',title:'Bad',iconLight:${JSON.stringify(data)}})));`
    case 'missing-value': return `${prefix}exports.default=()=>React.createElement(Form,null,React.createElement(Form.Dropdown,{id:'choice',title:'Choice'},React.createElement('raycast-form-dropdown-item',{title:'Missing Value'})));`
    case 'action-handle': return `${prefix}exports.default=()=>React.createElement(Form,null,React.createElement(Form.Dropdown,{id:'choice',title:'Choice'},React.createElement('raycast-form-dropdown-item',{value:'bad',title:'Bad',actionEventId:'forged'})));`
    case 'unsafe-svg': return `${prefix}exports.default=()=>React.createElement(Form,null,React.createElement(Form.Dropdown,{id:'choice',title:'Choice'},React.createElement(Form.Dropdown.Item,{value:'bad',title:'Bad',icon:${JSON.stringify(unsafeSvg)}})));`
    case 'unsupported-protocol': return `${prefix}exports.default=()=>React.createElement(Form,null,React.createElement(Form.Dropdown,{id:'choice',title:'Choice'},React.createElement(Form.Dropdown.Item,{value:'bad',title:'Bad',icon:'ftp://example.invalid/icon.png'})));`
  }
}

type HostCase = 'template' | 'unsafe-svg' | 'http' | 'incomplete-pair' | 'unknown-field' | 'invalid-image-mode' | 'action-handle' | 'missing-value' | 'wrong-parent' | 'child-node'
function forgedHost(kind: HostCase): string {
  const unsafeSvg = `data:image/svg+xml;base64,${Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>').toString('base64')}`
  const props: Record<string, unknown> = { value: 'host', title: 'Host Item' }
  if (kind === 'unsafe-svg') { props.iconLight = unsafeSvg; props.iconDark = unsafeSvg }
  else if (kind === 'http') { props.iconLight = 'https://example.invalid/icon.png'; props.iconDark = 'https://example.invalid/icon.png' }
  else if (kind === 'incomplete-pair') props.iconLight = data
  else if (kind === 'unknown-field') props.privateExtra = true
  else if (kind === 'invalid-image-mode') { props.iconLight = data; props.iconDark = data; props.iconRenderingLight = 'unsafe'; props.iconRenderingDark = 'template' }
  else if (kind === 'action-handle') props.actionEventId = 'forged'
  else if (kind === 'missing-value') delete props.value
  else { props.iconLight = data; props.iconDark = data; props.iconRenderingLight = 'template'; props.iconRenderingDark = 'template' }
  const item = { type: 'raycast-form-dropdown-item', props, children: kind === 'child-node' ? ['unexpected'] : [] }
  const field = { type: 'raycast-text-field', props: { id: 'choice', title: 'Choice', fieldKind: 'dropdown', value: 'host', defaultValue: 'host', fieldEventId: 'field-choice', focusRequest: 0 }, children: kind === 'wrong-parent' ? [] : [item] }
  const form = { type: 'raycast-form', props: { formId: 'form-1', navigationDepth: 0, preferenceSetup: false }, children: kind === 'wrong-parent' ? [field, item] : [field] }
  const ready = { type: 'ready', revision: 0, root: { type: 'root', props: {}, children: [form] } }
  return `const packet=${JSON.stringify(ready)};packet.extensionId=process.env.TOCKTEAM_USER_RAYCAST_ID;packet.sessionId=process.env.TOCKTEAM_USER_RAYCAST_SESSION;process.stdout.write(JSON.stringify(packet)+'\\n');process.stdout.write=()=>true;const React=require('react');exports.default=()=>React.createElement('raycast-form');`
}

test('Form choice item admission accepts public icons and a legal Host template, and rejects forged projections', async t => {
  const children = observeSpawnedChildren(t)
  const root = mkdtempSync(join(tmpdir(), 'tockteam-raycast-form-choice-image-boundary-'))
  const folder = join(root, 'source'), runtime = join(root, 'runtime'), install = new UserRaycastInstall(join(root, 'installed'))
  const publicCases: PublicCase[] = ['valid', 'public-unknown-field', 'raw-unknown-field', 'raw-private-image-flag', 'wrong-parent', 'wrong-section-ancestor', 'collection-dropdown', 'child-node', 'incomplete-pair', 'missing-value', 'action-handle', 'unsafe-svg', 'unsupported-protocol']
  const hostCases = ['host-template', 'host-unsafe-svg', 'host-http', 'host-incomplete-pair', 'host-unknown-field', 'host-invalid-image-mode', 'host-action-handle', 'host-missing-value', 'host-wrong-parent', 'host-child-node'] as const
  const names = [...publicCases, ...hostCases]
  try {
    mkdirSync(folder); mkdirSync(join(folder, 'assets')); writeFileSync(join(folder, 'assets', 'pixel.png'), png)
    writeFileSync(join(folder, 'package.json'), JSON.stringify({ name: 'form-choice-image-boundaries', title: 'Form Choice Image Boundaries', commands: names.map(name => ({ name, title: name, mode: 'view' })) }))
    for (const name of publicCases) { const source = publicSource(name); new Script(source, { filename: `${name}.js` }); writeFileSync(join(folder, `${name}.js`), source) }
    for (const name of hostCases) { const source = forgedHost(name.slice(5) as HostCase); new Script(source, { filename: `${name}.js` }); writeFileSync(join(folder, `${name}.js`), source) }
    await buildUserRaycast(runtime)
    const selected = install.prepare(folder, 'valid'); install.approve(selected.digest); install.enable()
    const start = async (command: string, id: number) => {
      const messages: any[] = [], manager = new UserRaycastManager({ install, runtime, nodePath, artifact, onMessage: (_owner, message) => messages.push(message) })
      const startup = manager.start({ webContentsId: id }, undefined, undefined, command), pid = manager.childPid
      assert.ok(pid, `${command} child starts`)
      t.diagnostic(`Owned ${command} Form choice image boundary process group: ${pid}`)
      let error: unknown
      try { await startup } catch (caught) { error = caught }
      return { manager, messages, pid, error }
    }
    const valid = await start('valid', 251)
    try {
      assert.equal(valid.error, undefined)
      const ready = valid.messages.find(message => message.type === 'ready'); assert.ok(ready)
      const items: Node[] = []; const visit = (node: Node): void => { if (node.type === 'raycast-form-dropdown-item') items.push(node); for (const child of node.children ?? []) if (typeof child !== 'string') visit(child) }; visit(ready.root)
      assert.equal(items.length, 4)
      assert.equal(items[0]!.props.iconLight, data); assert.equal(items[0]!.props.iconDark, data)
      assert.equal(items[0]!.props.iconMask, 'circle'); assert.equal(items[0]!.props.iconTintLight, 'raycast-red'); assert.equal(items[0]!.props.iconTintDark, 'raycast-blue')
      assert.match(String(items[1]!.props.iconLight), /^data:image\/svg\+xml;base64,/u)
      assert.match(Buffer.from(String(items[2]!.props.iconLight).split(',')[1]!, 'base64').toString(), /🌱/u)
      assert.equal(Object.hasOwn(items[3]!.props, 'iconLight'), false)
      assert.equal(Object.hasOwn(items[0]!.props, 'icon'), false); assert.equal(Object.hasOwn(items[0]!.props, 'actionEventId'), false)
      assert.equal(valid.messages.some(message => message.type === 'native'), false)
    } finally { await valid.manager.close(); children.capture(valid.pid!).assertRetired(); t.diagnostic(`Stopped valid Form choice image boundary process group: ${valid.pid}`) }

    const publicDropped = await start('public-unknown-field', 252)
    try { assert.equal(publicDropped.error, undefined); const ready = publicDropped.messages.find(message => message.type === 'ready'); assert.ok(ready); const item = ready.root.children[0].children[0].children[0]; assert.equal(item.type, 'raycast-form-dropdown-item'); assert.equal(Object.hasOwn(item.props, 'extraCallerProperty'), false) }
    finally { await publicDropped.manager.close(); children.capture(publicDropped.pid!).assertRetired(); t.diagnostic(`Stopped public caller-prop Form choice process group: ${publicDropped.pid}`) }

    const legalHost = await start('host-template', 253)
    try { assert.equal(legalHost.error, undefined); const ready = legalHost.messages.find(message => message.type === 'ready'); assert.ok(ready); assert.equal(ready.root.children[0].children[0].children[0].props.iconRenderingLight, 'template') }
    finally { await legalHost.manager.close(); children.capture(legalHost.pid!).assertRetired(); t.diagnostic(`Stopped admitted Host template Form choice process group: ${legalHost.pid}`) }

    const publicRejected: PublicCase[] = ['raw-unknown-field', 'raw-private-image-flag', 'wrong-parent', 'wrong-section-ancestor', 'collection-dropdown', 'child-node', 'incomplete-pair', 'missing-value', 'action-handle', 'unsafe-svg', 'unsupported-protocol']
    for (const [index, command] of publicRejected.entries()) {
      const result = await start(command, 254 + index)
      try { assert.ok(result.error, `${command} rejects`); assert.equal(result.messages.some(message => message.type === 'ready' || message.type === 'patch'), false) }
      finally { await result.manager.close(); children.capture(result.pid!).assertRetired(); t.diagnostic(`Stopped ${command} Form choice image boundary process group: ${result.pid}`) }
    }
    const hostRejected: HostCase[] = ['unsafe-svg', 'http', 'incomplete-pair', 'unknown-field', 'invalid-image-mode', 'action-handle', 'missing-value', 'wrong-parent', 'child-node']
    for (const [index, kind] of hostRejected.entries()) {
      const command = `host-${kind}`, result = await start(command, 270 + index)
      try { assert.ok(result.error, `${command} rejects`); assert.equal(result.messages.find(message => message.type === 'error')?.type, 'error'); assert.equal(result.messages.some(message => message.type === 'ready' || message.type === 'patch'), false) }
      finally { await result.manager.close(); children.capture(result.pid!).assertRetired(); t.diagnostic(`Stopped ${command} Form choice image boundary process group: ${result.pid}`) }
    }
  } finally { rmSync(root, { recursive: true, force: true }); t.diagnostic(`Removed Form choice image boundary fixture root: ${root}`) }
})

test('Form choice image budget admits two 32 KiB pairs through a field refresh and rejects four', async t => {
  const children = observeSpawnedChildren(t)
  const root = mkdtempSync(join(tmpdir(), 'tockteam-raycast-form-choice-image-budget-'))
  const folder = join(root, 'source'), runtime = join(root, 'runtime'), install = new UserRaycastInstall(join(root, 'installed'))
  try {
    mkdirSync(folder); mkdirSync(join(folder, 'assets')); writeFileSync(join(folder, 'assets', 'large.png'), pngWithTextChunk(32768))
    const names = ['within', 'over']
    const source = `global.fetch=()=>{throw Error('Network prohibited')};const React=require('react');const{Form}=require('@raycast/api');const icon={source:{light:'large.png',dark:'large.png'}};exports.default=()=>React.createElement(Form,null,React.createElement(Form.Dropdown,{id:'choice',title:'Choice',defaultValue:'choice-0'},...Array.from({length:process.env.TOCKTEAM_USER_RAYCAST_COMMAND==='over'?4:2},(_,index)=>React.createElement(Form.Dropdown.Item,{key:index,value:'choice-'+index,title:'Choice '+index,icon}))));`
    new Script(source, { filename: 'form-choice-image-budget.js' })
    for (const name of names) writeFileSync(join(folder, `${name}.js`), source)
    writeFileSync(join(folder, 'package.json'), JSON.stringify({ name: 'form-choice-image-budget', title: 'Form Choice Image Budget', commands: names.map(name => ({ name, title: name, mode: 'view' })) }))
    await buildUserRaycast(runtime)
    const selected = install.prepare(folder, 'within'); install.approve(selected.digest); install.enable()
    const start = (command: string, id: number) => {
      const messages: any[] = [], manager = new UserRaycastManager({ install, runtime, nodePath, artifact, onMessage: (_owner, message) => messages.push(message) })
      const startup = manager.start({ webContentsId: id }, undefined, undefined, command), pid = manager.childPid
      assert.ok(pid, `${command} budget fixture starts`); t.diagnostic(`Owned ${command} Form choice budget process group: ${pid}`)
      return { messages, manager, pid, startup }
    }
    const within = start('within', 290)
    try {
      await within.startup
      const ready = within.messages.find(message => message.type === 'ready'); assert.ok(ready)
      const field = ready.root.children[0].children.find((node: Node) => node.type === 'raycast-text-field' && node.props.fieldKind === 'dropdown')
      assert.ok(field)
      const collect = (root: Node): Node[] => { const items: Node[] = []; const visit = (node: Node): void => { if (node.type === 'raycast-form-dropdown-item') items.push(node); for (const child of node.children ?? []) if (typeof child !== 'string') visit(child) }; visit(root); return items }
      assert.equal(collect(ready.root).length, 2)
      assert.ok(collect(ready.root).every(item => typeof item.props.iconLight === 'string' && item.props.iconLight === item.props.iconDark))
      await within.manager.send({ webContentsId: 290 }, { kind: 'fieldChanged', requestId: 'form-choice-budget-refresh', revision: ready.revision, eventId: String(field.props.fieldEventId), value: 'choice-1', sessionId: ready.sessionId })
      for (let attempt = 0; attempt < 100 && !within.messages.some(message => message.type === 'patch'); attempt++) await new Promise(resolve => setTimeout(resolve, 10))
      const patch = within.messages.findLast(message => message.type === 'patch'); assert.ok(patch, 'Changing a Form filter refreshes both resolved image pairs')
      assert.equal(collect(patch.root).length, 2); assert.ok(collect(patch.root).every(item => item.props.iconLight === item.props.iconDark))
    } finally { await within.manager.close(); children.capture(within.pid!).assertRetired(); t.diagnostic(`Stopped within-budget Form choice process group: ${within.pid}`) }

    const over = start('over', 291)
    try {
      let error: unknown; try { await over.startup } catch (caught) { error = caught }
      assert.ok(error, 'Four 32 KiB Form choice pairs exceed the aggregate child projection budget')
      assert.ok(over.messages.some(message => message.type === 'error'))
      assert.equal(over.messages.some(message => message.type === 'ready' || message.type === 'patch'), false)
    } finally { await over.manager.close(); children.capture(over.pid!).assertRetired(); t.diagnostic(`Stopped over-budget Form choice process group: ${over.pid}`) }
  } finally { rmSync(root, { recursive: true, force: true }); t.diagnostic(`Removed Form choice image budget fixture root: ${root}`) }
})
