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

async function runPublicFixture(t: import('node:test').TestContext, command: string, source: string, verify: (manager: UserRaycastManager, owner: { webContentsId: number }, ready: any, messages: any[]) => Promise<void> | void): Promise<void> {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-raycast-detail-images-public-red-'))
  const folder = join(root, 'source'), runtime = join(root, 'runtime')
  const install = new UserRaycastInstall(join(root, 'installed')), messages: any[] = []
  const manager = new UserRaycastManager({ install, runtime, nodePath, artifact, onMessage: (_owner, message) => messages.push(message) })
  let pid: number | undefined
  const children = observeSpawnedChildren(t)
  let receipt: ReturnType<typeof children.capture> | undefined
  const owner = { webContentsId: command === 'label' ? 141 : 142 }
  try {
    mkdirSync(folder); mkdirSync(join(folder, 'assets'))
    writeFileSync(join(folder, 'assets', 'label.png'), png)
    writeFileSync(join(folder, 'assets', 'tag.png'), png)
    writeFileSync(join(folder, 'assets', 'fallback.png'), png)
    writeFileSync(join(folder, 'package.json'), JSON.stringify({ name: `detail-image-${command}`, title: `Detail Image ${command}`, commands: [{ name: command, title: command, mode: 'view' }] }))
    new Script(source, { filename: `${command}.js` })
    writeFileSync(join(folder, `${command}.js`), source)
    await buildUserRaycast(runtime)
    const selected = install.prepare(folder, command); install.approve(selected.digest); install.enable()
    const startup = manager.start(owner); pid = manager.childPid; if (pid) receipt = children.capture(pid)
    assert.ok(pid, 'The public detail metadata command starts in its owned first-party process group')
    t.diagnostic(`Owned ${command} detail image fixture process group: ${pid}`)
    await startup
    const ready = messages.find(message => message.type === 'ready')
    assert.ok(ready, JSON.stringify(messages))
    await verify(manager, owner, ready, messages)
    assert.equal(messages.some(message => message.type === 'native'), false, 'Detail metadata icon projection invokes no native callbacks')
    assert.equal(JSON.stringify(ready.root).includes(root), false, 'Detail projection does not expose fixture paths')
  } finally {
    await manager.close()
    if (receipt) { receipt.assertRetired(); t.diagnostic(`Retired SDK fixture child: ${receipt.pid}`) }
    rmSync(root, { recursive: true, force: true })
    assert.equal(existsSync(root), false, 'The exact temporary fixture root is removed')
    t.diagnostic(`Removed SDK fixture root: ${basename(root)}`)
  }
}

const labelSource = `global.fetch=()=>{throw Error('Network prohibited')};const React=require('react');const{Detail,List,Icon,Image,Color}=require('@raycast/api');
if(Detail.Metadata!==List.Item.Detail.Metadata)throw Error('Metadata aliases must be shared');
const rich={source:{light:'label.png',dark:Icon.Checkmark},fallback:'fallback.png',mask:Image.Mask.Circle,tintColor:Color.Blue};
exports.default=()=>React.createElement(Detail,{markdown:'Label metadata',metadata:React.createElement(Detail.Metadata,null,
React.createElement(Detail.Metadata.Label,{title:'Rich Label',text:{value:'<b>Literal label</b>',color:Color.Red},icon:rich}),
React.createElement(Detail.Metadata.Label,{title:'Plain Label',text:'Plain <i>literal</i>'}),
React.createElement(Detail.Metadata.Label,{title:'Null Icon Label',text:'Null icon',icon:null}),
React.createElement(Detail.Metadata.Label,{title:'Icon Only Label',icon:Icon.Star}))});`

const tagSource = `global.fetch=()=>{throw Error('Network prohibited')};const React=require('react');const{Detail,List,Icon,Image,Color}=require('@raycast/api');
if(Detail.Metadata!==List.Item.Detail.Metadata)throw Error('Metadata aliases must be shared');
const rich={source:{light:'tag.png',dark:'tag.png'},mask:Image.Mask.RoundedRectangle};
exports.default=()=>{const[count,setCount]=React.useState(0);return React.createElement(Detail,{markdown:'Tag count '+count,metadata:React.createElement(Detail.Metadata,null,
React.createElement(Detail.Metadata.TagList,{title:'Image Tags'},
React.createElement(Detail.Metadata.TagList.Item,{text:'Dynamic colored icon',icon:rich,color:{light:Color.Red,dark:Color.Blue,adjustContrast:false}}),
React.createElement(Detail.Metadata.TagList.Item,{icon:Icon.Star,onAction:()=>setCount(value=>value+1)}),
React.createElement(Detail.Metadata.TagList.Item,{text:'Raw CSS color',color:'#345678'}),
React.createElement(Detail.Metadata.TagList.Item,{text:'Nullable icon and color',icon:null,color:null})))});};`

