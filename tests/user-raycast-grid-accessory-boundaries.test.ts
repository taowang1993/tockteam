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
  const crc32 = (bytes: Buffer): number => { let crc = 0xffffffff; for (const byte of bytes) { crc ^= byte; for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0) }; return (crc ^ 0xffffffff) >>> 0 }
  let cursor = 8, iend = -1
  while (cursor + 12 <= png.length) { const size = png.readUInt32BE(cursor); if (png.toString('ascii', cursor + 4, cursor + 8) === 'IEND') { iend = cursor; break }; cursor += 12 + size }
  assert.ok(iend >= 0)
  const length = targetBytes - png.length, payload = Buffer.alloc(length - 12, 0x78), chunk = Buffer.alloc(length)
  chunk.writeUInt32BE(payload.length, 0); Buffer.from('tEXt').copy(chunk, 4); payload.copy(chunk, 8)
  chunk.writeUInt32BE(crc32(chunk.subarray(4, 8 + payload.length)), 8 + payload.length)
  const result = Buffer.concat([png.subarray(0, 8), png.subarray(8, iend), chunk, png.subarray(iend)])
  assert.equal(result.length, targetBytes)
  return result
}

const hostAccessoryReady = (props: Record<string, unknown>): string => `const ext=process.env.TOCKTEAM_USER_RAYCAST_ID,session=process.env.TOCKTEAM_USER_RAYCAST_SESSION;
const root={type:'root',props:{},children:[{type:'raycast-grid',props:{},children:[{type:'raycast-grid-item',props:{id:'row',title:'Row'},children:[{type:'raycast-grid-accessory',props:${JSON.stringify(props)},children:[]}]}]}]};
process.stdout.write(JSON.stringify({type:'ready',extensionId:ext,sessionId:session,revision:0,root})+'\\n');
process.stdout.write=()=>true;const React=require('react');exports.default=()=>React.createElement('raycast-grid');`
const rawGrid = (accessory: string, itemChildren = true): string => `const React=require('react');const{Grid}=require('@raycast/api');
exports.default=()=>React.createElement(Grid,null,React.createElement('raycast-grid-item',{id:'row',title:'Row'},${itemChildren ? accessory : ''}));`

