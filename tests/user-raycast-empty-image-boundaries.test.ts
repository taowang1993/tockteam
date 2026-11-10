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

type PublicCase = 'valid' | 'public-extra' | 'raw-private-flags' | 'raw-unknown-fields' | 'illegal-metadata' | 'arbitrary-children' | 'multiple-panels' | 'wrong-parent' | 'duplicate-empty' | 'unsafe-svg' | 'unsupported-protocol' | 'missing-resource'
function publicSource(kind: PublicCase): string {
  const prefix = `global.fetch=()=>{throw Error('Network prohibited')};const React=require('react');const{List,Grid,Form,Action,ActionPanel,Icon}=require('@raycast/api');`
  const unsafeSvg = `data:image/svg+xml;base64,${Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>').toString('base64')}`
  switch (kind) {
    case 'valid': return `${prefix}exports.default=()=>React.createElement(List,null,React.createElement(List.EmptyView,{title:'Empty',description:'No items',icon:{source:'empty.png'}}));`
    case 'public-extra': return `${prefix}exports.default=()=>React.createElement(Grid,null,React.createElement(Grid.EmptyView,{title:'Empty',description:'No items',icon:{source:'empty.png'},unknownCallerField:'discard'}));`
    case 'raw-private-flags': return `${prefix}exports.default=()=>React.createElement(List,null,React.createElement('raycast-empty',{title:'Empty',iconLight:${JSON.stringify(data)},iconDark:${JSON.stringify(data)},iconRenderingLight:'template',iconRenderingDark:'template'}));`
    case 'raw-unknown-fields': return `${prefix}exports.default=()=>React.createElement(List,null,React.createElement('raycast-empty',{title:'Empty',unknownField:'reject'}));`
    case 'illegal-metadata': return `${prefix}exports.default=()=>React.createElement(List,null,React.createElement(List.EmptyView,{title:42,description:'No items'}));`
    case 'arbitrary-children': return `${prefix}exports.default=()=>React.createElement(List,null,React.createElement(List.EmptyView,{title:'Empty'},'unexpected child'));`
    case 'multiple-panels': return `${prefix}exports.default=()=>React.createElement(List,null,React.createElement(List.EmptyView,{title:'Empty',actions:[React.createElement(ActionPanel,{key:'first'},React.createElement(Action,{title:'First',onAction:()=>{}})),React.createElement(ActionPanel,{key:'second'})]}));`
    case 'wrong-parent': return `${prefix}exports.default=()=>React.createElement(Form,null,React.createElement(List.EmptyView,{title:'Wrong Parent'}));`
    case 'duplicate-empty': return `${prefix}exports.default=()=>React.createElement(List,null,React.createElement(List.EmptyView,{title:'First'}),React.createElement(List.EmptyView,{title:'Second'}));`
    case 'unsafe-svg': return `${prefix}exports.default=()=>React.createElement(List,null,React.createElement(List.EmptyView,{title:'Unsafe',icon:${JSON.stringify(unsafeSvg)}}));`
    case 'unsupported-protocol': return `${prefix}exports.default=()=>React.createElement(List,null,React.createElement(List.EmptyView,{title:'Remote',icon:'ftp://example.invalid/icon.png'}));`
    case 'missing-resource': return `${prefix}exports.default=()=>React.createElement(List,null,React.createElement(List.EmptyView,{title:'Missing',icon:'missing.png'}));`
  }
}

