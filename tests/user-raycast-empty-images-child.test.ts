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

const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==', 'base64')
const data = (value: Buffer): string => `data:image/png;base64,${value.toString('base64')}`
const artifact = resolve('plugins/trusted-raycast/vendor/google-translate.tar')
const nodePath = resolve('.stage/node-runtime/bin/node')
type Node = { type: string; props: Record<string, unknown>; children: Array<Node | string> }

function nodes(root: Node, type: string): Node[] {
  const found: Node[] = []
  const visit = (node: Node): void => { if (node.type === type) found.push(node); for (const child of node.children ?? []) if (typeof child !== 'string') visit(child) }
  visit(root)
  return found
}

test('public List and Grid EmptyView icons project safely and retain owned actions', async t => {
  const children = observeSpawnedChildren(t)
  const root = mkdtempSync(join(tmpdir(), 'tockteam-raycast-empty-images-public-'))
  const folder = join(root, 'source'), runtime = join(root, 'runtime'), install = new UserRaycastInstall(join(root, 'installed'))
  try {
    mkdirSync(folder); mkdirSync(join(folder, 'assets'))
    for (const name of ['light', 'dark', 'fallback-light', 'fallback-dark']) writeFileSync(join(folder, 'assets', `${name}.png`), png)
    const source = `global.fetch=()=>{throw Error('Network prohibited')};const React=require('react');const{List,Grid,Action,ActionPanel,Icon,Image,Color}=require('@raycast/api');const image={source:{light:'light.png',dark:'dark.png'},fallback:{light:'fallback-light.png',dark:'fallback-dark.png'},mask:Image.Mask.Circle,tintColor:{light:Color.Red,dark:Color.Blue}};exports.default=()=>{const[answer,setAnswer]=React.useState('Before');const command=process.env.TOCKTEAM_USER_RAYCAST_COMMAND;const icon=command==='custom'?image:command==='grid-emoji'?'🌱':command==='grid-builtin'?Icon.MagnifyingGlass:command==='grid-null'?null:command==='grid-explicit'?Icon.MagnifyingGlass:undefined;const grid=command.startsWith('grid-');const collection=grid?Grid:List;const actions=command==='custom'?React.createElement(ActionPanel,null,React.createElement(Action,{title:'Use Empty View Action',onAction:()=>setAnswer('Action called')})):undefined;const empty=React.createElement(collection.EmptyView,{...(icon===undefined?{}:{icon}),title:'Nothing here',description:'No matching items.',...(actions?{actions}:{})});return React.createElement(React.Fragment,null,React.createElement(collection,null,empty,...(command==='custom'?[React.createElement(List.Item,{key:'answer',title:answer})]:[])));};`
    new Script(source, { filename: 'empty-images.js' })
    const commandNames = ['custom', 'grid-emoji', 'grid-builtin', 'list-default', 'grid-null', 'grid-explicit']
    writeFileSync(join(folder, 'package.json'), JSON.stringify({ name: 'empty-image-public', title: 'Empty Image Public', commands: commandNames.map(name => ({ name, title: name, mode: 'view' })) }))
    for (const name of commandNames) writeFileSync(join(folder, `${name}.js`), source)
    await buildUserRaycast(runtime)

    const open = async (command: string, webContentsId: number) => {
      const messages: any[] = [], manager = new UserRaycastManager({ install, runtime, nodePath, artifact, onMessage: (_owner, message) => messages.push(message) })
      const selected = install.prepare(folder, command); install.approve(selected.digest); install.enable()
      const startup = manager.start({ webContentsId }); const pid = manager.childPid
      assert.ok(pid, `${command} EmptyView child starts`)
      t.diagnostic(`Owned ${command} EmptyView process group: ${pid}`)
      await startup
      const ready = messages.find(message => message.type === 'ready'); assert.ok(ready, JSON.stringify(messages))
      return { manager, messages, pid, ready }
    }

    const custom = await open('custom', 311)
    try {
      const empty = nodes(custom.ready.root, 'raycast-empty')
      assert.equal(empty.length, 1)
      assert.equal(empty[0]!.props.title, 'Nothing here')
      assert.equal(empty[0]!.props.description, 'No matching items.')
      assert.equal(empty[0]!.props.iconLight, data(png))
      assert.equal(empty[0]!.props.iconDark, data(png))
      assert.equal(empty[0]!.props.iconFallbackLight, data(png))
      assert.equal(empty[0]!.props.iconFallbackDark, data(png))
      assert.equal(empty[0]!.props.iconMask, 'circle')
      assert.equal(empty[0]!.props.iconTintLight, 'raycast-red')
      assert.equal(empty[0]!.props.iconTintDark, 'raycast-blue')
      assert.equal(Object.hasOwn(empty[0]!.props, 'icon'), false)
      const action = nodes(custom.ready.root, 'raycast-action').find(node => node.props.title === 'Use Empty View Action')
      assert.ok(action, 'The EmptyView ActionPanel is projected as a child')
      assert.match(String(action.props.actionEventId), /^action-\d+$/u, 'Action handles are assigned by the child')
      const before = custom.messages.length
      await custom.manager.send({ webContentsId: 311 }, { kind: 'action', revision: custom.ready.revision, eventId: String(action.props.actionEventId), sessionId: custom.ready.sessionId })
      for (let attempt = 0; attempt < 100 && !custom.messages.slice(before).some(message => message.type === 'outcome'); attempt++) await new Promise(resolve => setTimeout(resolve, 10))
      assert.equal(custom.messages.slice(before).find(message => message.type === 'outcome')?.succeeded, true)
      const deadline = Date.now() + 2500
      while (nodes(custom.messages.findLast(message => message.root)?.root ?? custom.ready.root, 'raycast-list-item')[0]?.props.title !== 'Action called' && Date.now() < deadline) await new Promise(resolve => setTimeout(resolve, 10))
      const latest = custom.messages.findLast(message => message.root)!
      assert.equal(nodes(latest.root, 'raycast-list-item')[0]?.props.title, 'Action called', 'The owned action updates visible extension content')
      assert.equal(custom.messages.some(message => message.type === 'native'), false, 'The EmptyView action invokes no native callback')
      assert.equal(JSON.stringify(custom.ready.root).includes(root), false)
    } finally { await custom.manager.close(); children.capture(custom.pid!).assertRetired(); t.diagnostic(`Stopped custom EmptyView process group: ${custom.pid}`) }

    const emoji = await open('grid-emoji', 312)
    try { const empty = nodes(emoji.ready.root, 'raycast-empty')[0]!; assert.match(Buffer.from(String(empty.props.iconLight).split(',')[1]!, 'base64').toString(), /🌱/u); assert.equal(empty.props.iconLight, empty.props.iconDark) }
    finally { await emoji.manager.close(); children.capture(emoji.pid!).assertRetired(); t.diagnostic(`Stopped emoji Grid EmptyView process group: ${emoji.pid}`) }

    const builtin = await open('grid-builtin', 313)
    try { const empty = nodes(builtin.ready.root, 'raycast-empty')[0]!; assert.match(String(empty.props.iconLight), /^data:image\/svg\+xml;base64,/u); assert.equal(empty.props.iconRenderingLight, 'template'); assert.equal(empty.props.iconLight, empty.props.iconDark) }
    finally { await builtin.manager.close(); children.capture(builtin.pid!).assertRetired(); t.diagnostic(`Stopped built-in Grid EmptyView process group: ${builtin.pid}`) }

    const defaultView = await open('list-default', 314)
    try { const empty = nodes(defaultView.ready.root, 'raycast-empty')[0]!; assert.match(String(empty.props.iconLight), /^data:image\/svg\+xml;base64,/u); assert.equal(empty.props.iconRenderingLight, 'template') }
    finally { await defaultView.manager.close(); children.capture(defaultView.pid!).assertRetired(); t.diagnostic(`Stopped default List EmptyView process group: ${defaultView.pid}`) }

    const explicit = await open('grid-explicit', 315), implicit = defaultView.ready.root
    try { const defaultIcon = nodes(implicit, 'raycast-empty')[0]!, explicitIcon = nodes(explicit.ready.root, 'raycast-empty')[0]!; assert.equal(defaultIcon.props.iconLight, explicitIcon.props.iconLight); assert.equal(defaultIcon.props.iconDark, explicitIcon.props.iconDark) }
    finally { await explicit.manager.close(); children.capture(explicit.pid!).assertRetired(); t.diagnostic(`Stopped explicit Grid EmptyView process group: ${explicit.pid}`) }

    const nullView = await open('grid-null', 316)
    try { const empty = nodes(nullView.ready.root, 'raycast-empty')[0]!; assert.equal(Object.hasOwn(empty.props, 'iconLight'), false); assert.equal(Object.hasOwn(empty.props, 'iconDark'), false) }
    finally { await nullView.manager.close(); children.capture(nullView.pid!).assertRetired(); t.diagnostic(`Stopped null Grid EmptyView process group: ${nullView.pid}`) }
  } finally { rmSync(root, { recursive: true, force: true }); t.diagnostic(`Removed EmptyView fixture root: ${root}`) }
})