test('public Grid accessories and forged Host packets enforce the direct leaf boundary', async t => {
  const children = observeSpawnedChildren(t)
  const root = mkdtempSync(join(tmpdir(), 'tockteam-raycast-grid-accessory-boundary-'))
  const folder = join(root, 'source'), runtime = join(root, 'runtime'), install = new UserRaycastInstall(join(root, 'installed'))
  try {
    mkdirSync(folder); mkdirSync(join(folder, 'assets')); writeFileSync(join(folder, 'assets', 'pixel.png'), png)
    writeFileSync(join(folder, 'package.json'), JSON.stringify({ name: 'grid-accessory-boundary', title: 'Grid Accessory Boundary', commands: [
      ...['public-valid', 'host-template-valid', 'wrong-parent', 'multiple', 'nested', 'text-kind', 'private-flag', 'orphan-tint', 'host-svg', 'host-http'].map(name => ({ name, title: name, mode: 'view' })),
    ] }))
    const unsafeSvg = `data:image/svg+xml;base64,${Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>').toString('base64')}`
    const direct = (props: Record<string, unknown>, children = ''): string => rawGrid(`React.createElement('raycast-grid-accessory',${JSON.stringify(props)}${children ? `,${children}` : ''})`)
    const sources: Record<string, string> = {
      'public-valid': `const React=require('react');const{Grid,Icon}=require('@raycast/api');exports.default=()=>React.createElement(Grid,null,React.createElement(Grid.Item,{id:'row',title:'Row',content:{source:{light:'pixel.png',dark:'pixel.png'}},accessory:{icon:Icon.Star,tooltip:'Valid accessory'}}));`,
      'host-template-valid': hostAccessoryReady({ kind: 'icon', iconLight: data, iconDark: data, iconRenderingLight: 'template' }),
      'wrong-parent': `const React=require('react');const{Grid}=require('@raycast/api');exports.default=()=>React.createElement(Grid,null,React.createElement('raycast-grid-accessory',{kind:'icon',iconLight:${JSON.stringify(data)},iconDark:${JSON.stringify(data)}}));`,
      multiple: `const React=require('react');const{Grid}=require('@raycast/api');exports.default=()=>React.createElement(Grid,null,React.createElement('raycast-grid-item',{id:'row',title:'Row'},React.createElement('raycast-grid-accessory',{kind:'icon',iconLight:${JSON.stringify(data)},iconDark:${JSON.stringify(data)}}),React.createElement('raycast-grid-accessory',{kind:'icon',iconLight:${JSON.stringify(data)},iconDark:${JSON.stringify(data)}})));`,
      nested: direct({ kind: 'icon', iconLight: data, iconDark: data }, "'nested text'"),
      'text-kind': direct({ kind: 'text', value: 'No text accessories in Grid' }),
      'private-flag': direct({ kind: 'icon', iconLight: data, iconDark: data, iconRenderingLight: 'template' }),
      'orphan-tint': direct({ kind: 'icon', iconTintLight: 'raycast-red' }),
      'host-svg': hostAccessoryReady({ kind: 'icon', iconLight: unsafeSvg, iconDark: unsafeSvg }),
      'host-http': hostAccessoryReady({ kind: 'icon', iconLight: 'https://example.invalid/image.png', iconDark: 'https://example.invalid/image.png' }),
    }
    for (const [command, source] of Object.entries(sources)) { new Script(source, { filename: `${command}.js` }); writeFileSync(join(folder, `${command}.js`), source) }
    await buildUserRaycast(runtime)
    const selected = install.prepare(folder, 'public-valid'); install.approve(selected.digest); install.enable()
    const start = async (command: string, id: number) => {
      const messages: any[] = [], manager = new UserRaycastManager({ install, runtime, nodePath, artifact, onMessage: (_owner, message) => messages.push(message) })
      const startup = manager.start({ webContentsId: id }, undefined, undefined, command), pid = manager.childPid
      assert.ok(pid, `${command} starts in a private first-party fixture group`)
      let error: unknown; try { await startup } catch (caught) { error = caught }
      return { manager, messages, pid, error }
    }
    const valid = await start('public-valid', 121)
    t.diagnostic(`Owned public valid Grid accessory process group: ${valid.pid}`)
    try {
      assert.equal(valid.error, undefined)
      const ready = valid.messages.find(message => message.type === 'ready'); assert.ok(ready)
      const items: Node[] = [], accessories: Node[] = []
      const collect = (node: Node): void => { if (node.type === 'raycast-grid-item') items.push(node); if (node.type === 'raycast-grid-accessory') accessories.push(node); for (const child of node.children ?? []) if (typeof child !== 'string') collect(child) }
      collect(ready.root); assert.equal(items.length, 1); assert.equal(accessories.length, 1)
      assert.deepEqual(accessories[0]!.props, { kind: 'icon', iconLight: accessories[0]!.props.iconLight, iconDark: accessories[0]!.props.iconDark, iconRenderingLight: 'template', iconRenderingDark: 'template', tooltip: 'Valid accessory' })
    } finally { await valid.manager.close(); if (valid.pid) { children.capture(valid.pid).assertRetired(); t.diagnostic(`Stopped public valid Grid accessory process group: ${valid.pid}`) } }
    const hostTemplate = await start('host-template-valid', 122)
    t.diagnostic(`Owned Host template PNG control process group: ${hostTemplate.pid}`)
    try {
      assert.equal(hostTemplate.error, undefined)
      assert.ok(hostTemplate.messages.some(message => message.type === 'ready'), 'Host admits the established template mode for an otherwise valid raster packet')
    } finally { await hostTemplate.manager.close(); children.capture(hostTemplate.pid).assertRetired(); t.diagnostic(`Stopped Host template PNG control process group: ${hostTemplate.pid}`) }
    for (const [index, command] of ['wrong-parent', 'multiple', 'nested', 'text-kind', 'private-flag', 'orphan-tint', 'host-svg', 'host-http'].entries()) {
      const rejected = await start(command, 123 + index)
      t.diagnostic(`Owned ${command} Grid accessory process group: ${rejected.pid}`)
      try {
        assert.ok(rejected.error, `${command} should reject before ready`)
        assert.equal(rejected.messages.some(message => message.type === 'ready' || message.type === 'patch'), false)
      } finally { await rejected.manager.close(); if (rejected.pid) { children.capture(rejected.pid).assertRetired(); t.diagnostic(`Stopped ${command} Grid accessory process group: ${rejected.pid}`) } }
    }
  } finally { rmSync(root, { recursive: true, force: true }); t.diagnostic(`Removed Grid accessory boundary fixture root: ${root}`) }
})

