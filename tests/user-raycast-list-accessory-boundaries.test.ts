import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { Script } from 'node:vm'
import { test } from 'node:test'
import { observeSpawnedChildren } from './fixtures/user-raycast-child-retirement.ts'
// @ts-expect-error Existing first-party builder uses JavaScript.
import { buildUserRaycast } from '../scripts/user-raycast-build.mjs'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import { UserRaycastManager } from '../src/user-raycast-manager.ts'

const artifact = resolve('plugins/trusted-raycast/vendor/google-translate.tar')
const nodePath = resolve('.stage/node-runtime/bin/node')
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==', 'base64')
const data = `data:image/png;base64,${png.toString('base64')}`
type Node = { type: string; props: Record<string, unknown>; children: Array<Node | string> }

function pngWithTextChunk(targetBytes: number): Buffer {
  const crc32 = (bytes: Buffer): number => {
    let crc = 0xffffffff
    for (const byte of bytes) {
      crc ^= byte
      for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0)
    }
    return (crc ^ 0xffffffff) >>> 0
  }
  const signature = png.subarray(0, 8)
  let cursor = 8, iend = -1
  while (cursor + 12 <= png.length) {
    const size = png.readUInt32BE(cursor)
    if (png.toString('ascii', cursor + 4, cursor + 8) === 'IEND') { iend = cursor; break }
    cursor += 12 + size
  }
  assert.ok(iend >= 0)
  const chunkLength = targetBytes - png.length
  assert.ok(chunkLength > 8)
  const payload = Buffer.alloc(chunkLength - 12, 0x78)
  payload.write('Padding\0', 0, 'ascii')
  const kind = Buffer.from('tEXt')
  const chunk = Buffer.alloc(chunkLength)
  chunk.writeUInt32BE(payload.length, 0); kind.copy(chunk, 4); payload.copy(chunk, 8)
  chunk.writeUInt32BE(crc32(chunk.subarray(4, 8 + payload.length)), 8 + payload.length)
  const result = Buffer.concat([signature, png.subarray(8, iend), chunk, png.subarray(iend)])
  assert.equal(result.length, targetBytes)
  return result
}

const commandSource = (children: string[], accessoryChildren: string[] = []): string => `const React=require('react'); const {List}=require('@raycast/api');
exports.default=()=>React.createElement(List,null,React.createElement('raycast-list-item',{id:'row',title:'Row'},${children.join(',')}${accessoryChildren.length ? `,${accessoryChildren.join(',')}` : ''}));`
const leaf = (props: Record<string, unknown>, children: string[] = []): string => `React.createElement('raycast-list-accessory',${JSON.stringify(props)}${children.length ? `,${JSON.stringify(children)}` : ''})`