type HostCase = 'template' | 'unsafe-svg' | 'http' | 'incomplete-pair' | 'unknown-field' | 'invalid-image-mode' | 'illegal-metadata' | 'multiple-panels' | 'wrong-parent' | 'duplicate-empty' | 'arbitrary-child'
function forgedHost(kind: HostCase): string {
  const unsafeSvg = `data:image/svg+xml;base64,${Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>').toString('base64')}`
  const props: Record<string, unknown> = { title: 'Host Empty', description: 'Safe fixture' }
  if (kind === 'template' || kind === 'multiple-panels') { props.iconLight = data; props.iconDark = data; props.iconRenderingLight = 'template'; props.iconRenderingDark = 'template' }
  else if (kind === 'unsafe-svg') { props.iconLight = unsafeSvg; props.iconDark = unsafeSvg }
  else if (kind === 'http') { props.iconLight = 'https://example.invalid/icon.png'; props.iconDark = 'https://example.invalid/icon.png' }
  else if (kind === 'incomplete-pair') props.iconLight = data
  else if (kind === 'unknown-field') props.unknownField = true
  else if (kind === 'invalid-image-mode') { props.iconLight = data; props.iconDark = data; props.iconRenderingLight = 'unsafe'; props.iconRenderingDark = 'template' }
  else if (kind === 'illegal-metadata') props.title = 42
  const panel = { type: 'raycast-action-panel', props: {}, children: [{ type: 'raycast-action', props: { title: 'Host Action', actionEventId: 'action-0' }, children: [] }] }
  const empty = { type: 'raycast-empty', props, children: kind === 'arbitrary-child' ? ['unexpected'] : kind === 'multiple-panels' ? [panel, { type: 'raycast-action-panel', props: {}, children: [] }] : ['template', 'invalid-image-mode'].includes(kind) ? [panel] : [] }
  const listChildren = kind === 'duplicate-empty' ? [empty, { type: 'raycast-empty', props: { title: 'Second' }, children: [] }] : [empty]
  const list = { type: 'raycast-list', props: { filtering: true, keepSectionOrder: false, searchable: false }, children: listChildren }
  const field = { type: 'raycast-text-field', props: { id: 'name', title: 'Name', fieldKind: 'text', value: 'Existing value', fieldEventId: 'field-name', focusRequest: 0 }, children: [] }
  const rootChild = kind === 'wrong-parent' ? { type: 'raycast-form', props: { formId: 'form-1', navigationDepth: 0, preferenceSetup: false }, children: [field, empty] } : list
  const ready = { type: 'ready', revision: 0, root: { type: 'root', props: { searchable: false, querySequence: 0, navigationDepth: 0, preferenceSetup: false }, children: [rootChild] } }
  return `const packet=${JSON.stringify(ready)};packet.extensionId=process.env.TOCKTEAM_USER_RAYCAST_ID;packet.sessionId=process.env.TOCKTEAM_USER_RAYCAST_SESSION;process.stdout.write(JSON.stringify(packet)+'\\n');process.stdout.write=()=>true;const React=require('react');exports.default=()=>React.createElement('raycast-list');`
}