test('Grid accessory image quota resets on refresh and rejects four resolved icons before ready', async t => {
  const children = observeSpawnedChildren(t)
  const root = mkdtempSync(join(tmpdir(), 'tockteam-raycast-grid-accessory-boundary-'))
  const folder = join(root, 'source'), runtime = join(root, 'runtime'), install = new UserRaycastInstall(join(root, 'installed'))
  try {
    mkdirSync(folder); mkdirSync(join(folder, 'assets'))
    writeFileSync(join(folder, 'assets', 'pixel.png'), png); writeFileSync(join(folder, 'assets', 'large.png'), pngWithTextChunk(32768))
    writeFileSync(join(folder, 'package.json'), JSON.stringify({ name: 'grid-accessory-image-budget', title: 'Grid Accessory Image Budget', commands: [
      { name: 'two', title: 'Two', mode: 'view' }, { name: 'four', title: 'Four', mode: 'view' },
    ] }))
    const source = `const React=require('react');const{Grid,Action,ActionPanel,Icon}=require('@raycast/api');
exports.default=()=>{const[n,setN]=React.useState(0);const count=process.env.TOCKTEAM_USER_RAYCAST_COMMAND==='four'?4:2;const items=Array.from({length:count},(_,i)=>React.createElement(Grid.Item,{key:i,id:'row-'+i,title:'Row '+n,content:{source:{light:'pixel.png',dark:'pixel.png'}},accessory:{icon:{source:{light:'large.png',dark:'large.png'}}},actions:React.createElement(ActionPanel,null,React.createElement(Action,{title:'Refresh',icon:Icon.Star,onAction:()=>setN(v=>v+1)}))}));return React.createElement(Grid,null,...items)};`
    new Script(source, { filename: 'two.js' }); writeFileSync(join(folder, 'two.js'), source); writeFileSync(join(folder, 'four.js'), source)
    await buildUserRaycast(runtime)
    const selected = install.prepare(folder, 'two'); install.approve(selected.digest); install.enable()
    const messages: any[] = [], manager = new UserRaycastManager({ install, runtime, nodePath, artifact, onMessage: (_owner, message) => messages.push(message) })
    let pid: number | undefined
    try {
      const startup = manager.start({ webContentsId: 130 }); pid = manager.childPid; assert.ok(pid)
      t.diagnostic(`Owned two-accessory quota control process group: ${pid}`)
      await startup
      const ready = messages.find(message => message.type === 'ready'); assert.ok(ready, 'Two Grid accessories reach ready')
      const actions: Node[] = []; const collect = (node: Node): void => { if (node.type === 'raycast-action') actions.push(node); for (const child of node.children ?? []) if (typeof child !== 'string') collect(child) }
      collect(ready.root); assert.equal(actions.length, 2)
      await manager.send({ webContentsId: 130 }, { kind: 'action', revision: 0, eventId: String(actions[0]!.props.actionEventId), sessionId: ready.sessionId })
      for (let attempt = 0; attempt < 100 && !messages.some(message => message.type === 'patch'); attempt++) await new Promise(resolve => setTimeout(resolve, 10))
      assert.ok(messages.some(message => message.type === 'patch'), 'The two-image budget resets for the refreshed projection')
    } finally { await manager.close(); if (pid) { children.capture(pid).assertRetired(); t.diagnostic(`Stopped two-accessory quota control process group: ${pid}`) } }
    const rejected: any[] = [], over = new UserRaycastManager({ install, runtime, nodePath, artifact, onMessage: (_owner, message) => rejected.push(message) })
    let overPid: number | undefined
    try {
      const startup = over.start({ webContentsId: 131 }, undefined, undefined, 'four'); overPid = over.childPid; assert.ok(overPid)
      t.diagnostic(`Owned four-accessory over-budget process group: ${overPid}`)
      let error: unknown; try { await startup } catch (caught) { error = caught }
      assert.ok(error)
      assert.equal(rejected.find(message => message.type === 'error')?.message, 'Error: Extension image projection exceeds limit')
      assert.equal(rejected.some(message => message.type === 'ready' || message.type === 'patch'), false)
    } finally { await over.close(); if (overPid) { children.capture(overPid).assertRetired(); t.diagnostic(`Stopped four-accessory over-budget process group: ${overPid}`) } }
  } finally { rmSync(root, { recursive: true, force: true }); t.diagnostic(`Removed Grid accessory image-budget fixture root: ${root}`) }
})