test('direct accessory boundary packets admit valid leaves and reject malformed placements in one approved snapshot', async t => {
  const children = observeSpawnedChildren(t)
  const root = mkdtempSync(join(tmpdir(), 'tockteam-list-accessory-boundary-'))
  const folder = join(root, 'source'), runtime = join(root, 'runtime')
  const install = new UserRaycastInstall(join(root, 'installed'))
  try {
    mkdirSync(folder); mkdirSync(join(folder, 'assets'))
    writeFileSync(join(folder, 'assets', 'pixel.png'), png)
    writeFileSync(join(folder, 'package.json'), JSON.stringify({ name: 'list-accessory-boundary-proof', title: 'List Accessory Boundary Proof', commands: [
      { name: 'valid', title: 'Valid', mode: 'view' }, { name: 'forged-rendering', title: 'Forged Rendering', mode: 'view' },
      { name: 'partial-color', title: 'Partial Color', mode: 'view' }, { name: 'nested-child', title: 'Nested Child', mode: 'view' },
      { name: 'wrong-parent', title: 'Wrong Parent', mode: 'view' }, { name: 'too-many', title: 'Too Many', mode: 'view' },
    ] }))
    const sources: Record<string, string> = {
      valid: commandSource([leaf({ kind: 'text', value: 'Valid text' }), leaf({ kind: 'icon', iconLight: data, iconDark: data })]),
      'forged-rendering': commandSource([leaf({ kind: 'icon', iconLight: data, iconDark: data, iconRenderingLight: 'template' })]),
      'partial-color': commandSource([leaf({ kind: 'text', value: 'Partial', colorLight: 'red' })]),
      'nested-child': commandSource([leaf({ kind: 'text', value: 'Nested' }, ['unexpected'])]),
      'wrong-parent': `const React=require('react');const {List}=require('@raycast/api');exports.default=()=>React.createElement(List,null,${leaf({ kind: 'text', value: 'Wrong parent' })});`,
      'too-many': commandSource(Array.from({ length: 65 }, (_, index) => leaf({ kind: 'text', value: `leaf-${index}` }))),
    }
    for (const [name, source] of Object.entries(sources)) {
      new Script(source, { filename: `${name}.js` })
      writeFileSync(join(folder, `${name}.js`), source)
    }
    await buildUserRaycast(runtime)
    const selected = install.prepare(folder, 'valid'); install.approve(selected.digest); install.enable()
    const run = async (command: string, webContentsId: number): Promise<{ manager: UserRaycastManager; messages: any[]; pid: number | undefined; error?: unknown }> => {
      const messages: any[] = []
      const manager = new UserRaycastManager({ install, runtime, nodePath, artifact, onMessage: (_owner, message) => messages.push(message) })
      const startup = manager.start({ webContentsId }, undefined, undefined, command)
      const pid = manager.childPid
      let error: unknown
      try { await startup } catch (caught) { error = caught }
      return { manager, messages, pid, error }
    }
    const valid = await run('valid', 88)
    t.diagnostic(`Owned valid control process group: ${valid.pid}`)
    try {
      assert.ok(valid.pid, 'The valid command started its owned child')
      assert.ok(valid.messages.find(message => message.type === 'ready'), 'Valid text and icon leaves should reach ready')
      const ready = valid.messages.find(message => message.type === 'ready')
      const row: Node[] = []
      const collect = (node: Node): void => { if (node.type === 'raycast-list-item') row.push(node); for (const child of node.children ?? []) if (typeof child !== 'string') collect(child) }
      collect(ready.root)
      assert.equal(row.length, 1)
      assert.deepEqual(row[0]!.children.filter((node): node is Node => typeof node !== 'string').map(node => node.props), [
        { kind: 'text', value: 'Valid text' }, { kind: 'icon', iconLight: data, iconDark: data },
      ])
    } finally {
      await valid.manager.close()
      if (valid.pid) { children.capture(valid.pid!).assertRetired(); t.diagnostic(`Stopped valid control process group: ${valid.pid}`) }
    }
    for (const [index, [command, errorText]] of ([
      ['forged-rendering', 'Error: Invalid caller-supplied item icon image rendering mode'],
      ['partial-color', 'Invalid extension projection'], ['nested-child', 'Invalid extension projection'],
      ['wrong-parent', 'Invalid extension projection'], ['too-many', 'Invalid extension projection'],
    ] as const).entries()) {
      const result = await run(command, 89 + index)
      t.diagnostic(`Owned ${command} process group: ${result.pid}`)
      try {
        assert.ok(result.pid, `${command} started its owned child`)
        assert.ok(result.error instanceof Error, `${command} manager.start must reject`)
        assert.equal(result.error.message, errorText)
        assert.equal(result.messages.some(message => message.type === 'ready' || message.type === 'patch'), false)
      } finally {
        await result.manager.close()
        if (result.pid) { children.capture(result.pid!).assertRetired(); t.diagnostic(`Stopped ${command} process group: ${result.pid}`) }
      }
    }
  } finally {
    rmSync(root, { recursive: true, force: true })
    t.diagnostic(`Removed boundary fixture root: ${root}`)
  }
})

