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
  const type = Buffer.from('tEXt'); chunk.writeUInt32BE(payload.length, 0); type.copy(chunk, 4); payload.copy(chunk, 8)
  chunk.writeUInt32BE(crc32(chunk.subarray(4, 8 + payload.length)), 8 + payload.length)
  const result = Buffer.concat([png.subarray(0, 8), png.subarray(8, iend), chunk, png.subarray(iend)])
  assert.equal(result.length, targetBytes)
  return result
}

const directAction = (props: Record<string, unknown>): string => `const React=require('react');const{List}=require('@raycast/api');
const action=React.createElement('raycast-action',${JSON.stringify({ title: 'Boundary', shortcut: 'null', ...props })});
const panel=React.createElement('raycast-action-panel',null,action);
exports.default=()=>React.createElement(List,null,React.createElement(List.Item,{id:'row',title:'Row',actions:panel}));`

const forgedHostReady = (iconLight: string, iconDark: string, rendering?: string): string => `const data=${JSON.stringify({ iconLight, iconDark, ...(rendering === undefined ? {} : { iconRenderingLight: rendering, iconRenderingDark: rendering }) })};
const ext=process.env.TOCKTEAM_USER_RAYCAST_ID, session=process.env.TOCKTEAM_USER_RAYCAST_SESSION;
const root={type:'root',props:{},children:[{type:'raycast-list',props:{},children:[{type:'raycast-list-item',props:{id:'row',title:'Row',subtitle:'',selected:false,accessories:'[]'},children:[{type:'raycast-action-panel',props:{},children:[{type:'raycast-action',props:{title:'Forged',shortcut:'null',actionEventId:'action-0',...data},children:[]}]}]}]}]};
process.stdout.write(JSON.stringify({type:'ready',extensionId:ext,sessionId:session,revision:0,root})+'\\n');
// Isolate this single forged Host packet from the runtime's later handshake.
process.stdout.write=()=>true;
const React=require('react');exports.default=()=>React.createElement('raycast-list');`

test('direct Action image packets reject forged rendering, orphan tint, and incomplete sources', async t => {
  const children = observeSpawnedChildren(t)
  const root = mkdtempSync(join(tmpdir(), 'tockteam-raycast-action-images-boundary-'))
  const folder = join(root, 'source'), runtime = join(root, 'runtime'), install = new UserRaycastInstall(join(root, 'installed'))
  try {
    mkdirSync(folder); mkdirSync(join(folder, 'assets')); writeFileSync(join(folder, 'assets', 'pixel.png'), png)
    writeFileSync(join(folder, 'package.json'), JSON.stringify({ name: 'action-image-boundary', title: 'Action Image Boundary', commands: [
      ...['valid', 'host-template-valid', 'private-rendering', 'orphan-tint', 'incomplete-source', 'host-http', 'host-svg', 'host-rendering-mode'].map(name => ({ name, title: name, mode: 'view' })),
    ] }))
    const valid = { iconLight: data, iconDark: data }
    const unsafeSvg = `data:image/svg+xml;base64,${Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>').toString('base64')}`
    const sources: Record<string, string> = {
      valid: directAction(valid),
      'host-template-valid': forgedHostReady(data, data, 'template'),
      'private-rendering': directAction({ ...valid, iconRenderingLight: 'template' }),
      'orphan-tint': directAction({ ...valid, iconTintLight: 'red' }),
      'incomplete-source': directAction({ iconLight: data }),
      'host-http': forgedHostReady('https://example.invalid/icon.png', 'https://example.invalid/icon.png'),
      'host-svg': forgedHostReady(unsafeSvg, unsafeSvg),
      'host-rendering-mode': forgedHostReady(data, data, 'unknown'),
    }
    for (const [command, source] of Object.entries(sources)) { new Script(source, { filename: `${command}.js` }); writeFileSync(join(folder, `${command}.js`), source) }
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
    const accepted = await start('valid', 101)
    t.diagnostic(`Owned valid action-image process group: ${accepted.pid}`)
    try {
      assert.ok(accepted.messages.some(message => message.type === 'ready'), 'A valid direct Action image packet reaches ready')
      const actions: Node[] = []
      const collect = (node: Node): void => { if (node.type === 'raycast-action') actions.push(node); for (const child of node.children ?? []) if (typeof child !== 'string') collect(child) }
      collect(accepted.messages.find(message => message.type === 'ready').root)
      assert.equal(actions.length, 1)
      assert.equal(actions[0]!.props.iconLight, data); assert.equal(actions[0]!.props.iconDark, data)
    } finally { await accepted.manager.close(); if (accepted.pid) { children.capture(accepted.pid).assertRetired(); t.diagnostic(`Stopped valid action-image process group: ${accepted.pid}`) } }
    const template = await start('host-template-valid', 102)
    t.diagnostic(`Owned template packet control process group: ${template.pid}`)
    try {
      assert.equal(template.error, undefined)
      const ready = template.messages.find(message => message.type === 'ready')
      assert.ok(ready, 'The existing private packet permits masking a bounded raster as a template')
      assert.equal(ready.root.children[0].children[0].children[0].children[0].props.iconRenderingLight, 'template')
    } finally { await template.manager.close(); children.capture(template.pid).assertRetired(); t.diagnostic(`Stopped template packet control process group: ${template.pid}`) }
    const expected = [
      ['private-rendering', 'Error: Invalid caller-supplied item icon image rendering mode'],
      ['orphan-tint', 'Invalid extension projection'], ['incomplete-source', 'Error: Invalid image source projection'],
      ['host-http', 'Invalid extension projection'], ['host-svg', 'Invalid extension projection'], ['host-rendering-mode', 'Invalid extension projection'],
    ] as const
    for (const [index, [command, expectedError]] of expected.entries()) {
      const result = await start(command, 103 + index)
      t.diagnostic(`Owned ${command} action-image process group: ${result.pid}`)
      try {
        assert.ok(result.error, `${command} must reject before ready`)
        assert.equal(result.messages.find(message => message.type === 'error')?.message, expectedError)
        assert.equal(result.messages.some(message => message.type === 'ready' || message.type === 'patch'), false)
      } finally { await result.manager.close(); if (result.pid) { children.capture(result.pid).assertRetired(); t.diagnostic(`Stopped ${command} action-image process group: ${result.pid}`) } }
    }
  } finally { rmSync(root, { recursive: true, force: true }); t.diagnostic(`Removed action boundary fixture root: ${root}`) }
})