test('public Detail.Metadata.Label projects text colors and real image icons', async t => {
  await runPublicFixture(t, 'label', labelSource, (_manager, _owner, ready, _messages) => {
    const labels: Node[] = []
    const collect = (node: Node): void => { if (node.type === 'raycast-detail-label') labels.push(node); for (const child of node.children ?? []) if (typeof child !== 'string') collect(child) }
    collect(ready.root)
    assert.equal(labels.length, 4)
    const rich = labels[0]!.props
    assert.deepEqual({ title: rich.title, text: rich.text, colorLight: rich.colorLight, colorDark: rich.colorDark, colorAdjustContrast: rich.colorAdjustContrast }, {
      title: 'Rich Label', text: '<b>Literal label</b>', colorLight: 'raycast-red', colorDark: 'raycast-red', colorAdjustContrast: true,
    })
    assert.equal(rich.iconLight, data)
    assert.match(String(rich.iconDark), /^data:image\/svg\+xml;base64,/u)
    assert.equal(rich.iconFallbackLight, data); assert.equal(rich.iconFallbackDark, data)
    assert.equal(rich.iconMask, 'circle'); assert.equal(rich.iconTintLight, 'raycast-blue'); assert.equal(rich.iconTintDark, 'raycast-blue')
    assert.equal(labels[1]!.props.text, 'Plain <i>literal</i>')
    assert.equal(labels[2]!.props.text, 'Null icon'); assert.equal(Object.hasOwn(labels[2]!.props, 'iconLight'), false)
    assert.equal(labels[3]!.props.title, 'Icon Only Label')
    assert.equal(labels[3]!.props.iconRenderingLight, 'template'); assert.equal(labels[3]!.props.iconRenderingDark, 'template')
    for (const label of labels) {
      assert.equal(Object.hasOwn(label.props, 'icon'), false); assert.equal(Object.hasOwn(label.props, 'color'), false)
      for (const value of Object.values(label.props)) if (typeof value === 'string') assert.equal(value.includes('tockteam-raycast-detail-images-public-red-'), false)
    }
  })
})

test('public Detail.Metadata.TagList.Item projects icon/color and preserves actionable refresh', async t => {
  await runPublicFixture(t, 'tag', tagSource, async (manager, owner, ready, messages) => {
    const tags: Node[] = []
    const collect = (node: Node): void => { if (node.type === 'raycast-detail-tag') tags.push(node); for (const child of node.children ?? []) if (typeof child !== 'string') collect(child) }
    collect(ready.root)
    assert.equal(tags.length, 4)
    assert.deepEqual({ text: tags[0]!.props.text, colorLight: tags[0]!.props.colorLight, colorDark: tags[0]!.props.colorDark, colorAdjustContrast: tags[0]!.props.colorAdjustContrast }, {
      text: 'Dynamic colored icon', colorLight: 'raycast-red', colorDark: 'raycast-blue', colorAdjustContrast: false,
    })
    assert.equal(tags[0]!.props.iconLight, data); assert.equal(tags[0]!.props.iconDark, data); assert.equal(tags[0]!.props.iconMask, 'roundedRectangle')
    assert.equal(tags[1]!.props.text, undefined); assert.equal(tags[1]!.props.iconRenderingLight, 'template'); assert.equal(tags[1]!.props.iconRenderingDark, 'template')
    assert.equal(tags[2]!.props.text, 'Raw CSS color'); assert.equal(tags[2]!.props.colorLight, '#345678'); assert.equal(tags[2]!.props.colorDark, '#345678')
    assert.equal(tags[2]!.props.colorAdjustContrast, true)
    assert.equal(tags[3]!.props.text, 'Nullable icon and color'); assert.equal(Object.hasOwn(tags[3]!.props, 'iconLight'), false)
    assert.equal(Object.hasOwn(tags[3]!.props, 'colorLight'), false)
    for (const tag of tags) { assert.equal(Object.hasOwn(tag.props, 'icon'), false); assert.equal(Object.hasOwn(tag.props, 'color'), false) }
    const actionable = tags[1]!.props.actionEventId
    assert.equal(typeof actionable, 'string')
    await manager.send(owner, { kind: 'action', revision: ready.revision, eventId: String(actionable), sessionId: ready.sessionId })
    for (let attempt = 0; attempt < 100 && !messages.some(message => message.type === 'patch'); attempt++) await new Promise(resolve => setTimeout(resolve, 10))
    assert.ok(messages.some(message => message.type === 'patch'), 'The actionable tag callback refreshes the Detail projection')
    const patched = messages.findLast(message => message.type === 'patch'), patchedTags: Node[] = []
    const collectPatch = (node: Node): void => { if (node.type === 'raycast-detail-tag') patchedTags.push(node); for (const child of node.children ?? []) if (typeof child !== 'string') collectPatch(child) }
    collectPatch(patched.root)
    assert.equal(patched.root.children.find((node: Node) => node.type === 'raycast-detail')?.props.markdown, 'Tag count 1')
    assert.equal(patchedTags.length, 4)
    assert.equal(patchedTags[0]!.props.iconLight, data); assert.equal(patchedTags[0]!.props.iconDark, data)
    assert.equal(patchedTags[0]!.props.colorAdjustContrast, false)
    assert.equal(patchedTags[1]!.props.actionEventId, actionable)
  })
})
