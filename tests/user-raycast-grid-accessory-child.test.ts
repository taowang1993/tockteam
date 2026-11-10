import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join, resolve } from 'node:path'
import { Script } from 'node:vm'
import { test } from 'node:test'
import { observeSpawnedChildren } from './fixtures/user-raycast-child-retirement.ts'
// @ts-expect-error Existing first-party builder uses JavaScript.
import { buildUserRaycast } from '../scripts/user-raycast-build.mjs'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import { UserRaycastManager } from '../src/user-raycast-manager.ts'

const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==', 'base64')
const data = `data:image/png;base64,${png.toString('base64')}`
const artifact = resolve('plugins/trusted-raycast/vendor/google-translate.tar')
type Node = { type: string; props: Record<string, unknown>; children: Array<Node | string> }

test('approved public Grid.Item accessories arrive as normalized inert image leaves', async t => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-grid-accessory-child-'))
  const folder = join(root, 'source'), runtime = join(root, 'runtime')
  const install = new UserRaycastInstall(join(root, 'installed')), messages: any[] = []
  const nodePath = resolve('.stage/node-runtime/bin/node')
  const manager = new UserRaycastManager({ install, runtime, nodePath, artifact, onMessage: (_owner, message) => messages.push(message) })
  let pid: number | undefined
  const children = observeSpawnedChildren(t)
  let receipt: ReturnType<typeof children.capture> | undefined
  try {
    mkdirSync(folder); mkdirSync(join(folder, 'assets'))
    writeFileSync(join(folder, 'assets', 'pixel.png'), png)
    writeFileSync(join(folder, 'package.json'), JSON.stringify({ name: 'grid-accessory-child-proof', title: 'Grid Accessory Child Proof', commands: [{ name: 'browse', title: 'Browse', mode: 'view' }] }))
    const source = `global.fetch=()=>{throw Error('Network prohibited')};const React=require('react');const{Grid,Icon,Image,Action,ActionPanel}=require('@raycast/api');
      const rich={source:{light:'pixel.png',dark:Icon.Checkmark},fallback:'pixel.png',tintColor:{light:'raycast-green',dark:'raycast-orange',adjustContrast:false},mask:Image.Mask.Circle};
      exports.default=()=>React.createElement(Grid,{fit:Grid.Fit.Fill},
        React.createElement(Grid.Item,{id:'builtin',title:'Built-in',subtitle:'Preserved subtitle',content:'pixel.png',accessory:{icon:Icon.Star,tooltip:'<b>Literal accessory tooltip</b>'},actions:React.createElement(ActionPanel,null,React.createElement(Action,{title:'Safe Action',shortcut:{modifiers:['cmd'],key:'k'},onAction(){}}))}),
        React.createElement(Grid.Item,{id:'raster',title:'Raster',content:{source:'pixel.png'},accessory:{icon:rich,tooltip:'Raster accessory'}}),
        React.createElement(Grid.Item,{id:'promoted',title:'Promoted fallback',content:{value:{color:'#336699'},tooltip:'Color content survives'},accessory:{icon:{source:'missing-primary.png',fallback:'pixel.png',mask:Image.Mask.Circle,tintColor:'raycast-primary-text'},tooltip:'Fallback accessory'}}),
        React.createElement(Grid.Item,{id:'null-icon',title:'Null icon',content:'pixel.png',accessory:{icon:null,tooltip:'Omit empty icon'}}),
        React.createElement(Grid.Item,{id:'tooltip-only',title:'Tooltip only',content:'pixel.png',accessory:{tooltip:'No icon means no leaf'}}),
        React.createElement(Grid.Item,{id:'omitted',title:'Omitted',content:'pixel.png'}));`
    new Script(source, { filename: 'browse.js' })
    writeFileSync(join(folder, 'browse.js'), source)
    await buildUserRaycast(runtime)
    const selected = install.prepare(folder, 'browse'); install.approve(selected.digest); install.enable()
    const startup = manager.start({ webContentsId: 87 }); pid = manager.childPid; if (pid) receipt = children.capture(pid)
    assert.ok(pid, 'The fixture child starts before projection assertions')
    t.diagnostic(`Owned Grid accessory fixture process group: ${pid}`)
    await startup
    const ready = messages.find(message => message.type === 'ready')
    assert.ok(ready, JSON.stringify(messages))
    assert.equal(messages.some(message => message.type === 'native'), false, 'Rendering accessory icons must not invoke native callbacks')
    const items: Node[] = []
    const collect = (node: Node): void => { if (node.type === 'raycast-grid-item') items.push(node); for (const child of node.children ?? []) if (typeof child !== 'string') collect(child) }
    collect(ready.root)
    assert.equal(items.length, 6)
    const byId = Object.fromEntries(items.map(node => [node.props.id, node])) as Record<string, Node>
    const expectedLeaves: Record<string, number> = { builtin: 1, raster: 1, promoted: 1, 'null-icon': 0, 'tooltip-only': 0, omitted: 0 }
    for (const [id, expected] of Object.entries(expectedLeaves)) {
      const item = byId[id]!
      const leaves = item.children.filter((child): child is Node => typeof child !== 'string' && child.type === 'raycast-grid-accessory')
      assert.equal(leaves.length, expected, `${id} direct accessory leaf count`)
      assert.equal(item.props.id, id)
      assert.equal(item.props.title, ({ builtin: 'Built-in', raster: 'Raster', promoted: 'Promoted fallback', 'null-icon': 'Null icon', 'tooltip-only': 'Tooltip only', omitted: 'Omitted' } as Record<string, string>)[id])
      assert.equal(Object.hasOwn(item.props, 'accessory'), false, `${id} must not forward raw accessory data`)
      for (const value of Object.values(item.props)) if (typeof value === 'string') assert.equal(value.includes(root), false, `${id} must not expose fixture paths`)
    }
    assert.equal(byId.builtin!.props.subtitle, 'Preserved subtitle')
    assert.equal(byId.builtin!.props.contentLight, data); assert.equal(byId.builtin!.props.contentDark, data)
    assert.equal(byId.builtin!.children.some(child => typeof child !== 'string' && child.type === 'raycast-action-panel'), true, 'Grid action panel remains attached')
    const builtin = byId.builtin!.children.find((child): child is Node => typeof child !== 'string' && child.type === 'raycast-grid-accessory')!
    assert.equal(builtin.props.kind, 'icon'); assert.equal(builtin.props.tooltip, '<b>Literal accessory tooltip</b>')
    assert.equal(builtin.props.iconRenderingLight, 'template'); assert.equal(builtin.props.iconRenderingDark, 'template')
    const raster = byId.raster!.children.find((child): child is Node => typeof child !== 'string' && child.type === 'raycast-grid-accessory')!
    assert.equal(raster.props.kind, 'icon'); assert.equal(raster.props.tooltip, 'Raster accessory')
    assert.equal(raster.props.iconLight, data)
    assert.match(String(raster.props.iconDark), /^data:image\/svg\+xml;base64,/u, 'The dark built-in Checkmark stays a resolved SVG template')
    assert.equal(raster.props.iconFallbackLight, data); assert.equal(raster.props.iconFallbackDark, data)
    assert.equal(raster.props.iconRenderingLight, undefined); assert.equal(raster.props.iconRenderingDark, 'template')
    assert.equal(raster.props.iconFallbackRenderingLight, undefined); assert.equal(raster.props.iconFallbackRenderingDark, undefined)
    assert.equal(raster.props.iconTintLight, 'raycast-green'); assert.equal(raster.props.iconTintDark, 'raycast-orange')
    assert.equal(raster.props.iconTintAdjustContrast, false); assert.equal(raster.props.iconMask, 'circle')
    const promoted = byId.promoted!.children.find((child): child is Node => typeof child !== 'string' && child.type === 'raycast-grid-accessory')!
    assert.equal(promoted.props.kind, 'icon'); assert.equal(promoted.props.tooltip, 'Fallback accessory')
    assert.equal(promoted.props.iconLight, data); assert.equal(promoted.props.iconDark, data)
    assert.equal(promoted.props.iconFallbackLight, undefined); assert.equal(promoted.props.iconFallbackDark, undefined)
    assert.equal(promoted.props.iconMask, 'circle'); assert.equal(promoted.props.iconTintLight, 'raycast-primary-text')
    for (const item of items) for (const leaf of item.children) if (typeof leaf !== 'string' && leaf.type === 'raycast-grid-accessory') {
      assert.equal(leaf.children.length, 0, 'Grid accessory leaves are childless')
      assert.deepEqual(Object.keys(leaf.props).filter(key => key === 'icon' || key === 'accessory'), [])
      for (const value of Object.values(leaf.props)) if (typeof value === 'string') assert.equal(value.includes(root), false, 'Accessory projection must not expose fixture paths')
    }
    assert.equal(JSON.stringify(ready.root).includes(root), false)
  } finally {
    await manager.close()
    if (receipt) { receipt.assertRetired(); t.diagnostic(`Retired SDK fixture child: ${receipt.pid}`) }
    rmSync(root, { recursive: true, force: true })
    assert.equal(existsSync(root), false, 'The exact temporary fixture root is removed')
    t.diagnostic(`Removed SDK fixture root: ${basename(root)}`)
  }
})