test('accessory image byte budget rejects a projection before generic Host size validation', async t => {
  const children = observeSpawnedChildren(t)
  const root = mkdtempSync(join(tmpdir(), 'tockteam-list-accessory-boundary-'))
  const folder = join(root, 'source'), runtime = join(root, 'runtime')
  const install = new UserRaycastInstall(join(root, 'installed')), messages: any[] = []
  const manager = new UserRaycastManager({ install, runtime, nodePath, artifact, onMessage: (_owner, message) => messages.push(message) })
  let pid: number | undefined
  try {
    mkdirSync(folder); mkdirSync(join(folder, 'assets'))
    writeFileSync(join(folder, 'assets', 'large.png'), pngWithTextChunk(32768))
    writeFileSync(join(folder, 'package.json'), JSON.stringify({ name: 'list-accessory-image-budget', title: 'List Accessory Image Budget', commands: [
      { name: 'one', title: 'One', mode: 'view' }, { name: 'four', title: 'Four', mode: 'view' },
    ] }))
    const icon = { source: { light: 'large.png', dark: 'large.png' } }
    const one = `const React=require('react');const {List,Action,ActionPanel}=require('@raycast/api');exports.default=()=>{const [version,setVersion]=React.useState(0);return React.createElement(List,null,React.createElement(List.Item,{id:'row',title:'Row '+version,accessories:${JSON.stringify([{ icon }, { icon }])},actions:React.createElement(ActionPanel,null,React.createElement(Action,{title:'Refresh',onAction:()=>setVersion(value=>value+1)}))}));};`
    const four = `const React=require('react');const {List}=require('@raycast/api');exports.default=()=>React.createElement(List,null,React.createElement(List.Item,{id:'row',title:'Row',accessories:${JSON.stringify(Array.from({ length: 4 }, () => ({ icon })))} }));`
    for (const [name, source] of [['one', one], ['four', four]] as const) {
      new Script(source, { filename: `${name}.js` })
      writeFileSync(join(folder, `${name}.js`), source)
    }
    await buildUserRaycast(runtime)
    const selected = install.prepare(folder, 'one'); install.approve(selected.digest); install.enable()
    const start = manager.start({ webContentsId: 97 }, undefined, undefined, 'one'); pid = manager.childPid
    assert.ok(pid)
    t.diagnostic(`Owned image budget valid-control process group: ${pid}`)
    await start
    const ready = messages.find(message => message.type === 'ready')
    assert.ok(ready, 'Two two-appearance image accessories should reach ready')
    const findAction = (node: Node): Node | undefined => node.type === 'raycast-action' ? node : node.children.flatMap(child => typeof child === 'string' ? [] : [findAction(child)]).find(Boolean)
    const action = findAction(ready.root)
    assert.ok(action?.props.actionEventId)
    manager.send({ webContentsId: 97 }, { sessionId: ready.sessionId, revision: ready.revision, eventId: String(action.props.actionEventId), kind: 'action' })
    for (let attempt = 0; attempt < 500 && (!messages.some(message => message.type === 'outcome') || !messages.some(message => message.type === 'patch')); attempt++) await new Promise(resolve => setTimeout(resolve, 10))
    const patch = messages.find(message => message.type === 'patch'), outcome = messages.find(message => message.type === 'outcome')
    assert.ok(patch, 'Each render gets a fresh image budget'); assert.equal(outcome?.succeeded, true)
    assert.ok(JSON.stringify(patch.root).includes('Row 1'))
    assert.equal(messages.some(message => message.type === 'error'), false)
    await manager.close()
    children.capture(pid!).assertRetired(); t.diagnostic(`Stopped image budget valid-control process group: ${pid}`)
    const rejected: any[] = []
    const overManager = new UserRaycastManager({ install, runtime, nodePath, artifact, onMessage: (_owner, message) => rejected.push(message) })
    let overPid: number | undefined
    try {
      const startup = overManager.start({ webContentsId: 98 }, undefined, undefined, 'four'); overPid = overManager.childPid
      assert.ok(overPid)
      t.diagnostic(`Owned image budget over-limit process group: ${overPid}`)
      let error: unknown
      try { await startup } catch (caught) { error = caught }
      assert.ok(error instanceof Error)
      assert.equal(error.message, 'Error: Extension image projection exceeds limit')
      assert.equal(rejected.some(message => message.type === 'ready' || message.type === 'patch'), false)
    } finally {
      await overManager.close()
      if (overPid) { children.capture(overPid!).assertRetired(); t.diagnostic(`Stopped image budget over-limit process group: ${overPid}`) }
    }
  } finally {
    await manager.close()
    if (pid) { children.capture(pid!).assertRetired(); t.diagnostic(`Confirmed image budget control process group stopped: ${pid}`) }
    rmSync(root, { recursive: true, force: true })
    t.diagnostic(`Removed image budget fixture root: ${root}`)
  }
})