test('public Action icons enforce the resolved image budget across rerenders', async t => {
  const children = observeSpawnedChildren(t)
  const root = mkdtempSync(join(tmpdir(), 'tockteam-raycast-action-images-boundary-'))
  const folder = join(root, 'source'), runtime = join(root, 'runtime'), install = new UserRaycastInstall(join(root, 'installed'))
  try {
    mkdirSync(folder); mkdirSync(join(folder, 'assets')); writeFileSync(join(folder, 'assets', 'large.png'), pngWithTextChunk(32768))
    writeFileSync(join(folder, 'package.json'), JSON.stringify({ name: 'action-image-budget', title: 'Action Image Budget', commands: [
      { name: 'two', title: 'Two', mode: 'view' }, { name: 'four', title: 'Four', mode: 'view' },
    ] }))
    const source = `const React=require('react');const{List,Action,ActionPanel}=require('@raycast/api');
exports.default=()=>{const[n,setN]=React.useState(0);const count=process.env.TOCKTEAM_USER_RAYCAST_COMMAND==='four'?4:2;
const actions=Array.from({length:count},(_,i)=>React.createElement(Action,{key:i,title:'Action '+i,icon:{source:{light:'large.png',dark:'large.png'}},onAction:()=>setN(v=>v+1)}));
return React.createElement(List,null,React.createElement(List.Item,{id:'row',title:'Row '+n,actions:React.createElement(ActionPanel,null,...actions)}));};`
    new Script(source, { filename: 'two.js' }); writeFileSync(join(folder, 'two.js'), source); writeFileSync(join(folder, 'four.js'), source)
    await buildUserRaycast(runtime)
    const selected = install.prepare(folder, 'two'); install.approve(selected.digest); install.enable()
    const messages: any[] = [], manager = new UserRaycastManager({ install, runtime, nodePath, artifact, onMessage: (_owner, message) => messages.push(message) })
    let pid: number | undefined
    try {
      const startup = manager.start({ webContentsId: 110 }); pid = manager.childPid; assert.ok(pid)
      t.diagnostic(`Owned two-action budget control process group: ${pid}`)
      await startup
      const ready = messages.find(message => message.type === 'ready'); assert.ok(ready, 'Two Action images reach ready')
      const actionNode: Node[] = []
      const collect = (node: Node): void => { if (node.type === 'raycast-action') actionNode.push(node); for (const child of node.children ?? []) if (typeof child !== 'string') collect(child) }
      collect(ready.root); assert.equal(actionNode.length, 2)
      await manager.send({ webContentsId: 110 }, { kind: 'action', revision: 0, eventId: String(actionNode[0]!.props.actionEventId), sessionId: ready.sessionId })
      for (let attempt = 0; attempt < 100 && !messages.some(message => message.type === 'patch'); attempt++) await new Promise(resolve => setTimeout(resolve, 10))
      assert.ok(messages.some(message => message.type === 'patch'), 'Action callback rerenders the same two-image projection')
    } finally { await manager.close(); if (pid) { children.capture(pid).assertRetired(); t.diagnostic(`Stopped two-action budget control process group: ${pid}`) } }
    const rejected: any[] = [], overManager = new UserRaycastManager({ install, runtime, nodePath, artifact, onMessage: (_owner, message) => rejected.push(message) })
    let overPid: number | undefined
    try {
      const startup = overManager.start({ webContentsId: 111 }, undefined, undefined, 'four'); overPid = overManager.childPid; assert.ok(overPid)
      t.diagnostic(`Owned four-action over-budget process group: ${overPid}`)
      let error: unknown
      try { await startup } catch (caught) { error = caught }
      assert.ok(error, 'Four Action images must reject during child projection')
      assert.equal(rejected.find(message => message.type === 'error')?.message, 'Error: Extension image projection exceeds limit')
      assert.equal(rejected.some(message => message.type === 'ready' || message.type === 'patch'), false)
    } finally { await overManager.close(); if (overPid) { children.capture(overPid).assertRetired(); t.diagnostic(`Stopped four-action over-budget process group: ${overPid}`) } }
  } finally { rmSync(root, { recursive: true, force: true }); t.diagnostic(`Removed action image-budget fixture root: ${root}`) }
})