test('EmptyView public and Host projections admit only safe icons and one ActionPanel', async t => {
  const children = observeSpawnedChildren(t)
  const root = mkdtempSync(join(tmpdir(), 'tockteam-raycast-empty-image-boundary-'))
  const folder = join(root, 'source'), runtime = join(root, 'runtime'), install = new UserRaycastInstall(join(root, 'installed'))
  const publicCases: PublicCase[] = ['valid', 'public-extra', 'raw-private-flags', 'raw-unknown-fields', 'illegal-metadata', 'arbitrary-children', 'multiple-panels', 'wrong-parent', 'duplicate-empty', 'unsafe-svg', 'unsupported-protocol', 'missing-resource']
  const hostCases = ['host-template', 'host-unsafe-svg', 'host-http', 'host-incomplete-pair', 'host-unknown-field', 'host-invalid-image-mode', 'host-illegal-metadata', 'host-multiple-panels', 'host-wrong-parent', 'host-duplicate-empty', 'host-arbitrary-child'] as const
  const names = [...publicCases, ...hostCases]
  try {
    mkdirSync(folder); mkdirSync(join(folder, 'assets')); writeFileSync(join(folder, 'assets', 'empty.png'), png)
    writeFileSync(join(folder, 'package.json'), JSON.stringify({ name: 'empty-image-boundaries', title: 'Empty Image Boundaries', commands: names.map(name => ({ name, title: name, mode: 'view' })) }))
    for (const name of publicCases) { const source = publicSource(name); new Script(source, { filename: `${name}.js` }); writeFileSync(join(folder, `${name}.js`), source) }
    for (const name of hostCases) { const source = forgedHost(name.slice(5) as HostCase); new Script(source, { filename: `${name}.js` }); writeFileSync(join(folder, `${name}.js`), source) }
    await buildUserRaycast(runtime)
    const selected = install.prepare(folder, 'valid'); install.approve(selected.digest); install.enable()
    const start = async (command: string, id: number) => {
      const messages: any[] = [], manager = new UserRaycastManager({ install, runtime, nodePath, artifact, onMessage: (_owner, message) => messages.push(message) })
      const startup = manager.start({ webContentsId: id }, undefined, undefined, command), pid = manager.childPid
      assert.ok(pid, `${command} child starts`)
      t.diagnostic(`Owned ${command} EmptyView boundary process group: ${pid}`)
      let error: unknown
      try { await startup } catch (caught) { error = caught }
      return { manager, messages, pid, error }
    }

    const valid = await start('valid', 321)
    try { assert.equal(valid.error, undefined); const ready = valid.messages.find(message => message.type === 'ready'); assert.ok(ready); const empty = ready.root.children[0].children[0]; assert.equal(empty.type, 'raycast-empty'); assert.equal(empty.props.iconLight, data); assert.equal(empty.props.iconDark, data) }
    finally { await valid.manager.close(); children.capture(valid.pid!).assertRetired(); t.diagnostic(`Stopped valid EmptyView boundary process group: ${valid.pid}`) }

    const publicExtra = await start('public-extra', 322)
    try { assert.equal(publicExtra.error, undefined); const ready = publicExtra.messages.find(message => message.type === 'ready'); assert.ok(ready); const empty = ready.root.children[0].children[0]; assert.equal(Object.hasOwn(empty.props, 'unknownCallerField'), false) }
    finally { await publicExtra.manager.close(); children.capture(publicExtra.pid!).assertRetired(); t.diagnostic(`Stopped public EmptyView extra-prop process group: ${publicExtra.pid}`) }

    const hostTemplate = await start('host-template', 323)
    try { assert.equal(hostTemplate.error, undefined); const ready = hostTemplate.messages.find(message => message.type === 'ready'); assert.ok(ready); const empty = ready.root.children[0].children[0]; assert.equal(empty.props.iconRenderingLight, 'template'); assert.equal(empty.children[0].type, 'raycast-action-panel'); assert.equal(empty.children[0].children[0].props.actionEventId, 'action-0') }
    finally { await hostTemplate.manager.close(); children.capture(hostTemplate.pid!).assertRetired(); t.diagnostic(`Stopped legal Host EmptyView process group: ${hostTemplate.pid}`) }

    const publicRejected: PublicCase[] = ['raw-private-flags', 'raw-unknown-fields', 'illegal-metadata', 'arbitrary-children', 'multiple-panels', 'wrong-parent', 'duplicate-empty', 'unsafe-svg', 'unsupported-protocol', 'missing-resource']
    for (const [index, command] of publicRejected.entries()) {
      const result = await start(command, 324 + index)
      try { assert.ok(result.error, `${command} rejects`); assert.equal(result.messages.some(message => message.type === 'ready' || message.type === 'patch'), false) }
      finally { await result.manager.close(); children.capture(result.pid!).assertRetired(); t.diagnostic(`Stopped ${command} EmptyView boundary process group: ${result.pid}`) }
    }

    const hostRejected: HostCase[] = ['unsafe-svg', 'http', 'incomplete-pair', 'unknown-field', 'invalid-image-mode', 'illegal-metadata', 'multiple-panels', 'wrong-parent', 'duplicate-empty', 'arbitrary-child']
    for (const [index, kind] of hostRejected.entries()) {
      const command = `host-${kind}`, result = await start(command, 340 + index)
      try { assert.ok(result.error, `${command} rejects`); assert.ok(result.messages.some(message => message.type === 'error')); assert.equal(result.messages.some(message => message.type === 'ready' || message.type === 'patch'), false) }
      finally { await result.manager.close(); children.capture(result.pid!).assertRetired(); t.diagnostic(`Stopped ${command} EmptyView boundary process group: ${result.pid}`) }
    }
  } finally { rmSync(root, { recursive: true, force: true }); t.diagnostic(`Removed EmptyView boundary fixture root: ${root}`) }
})