test('aggregate accessory text, node and encoded frame limits reject before publishing a projection', async t => {
  const children = observeSpawnedChildren(t)
  const root = mkdtempSync(join(tmpdir(), 'tockteam-list-accessory-boundary-')), folder = join(root, 'source'), runtime = join(root, 'runtime')
  const install = new UserRaycastInstall(join(root, 'installed'))
  try {
    mkdirSync(folder); mkdirSync(join(folder, 'assets'))
    const commands = ['within', 'text-overflow', 'node-overflow', 'frame-overflow']
    writeFileSync(join(folder, 'package.json'), JSON.stringify({ name: 'accessory-aggregate-bounds', title: 'Accessory Aggregate Bounds', commands: commands.map(name => ({ name, title: name, mode: 'view' })) }))
    const intro = `const React=require('react');const {List,Action,ActionPanel}=require('@raycast/api');`
    const sources: Record<string, string> = {
      within: `${intro} exports.default=()=>{const [version,setVersion]=React.useState(0);return React.createElement(List,null,React.createElement(List.Item,{id:'row',title:'Row '+version,accessories:Array.from({length:15},()=>({text:'x'.repeat(16384)})),actions:React.createElement(ActionPanel,null,React.createElement(Action,{title:'Refresh',onAction:()=>setVersion(value=>value+1)}))}));};`,
      'text-overflow': `${intro} exports.default=()=>React.createElement(List,null,React.createElement(List.Item,{id:'row',title:'Row',accessories:Array.from({length:17},()=>({text:'x'.repeat(16384)}))}));`,
      'node-overflow': `${intro} exports.default=()=>React.createElement(List,null,...Array.from({length:128},(_,index)=>React.createElement(List.Item,{id:'row-'+index,title:'Row',accessories:Array.from({length:64},()=>({text:'x'}))})));`,
      'frame-overflow': `${intro} exports.default=()=>React.createElement(List,null,React.createElement(List.Item,{id:'row',title:'Row',accessories:Array.from({length:15},()=>({text:'\\u0001'.repeat(16384)}))}));`,
    }
    for (const [name, source] of Object.entries(sources)) { new Script(source, { filename: `${name}.js` }); writeFileSync(join(folder, `${name}.js`), source) }
    await buildUserRaycast(runtime)
    const selected = install.prepare(folder, 'within'); install.approve(selected.digest); install.enable()
    for (const [index, command] of commands.entries()) {
      await t.test(command, async () => {
        const messages: any[] = [], owner = { webContentsId: 150 + index }
        const manager = new UserRaycastManager({ install, runtime, nodePath, artifact, onMessage: (_owner, message) => messages.push(message) })
        let pid: number | undefined
        try {
          const start = manager.start(owner, undefined, undefined, command); pid = manager.childPid; assert.ok(pid)
          t.diagnostic(`Owned aggregate ${command} process group: ${pid}`)
          if (command === 'within') {
            await start
            const ready = messages.find(message => message.type === 'ready'); assert.ok(ready)
            const findAction = (node: Node): Node | undefined => node.type === 'raycast-action' ? node : node.children.flatMap(child => typeof child === 'string' ? [] : [findAction(child)]).find(Boolean)
            const action = findAction(ready.root); assert.ok(action?.props.actionEventId)
            manager.send(owner, { sessionId: ready.sessionId, revision: ready.revision, eventId: String(action.props.actionEventId), kind: 'action' })
            for (let attempt = 0; attempt < 500 && (!messages.some(message => message.type === 'patch') || !messages.some(message => message.type === 'outcome')); attempt++) await new Promise(resolve => setTimeout(resolve, 10))
            assert.ok(messages.some(message => message.type === 'patch'), 'Text and frame counters reset for each render')
            assert.ok(messages.some(message => message.type === 'outcome' && message.succeeded === true))
          } else {
            const label = command.split('-')[0]
            const errorText = label === 'text' ? 'text exceeds limit' : `${label} limit exceeded`
            await assert.rejects(start, { message: `Error: Extension projection ${errorText}` })
            assert.equal(messages.some(message => message.type === 'ready' || message.type === 'patch'), false)
          }
        } finally {
          await manager.close()
          if (pid) { children.capture(pid!).assertRetired(); t.diagnostic(`Stopped aggregate ${command} process group: ${pid}`) }
        }
      })
    }
  } finally { rmSync(root, { recursive: true, force: true }); t.diagnostic(`Removed aggregate fixture root: ${root}`) }
})
