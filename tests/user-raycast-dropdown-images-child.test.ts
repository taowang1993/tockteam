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
const nodePath = resolve('.stage/node-runtime/bin/node')
type Node = { type: string; props: Record<string, unknown>; children: Array<Node | string> }

test('public List and Grid dropdown items preserve their image icons in the child projection', async t => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-raycast-dropdown-images-public-red-'))
  const folder = join(root, 'source'), runtime = join(root, 'runtime')
  const install = new UserRaycastInstall(join(root, 'installed')), messages: any[] = []
  const manager = new UserRaycastManager({ install, runtime, nodePath, artifact, onMessage: (_owner, message) => messages.push(message) })
  let pid: number | undefined
  const children = observeSpawnedChildren(t)
  let receipt: ReturnType<typeof children.capture> | undefined
  try {
    mkdirSync(folder); mkdirSync(join(folder, 'assets'))
    writeFileSync(join(folder, 'assets', 'light.png'), png); writeFileSync(join(folder, 'assets', 'dark.png'), png)
    const source = `global.fetch=()=>{throw Error('Network prohibited')};const React=require('react');const{List,Grid}=require('@raycast/api');const image={source:{light:'light.png',dark:'dark.png'}};exports.default=()=>{const list=React.createElement(List,{searchBarAccessory:React.createElement(List.Dropdown,{id:'list',tooltip:'List Filter',defaultValue:'list-image'},React.createElement(List.Dropdown.Item,{value:'list-image',title:'List Image',icon:image}),React.createElement(List.Dropdown.Section,{title:'Other'},React.createElement(List.Dropdown.Item,{value:'list-plain',title:'List Plain',icon:'🌈'})))});const grid=React.createElement(Grid,{searchBarAccessory:React.createElement(Grid.Dropdown,{id:'grid',tooltip:'Grid Filter',defaultValue:'grid-image'},React.createElement(Grid.Dropdown.Item,{value:'grid-image',title:'Grid Image',icon:image}),React.createElement(Grid.Dropdown.Item,{value:'grid-plain',title:'Grid Plain',icon:'🌱'}))});return React.createElement(React.Fragment,null,list,grid)};`
    new Script(source, { filename: 'dropdown-images.js' })
    writeFileSync(join(folder, 'dropdown.js'), source)
    writeFileSync(join(folder, 'package.json'), JSON.stringify({ name: 'dropdown-image-public', title: 'Dropdown Image Public', commands: [{ name: 'dropdown', title: 'Dropdown', mode: 'view' }] }))
    await buildUserRaycast(runtime)
    const selected = install.prepare(folder, 'dropdown'); install.approve(selected.digest); install.enable()
    const startup = manager.start({ webContentsId: 141 }); pid = manager.childPid; if (pid) receipt = children.capture(pid)
    assert.ok(pid, 'The public List and Grid dropdown fixture starts in its owned first-party process group')
    t.diagnostic(`Owned public List/Grid dropdown image fixture process group: ${pid}`)
    await startup
    const ready = messages.find(message => message.type === 'ready')
    assert.ok(ready, JSON.stringify(messages))
    const dropdowns: Node[] = []
    const collect = (node: Node): void => { if (node.type === 'raycast-dropdown') dropdowns.push(node); for (const child of node.children ?? []) if (typeof child !== 'string') collect(child) }
    collect(ready.root)
    assert.equal(dropdowns.length, 2)
    for (const [index, dropdown] of dropdowns.entries()) {
      const items: Node[] = []
      const collectItems = (node: Node): void => { if (node.type === 'raycast-dropdown-item') items.push(node); for (const child of node.children ?? []) if (typeof child !== 'string') collectItems(child) }
      collectItems(dropdown)
      assert.equal(items.length, 2)
      const imageItem = items[0]!
      assert.equal(imageItem.props.iconLight, data)
      assert.equal(imageItem.props.iconDark, data)
      assert.match(String(items[1]!.props.iconLight), /^data:image\/svg\+xml;base64,/u)
      assert.equal(items[1]!.props.iconLight, items[1]!.props.iconDark)
      assert.match(Buffer.from(String(items[1]!.props.iconLight).split(',')[1]!, 'base64').toString(), new RegExp(index === 0 ? '🌈' : '🌱', 'u'))
      assert.equal(Object.hasOwn(imageItem.props, 'icon'), false)
    }
    assert.equal(messages.some(message => message.type === 'native'), false, 'Dropdown image projection invokes no native callbacks')
    assert.equal(JSON.stringify(ready.root).includes(root), false, 'Dropdown projection does not expose fixture paths')
  } finally {
    await manager.close()
    if (receipt) { receipt.assertRetired(); t.diagnostic(`Retired SDK fixture child: ${receipt.pid}`) }
    rmSync(root, { recursive: true, force: true })
    assert.equal(existsSync(root), false, 'The exact temporary fixture root is removed')
    t.diagnostic(`Removed SDK fixture root: ${basename(root)}`)
  }
})