test('EmptyView image budget admits two 32 KiB pairs through an action refresh and rejects four', async t => {
  const children = observeSpawnedChildren(t)
  const root = mkdtempSync(join(tmpdir(), 'tockteam-raycast-empty-image-budget-'))
  const folder = join(root, 'source'), runtime = join(root, 'runtime'), install = new UserRaycastInstall(join(root, 'installed'))
  try {
    mkdirSync(folder); mkdirSync(join(folder, 'assets')); writeFileSync(join(folder, 'assets', 'large.png'), pngWithTextChunk(32768))
    const names = ['within', 'over']
    const source = `global.fetch=()=>{throw Error('Network prohibited')};const React=require('react');const{List,Grid,Action,ActionPanel}=require('@raycast/api');exports.default=()=>{const[revision,setRevision]=React.useState(0);const count=process.env.TOCKTEAM_USER_RAYCAST_COMMAND==='over'?4:2;const collections=Array.from({length:count},(_,index)=>{const Collection=index%2===0?List:Grid;const empty=React.createElement(Collection.EmptyView,{title:'Empty '+index,description:'Refresh '+revision,icon:{source:{light:'large.png',dark:'large.png'}},actions:React.createElement(ActionPanel,null,React.createElement(Action,{title:'Refresh',onAction:()=>setRevision(revision+1)}))});return React.createElement(Collection,{key:index},empty)});return React.createElement(React.Fragment,null,...collections)};`
    new Script(source, { filename: 'empty-image-budget.js' })
    for (const name of names) writeFileSync(join(folder, `${name}.js`), source)
    writeFileSync(join(folder, 'package.json'), JSON.stringify({ name: 'empty-image-budget', title: 'Empty Image Budget', commands: names.map(name => ({ name, title: name, mode: 'view' })) }))
    await buildUserRaycast(runtime)
    const selected = install.prepare(folder, 'within'); install.approve(selected.digest); install.enable()
    const start = (command: string, id: number) => {
      const messages: any[] = [], manager = new UserRaycastManager({ install, runtime, nodePath, artifact, onMessage: (_owner, message) => messages.push(message) })
      const startup = manager.start({ webContentsId: id }, undefined, undefined, command), pid = manager.childPid
      assert.ok(pid, `${command} EmptyView budget fixture starts`); t.diagnostic(`Owned ${command} EmptyView budget process group: ${pid}`)
      return { messages, manager, pid, startup }
    }
    const within = start('within', 370)
    try {
      await within.startup
      const ready = within.messages.find(message => message.type === 'ready'); assert.ok(ready)
      const collect = (root: Node): Node[] => { const found: Node[] = []; const visit = (node: Node): void => { if (node.type === 'raycast-empty') found.push(node); for (const child of node.children ?? []) if (typeof child !== 'string') visit(child) }; visit(root); return found }
      const empty = collect(ready.root); assert.equal(empty.length, 2)
      const expected = `data:image/png;base64,${pngWithTextChunk(32768).toString('base64')}`
      assert.ok(empty.every(node => node.props.iconLight === expected && node.props.iconDark === expected))
      const action = empty.flatMap(node => node.children).flatMap(child => typeof child === 'string' ? [] : child.children).find((node): node is Node => typeof node !== 'string' && node.type === 'raycast-action')
      assert.ok(action)
      await within.manager.send({ webContentsId: 370 }, { kind: 'action', revision: ready.revision, eventId: String(action.props.actionEventId), sessionId: ready.sessionId })
      for (let attempt = 0; attempt < 100 && !within.messages.some(message => message.type === 'patch'); attempt++) await new Promise(resolve => setTimeout(resolve, 10))
      const patch = within.messages.findLast(message => message.type === 'patch'); assert.ok(patch, 'An EmptyView action refreshes the image-bearing tree')
      assert.equal(collect(patch.root).length, 2); assert.ok(collect(patch.root).every(node => node.props.iconLight === expected && node.props.iconDark === expected))
    } finally { await within.manager.close(); children.capture(within.pid!).assertRetired(); t.diagnostic(`Stopped within-budget EmptyView process group: ${within.pid}`) }

    const over = start('over', 371)
    try {
      let error: unknown; try { await over.startup } catch (caught) { error = caught }
      assert.ok(error, 'Four 32 KiB EmptyView image pairs exceed the aggregate projection budget')
      assert.ok(over.messages.some(message => message.type === 'error'))
      assert.equal(over.messages.some(message => message.type === 'ready' || message.type === 'patch'), false)
    } finally { await over.manager.close(); children.capture(over.pid!).assertRetired(); t.diagnostic(`Stopped over-budget EmptyView process group: ${over.pid}`) }
  } finally { rmSync(root, { recursive: true, force: true }); t.diagnostic(`Removed EmptyView image budget fixture root: ${root}`) }
})
